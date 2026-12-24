-- @spec docs/MASTER_PLAN.md §W9b | docs/SCHEMA.md §036
-- 036 : W9b — actifs de conversion (JOURNAL 2026-07-22). État par item
-- monté : { itemKey: { runPct, direction, batchLeftT, startedAtMs } }.
ALTER TABLE ships ADD COLUMN conversions jsonb NOT NULL DEFAULT '{}';
