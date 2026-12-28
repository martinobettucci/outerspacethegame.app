-- @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150
-- Only the bearer is a live foreign key. A cradle temporarily replaces
-- the row of its probe. A past subject may disappear or change hands.
CREATE TABLE probe_books (
  probe_id uuid PRIMARY KEY,
  bearer_id uuid NOT NULL REFERENCES ships(id) ON DELETE CASCADE
);
CREATE INDEX probe_books_bearer ON probe_books(bearer_id);
INSERT INTO probe_books SELECT id,id FROM ships
  WHERE hull_category='probe' AND owner_id IS NOT NULL AND status<>'derelict';
INSERT INTO probe_books SELECT (p->>'id')::uuid,s.id
  FROM ships s CROSS JOIN LATERAL jsonb_array_elements(s.cradled_probes) p;

CREATE TABLE probe_journal (
  probe_id uuid NOT NULL REFERENCES probe_books ON DELETE CASCADE,
  family text NOT NULL,
  subject uuid NOT NULL,
  first_ms float8 NOT NULL,
  last_ms float8 NOT NULL CHECK (last_ms >= first_ms),
  picture jsonb NOT NULL,
  PRIMARY KEY (probe_id,family,subject)
);

-- These are private simulation inputs, never the pictures sent to a reader.
-- A version ends at a turn, an arrival, a change of reading or a loss.
-- Keep it until the worker has consumed sight up to that exact instant.
CREATE TABLE probe_tracks (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family text NOT NULL,
  subject uuid NOT NULL,
  site integer NOT NULL,
  owner_id uuid,
  watching boolean NOT NULL,
  start_ms float8 NOT NULL,
  end_ms float8,
  path jsonb NOT NULL,
  bounds box NOT NULL,
  facts jsonb NOT NULL,
  pending boolean NOT NULL DEFAULT true,
  retiring boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX probe_now ON probe_tracks(family,subject,site) WHERE end_ms IS NULL;
CREATE INDEX probe_targets ON probe_tracks USING gist(bounds);
CREATE INDEX probe_observers ON probe_tracks USING gist(bounds) WHERE watching;
CREATE INDEX probe_sources ON probe_tracks(owner_id) WHERE owner_id IS NOT NULL;
CREATE INDEX probe_telescopes ON probe_tracks(owner_id)
  WHERE family='body' AND (facts->>'telescope')::int>0;
CREATE INDEX probe_pending ON probe_tracks(start_ms,seq) WHERE pending;
CREATE INDEX probe_retired ON probe_tracks(end_ms) WHERE end_ms IS NOT NULL;

CREATE TABLE probe_passages (
  observer bigint NOT NULL REFERENCES probe_tracks ON DELETE CASCADE,
  target bigint NOT NULL REFERENCES probe_tracks ON DELETE CASCADE,
  entry_ms float8 NOT NULL,
  exit_ms float8,
  entered boolean NOT NULL DEFAULT false,
  due_ms float8 GENERATED ALWAYS AS (CASE WHEN entered THEN exit_ms ELSE entry_ms END) STORED,
  PRIMARY KEY (observer,target,entry_ms)
);
CREATE INDEX probe_passages_target ON probe_passages(target);
CREATE INDEX probe_due ON probe_passages(due_ms) WHERE due_ms IS NOT NULL;

CREATE FUNCTION probe_ms() RETURNS float8 LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('atg.probe_ms',true),'')::float8,
                  floor(extract(epoch FROM statement_timestamp())*1000)::float8)
$$;

-- A reclaimed hull may reuse the same id. Its new book must never be
-- populated by the former owner's unfinished visits. Preserve the course as a
-- subject for other observers, even when it disappears between wakes.
CREATE FUNCTION probe_erase() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE probe_tracks SET watching=false
    WHERE family='hull' AND subject=OLD.probe_id AND watching;
  DELETE FROM probe_passages w USING probe_tracks p
    WHERE w.observer=p.seq AND p.family='hull' AND p.subject=OLD.probe_id;
  RETURN NULL;
