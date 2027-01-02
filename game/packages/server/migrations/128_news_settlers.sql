-- @spec docs/BACKLOG.md#O1-69 | docs/SCHEMA.md §128 | docs/BROADCAST.md §7.1 | docs/DAT.md §14.109
-- The headcount of the settlers who landed, by people, written with the
-- founding report. Older reports keep NULL: their peoples are not guessed.
-- Rollback, with the former server stopped: drop the constraint and the column.
ALTER TABLE news_events ADD COLUMN settlers jsonb;
ALTER TABLE news_events ADD CONSTRAINT news_settlers_subject
  CHECK (settlers IS NULL OR (kind='settled' AND jsonb_typeof(settlers)='object'));
