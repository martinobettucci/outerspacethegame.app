-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175
-- Run in a transaction with writers stopped. No assignment is recreated.
SELECT pg_advisory_xact_lock(727091);
SELECT pg_advisory_xact_lock(727002);
ALTER TABLE buildings DROP CONSTRAINT buildings_autonomous_mine;
DELETE FROM schema_migrations WHERE name='175_autonomous_mine.sql';
