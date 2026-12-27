-- @spec docs/BACKLOG.md#O5-27 | docs/SCHEMA.md §138 | docs/DESIGN_GUIDE.md §4.2/§5.1 | docs/GAME_BOOK.md §6/§9/§12 | docs/DAT.md §14.90/§14.98
-- Every people eats every food, each at its own value, and the Vess no longer
-- need silicon to eat staple rations. A farm makes one food per level.
--
-- Reserves aboard. `survival` names each food: food_1, food_2, food_3 replace
-- `food` and `cultured`, and `silicon` leaves. The kind of what was in the two
-- former reserves was never written, so their tonnes become the fine food of the
-- peoples aboard, shared by what each of them eats in a day: 0.001 T for a human,
-- 0.0008 T for a Vess. Under the former rule a crew emptied the same two reserves
-- at that pace or faster, so no crew loses a day and no tonne is created. A crew
-- fed for one part by the world under it is counted whole.
--
-- A reserve is written with the date of its last change. The former diet is
-- played up to now (up to its end when a worker is late), so that the meals and
-- the silicon that are given back are those that are really left. The length of
-- a game day is read from the deadline that the crew already has.
--
-- The emergency silicon goes to the stock of the port when the hull is docked at
-- a world of its own captain, else to its hold, even above their limits. An
-- automatic purchase of silicon only filled that reserve: it is removed from the
-- hulls that have Vess aboard, instead of filling their hold.
--
-- One clock counts the hunger of both peoples of a world. When both ran, the
-- later deadline stays. Sleeping worlds and mobile worlds follow the same rule.
--
-- `buildings.lines` holds the foods of a farm that has been given a second one,
-- or whose line is stopped or refitted. NULL means one line at work on `recipe`,
-- as every farm of today. A farm that loses a level loses its last lines.
--
-- Reverse, with matching services, worker stopped:
--   DROP TRIGGER buildings_farm_level ON buildings; DROP FUNCTION trim_farm_lines();
--   ALTER TABLE buildings DROP COLUMN lines; DROP FUNCTION farm_lines_fit(text, integer, text, jsonb);
--   DELETE FROM events WHERE processed_at IS NULL AND kind = 'retool_complete' AND payload ? 'line';
--   DELETE FROM custody_paused WHERE kind = 'retool_complete' AND payload ? 'line';
--   UPDATE ships SET survival = (survival - 'food_1' - 'food_2' - 'food_3') || jsonb_build_object(
--     'food', coalesce((survival->>'food_1')::float8, 0) + coalesce((survival->>'food_2')::float8, 0),
--     'cultured', coalesce((survival->>'food_3')::float8, 0), 'silicon', 0) WHERE survival ? 'water';
--   DELETE FROM events WHERE processed_at IS NULL AND kind IN ('survival_low', 'survival_out') AND due_at > now();
--   INSERT INTO events (due_at, kind, payload)
--     SELECT now(), 'crew_watch', jsonb_build_object('shipId', s.id) FROM ships s
--      WHERE s.survival_watch IS NOT NULL OR (s.status = 'hovering' AND EXISTS (
--        SELECT FROM npcs n WHERE n.bound_host_type = 'ship' AND n.bound_host_id = s.id));
--   INSERT INTO events (due_at, kind, payload)
--     SELECT now(), 'stock_edge', jsonb_build_object('bodyId', b.id) FROM bodies b
--      WHERE b.owner_id IS NOT NULL AND b.body_type = 'planet' AND b.population > 0
--        AND NOT EXISTS (SELECT FROM sleeping_worlds w WHERE w.body_id = b.id);
-- The farms keep their first food. The silicon stays where it was put, and the
-- automatic purchases that were removed are not written again. Vess whose meals
-- are staple rations need silicon under the former rule: give it to them before
-- restarting.