END $$;
CREATE TRIGGER probe_erase AFTER DELETE ON probe_books
  FOR EACH ROW EXECUTE FUNCTION probe_erase();

-- The same date may have several writes (e.g. the parts of an arrival).
-- No time passes between them. Changes that don't affect a chart input
-- leave the old interval alone.
CREATE FUNCTION probe_track(f text, obj uuid, side integer, captain uuid, watch boolean,
                            course jsonb, inputs jsonb, ms float8 DEFAULT probe_ms())
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  prev probe_tracks;
  a point;
  b point;
BEGIN
  SELECT * INTO prev FROM probe_tracks
    WHERE family=f AND subject=obj AND site=side AND end_ms IS NULL FOR UPDATE;
  IF FOUND THEN
    IF prev.path=course AND prev.facts=inputs AND prev.owner_id IS NOT DISTINCT FROM captain
         AND prev.watching=watch THEN RETURN; END IF;
    IF prev.start_ms>=ms AND prev.pending THEN
      DELETE FROM probe_tracks WHERE seq=prev.seq;
    ELSE
      UPDATE probe_tracks SET end_ms=greatest(ms,start_ms) WHERE seq=prev.seq;
    END IF;
  END IF;
  IF course IS NULL THEN RETURN; END IF;
  a := point((course->>'x')::float8,(course->>'y')::float8);
  b := COALESCE(point((course#>>'{flight,to,x}')::float8,(course#>>'{flight,to,y}')::float8),a);
  INSERT INTO probe_tracks(family,subject,site,owner_id,watching,start_ms,path,bounds,facts)
    VALUES(f,obj,side,captain,watch,ms,course,box(a,b),inputs);
END $$;

-- A replacement holder is established by the packing transaction before
-- the independent probe goes away. Clearing an accessory or losing its
-- hull removes the whole load (135), including its books.
CREATE FUNCTION probe_handover() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.hull_category='probe' THEN
    IF NEW.status='derelict' OR NEW.owner_id IS NULL THEN
      DELETE FROM probe_books WHERE probe_id=NEW.id;
    ELSIF TG_OP='INSERT' OR OLD.owner_id IS NULL OR OLD.status='derelict' THEN
      INSERT INTO probe_books VALUES(NEW.id,NEW.id)
        ON CONFLICT(probe_id) DO UPDATE SET bearer_id=excluded.bearer_id;
    END IF;
  END IF;
  IF TG_OP='UPDATE' AND NEW.cradled_probes IS DISTINCT FROM OLD.cradled_probes THEN
    DELETE FROM probe_books b WHERE b.bearer_id=NEW.id AND b.probe_id<>NEW.id
      AND NOT EXISTS (SELECT FROM jsonb_array_elements(NEW.cradled_probes) p
                      WHERE p->>'id'=b.probe_id::text);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER probe_handover AFTER INSERT OR UPDATE OF owner_id,status,accessories,cradled_probes ON ships
  FOR EACH ROW EXECUTE FUNCTION probe_handover();

-- Save the inputs to the existing planet whitelist, including the clocks of
-- deposits. The only building settings used by that projection are landing
-- and market pairs. No stock, recipe, characters or player record is copied.
CREATE FUNCTION probe_world(obj uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  w bodies;
  info jsonb;
BEGIN
  SELECT * INTO w FROM bodies WHERE id=obj;
  IF NOT FOUND THEN
    PERFORM probe_track('body',obj,0,NULL,false,NULL,NULL);
    RETURN;
  END IF;
  info := jsonb_build_object('body_type',w.body_type,'name',w.name,
    'owner_name',(SELECT display_name FROM players WHERE id=w.owner_id));
  IF w.body_type='planet' THEN
    info := info || jsonb_build_object(
      'size',w.size,'climate',w.climate,'quality',w.quality,'is_starter',w.is_starter,
      'artificial',w.config @> '{"artificial":true}','annihilated',w.config->>'annihilated' IS NOT NULL,
      'seed',w.seed,'tiles',w.tiles,'population',w.population,'demo_counters',w.demo_counters,
      'config',jsonb_build_object('innateOffers',w.config->'innateOffers',
               'bonus',jsonb_build_object('rhoEff',w.config#>'{bonus,rhoEff}')),
      'service_rates',w.service_rates,
      'roles',ARRAY(SELECT role FROM npcs WHERE bound_host_type='planet' AND bound_host_id=obj),
      'scientist',EXISTS(SELECT FROM ships h JOIN players p ON p.id=h.owner_id
                   WHERE h.docked_body_id=obj AND h.hull_category='personal' AND h.owner_id=w.owner_id
                     AND p.politics='scientific'),
      'buildings',ARRAY(SELECT jsonb_build_object('key',key,'level',level,'status',status,'tile_index',tile_index,
        'config',jsonb_build_object('landing',config->'landing','slots',config->'slots'))
        FROM buildings WHERE body_id=obj ORDER BY created_at,id),
      'deposits',ARRAY(SELECT jsonb_build_object('resource',resource,'initial_t',initial_t,
         'amount_t',amount_t,'rate_t_per_day',rate_t_per_day,'as_of',as_of)
         FROM deposits WHERE body_id=obj ORDER BY resource),
      'defenses',(SELECT count(*) FROM ground_units WHERE body_id=obj AND status='installed' AND powered),
      'telescope',COALESCE((SELECT max(level) FROM buildings
                              WHERE body_id=obj AND key='telescope' AND status='active'),0),
      'guests',ARRAY(SELECT guest_id FROM active_planet_shares WHERE body_id=obj AND kind='telescope'),
      'shared',ARRAY(SELECT guest_id FROM active_planet_shares WHERE body_id=obj AND kind='planet'),
      'permits',ARRAY(SELECT jsonb_build_object('guest',guest_id,'combat',combat,'banned',banned)
                      FROM planet_permits WHERE body_id=obj),
      'enemies',ARRAY(SELECT CASE WHEN player_a=w.owner_id THEN player_b ELSE player_a END
                      FROM hostilities WHERE w.owner_id IN (player_a,player_b)));
  ELSIF w.body_type='star' THEN
    info := info || jsonb_build_object('star_class',w.star_class,'star_fuel_type',w.star_fuel_type,
      'r_nova',w.r_nova,'star_fuel_stock',w.star_fuel_stock,'star_fuel_initial',w.star_fuel_initial,
      'star_flare_fraction',w.star_flare_fraction,'star_fuel_as_of',w.star_fuel_as_of,
      'star_fuel_rate_u_per_day',w.star_fuel_rate_u_per_day);
  END IF;
  PERFORM probe_track('body',obj,0,w.owner_id,false,jsonb_build_object('x',w.x,'y',w.y),info);
END $$;

-- Contacts and telescopes share the same position provider as the chart.
-- Personal hulls are instruments only. A passenger has neither role.
CREATE FUNCTION probe_hull(obj uuid, ms float8 DEFAULT probe_ms()) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  s ships;
  r ships;
  course jsonb;
  info jsonb;
BEGIN
  SELECT * INTO s FROM ships WHERE id=obj;
  IF NOT FOUND OR s.status IN ('warehoused','cargo') OR (s.follow_ship_id IS NOT NULL AND s.status='docked')
      OR (s.owner_id IS NULL)<>(s.status='derelict') THEN
    PERFORM probe_track('hull',obj,0,NULL,false,NULL,NULL,ms);
    RETURN;
  END IF;
  r := s;
  IF s.follow_ship_id IS NOT NULL THEN
    SELECT * INTO r FROM ships WHERE id=s.follow_ship_id AND owner_id=s.owner_id;
    IF NOT FOUND THEN
      PERFORM probe_track('hull',obj,0,NULL,false,NULL,NULL,ms);
      RETURN;
    END IF;
  END IF;
  IF r.status='transit' AND r.origin_x IS NOT NULL AND r.dest_x IS NOT NULL
       AND r.departed_at IS NOT NULL AND r.arrives_at IS NOT NULL THEN
    course := jsonb_build_object('x',r.origin_x,'y',COALESCE(r.origin_y,0),
      'flight',jsonb_build_object('to',jsonb_build_object('x',r.dest_x,'y',COALESCE(r.dest_y,0)),
        'departMs',floor(extract(epoch FROM r.departed_at)*1000),
        'arriveMs',floor(extract(epoch FROM r.arrives_at)*1000),
        'bends',COALESCE(r.flight_leg->'bends','[]'::jsonb)));
  ELSE
    course := jsonb_build_object('x',r.x,'y',r.y);
  END IF;
  info := jsonb_build_object('name',s.name,'hull_category',s.hull_category,'hull_size',s.hull_size,
    'probe_level',COALESCE(s.probe_level,1),'status',s.status,'accessories',s.accessories,
    'docked_body_id',s.docked_body_id,'harvesting_star_id',CASE WHEN s.harvest_rig AND s.status='idle'
      THEN s.harvesting_star_id END,'issued_name',s.issued_name,
    'owner_name',(SELECT display_name FROM players WHERE id=s.owner_id),
    'shield',(SELECT jsonb_build_object('createdMs',floor(extract(epoch FROM p.created_at)*1000),
            'voided',p.shield_voided_at IS NOT NULL,'primary',jsonb_build_object('x',b.x,'y',b.y))
          FROM players p JOIN bodies b ON b.starter_owner_id=p.id AND b.starter_primary WHERE p.id=s.owner_id),
    'occupying',EXISTS(SELECT FROM combat_operations WHERE actor_id=obj AND kind='occupy'),
    'hull_hp',s.hull_hp,'hull_as_of',s.hull_as_of,'hull_wear_hp_per_day',s.hull_wear_hp_per_day,
    'hull_kinetic_hp_per_day',s.hull_kinetic_hp_per_day,'nox_work',s.nox_work,'shield_radio',s.shield_radio,
    'cargo',s.cargo,'items',s.item_cargo,'upgrades',s.upgrades,'engine_type',s.engine_type,
    'units',ARRAY(SELECT jsonb_build_object('key',unit_key,'level',level) FROM ground_units
                  WHERE ship_id=obj AND status='cargo' ORDER BY id),
    'hulls',ARRAY(SELECT jsonb_build_object('category',hull_category,'size',hull_size)
                  FROM ships WHERE freight_ship_id=obj ORDER BY id));
  PERFORM probe_track('hull',obj,0,s.owner_id,
      s.hull_category='probe' AND s.owner_id IS NOT NULL AND
        s.status IN ('hovering','idle','docked','stranded','transit'),course,info,ms);
END $$;

CREATE FUNCTION probe_gate(obj uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  g stargates;
  w bodies;
  side integer := 0;
  info jsonb;
BEGIN
  SELECT * INTO g FROM stargates WHERE id=obj;
  IF NOT FOUND THEN
    PERFORM probe_track('gate',obj,0,NULL,false,NULL,NULL);
    PERFORM probe_track('gate',obj,1,NULL,false,NULL,NULL);
    RETURN;
  END IF;
  info := jsonb_build_object('status',g.status,'restricted',g.restricted,'toll_resource',g.toll_resource,
    'toll_amount',COALESCE(g.toll_amount,0),'completes_at',g.completes_at,
    'ends',ARRAY[g.a_body_id,g.b_body_id],
    'permits',ARRAY(SELECT guest_id FROM gate_permits WHERE gate_id=obj));
  FOR w IN SELECT * FROM bodies WHERE id IN (g.a_body_id,g.b_body_id) ORDER BY id LOOP
    PERFORM probe_track('gate',obj,side,NULL,false,jsonb_build_object('x',w.x,'y',w.y),
                        info || jsonb_build_object('name',w.name));
    side := side+1;
  END LOOP;
END $$;

CREATE FUNCTION probe_junk(obj uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE j junk_fields;
BEGIN
  SELECT * INTO j FROM junk_fields WHERE id=obj;
  IF NOT FOUND THEN
    PERFORM probe_track('junk',obj,0,NULL,false,NULL,NULL);
    RETURN;
  END IF;
  PERFORM probe_track('junk',obj,0,NULL,false,jsonb_build_object('x',j.x,'y',j.y),
    jsonb_build_object('amount',j.amount_t,'asOfMs',floor(extract(epoch FROM j.as_of)*1000),
      'dumpers',ARRAY(SELECT p.display_name FROM junk_contributors d JOIN players p ON p.id=d.player_id
                      WHERE d.field_id=obj ORDER BY p.display_name,p.id)));
END $$;

-- Bind all changes, including orders made between worker wakes. Secondary
-- sources use the same functions, so two writes at one instant cannot create
-- an extra visit. A hull that changes course moves its escorts as well.
CREATE INDEX probe_escorts ON ships(follow_ship_id) WHERE follow_ship_id IS NOT NULL;
CREATE INDEX probe_guests ON probe_tracks USING gin((facts->'guests')) WHERE family='body';
CREATE INDEX probe_harvests ON probe_tracks((facts->>'harvesting_star_id')) WHERE family='hull';
CREATE INDEX probe_sites ON probe_tracks(subject,family,start_ms);

CREATE FUNCTION probe_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  obj uuid;
  ms float8 := probe_ms();
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'ships' THEN
      obj := COALESCE(NEW.id,OLD.id);
      IF NEW.status='transit' AND NEW.departed_at IS DISTINCT FROM OLD.departed_at THEN
        ms := floor(extract(epoch FROM NEW.departed_at)*1000);
      END IF;
      PERFORM probe_hull(obj,ms);
      PERFORM probe_hull(id,ms) FROM ships WHERE follow_ship_id=obj;
      IF OLD.freight_ship_id IS DISTINCT FROM NEW.freight_ship_id THEN
        PERFORM probe_hull(id,ms) FROM ships WHERE id IN (OLD.freight_ship_id,NEW.freight_ship_id);
      END IF;
      IF COALESCE(NEW.hull_category,OLD.hull_category)='personal' THEN
        PERFORM probe_world(id) FROM bodies WHERE id IN (OLD.docked_body_id,NEW.docked_body_id);
      END IF;
    WHEN 'bodies' THEN
      obj := COALESCE(NEW.id,OLD.id);
      PERFORM probe_world(obj);
      IF (OLD.x,OLD.y,OLD.name) IS DISTINCT FROM (NEW.x,NEW.y,NEW.name) THEN
        PERFORM probe_gate(id) FROM stargates WHERE obj IN (a_body_id,b_body_id);
      END IF;
    WHEN 'stargates' THEN PERFORM probe_gate(COALESCE(NEW.id,OLD.id));
    WHEN 'gate_permits' THEN PERFORM probe_gate(COALESCE(NEW.gate_id,OLD.gate_id));
    WHEN 'junk_fields' THEN PERFORM probe_junk(COALESCE(NEW.id,OLD.id));
    WHEN 'junk_contributors' THEN PERFORM probe_junk(COALESCE(NEW.field_id,OLD.field_id));
    WHEN 'players' THEN
      PERFORM probe_hull(id) FROM ships WHERE owner_id=NEW.id;
      IF NEW.display_name IS DISTINCT FROM OLD.display_name OR NEW.politics IS DISTINCT FROM OLD.politics THEN
        PERFORM probe_world(id) FROM bodies WHERE owner_id=NEW.id;
        PERFORM probe_junk(field_id) FROM junk_contributors WHERE player_id=NEW.id;
      END IF;
    WHEN 'hostilities' THEN
      PERFORM probe_world(id) FROM bodies WHERE owner_id IN
          (COALESCE(NEW.player_a,OLD.player_a),COALESCE(NEW.player_b,OLD.player_b));
    WHEN 'npcs' THEN
      IF OLD.bound_host_type='planet' OR NEW.bound_host_type='planet' THEN
        PERFORM probe_world(id) FROM bodies WHERE id IN (NEW.bound_host_id,OLD.bound_host_id);
      END IF;
    WHEN 'combat_operations' THEN PERFORM probe_hull(COALESCE(NEW.actor_id,OLD.actor_id));
    ELSE
      PERFORM probe_world(id) FROM bodies WHERE id IN (NEW.body_id,OLD.body_id);
      IF TG_TABLE_NAME='ground_units' THEN
        PERFORM probe_hull(id) FROM ships WHERE id IN (NEW.ship_id,OLD.ship_id);
      END IF;
  END CASE;
  RETURN NULL;
END $$;

CREATE TRIGGER probe_ship AFTER INSERT OR DELETE OR UPDATE OF
  status,x,y,owner_id,hull_category,hull_size,probe_level,name,issued_name,follow_ship_id,docked_body_id,
  origin_x,origin_y,dest_x,dest_y,departed_at,arrives_at,flight_leg,accessories,harvesting_star_id,
  harvest_rig,cargo,item_cargo,upgrades,engine_type,hull_hp,hull_as_of,hull_wear_hp_per_day,
  hull_kinetic_hp_per_day,nox_work,shield_radio,freight_ship_id ON ships
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_body AFTER INSERT OR DELETE OR UPDATE OF
  name,x,y,body_type,owner_id,climate,quality,size,is_starter,config,tiles,population,demo_counters,
  service_rates,star_class,star_fuel_type,r_nova,star_fuel_stock,star_fuel_initial,
  star_flare_fraction,star_fuel_as_of,star_fuel_rate_u_per_day ON bodies
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_building AFTER INSERT OR DELETE OR UPDATE OF body_id,level,key,status,tile_index,config
  ON buildings FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_deposit AFTER INSERT OR DELETE OR UPDATE ON deposits
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_unit AFTER INSERT OR DELETE OR UPDATE OF body_id,ship_id,status,powered,unit_key,level
  ON ground_units FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_character AFTER INSERT OR DELETE OR UPDATE OF bound_host_type,bound_host_id,role
  ON npcs FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_player AFTER UPDATE OF display_name,shield_voided_at,politics,created_at ON players
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_share AFTER INSERT OR DELETE OR UPDATE ON planet_shares
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_permits AFTER INSERT OR DELETE OR UPDATE ON planet_permits
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_war AFTER INSERT OR DELETE ON hostilities
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_operation AFTER INSERT OR DELETE ON combat_operations
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_link AFTER INSERT OR DELETE OR UPDATE OF
  a_body_id,b_body_id,status,toll_resource,toll_amount,restricted,completes_at ON stargates
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_link_rights AFTER INSERT OR DELETE ON gate_permits
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_field AFTER INSERT OR DELETE OR UPDATE ON junk_fields
  FOR EACH ROW EXECUTE FUNCTION probe_change();
CREATE TRIGGER probe_dump AFTER INSERT OR DELETE ON junk_contributors
  FOR EACH ROW EXECUTE FUNCTION probe_change();

-- A reset has no row triggers. Remove the corresponding geometry as well.
CREATE FUNCTION probe_reset() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM probe_tracks WHERE family=TG_ARGV[0];
  RETURN NULL;
END $$;
CREATE TRIGGER probe_reset AFTER TRUNCATE ON ships FOR EACH STATEMENT EXECUTE FUNCTION probe_reset('hull');
CREATE TRIGGER probe_reset AFTER TRUNCATE ON bodies FOR EACH STATEMENT EXECUTE FUNCTION probe_reset('body');
CREATE TRIGGER probe_reset AFTER TRUNCATE ON stargates FOR EACH STATEMENT EXECUTE FUNCTION probe_reset('gate');
CREATE TRIGGER probe_reset AFTER TRUNCATE ON junk_fields FOR EACH STATEMENT EXECUTE FUNCTION probe_reset('junk');

DO $$
BEGIN
  PERFORM probe_world(id) FROM bodies;
  PERFORM probe_hull(id) FROM ships;
  PERFORM probe_gate(id) FROM stargates;
  PERFORM probe_junk(id) FROM junk_fields;
END $$;

-- Rollback after stopping writers: restore the pre-migration backup.
