-- @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/DAT.md §14.193 | docs/SCHEMA.md §169
-- Debris comes from battles alone, so a field has no author and a hull has no
-- daily count. In the same transaction the game migrator then settles every
-- field and every worn hull under the former rates (db/lastingDebris.ts).
-- Keep the calendar before the timeline in the normal lock order.
SELECT pg_advisory_xact_lock(727091);
SELECT pg_advisory_xact_lock(727002);

CREATE OR REPLACE FUNCTION probe_junk(obj uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE j junk_fields;
BEGIN
  SELECT * INTO j FROM junk_fields WHERE id=obj;
  IF NOT FOUND THEN
    PERFORM probe_track('junk',obj,0,NULL,false,NULL,NULL);
    RETURN;
  END IF;
  PERFORM probe_track('junk',obj,0,NULL,false,jsonb_build_object('x',j.x,'y',j.y),
    jsonb_build_object('amount',j.amount_t,'asOfMs',floor(extract(epoch FROM j.as_of)*1000)));
END $$;

CREATE OR REPLACE FUNCTION probe_change() RETURNS trigger LANGUAGE plpgsql AS $$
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
    WHEN 'players' THEN
      PERFORM probe_hull(id) FROM ships WHERE owner_id=NEW.id;
      IF NEW.display_name IS DISTINCT FROM OLD.display_name OR NEW.politics IS DISTINCT FROM OLD.politics THEN
        PERFORM probe_world(id) FROM bodies WHERE owner_id=NEW.id;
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

DROP TRIGGER probe_dump ON junk_contributors;
DROP TABLE junk_contributors;
ALTER TABLE junk_fields DROP COLUMN created_by;
ALTER TABLE ships DROP COLUMN dump_day, DROP COLUMN dump_count;
UPDATE probe_journal SET picture=picture-'dumpers' WHERE family='junk' AND picture ? 'dumpers';
-- Rollback: migrations/return/169_lasting_debris.sql.
