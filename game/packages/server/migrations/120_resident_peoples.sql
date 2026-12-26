-- @spec docs/BACKLOG.md#O2-39 | docs/SCHEMA.md §120 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/POP_V2_PLAN.md §BD | docs/DAT.md §14.98
-- The residents of a world keep their people. `peoples` holds the Forged and
-- the Vess by age class. Everyone else is human, as the actives are everyone
-- who is neither a child nor a senior: no total is written twice, and no world
-- can lose or gain a resident by a rounding between two columns.
--
-- Every world, every passenger list and every mobile world that exists today
-- becomes human: they ate human rations until now. The default says so, so no
-- row is rewritten and no population changes.
--
-- A write that leaves fewer places in an age class than the Forged and the Vess
-- it still names is refused. Nobody disappears without being counted.
--
-- `silicon_order` says who receives silicon first when it is short, and
-- `chassis_order` how many Forged the workshop still has to build, to the
-- inhabitant as the census counts them: a day can finish a part of one unit.
-- Both belong to the owner: they return to their default when the world changes hands.
-- `staffed_at` dates the last change of a team. Empty means a settled team, so
-- nothing slows down at the migration.
--
-- Reverse, with matching services. The Forged and the Vess are then counted as
-- human and eat human rations: give the worlds food before restarting.
--   DROP TRIGGER bodies_new_owner_orders ON bodies;
--   DROP FUNCTION forget_colony_orders();
--   ALTER TABLE bodies DROP COLUMN peoples, DROP COLUMN silicon_order, DROP COLUMN chassis_order;
--   ALTER TABLE buildings DROP COLUMN staffed_at;
--   ALTER TABLE ships DROP COLUMN settlers_peoples;
--   ALTER TABLE ships DROP CONSTRAINT ships_crusader_peoples_check;
--   UPDATE ships SET crusader_pop = crusader_pop - 'peoples' WHERE crusader_pop ? 'peoples';
--   UPDATE bodies SET clock_deadlines = clock_deadlines - 'cultured' WHERE clock_deadlines ? 'cultured';
--   DELETE FROM events WHERE processed_at IS NULL AND kind = 'pop_clock' AND payload->>'family' = 'cultured';
--   DROP FUNCTION peoples_fit(jsonb, double precision, double precision, double precision);
CREATE FUNCTION peoples_fit(p jsonb, children double precision, actives double precision, seniors double precision)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_typeof(p) = 'object' AND least(fc, fa, fs, vc, va, vs) >= 0 AND fc = 0
     AND fc + vc <= greatest(children, 0) + 1e-6
     AND fa + va <= greatest(actives, 0) + 1e-6
     AND fs + vs <= greatest(seniors, 0) + 1e-6
    FROM (SELECT coalesce((p #>> '{forged,children}')::float8, 0) AS fc,
                 coalesce((p #>> '{forged,actives}')::float8, 0) AS fa,
                 coalesce((p #>> '{forged,seniors}')::float8, 0) AS fs,
                 coalesce((p #>> '{vess,children}')::float8, 0) AS vc,
                 coalesce((p #>> '{vess,actives}')::float8, 0) AS va,
                 coalesce((p #>> '{vess,seniors}')::float8, 0) AS vs) AS n
$$;

ALTER TABLE bodies ADD COLUMN peoples jsonb NOT NULL DEFAULT '{}'
  CONSTRAINT bodies_peoples_check CHECK (peoples = '{}' OR peoples_fit(peoples, pop_children,
    population - pop_children - pop_seniors, pop_seniors));

ALTER TABLE ships ADD COLUMN settlers_peoples jsonb NOT NULL DEFAULT '{}'
  CONSTRAINT ships_settlers_peoples_check CHECK (settlers_peoples = '{}' OR peoples_fit(settlers_peoples,
    settlers_children, settlers_actives, settlers_seniors));

-- The residents of a mobile world live in one document, with their peoples.
ALTER TABLE ships ADD CONSTRAINT ships_crusader_peoples_check
  CHECK (crusader_pop IS NULL OR NOT crusader_pop ? 'peoples' OR peoples_fit(crusader_pop->'peoples',
    (crusader_pop->>'children')::float8, (crusader_pop->>'actives')::float8, (crusader_pop->>'seniors')::float8));

ALTER TABLE bodies
  ADD COLUMN silicon_order text[] NOT NULL DEFAULT '{parts,meals,fleet}'
    CONSTRAINT bodies_silicon_order_check
    CHECK (cardinality(silicon_order) = 3 AND silicon_order @> '{parts,meals,fleet}'),
  ADD COLUMN chassis_order numeric(9,3) NOT NULL DEFAULT 0
    CONSTRAINT bodies_chassis_order_check CHECK (chassis_order BETWEEN 0 AND 10000);
ALTER TABLE buildings ADD COLUMN staffed_at timestamptz;

CREATE FUNCTION forget_colony_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.silicon_order := '{parts,meals,fleet}';
  NEW.chassis_order := 0;
  RETURN NEW;
END $$;
CREATE TRIGGER bodies_new_owner_orders BEFORE UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION forget_colony_orders();