ALTER TABLE buildings ADD COLUMN lines jsonb;
CREATE FUNCTION farm_lines_fit(building text, level integer, recipe text, lines jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN building = 'farm' AND jsonb_typeof(lines) = 'array' THEN coalesce(
    (SELECT count(*) BETWEEN 1 AND level AND count(DISTINCT l->>'recipe') = count(*)
        AND bool_and(l->>'recipe' IN ('food_1', 'food_2', 'food_3') AND jsonb_typeof(l->'on') = 'boolean')
       FROM jsonb_array_elements(lines) AS l) AND lines->0->>'recipe' = recipe, false) ELSE false END
$$;
ALTER TABLE buildings ADD CONSTRAINT buildings_farm_lines
  CHECK (lines IS NULL OR farm_lines_fit(key, level, recipe, lines));
CREATE FUNCTION trim_farm_lines() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.lines := (SELECT jsonb_agg(l ORDER BY n) FROM jsonb_array_elements(NEW.lines) WITH ORDINALITY AS x(l, n)
                 WHERE n <= greatest(1, NEW.level));
  RETURN NEW;
END $$;
CREATE TRIGGER buildings_farm_level BEFORE UPDATE OF level ON buildings
  FOR EACH ROW WHEN (NEW.level < OLD.level AND NEW.lines IS NOT NULL) EXECUTE FUNCTION trim_farm_lines();

-- The former diet of a crew, followed for `span` days or to its first loss.
CREATE FUNCTION pg_temp.former_reserve(store jsonb, watch jsonb, span float8) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  h float8 := (watch->>'human')::float8; f float8 := (watch->>'forged')::float8; v float8 := (watch->>'vess')::float8;
  air boolean := store->>'oxygen' IS NOT NULL;
  -- food, cultured, water, oxygen, cells, silicon
  s float8[] := ARRAY[coalesce((store->>'food')::float8, 0), coalesce((store->>'cultured')::float8, 0),
    coalesce((store->>'water')::float8, 0), coalesce((store->>'oxygen')::float8, 0),
    coalesce((store->>'cells')::float8, 0), coalesce((store->>'silicon')::float8, 0)];
  d float8[]; awake boolean; lost boolean; step float8; days float8 := 0;
BEGIN
  FOR i IN 1..6 LOOP IF s[i] <= 1e-12 THEN s[i] := 0; END IF; END LOOP;
  FOR turn IN 0..6 LOOP
    awake := f > 0 AND s[5] > 0 AND s[3] > 0;
    d := ARRAY[0, 0, CASE WHEN s[3] > 0 THEN h * 0.001 + v * 0.0008 + CASE WHEN awake THEN f * 0.0003 ELSE 0 END ELSE 0 END,
      CASE WHEN s[4] > 0 THEN h * 0.0006 + v * 0.0003 ELSE 0 END, CASE WHEN awake THEN f * 0.00025 ELSE 0 END, 0];
    lost := false;
    IF h > 0 THEN
      IF s[1] > 0 THEN d[1] := d[1] + h * 0.001;
      ELSIF s[2] > 0 THEN d[2] := d[2] + h * 0.001;
      ELSE lost := true; END IF;
    END IF;
    IF v > 0 THEN
      IF s[2] > 0 THEN d[2] := d[2] + v * 0.0008;
      ELSIF s[1] > 0 AND s[6] > 0 THEN d[1] := d[1] + v * 0.001; d[6] := v * 0.0001;
      ELSE lost := true; END IF;
    END IF;
    lost := lost OR (h + v > 0 AND (s[3] = 0 OR (air AND s[4] = 0)));
    EXIT WHEN lost OR days >= span;
    step := span - days;
    FOR i IN 1..6 LOOP IF d[i] > 0 THEN step := least(step, s[i] / d[i]); END IF; END LOOP;
    EXIT WHEN step = 'Infinity';
    FOR i IN 1..6 LOOP
      s[i] := s[i] - d[i] * step;
      IF s[i] <= 1e-12 THEN s[i] := 0; END IF;
    END LOOP;
    days := days + step;
  END LOOP;
  RETURN jsonb_build_object('food', s[1], 'cultured', s[2], 'water', s[3], 'cells', s[5], 'silicon', s[6],
    'days', days, 'lost', lost) || CASE WHEN air THEN jsonb_build_object('oxygen', s[4]) ELSE '{}'::jsonb END;
END $$;

CREATE TEMP TABLE former_crews ON COMMIT DROP AS
WITH crew AS (
  SELECT bound_host_id AS id, count(*) FILTER (WHERE people = 'human')::float8 AS h,
         count(*) FILTER (WHERE people = 'vess')::float8 AS v
    FROM npcs WHERE bound_host_type = 'ship' GROUP BY bound_host_id
), due AS (
  SELECT lower(payload->>'shipId') AS id, min(due_at) AS at FROM events
   WHERE processed_at IS NULL AND kind = 'survival_out' GROUP BY 1
), clocks AS (
  SELECT s.id, s.owner_id, s.docked_body_id, s.survival, s.survival_watch AS watch, s.survival_as_of AS since,
         coalesce(c.h, 0) AS h, coalesce(c.v, 0) AS v,
         -- Nobody draws, or nobody living does: the food has not moved.
         CASE WHEN s.survival_watch IS NOT NULL AND due.at > s.survival_as_of THEN least(now(), due.at) END AS upto,
         due.at AS due
    FROM ships s LEFT JOIN crew c ON c.id = s.id LEFT JOIN due ON due.id = s.id::text
   WHERE s.survival ?| '{food,cultured,silicon,water}'
), spent AS (
  SELECT k.*, CASE WHEN upto IS NULL THEN survival ELSE pg_temp.former_reserve(survival, watch,
      (pg_temp.former_reserve(survival, watch, 'Infinity')->>'days')::float8
        * greatest(0, extract(epoch FROM upto - since) / extract(epoch FROM due - since))) END AS store
    FROM clocks k
)
-- A deadline already met is judged by the worker on a reserve that is older than it.
SELECT id, least(upto, due - interval '1 ms') AS upto, store, v,
       coalesce((store->>'food')::float8, 0) AS food, coalesce((store->>'cultured')::float8, 0) AS cultured,
       coalesce((store->>'silicon')::float8, 0) AS silicon,
       CASE WHEN h + v > 0 THEN v * 0.0008 / (h * 0.001 + v * 0.0008) END AS vess_part,
       (SELECT b.id FROM bodies b WHERE b.id = spent.docked_body_id AND b.owner_id = spent.owner_id) AS port
  FROM spent;

UPDATE ships s SET
  survival = (c.store - '{food,cultured,silicon,days,lost}'::text[]) || jsonb_build_object('food_1', 0,
    'food_2', CASE WHEN c.vess_part IS NULL THEN c.food ELSE (c.food + c.cultured) * (1 - c.vess_part) END,
    'food_3', CASE WHEN c.vess_part IS NULL THEN c.cultured ELSE (c.food + c.cultured) * c.vess_part END),
  survival_as_of = coalesce(c.upto, s.survival_as_of),
  cargo = CASE WHEN c.port IS NULL AND c.silicon > 0
    THEN s.cargo || jsonb_build_object('silicon', coalesce((s.cargo->>'silicon')::float8, 0) + c.silicon) ELSE s.cargo END
  FROM former_crews c WHERE c.id = s.id;

INSERT INTO planet_stock (body_id, resource, amount_t)
  SELECT port, 'silicon', sum(silicon) FROM former_crews WHERE port IS NOT NULL AND silicon > 0 GROUP BY port
  ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = planet_stock.amount_t + EXCLUDED.amount_t;

UPDATE ships s SET auto_trade_refusal = nullif(s.auto_trade_refusal - 'silicon', '{}'::jsonb),
    auto_trade = (SELECT coalesce(jsonb_agg(r ORDER BY n), '[]'::jsonb)
      FROM jsonb_array_elements(s.auto_trade) WITH ORDINALITY AS rules(r, n) WHERE r->>'resource' <> 'silicon')
  FROM former_crews c
 WHERE c.id = s.id AND c.v > 0 AND jsonb_typeof(s.auto_trade) = 'array' AND s.auto_trade @> '[{"resource":"silicon"}]';
DROP FUNCTION pg_temp.former_reserve(jsonb, jsonb, float8);

-- One clock of hunger, on worlds awake, asleep and mobile.
UPDATE bodies SET clock_deadlines = (clock_deadlines - 'cultured')
    || jsonb_build_object('food', greatest(clock_deadlines->>'food', clock_deadlines->>'cultured'))
 WHERE clock_deadlines ? 'cultured';
UPDATE ships SET crusader_pop = jsonb_set(crusader_pop, '{clock_deadlines}', ((crusader_pop->'clock_deadlines') - 'cultured')
    || jsonb_build_object('food', greatest((crusader_pop #>> '{clock_deadlines,food}')::numeric,
                                           (crusader_pop #>> '{clock_deadlines,cultured}')::numeric)))
 WHERE crusader_pop->'clock_deadlines' ? 'cultured';
UPDATE events SET payload = payload || '{"family":"food"}'
 WHERE processed_at IS NULL AND kind = 'pop_clock' AND payload->>'family' = 'cultured';
DELETE FROM events e USING events later
 WHERE e.processed_at IS NULL AND later.processed_at IS NULL AND e.kind = 'pop_clock' AND later.kind = 'pop_clock'
   AND e.payload->>'family' = 'food' AND later.payload->>'family' = 'food'
   AND lower(e.payload->>'bodyId') = lower(later.payload->>'bodyId') AND (e.due_at, e.id) < (later.due_at, later.id);
UPDATE custody_paused SET payload = payload || '{"family":"food"}'
 WHERE kind = 'pop_clock' AND payload->>'family' = 'cultured';
DELETE FROM custody_paused e USING custody_paused later
 WHERE e.receipt_id = later.receipt_id AND e.kind = 'pop_clock' AND later.kind = 'pop_clock'
   AND e.payload->>'family' = 'food' AND later.payload->>'family' = 'food'
   AND (e.due_at, e.event_id) < (later.due_at, later.event_id);

-- The deadlines to come are those of the former diet. The worker reads each crew
-- and each world again at its first pass. A deadline already met stays: it is
-- judged on the reserve of its own instant.
DELETE FROM events WHERE processed_at IS NULL AND kind IN ('survival_low', 'survival_out') AND due_at > now();
INSERT INTO events (due_at, kind, payload)
  SELECT now(), 'crew_watch', jsonb_build_object('shipId', s.id) FROM ships s
   WHERE s.survival_watch IS NOT NULL OR (s.status = 'hovering' AND EXISTS (
     SELECT FROM npcs n WHERE n.bound_host_type = 'ship' AND n.bound_host_id = s.id));
INSERT INTO events (due_at, kind, payload)
  SELECT now(), 'stock_edge', jsonb_build_object('bodyId', b.id) FROM bodies b
   WHERE b.owner_id IS NOT NULL AND b.body_type = 'planet' AND b.population > 0
     AND NOT EXISTS (SELECT FROM sleeping_worlds w WHERE w.body_id = b.id);
