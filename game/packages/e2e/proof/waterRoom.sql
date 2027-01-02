-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §14.237
-- @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 | docs/DESIGN_SYSTEM_APP.md §14.181
-- One new, local seeded world per run. Three water plants: the first makes
-- water, the second also does with a damaged structure, the third makes heavy
-- water. The stores last for the whole visit at normal speed.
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
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'waterworks') ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'hydrogen', 40, 0, now()), (home, 'oxygen', 32, 0, now()),
           (home, 'water', 40, 0, now()), (home, 'deuterium', 32, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    VALUES (home, 'waterworks', 1, 0, 'active', 20, 100, 'water', now() - interval '400 days'),
           (home, 'waterworks', 2, 1, 'active', 48, 100, 'water', now() - interval '400 days'),
           (home, 'waterworks', 3, 2, 'active', 100, 100, 'heavy_water', now() - interval '400 days');
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home AND tile_index = 1;
END $$;
