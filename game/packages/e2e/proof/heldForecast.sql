-- @spec docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216
-- @verifies docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 | docs/MANUAL_PLAN.md §10.194
-- One new, local seeded world per visit. A sulfur mine feeds a farm of
-- preserved food with 6.5 T of the 9 T that it asks a day at 35 hands and 90 %
-- (both times the governance of the world), and no sulfur is in store. A
-- smelter of heavy steel has no uranium at all. Carbon, water and ore last
-- for days and leave room in the store, so nothing else slows the mine. Every order happens on screen.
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
  INSERT INTO tech_unlocks(body_id, node_key)
    VALUES (home, 'farm'), (home, 'mine'), (home, 'smelter') ON CONFLICT DO NOTHING;
  INSERT INTO deposits(body_id, resource, initial_t, amount_t) VALUES (home, 'sulfur', 100000, 100000)
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, initial_t = EXCLUDED.initial_t, as_of = now();
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'carbon', 40, 0, now()), (home, 'water', 40, 0, now()), (home, 'ore', 20, 0, now()),
           (home, 'sulfur', 0, 0, now()), (home, 'uranium', 0, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    VALUES (home, 'mine', 1, 0, 'active', 35, 65, 'extract:sulfur', now() - interval '400 days'),
           (home, 'farm', 1, 1, 'active', 35, 90, 'food_2', now() - interval '400 days'),
           (home, 'smelter', 1, 2, 'active', 35, 100, 'steel_h', now() - interval '400 days');
END $$;
