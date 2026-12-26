-- @spec docs/BACKLOG.md#O2-50 | docs/SCHEMA.md §135 | docs/DAT.md §14.139
-- A sleeping probe belongs to exactly one hull. Its build receipt stays in
-- probe_builds. Never transfer an unseen load to another captain.
ALTER TABLE ships ADD COLUMN cradled_probes jsonb NOT NULL DEFAULT '[]'
  CHECK (jsonb_typeof(cradled_probes) = 'array' AND jsonb_array_length(cradled_probes) <= 2);

CREATE FUNCTION clear_probe_cradle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.status = 'derelict'
      OR (COALESCE(OLD.accessories ? 'probe_cradle', false)
          AND NOT COALESCE(NEW.accessories ? 'probe_cradle', false))
      OR (COALESCE(OLD.accessories ? 'probe_cradle_enhanced', false)
          AND NOT COALESCE(NEW.accessories ? 'probe_cradle_enhanced', false)) THEN
    NEW.cradled_probes := '[]';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER clear_probe_cradle BEFORE UPDATE OF owner_id, status, accessories ON ships
  FOR EACH ROW WHEN (OLD.cradled_probes <> '[]'::jsonb) EXECUTE FUNCTION clear_probe_cradle();

-- Rollback after emptying every cradle and stopping writers (otherwise restore backup):
-- DROP TRIGGER clear_probe_cradle ON ships;
-- DROP FUNCTION clear_probe_cradle();
-- ALTER TABLE ships DROP COLUMN cradled_probes;
