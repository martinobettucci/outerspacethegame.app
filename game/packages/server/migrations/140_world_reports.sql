-- @spec docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §140
-- A report about a world without any fight has its own kind. The stopped works
-- and the removed probe pads were filed with the garrison.
ALTER TABLE combat_reports DROP CONSTRAINT IF EXISTS combat_reports_kind_check;
ALTER TABLE combat_reports ADD CONSTRAINT combat_reports_kind_check CHECK (kind IN
  ('contact','round','lost','escape','victory','board','occupy','ground','world','cancel','hazard'));
UPDATE combat_reports SET kind = 'world'
 WHERE kind = 'ground' AND (title LIKE '% · works stopped' OR title LIKE '% · one probe pad per planet');
-- Rollback: UPDATE combat_reports SET kind = 'ground' WHERE kind = 'world'; then
-- restore the former constraint without 'world'.
