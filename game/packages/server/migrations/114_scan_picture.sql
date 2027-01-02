-- @spec docs/BACKLOG.md#O2-42 | docs/SCHEMA.md §114 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85
-- A deep scan keeps what the pulse saw, so that a later reading shows that day
-- and not the present. Scans made before this migration keep their date and
-- have no picture until the next pulse. Reverse:
-- ALTER TABLE player_body_intel DROP COLUMN picture;
ALTER TABLE player_body_intel ADD COLUMN picture jsonb
  CHECK (picture IS NULL OR jsonb_typeof(picture) = 'object');
