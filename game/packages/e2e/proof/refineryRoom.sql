-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237
-- @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206
-- One new, local seeded world per run. Plots 0, 1 and 2 show the three levels of
-- the refinery, each on another crystal, and the second one is damaged. The
-- captain orders a ship accessory at the first one during the visit. Its steel,
-- silicon and plans are here. The three lines share the remaining silicon and
-- exhaust it before any crystal. Each shift includes the inspector on the stair.
-- The three shifts together leave adults free on the starter world.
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
  -- This draw keeps the terrain of the starter and allows the level plate,
  -- all three refineries and both plans. Studying a plan alone cannot raise the cap.
  UPDATE bodies SET seed = 'refinery:starter:demo:5' WHERE id = home;
  -- Same seven deposits as the demo world, with the amounts of this draw.
  UPDATE deposits AS d SET initial_t = ground.tonnes, amount_t = ground.tonnes
    FROM (VALUES ('ore', 3736), ('carbon', 2716), ('hydrogen', 3276), ('oxygen', 4707),
                 ('silicon', 2974), ('crystal_temperate', 2601), ('gold', 2425)) AS ground(resource, tonnes)
   WHERE d.body_id = home AND d.resource = ground.resource;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, unnest(ARRAY['crystal_extractor', 'refinery', 'gear_ram_scoop', 'gear_heat_recycler']) ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'crystal_hot', 45, 0, now()), (home, 'crystal_cold', 60, 0, now()), (home, 'crystal_temperate', 30, 0, now()),
           (home, 'crystal_nox', 90, 0, now()), (home, 'silicon', 45, 0, now()), (home, 'steel_l', 70, 0, now()),
           (home, 'fuel_cells', 40, 0, now()), (home, 'water', 40, 0, now()), (home, 'oxygen', 20, 0, now()),
           (home, 'food_1', 18, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, 'refinery', tier, plot, 'active', crew, 100, product, now() - interval '400 days'
    FROM (VALUES (1, 0, 30, 'cells_from_hot'), (2, 1, 48, 'cells_from_cold'), (3, 2, 100, 'cells_from_nox')) AS sites(tier, plot, crew, product);
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home AND tile_index = 1;
END $$;
