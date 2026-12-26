-- @spec docs/BACKLOG.md#O4-7 | docs/BACKLOG.md#O4-8 | docs/COMBAT.md §18 | docs/SCHEMA.md §094 | docs/DAT.md §14.41 | docs/DESIGN_SYSTEM_APP.md §14.64 | docs/MANUAL_PLAN.md §10.41
ALTER TABLE fleet_expeditions
  ADD COLUMN joined_engagement_id uuid REFERENCES combat_engagements(id) ON DELETE SET NULL,
  ADD CONSTRAINT only_live_chase CHECK (
    joined_engagement_id IS NULL OR (kind='vengeance' AND outcome='engaged')
  );
CREATE INDEX live_hunt_battle ON fleet_expeditions(joined_engagement_id)
  WHERE joined_engagement_id IS NOT NULL;
