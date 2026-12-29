-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 | docs/DESIGN_SYSTEM_APP.md §14.187
-- Comparison only. Plots 0, 1 and 2 show the three levels of the homes at once.
-- In ordinary play a world has at most one. The second has a damaged structure.
-- All three peoples live here, at every age they have. The food lasts
-- between three and four days: every other food of the demo world is taken away.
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
  UPDATE bodies SET peoples = '{"forged":{"actives":40,"seniors":14},
    "vess":{"children":12,"actives":50,"seniors":15}}'::jsonb,
    chassis_order = 0, chassis_recycle = 0, illness = 0, unemp_over_days = 0 WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'residential') ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'food_1', 1.1, 0, now()), (home, 'water', 40, 0, now()), (home, 'oxygen', 40, 0, now()),
           (home, 'fuel_cells', 30, 0, now()), (home, 'ore', 120, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  UPDATE planet_stock SET amount_t = 0, rate_t_per_day = 0, as_of = now() WHERE body_id = home AND resource IN ('food_2', 'food_3');
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, staffed_at)
    VALUES (home, 'residential', 1, 0, 'active', 15, 100, now() - interval '400 days'),
           (home, 'residential', 2, 1, 'active', 36, 100, now() - interval '400 days'),
           (home, 'residential', 3, 2, 'active', 75, 100, now() - interval '400 days');
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home AND tile_index = 1;
END $$;
