-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201
-- One new, local seeded world per run. Plots 0, 1 and 2 show the three levels
-- of the farm at once: one food, two foods with a damaged structure, two foods
-- with a free place for a third. Every good that they take or make is written
-- here, so nothing is left of the first stock of the demo world. The sulfur is
-- the ingredient that lacks: a few hours of work are left, then the lines of
-- preserved food stand still. Everything else lasts longer.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id AND b.tiles >= 3;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'farm') ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'carbon', 60, 0, now()), (home, 'water', 60, 0, now()), (home, 'phosphor', 30, 0, now()),
           (home, 'sulfur', 6, 0, now()), (home, 'silicon', 30, 0, now()), (home, 'oxygen', 20, 0, now()),
           (home, 'food_1', 12, 0, now()), (home, 'food_2', 8, 0, now()), (home, 'food_3', 4, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, lines, staffed_at)
    VALUES (home, 'farm', 1, 0, 'active', 20, 100, 'food_1', NULL, now() - interval '400 days'),
           (home, 'farm', 2, 1, 'active', 48, 100, 'food_1',
             '[{"recipe":"food_1","on":true},{"recipe":"food_2","on":true}]'::jsonb, now() - interval '400 days'),
           (home, 'farm', 3, 2, 'active', 100, 100, 'food_2',
             '[{"recipe":"food_2","on":true},{"recipe":"food_3","on":true}]'::jsonb, now() - interval '400 days');
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home AND tile_index = 1;
END $$;
