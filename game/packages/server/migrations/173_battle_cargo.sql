-- @spec docs/BACKLOG.md#O4-27 | docs/SCHEMA.md §173 | docs/DAT.md §14.224 | docs/COMBAT.md §32
-- The same cell, epoch and row lock as the fragments. Existing debris
-- yields no goods. The probe of §169 still reads amount_t alone.
SELECT pg_advisory_xact_lock(727002);
ALTER TABLE junk_fields ADD COLUMN floating jsonb NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(floating) = 'object');
