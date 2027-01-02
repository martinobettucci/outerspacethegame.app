-- @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174
-- @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 | docs/MANUAL_PLAN.md §10.174
-- One fresh migrated seed for each visit. Seven buildings at work stand on plots
-- 0 to 6. The captain places the eighth, whose works last the whole visit.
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
  UPDATE bodies SET tiles = greatest(tiles, 9) WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, unnest(ARRAY['mine', 'farm', 'smelter', 'depot', 'spaceport', 'workshop', 'warehouse', 'telescope'])
    ON CONFLICT DO NOTHING;
  INSERT INTO deposits(body_id, resource, initial_t, amount_t)
    SELECT home, resource, 12000, 12000 FROM unnest(ARRAY['ore', 'carbon']) AS d(resource)
    ON CONFLICT (body_id, resource) DO UPDATE SET initial_t = EXCLUDED.initial_t, amount_t = EXCLUDED.amount_t,
      rate_t_per_day = 0, as_of = now();
  UPDATE planet_stock SET amount_t = least(amount_t, 8), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 60, 0, now()), (home, 'steel_l', 30, 0, now()), (home, 'carbon', 12, 0, now()),
           (home, 'uranium', 8, 0, now()), (home, 'water', 20, 0, now()), (home, 'oxygen', 15, 0, now()),
           (home, 'food_1', 20, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, kind, 1, plot, 'active', crew, 100, product, now() - interval '400 days'
    FROM (VALUES
      ('mine', 0, 12, 'extract:ore'), ('farm', 1, 12, 'food_1'), ('smelter', 2, 14, 'steel_l'),
      ('spaceport', 3, 10, NULL), ('workshop', 4, 12, NULL), ('warehouse', 5, 10, NULL), ('telescope', 6, 6, NULL)
    ) AS sites(kind, plot, crew, product);
END $$;
