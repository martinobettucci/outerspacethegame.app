-- @spec docs/BACKLOG.md#O4 | docs/SCHEMA.md §061 | docs/COMBAT.md §2–§6 | docs/DESIGN_GUIDE.md §9–§10
-- Active engagements and pending holds are separate from immutable player
-- reports. Restore the pre-rollout backup and matching binaries to revert.
ALTER TABLE buildings ADD COLUMN combat_hp double precision CHECK (combat_hp > 0);
ALTER TABLE ships
  ADD COLUMN combat_posture text NOT NULL DEFAULT 'respond'
    CHECK (combat_posture IN ('hold','respond','escort','unknown','all')),
  ADD COLUMN combat_priority text NOT NULL DEFAULT 'focus'
    CHECK (combat_priority IN ('focus','weakest','strongest')),
  ADD COLUMN combat_retaliate boolean NOT NULL DEFAULT true,
  ADD COLUMN combat_evade boolean NOT NULL DEFAULT true;
CREATE INDEX ships_patrol_grid ON ships (floor(x / 64), floor(y / 64))
  WHERE hull_category = 'combat' AND combat_posture IN ('unknown','all');
CREATE INDEX ships_contact_grid ON ships (floor(x / 64), floor(y / 64))
  WHERE owner_id IS NOT NULL AND hull_category <> 'personal' AND status <> 'warehoused';

CREATE TABLE combat_engagements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_id uuid REFERENCES bodies(id) ON DELETE CASCADE,
  initiator_id uuid NOT NULL REFERENCES players(id),
  defender_id uuid NOT NULL REFERENCES players(id),
  mode text NOT NULL CHECK (mode IN ('duel','raid','screen')),
  focus_building_id uuid,
  round_no integer NOT NULL DEFAULT 0 CHECK (round_no >= 0),
  started_at timestamptz NOT NULL,
  next_at timestamptz NOT NULL,
  CHECK (initiator_id <> defender_id),
  CHECK (mode = 'duel' OR body_id IS NOT NULL)
);
CREATE INDEX combat_active_body ON combat_engagements(body_id)
  WHERE body_id IS NOT NULL;

CREATE TABLE combat_participants (
  ship_id uuid PRIMARY KEY REFERENCES ships(id) ON DELETE CASCADE,
  engagement_id uuid NOT NULL REFERENCES combat_engagements(id) ON DELETE CASCADE,
  side text NOT NULL CHECK (side IN ('attack','defense')),
  joined_round integer NOT NULL CHECK (joined_round >= 0),
  focus_ship_id uuid,
  retreat boolean NOT NULL DEFAULT false
);
CREATE INDEX combat_participants_group ON combat_participants(engagement_id);

CREATE TABLE combat_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('board','occupy')),
  actor_id uuid NOT NULL UNIQUE REFERENCES ships(id) ON DELETE CASCADE,
  target_id uuid UNIQUE REFERENCES ships(id) ON DELETE CASCADE,
  body_id uuid UNIQUE REFERENCES bodies(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES players(id),
  defender_id uuid NOT NULL REFERENCES players(id),
  started_at timestamptz NOT NULL,
  due_at timestamptz NOT NULL,
  interrupted boolean NOT NULL DEFAULT false,
  CHECK (defender_id <> owner_id),
  CHECK ((kind = 'board' AND target_id IS NOT NULL AND body_id IS NULL)
      OR (kind = 'occupy' AND body_id IS NOT NULL AND target_id IS NULL))
);

-- A boarding hold is continuous. Leaving and coming back between the two
-- API reads cannot satisfy it. Re-crewing and refueling are checked at
-- their own edges too, so burning the fuel later cannot erase a rescue.
CREATE FUNCTION combat_break_hold() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id OR
     (OLD.x, OLD.y) IS DISTINCT FROM (NEW.x, NEW.y) OR
     (OLD.status IS DISTINCT FROM NEW.status
       AND NEW.status IN ('transit','warehoused','derelict','colonizing','docked')) THEN
    UPDATE combat_operations SET interrupted = true
     WHERE target_id = NEW.id OR actor_id = NEW.id;
  ELSIF OLD.fuel IS DISTINCT FROM NEW.fuel AND
        EXISTS (SELECT FROM combat_operations WHERE target_id = NEW.id) AND
        EXISTS (SELECT FROM jsonb_each_text(NEW.fuel) f WHERE f.value::float8 > 0) AND
        (NEW.hull_category = 'combat' OR
          EXISTS (SELECT FROM npcs WHERE bound_host_type = 'ship' AND bound_host_id = NEW.id)) THEN
    UPDATE combat_operations SET interrupted = true WHERE target_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER combat_break_hold AFTER UPDATE OF owner_id, status, x, y, fuel ON ships
  FOR EACH ROW EXECUTE FUNCTION combat_break_hold();

CREATE FUNCTION combat_reset_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.combat_posture := 'respond';
  NEW.combat_priority := 'focus';
  NEW.combat_retaliate := true;
  NEW.combat_evade := true;
  DELETE FROM combat_participants WHERE ship_id = NEW.id;
  RETURN NEW;
END $$;
CREATE TRIGGER combat_reset_orders BEFORE UPDATE OF owner_id ON ships
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION combat_reset_orders();

CREATE TABLE combat_reports (
  id bigserial PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  incident_id uuid NOT NULL,
  event_at timestamptz NOT NULL,
  kind text NOT NULL CHECK (kind IN
    ('contact','round','lost','escape','victory','board','occupy','ground','cancel','hazard')),
  title text NOT NULL,
  detail text NOT NULL,
  round_no integer,
  hits jsonb NOT NULL DEFAULT '[]'
);
CREATE INDEX combat_reports_player ON combat_reports(player_id, event_at DESC, id DESC);
