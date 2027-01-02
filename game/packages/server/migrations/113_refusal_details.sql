-- @spec docs/BACKLOG.md#O1-51 | docs/FLEET_INSTRUCTIONS.md §4 | docs/SCHEMA.md §113 | docs/DAT.md §14.76
-- A suspended programme keeps the name and arguments of its refusal, so that
-- the bridge can write the reason in either language. `blocked` keeps the
-- English sentence. Rows suspended before this migration have no detail.
ALTER TABLE ship_programmes ADD COLUMN blocked_detail jsonb
  CHECK (blocked_detail IS NULL OR (blocked IS NOT NULL AND jsonb_typeof(blocked_detail) = 'object'
         AND jsonb_typeof(blocked_detail->'key') IS NOT DISTINCT FROM 'string'));
