-- @spec docs/BACKLOG.md#O4-26 | docs/DAT.md §14.193 | docs/SCHEMA.md §169
-- Run in a transaction with writers stopped, then start the former version.
-- Give the present game instant and the speed of the clock first:
--   SELECT set_config('atg.return_ms','<game time in ms>',true), set_config('atg.return_scale','<TIME_SCALE>',true);
-- Fields keep the mass of that instant and thin at the former rate from there.
-- The names of former authors do not come back. The debris wear since the last
-- settlement of a hull, under 0.15 HP a day, is forgiven.
DO $$
BEGIN
  IF COALESCE(current_setting('atg.return_ms',true),'')='' OR COALESCE(current_setting('atg.return_scale',true),'')='' THEN
    RAISE EXCEPTION '169: set atg.return_ms and atg.return_scale first';
  END IF;
  PERFORM set_config('atg.probe_ms',current_setting('atg.return_ms'),true);
END $$;

ALTER TABLE ships ADD COLUMN dump_day text, ADD COLUMN dump_count integer NOT NULL DEFAULT 0;
ALTER TABLE junk_fields ADD COLUMN created_by uuid REFERENCES players(id);
CREATE TABLE junk_contributors (
  field_id uuid NOT NULL REFERENCES junk_fields(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id),
  PRIMARY KEY (field_id, player_id)
);

CREATE OR REPLACE FUNCTION probe_junk(obj uuid) RETURNS void LANGUAGE plpgsql AS $$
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
CREATE TRIGGER probe_dump AFTER INSERT OR DELETE ON junk_contributors
  FOR EACH ROW EXECUTE FUNCTION probe_change();

UPDATE junk_fields SET
  amount_t=amount_t*power(0.985::float8,greatest(0,(current_setting('atg.return_ms')::float8
    -extract(epoch FROM as_of)::float8*1000)*current_setting('atg.return_scale')::float8/86400000)),
  as_of=greatest(as_of,to_timestamp(current_setting('atg.return_ms')::float8/1000));
UPDATE ships SET hull_wear_hp_per_day=least(0,hull_wear_hp_per_day+least(hull_kinetic_hp_per_day,0.15)),
  hull_kinetic_hp_per_day=0 WHERE hull_kinetic_hp_per_day>0;
DELETE FROM events WHERE processed_at IS NULL AND kind='debris_loss';
-- The former worker then settles each cell, ships on the ground included.
INSERT INTO events(kind,due_at,payload)
  SELECT 'hazard_rebase',as_of,jsonb_build_object('x',x,'y',y) FROM junk_fields;
DELETE FROM schema_migrations WHERE name='169_lasting_debris.sql';
