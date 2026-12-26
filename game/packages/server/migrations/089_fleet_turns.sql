-- @spec docs/BACKLOG.md#O4-3 | docs/BACKLOG.md#O4-4 | docs/COMBAT.md §§12–13 | docs/SCHEMA.md §089 | docs/DAT.md §§14.34–14.35 | docs/DESIGN_SYSTEM_APP.md §§14.58–14.59 | docs/MANUAL_PLAN.md §§10.35–10.36
CREATE TYPE fleet_maneuver AS ENUM (
  'battery', 'interpose', 'escort', 'evade', 'spread', 'drive',
  'guns', 'sensors', 'breach', 'patch', 'pierce', 'transports'
);
ALTER TABLE ships ADD COLUMN combat_tactic fleet_maneuver NOT NULL DEFAULT 'battery';
ALTER TABLE combat_participants
  ADD COLUMN fired_round integer CHECK (fired_round > joined_round),
  ADD COLUMN stalled_round integer CHECK (stalled_round > joined_round),
  ADD COLUMN guns_hit boolean NOT NULL DEFAULT false,
  ADD COLUMN sensors_hit boolean NOT NULL DEFAULT false,
  ADD COLUMN intent_round integer CHECK (intent_round > joined_round),
  ADD COLUMN intent_tactic fleet_maneuver,
  ADD COLUMN intent_target uuid,
  ADD CONSTRAINT combat_intent_complete CHECK (
    (intent_round IS NOT NULL AND intent_tactic IS NOT NULL)
    OR (intent_round IS NULL AND intent_tactic IS NULL AND intent_target IS NULL)
  );

-- Keep combat_reset_orders in place. A previous captain's standing
-- maneuver, like their focus, cannot bind a new owner after a transfer.
CREATE FUNCTION combat_reset_maneuver() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.combat_tactic := 'battery';
  RETURN NEW;
END $$;
CREATE TRIGGER combat_reset_maneuver BEFORE UPDATE OF owner_id ON ships
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION combat_reset_maneuver();
