-- @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173
-- The migration driver settles the former stock and vein rates with the game
-- clock in this transaction. Keep the owner index with the rates it reports.
-- Rollback after use requires the matching backup and code (SCHEMA §156).
SELECT pg_advisory_xact_lock(727002);
ALTER TABLE bodies ADD COLUMN uncrewed_industries text[] NOT NULL DEFAULT '{}';
