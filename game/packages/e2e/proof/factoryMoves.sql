-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161
-- One fresh migrated seed per service run and per filmed visit. Nine factories
-- of this order stand on plots 0 to 8 and one depot keeps their goods.
-- The workshop has a crew and no order. The player gives it one.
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
  -- The demo captain starts with Forged, and a workshop with parts overhauls them.
  -- Here humans take their posts, so the workshop waits for the player's order.
  UPDATE bodies SET tiles = greatest(tiles, 10), peoples = peoples - 'forged', chassis_order = 0 WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, unnest(ARRAY['smelter', 'refinery', 'crystal_extractor', 'fuelcell_plant', 'workshop', 'depot'])
    ON CONFLICT DO NOTHING;
  -- One extractor per deposit.
  INSERT INTO deposits(body_id, resource, initial_t, amount_t)
    VALUES (home, 'crystal_hot', 12000, 12000), (home, 'crystal_nox', 12000, 12000)
    ON CONFLICT (body_id, resource) DO UPDATE SET initial_t = EXCLUDED.initial_t, amount_t = EXCLUDED.amount_t,
      rate_t_per_day = 0, as_of = now();
  -- Three game days of inputs, with room for what the factories make meanwhile.
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 260, 0, now()), (home, 'uranium', 60, 0, now()), (home, 'carbon', 30, 0, now()),
           (home, 'silicon', 250, 0, now()), (home, 'crystal_hot', 90, 0, now()), (home, 'crystal_cold', 70, 0, now()),
           (home, 'crystal_temperate', 40, 0, now()), (home, 'crystal_nox', 40, 0, now()),
           (home, 'steel_l', 40, 0, now()), (home, 'gold', 10, 0, now()), (home, 'water', 40, 0, now()),
           (home, 'oxygen', 20, 0, now()), (home, 'food_1', 20, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  -- 130 workers of the 191 adults. The others can raise a level.
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, kind, tier, plot, 'active', crew, 100, product, now() - interval '400 days'
    FROM (VALUES
      ('smelter', 1, 0, 14, 'steel_l'), ('smelter', 3, 1, 16, 'steel_h'),
      ('refinery', 1, 2, 8, 'cells_from_temperate'), ('refinery', 3, 3, 14, 'cells_from_nox'),
      ('crystal_extractor', 1, 4, 8, 'extract:crystal_hot'), ('crystal_extractor', 3, 5, 16, 'extract:crystal_nox'),
      ('fuelcell_plant', 2, 6, 12, 'cells_from_cold'), ('fuelcell_plant', 3, 7, 16, 'cells_from_hot'),
      ('workshop', 3, 8, 16, NULL), ('depot', 3, 9, 10, NULL)
    ) AS sites(kind, tier, plot, crew, product);
END $$;
