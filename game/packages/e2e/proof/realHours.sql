-- @spec docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247
-- @verifies docs/BACKLOG.md#O1-132 | docs/DAT.md §14.247
-- One local seeded world. A shipyard with a very short crew stands on plot 0, so
-- that no time on this site is the time of the catalogue, and a spaceport with a
-- pad for the small hulls on plot 1. The visit orders nothing: one base serves
-- every visit.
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
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, unnest(ARRAY['shipyard', 'spaceport'])
    ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'steel_l', 200, 0, now()), (home, 'fuel_cells', 60, 0, now()), (home, 'ore', 60, 0, now()),
           (home, 'water', 40, 0, now()), (home, 'oxygen', 20, 0, now()), (home, 'food_1', 30, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, kind, 1, plot, 'active', crew, 100, NULL, now() - interval '400 days'
    FROM (VALUES ('shipyard', 0, 4), ('spaceport', 1, 10)) AS sites(kind, plot, crew);
END $$;
