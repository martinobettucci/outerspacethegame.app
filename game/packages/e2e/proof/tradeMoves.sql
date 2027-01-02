-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198
-- One copy of each station. A new migrated proof world for each recording
-- and for each service speed. No orders, offers or construction in the seed.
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
  -- This draw allows all five sites at level three. A learned plan
  -- alone does not raise a local level cap. Keep the starter population.
  UPDATE bodies SET seed = 'trade:starter:demo:213', tiles = greatest(tiles, 6),
    peoples = peoples - 'forged', chassis_order = 0 WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, unnest(ARRAY['waterworks', 'lab', 'research_center', 'clinic', 'market', 'commerce_district', 'depot'])
    ON CONFLICT DO NOTHING;
  -- A level for the lab, two market reserves, food and air, and room for
  -- the product of the lab. The clinic begins without stored medicine.
  UPDATE planet_stock SET amount_t = CASE WHEN resource IN ('med_1','med_2','med_3') THEN 0
    ELSE least(amount_t, 4) END, rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 180, 0, now()), (home, 'silicon', 80, 0, now()), (home, 'lithium', 100, 0, now()),
           (home, 'water', 120, 0, now()), (home, 'oxygen', 30, 0, now()), (home, 'food_1', 35, 0, now()),
           (home, 'carbon', 40, 0, now()), (home, 'sulfur', 40, 0, now()), (home, 'phosphor', 40, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  -- 149 assigned. There are still free adults to work on the upgrade.
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, kind, tier, plot, 'active', crew, 100, product, now() - interval '400 days'
    FROM (VALUES
      ('lab', 1, 0, 28, 'med_1'), ('research_center', 3, 1, 29, NULL),
      ('clinic', 3, 2, 21, NULL), ('market', 3, 3, 21, NULL),
      ('commerce_district', 3, 4, 29, NULL), ('depot', 3, 5, 21, NULL)
    ) AS sites(kind, tier, plot, crew, product);
END $$;
