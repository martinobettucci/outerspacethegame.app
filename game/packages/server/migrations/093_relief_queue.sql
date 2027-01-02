-- @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40
ALTER TABLE combat_participants
  ADD COLUMN entry_cohort integer NOT NULL DEFAULT 0 CHECK (entry_cohort >= 0);
