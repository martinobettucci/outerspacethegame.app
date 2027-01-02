-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197
-- For a new migrated and seeded proof world only. Leave its personal
-- craft on the ground and its original small freighter at the quay.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home) OR NOT EXISTS (
    SELECT 1 FROM ships WHERE docked_body_id = home AND issued_name = 'hauler'
      AND hull_category = 'cargo' AND hull_size = 's' AND status = 'docked'
  ) THEN
    RAISE EXCEPTION 'Start with bare ground and the first freighter';
  END IF;
  -- Keep the same human shift for each visit at either clock speed.
  UPDATE bodies SET tiles = greatest(tiles, 5), peoples = peoples - 'forged', chassis_order = 0 WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, unnest(ARRAY['telescope','spaceport','obs_station','depot','probe_pad','gear_docking_clamps'])
    ON CONFLICT DO NOTHING;
  -- Rolling starts draw real ore and silicon. Keep the price of raising
  -- the telescope and the berth clamps in the store from the outset.
  UPDATE planet_stock SET amount_t = least(amount_t, 4), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 120, 0, now()), (home, 'silicon', 130, 0, now()),
           (home, 'steel_l', 45, 0, now()), (home, 'aluminium', 24, 0, now()),
           (home, 'water', 50, 0, now()), (home, 'oxygen', 50, 0, now()),
           (home, 'food_1', 50, 0, now()), (home, 'fuel_cells', 30, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, staffed_at)
    SELECT home, kind, tier, plot, 'active', crew, 100, now() - interval '400 days'
    FROM (VALUES
      ('telescope', 1, 0, 10), ('spaceport', 3, 1, 35), ('obs_station', 3, 2, 30),
      ('depot', 3, 3, 10), ('probe_pad', 3, NULL, 25)
    ) AS sites(kind, tier, plot, crew);
END $$;
