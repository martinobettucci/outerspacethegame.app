-- @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93
-- Stop orders first. Retire visits and the wall calendar only.
SELECT pg_advisory_xact_lock(727002);
DROP TRIGGER rescue_arrival ON bodies;
DROP FUNCTION close_rescue_visit();
ALTER TABLE bodies DROP COLUMN rescue_visit, DROP COLUMN rescue_loss;
ALTER TABLE players DROP COLUMN rescue_body_id, DROP COLUMN rescue_at;
DELETE FROM schema_migrations WHERE name = '174_people_rescue.sql';
