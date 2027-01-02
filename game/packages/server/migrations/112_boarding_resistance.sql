-- @spec docs/BACKLOG.md#O4-18 | docs/COMBAT.md §5 | docs/DESIGN_GUIDE.md §10.3 | docs/SCHEMA.md §§061/112 | docs/MANUAL_PLAN.md §6
-- Fuel alone does not defend a hull. 061 broke a boarding hold as soon as a
-- combat hull took fuel, even with nobody aboard. The hold now breaks when
-- the target can resist again: usable fuel and at least one person aboard.
-- This is the same test as canBoardTarget in @atg/shared.
-- Roll back by restoring combat_break_hold from 061, then dropping
-- combat_crew_hold and both functions below. No stored row changes.
CREATE FUNCTION combat_can_resist(hull uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT FROM ships s
     WHERE s.id = hull
       AND EXISTS (SELECT FROM jsonb_each_text(s.fuel) f
                    WHERE (s.engine_type IS NULL OR f.key = s.engine_type) AND f.value::float8 > 0)
       AND EXISTS (SELECT FROM npcs n WHERE n.bound_host_type = 'ship' AND n.bound_host_id = s.id))
$$;

CREATE OR REPLACE FUNCTION combat_break_hold() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id OR
     (OLD.x, OLD.y) IS DISTINCT FROM (NEW.x, NEW.y) OR
     (OLD.status IS DISTINCT FROM NEW.status
       AND NEW.status IN ('transit','warehoused','derelict','colonizing','docked')) THEN
    UPDATE combat_operations SET interrupted = true
     WHERE target_id = NEW.id OR actor_id = NEW.id;
  ELSIF OLD.fuel IS DISTINCT FROM NEW.fuel AND
        EXISTS (SELECT FROM combat_operations WHERE target_id = NEW.id) AND
        combat_can_resist(NEW.id) THEN
    UPDATE combat_operations SET interrupted = true WHERE target_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;

-- The order of the rescue does not matter. Fuel first and crew second ends
-- the hold too, even when that person leaves again before the deadline.
CREATE FUNCTION combat_crew_hold() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT FROM combat_operations WHERE target_id = NEW.bound_host_id) AND
     combat_can_resist(NEW.bound_host_id) THEN
    UPDATE combat_operations SET interrupted = true WHERE target_id = NEW.bound_host_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER combat_crew_hold AFTER INSERT OR UPDATE OF bound_host_type, bound_host_id ON npcs
  FOR EACH ROW WHEN (NEW.bound_host_type = 'ship' AND NEW.bound_host_id IS NOT NULL)
  EXECUTE FUNCTION combat_crew_hold();
