-- @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11
CREATE TABLE ship_programmes (
  ship_id uuid PRIMARY KEY REFERENCES ships(id) ON DELETE CASCADE,
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  strategy text NOT NULL CHECK (strategy IN ('shuttle','trade','patrol','escort','support')),
  signature jsonb NOT NULL CHECK (jsonb_typeof(signature)='object' AND signature ? 'kind'
      AND signature->>'kind' IS NOT DISTINCT FROM strategy),
  anchor timestamptz NOT NULL,
  period_days integer NOT NULL CHECK (period_days BETWEEN 1 AND 365),
  slot bigint NOT NULL DEFAULT -1 CHECK (slot >= -1),
  wake bigint NOT NULL DEFAULT 0 CHECK (wake >= 0),
  completed bigint NOT NULL DEFAULT 0 CHECK (completed >= 0),
  phase text NOT NULL CHECK (length(phase) BETWEEN 1 AND 48),
  progress jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(progress)='object'),
  due_at timestamptz,
  blocked text,
  last_action text,
  last_at timestamptz,
  CHECK ((blocked IS NULL) = (due_at IS NOT NULL)),
  CHECK (blocked IS NULL OR length(btrim(blocked)) BETWEEN 1 AND 500),
  CHECK (due_at IS NULL OR due_at >= anchor),
  CHECK ((last_action IS NULL) = (last_at IS NULL)),
  CHECK (last_at IS NULL OR last_at >= anchor)
);
CREATE INDEX ship_programmes_owner ON ship_programmes(player_id,ship_id);

-- A sale, a loss and a later recovery can occur before a delayed event
-- observes the vessel. Remove authority at the first change of custody.
CREATE FUNCTION revoke_ship_programme() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM ship_programmes WHERE ship_id = NEW.id;
  RETURN NULL;
END;
$$;
CREATE TRIGGER programme_custody
AFTER UPDATE OF owner_id, status ON ships
FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id
                   OR (NEW.status IN ('derelict','warehoused') AND OLD.status IS DISTINCT FROM NEW.status))
EXECUTE FUNCTION revoke_ship_programme();
