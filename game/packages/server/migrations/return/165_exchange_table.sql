-- @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165
-- Stop writers and back up first. Exchanged goods stay with their new owner.
-- Each message of an exchange keeps its plain text.
SELECT pg_advisory_xact_lock(727002);
DROP INDEX messages_exchange;
ALTER TABLE messages DROP COLUMN exchange;
DROP TABLE meeting_tables;
DELETE FROM schema_migrations WHERE name = '165_exchange_table.sql';
