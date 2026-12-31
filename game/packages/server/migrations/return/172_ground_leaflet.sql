-- @spec docs/BACKLOG.md#O4-24 | docs/SCHEMA.md §172 | docs/DAT.md §14.222
-- Stop writers and run in a transaction. No open operation can regain
-- a landing or lose its still binding decision. Keep awards and exits.
SELECT pg_advisory_xact_lock(727002);
LOCK TABLE ground_operations IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS (SELECT FROM ground_operations WHERE leaflet_phase IS NOT NULL AND ended_at IS NULL)
  THEN RAISE EXCEPTION 'Finish the ground assaults that sent an offer first'; END IF;
END $$;
DROP INDEX ground_leaflet_site;
ALTER TABLE ground_operations DROP CONSTRAINT ground_leaflet,
  DROP COLUMN leaflet_closed_at, DROP COLUMN leaflet_due_at,
  DROP COLUMN leaflet_sent_at, DROP COLUMN leaflet_envoy, DROP COLUMN leaflet_phase;
DELETE FROM schema_migrations WHERE name = '172_ground_leaflet.sql';
