-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 | docs/DESIGN_SYSTEM_APP.md §14.205
-- One new, local seeded world per run. Four smelters on plots 0 to 3: light
-- steel at level one, heavy steel at level two, heavy steel at level three, and
-- a damaged one on light steel. The carbon is the ingredient that lacks: a few
-- hours of work are left, then both furnaces of light steel stand still.
-- Everything else lasts longer. Sulfur and star fuel wait for the order to burn,
-- which the captain gives on screen: the seed writes no order.
-- The crews are the best ones for 350 residents and leave some adults free.
-- The store stays under the level that slows work.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET tiles = greatest(tiles, 4) WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'smelter') ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 4), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 200, 0, now()), (home, 'carbon', 3, 0, now()), (home, 'uranium', 50, 0, now()),
           (home, 'sulfur', 90, 0, now()), (home, 'fuel_cold', 14, 0, now()),
           (home, 'steel_l', 20, 0, now()), (home, 'steel_h', 10, 0, now()),
           (home, 'water', 60, 0, now()), (home, 'oxygen', 40, 0, now()), (home, 'food_1', 18, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, 'smelter', tier, plot, 'active', crew, 100, product, now() - interval '400 days'
    FROM (VALUES
      (1, 0, 12, 'steel_l'),
      (2, 1, 29, 'steel_h'),
      (3, 2, 60, 'steel_h'),
      (1, 3, 12, 'steel_l')
    ) AS sites(tier, plot, crew, product);
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home AND tile_index = 3;
END $$;
