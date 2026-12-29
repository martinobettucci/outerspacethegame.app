-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 | docs/SCHEMA.md §166
-- Stop writers first. Return in return/166_meeting_attack.sql.
SELECT pg_advisory_xact_lock(727002);

ALTER TABLE meeting_history DROP CONSTRAINT meeting_history_kind_check;
ALTER TABLE meeting_history ADD CONSTRAINT meeting_history_kind_check
  CHECK (kind IN ('propose','counter','accept','decline','withdraw','return','expire','end','attack'));

-- The incident of the battle, kept after the battle itself is gone.
-- Only the two captains of the meeting and of the channel read these rows.
ALTER TABLE meetings ADD COLUMN battle uuid;
ALTER TABLE messages ADD COLUMN battle uuid;

-- A docked ship stands outside the shield of its account until it leaves
-- the point. Ships docked before this migration were never warned of it.
ALTER TABLE ships ADD COLUMN berth_exposed boolean NOT NULL DEFAULT false;
CREATE FUNCTION leave_berth() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.berth_exposed := false;
  RETURN NEW;
END $$;
CREATE TRIGGER leave_berth BEFORE UPDATE OF status,x,y,owner_id,follow_ship_id ON ships FOR EACH ROW
  WHEN (OLD.berth_exposed AND (NEW.status NOT IN ('idle','stranded') OR NEW.follow_ship_id IS NOT NULL
    OR (NEW.x,NEW.y,NEW.owner_id) IS DISTINCT FROM (OLD.x,OLD.y,OLD.owner_id)))
  EXECUTE FUNCTION leave_berth();

-- A probe reads the same protection as the chart.
CREATE OR REPLACE FUNCTION probe_hull(obj uuid, ms float8 DEFAULT probe_ms()) RETURNS void LANGUAGE plpgsql AS $$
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
    'shield',CASE WHEN NOT s.berth_exposed THEN (SELECT jsonb_build_object('createdMs',floor(extract(epoch FROM p.created_at)*1000),
            'voided',p.shield_voided_at IS NOT NULL,'primary',jsonb_build_object('x',b.x,'y',b.y))
          FROM players p JOIN bodies b ON b.starter_owner_id=p.id AND b.starter_primary WHERE p.id=s.owner_id) END,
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
DROP TRIGGER probe_ship ON ships;
CREATE TRIGGER probe_ship AFTER INSERT OR DELETE OR UPDATE OF
  status,x,y,owner_id,hull_category,hull_size,probe_level,name,issued_name,follow_ship_id,docked_body_id,
  origin_x,origin_y,dest_x,dest_y,departed_at,arrives_at,flight_leg,accessories,harvesting_star_id,
  harvest_rig,cargo,item_cargo,upgrades,engine_type,hull_hp,hull_as_of,hull_wear_hp_per_day,
  hull_kinetic_hp_per_day,nox_work,shield_radio,freight_ship_id,berth_exposed ON ships
  FOR EACH ROW EXECUTE FUNCTION probe_change();
