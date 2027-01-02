-- @spec docs/BACKLOG.md#O2-38 | docs/SCHEMA.md §116 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §6/§12 | docs/COMBAT.md §5 | docs/BALANCE_LOG.md Round 35 | docs/DAT.md §14.90
-- A crew draws what its people need. `survival` gains the reserves cultured,
-- cells and silicon. `survival_watch` names the people drawing on them, times
-- the saving of the water purifier, and is null when nobody draws. It replaces
-- the single rate of 014, which could not describe three diets.
--
-- One ration is now that of a resident, 0.001 T of food and of water a day.
-- The former crew ration was ten times that, oxygen being equal already. Food
-- and water aboard are divided by ten: every reserve lasts as many days as
-- before. These reserves only feed a crew: nothing took them back out, apart
-- from the landing that founds a world, which keeps the same number of days.
--
-- Nobody is stranded. Each crewed hull is then raised to 200 game days of what
-- its own people need. A clock that was running keeps the days it had left on
-- top of them, because the elapsed part is not known here. Paid flights,
-- orders and contracts are not touched.
--
-- Reverse, with matching services and before new departures:
--   ALTER TABLE ships ADD COLUMN survival_rate_t_per_day double precision NOT NULL DEFAULT 0;
--   UPDATE ships SET survival_rate_t_per_day = -0.01 * ((survival_watch->>'human')::float8
--     + (survival_watch->>'forged')::float8 + (survival_watch->>'vess')::float8)
--     WHERE survival_watch IS NOT NULL;
--   UPDATE ships SET survival = (survival - 'cultured' - 'cells' - 'silicon') || jsonb_build_object(
--     'food', 10 * greatest(coalesce((survival->>'food')::float8, 0), coalesce((survival->>'cultured')::float8, 0)),
--     'water', 10 * coalesce((survival->>'water')::float8, 0)) WHERE survival ? 'water';
--   ALTER TABLE ships DROP COLUMN survival_watch;
--   DELETE FROM events WHERE processed_at IS NULL AND kind = 'crew_watch';
--   then restore combat_can_resist, combat_break_hold and its trigger from 061 and 112, and
--   multiply the food and water rules of auto_trade by ten. The allowance stays aboard. A Forged
--   crew that held no food would starve under the former rule: give it food before restarting.
ALTER TABLE ships ADD COLUMN survival_watch jsonb
  CHECK (survival_watch IS NULL OR (jsonb_typeof(survival_watch->'human') IS NOT DISTINCT FROM 'number'
    AND jsonb_typeof(survival_watch->'forged') IS NOT DISTINCT FROM 'number'
    AND jsonb_typeof(survival_watch->'vess') IS NOT DISTINCT FROM 'number'));

WITH crew AS (
  SELECT s.id,
         count(*) FILTER (WHERE n.people = 'human')::float8 AS h,
         count(*) FILTER (WHERE n.people = 'forged')::float8 AS f,
         count(*) FILTER (WHERE n.people = 'vess')::float8 AS v,
         -s.survival_rate_t_per_day AS rate,
         least((s.survival->>'food')::float8, (s.survival->>'water')::float8,
               (s.survival->>'oxygen')::float8 / 0.06) AS limiting
    FROM ships s JOIN npcs n ON n.bound_host_type = 'ship' AND n.bound_host_id = s.id
   GROUP BY s.id
), pack AS (
  SELECT id, h, f, v, rate,
         200 + CASE WHEN rate > 0 THEN greatest(0, coalesce(limiting, 0)) / rate ELSE 0 END AS days,
         -- The former rate already carried the purifier: 0.01 per head, times its saving.
         CASE WHEN rate > 0 THEN rate / (0.01 * (h + f + v)) END AS saving
    FROM crew
)
UPDATE ships s SET
  survival = s.survival || jsonb_build_object(
    'food', greatest(coalesce((s.survival->>'food')::float8, 0) / 10, p.days * p.h * 0.001),
    'cultured', p.days * p.v * 0.0008,
    'water', greatest(coalesce((s.survival->>'water')::float8, 0) / 10,
                      p.days * (p.h * 0.001 + p.f * 0.0003 + p.v * 0.0008)),
    'cells', p.days * p.f * 0.00025,
    'silicon', 0
  ) || CASE WHEN s.survival->>'oxygen' IS NULL THEN '{}'::jsonb ELSE jsonb_build_object(
    'oxygen', greatest((s.survival->>'oxygen')::float8, p.days * (p.h * 0.0006 + p.v * 0.0003))) END,
  survival_watch = CASE WHEN p.rate > 0 THEN jsonb_build_object(
    'human', p.h * p.saving, 'forged', p.f * p.saving, 'vess', p.v * p.saving) END
