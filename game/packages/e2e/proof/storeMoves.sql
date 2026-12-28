-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151
-- One migrated seed for each service speed and each filmed visit.
-- Comparison only. Plots 0, 1 and 2 deliberately show three stages of
-- the same home at once. In ordinary play a world has at most one home.
-- Private shelves hold real cargo nets. Dismantling one yields ready steel
-- while releasing one place, so both yards can be watched on the same map.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home) OR
     EXISTS (SELECT 1 FROM planet_items WHERE body_id = home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET tiles = greatest(tiles, 9) WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key)
    VALUES (home, 'residential'), (home, 'depot'), (home, 'warehouse') ON CONFLICT DO NOTHING;
  -- Keep headroom after a crew change even with full starting stores.
  UPDATE planet_stock SET amount_t = least(amount_t, 4), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 38, 0, now()), (home, 'steel_l', 36, 0, now()),
           (home, 'heavy_water', 29, 0, now()), (home, 'hydrogen', 32, 0, now()),
           (home, 'water', 42, 0, now()), (home, 'oxygen', 35, 0, now()), (home, 'food_1', 42, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  -- Only one receiving crew per kind. Neighbouring smaller buildings
  -- show the same stock but never repeat a transfer. Homes have no posts.
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, staffed_at)
    SELECT home, kind, tier, plot, 'active', crew, 100, now() - interval '400 days'
    FROM (VALUES
      ('residential', 1, 0, 0), ('residential', 2, 1, 0), ('residential', 3, 2, 0),
      ('depot', 1, 3, 0), ('depot', 2, 4, 0), ('depot', 3, 5, 10),
      ('warehouse', 1, 6, 0), ('warehouse', 2, 7, 0), ('warehouse', 3, 8, 20)
    ) AS sites(kind, tier, plot, crew);
  INSERT INTO planet_items(body_id, item_key, warehouse_id)
    SELECT home, 'cargo_netting', b.id
    FROM buildings b CROSS JOIN LATERAL generate_series(1, CASE b.level WHEN 1 THEN 35 WHEN 2 THEN 70 ELSE 120 END)
    WHERE b.body_id = home AND b.key = 'warehouse';
  UPDATE ships SET cargo = '{}'::jsonb
    WHERE docked_body_id = home AND issued_name = 'hauler' AND hull_category = 'cargo'
      AND hull_size = 's' AND status = 'docked';
  IF NOT FOUND THEN RAISE EXCEPTION 'The starter hauler must be at the quay'; END IF;
END $$;