FROM pack p WHERE p.id = s.id;

-- Hulls without a crew: only the unit changes.
UPDATE ships s SET survival = s.survival || jsonb_build_object(
    'food', coalesce((s.survival->>'food')::float8, 0) / 10,
    'water', coalesce((s.survival->>'water')::float8, 0) / 10)
 WHERE s.survival ? 'water'
   AND NOT EXISTS (SELECT FROM npcs n WHERE n.bound_host_type = 'ship' AND n.bound_host_id = s.id);

-- Purchases armed in orbit fill the same reserves, so they change unit too.
UPDATE ships s SET auto_trade = (
  SELECT jsonb_agg(CASE WHEN r->>'resource' IN ('food_1', 'food_2', 'food_3', 'water')
      THEN r || jsonb_build_object('belowT', greatest(0.000001, (r->>'belowT')::numeric / 10),
                                   'buyT', greatest(0.000001, (r->>'buyT')::numeric / 10))
      ELSE r END ORDER BY n)
    FROM jsonb_array_elements(s.auto_trade) WITH ORDINALITY AS rules(r, n))
 WHERE jsonb_typeof(s.auto_trade) = 'array' AND jsonb_array_length(s.auto_trade) > 0;

-- The old deadlines are wrong. The worker reads each crew again at its first
-- pass and writes the alarm, the standby and the deadline of its own reserve.
DELETE FROM events WHERE processed_at IS NULL AND kind IN ('survival_low', 'survival_out');
INSERT INTO events (due_at, kind, payload)
  SELECT now(), 'crew_watch', jsonb_build_object('shipId', s.id) FROM ships s
   WHERE s.survival_watch IS NOT NULL OR (s.status = 'hovering' AND EXISTS (
     SELECT FROM npcs n WHERE n.bound_host_type = 'ship' AND n.bound_host_id = s.id));

ALTER TABLE ships DROP COLUMN survival_rate_t_per_day;

-- A Forged on standby resists no boarding, and does again once supplied. Same
-- test as canBoardTarget, which counts the active crew.
CREATE OR REPLACE FUNCTION combat_can_resist(hull uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT FROM ships s
     WHERE s.id = hull
       AND EXISTS (SELECT FROM jsonb_each_text(s.fuel) f
                    WHERE (s.engine_type IS NULL OR f.key = s.engine_type) AND f.value::float8 > 0)
       AND EXISTS (SELECT FROM npcs n WHERE n.bound_host_type = 'ship' AND n.bound_host_id = s.id
                    AND (n.people <> 'forged' OR s.survival_watch IS NULL
                         OR ((s.survival->>'cells')::float8 > 0 AND (s.survival->>'water')::float8 > 0))))
$$;
CREATE OR REPLACE FUNCTION combat_break_hold() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id OR
     (OLD.x, OLD.y) IS DISTINCT FROM (NEW.x, NEW.y) OR
     (OLD.status IS DISTINCT FROM NEW.status
       AND NEW.status IN ('transit','warehoused','derelict','colonizing','docked')) THEN
    UPDATE combat_operations SET interrupted = true
     WHERE target_id = NEW.id OR actor_id = NEW.id;
  ELSIF (OLD.fuel IS DISTINCT FROM NEW.fuel OR OLD.survival IS DISTINCT FROM NEW.survival) AND
        EXISTS (SELECT FROM combat_operations WHERE target_id = NEW.id) AND
        combat_can_resist(NEW.id) THEN
    UPDATE combat_operations SET interrupted = true WHERE target_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER combat_break_hold ON ships;
CREATE TRIGGER combat_break_hold AFTER UPDATE OF owner_id, status, x, y, fuel, survival ON ships
  FOR EACH ROW EXECUTE FUNCTION combat_break_hold();
