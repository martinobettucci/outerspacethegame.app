-- @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238
-- @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238
-- One new, local seeded world per run, with four first works on it. Two are
-- suspended by their captain just before their next stage: the waterworks near
-- the end of its grounds, the casino near the end of its structure. Nothing of
-- them moves before the captain resumes them on the screen. Their own terms
-- hold a day sixty times shorter, so that a stage lasts one to two minutes of
-- a visit at normal speed. The telescope has its goods and no crew. The
-- smelter waits for uranium, and the world has none.
DO $$
DECLARE
  home uuid;
  site record;
  made uuid;
  stamp timestamptz := date_trunc('milliseconds', clock_timestamp());
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id AND b.tiles >= 4;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home, node FROM unnest(ARRAY['waterworks', 'casino', 'telescope', 'smelter']) AS node ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT home, item, tons, 0, stamp FROM
      (VALUES ('ore', 60), ('hydrogen', 40), ('steel_l', 60), ('fuel_cells', 60), ('gold', 15), ('silicon', 30),
              ('water', 80), ('oxygen', 40), ('food_1', 60), ('uranium', 0)) AS store(item, tons)
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = EXCLUDED.as_of;

  -- `price` in whole grams, `built` the share already done, `pace` how many times shorter the day of the works is.
  FOR site IN SELECT * FROM (VALUES
    (0, 'waterworks', '{"ore":8000000,"hydrogen":3000000}'::jsonb, 0.20, 'suspended', 20, 60, ARRAY[]::text[]),
    (1, 'casino', '{"ore":100000000,"steel_l":50000000,"fuel_cells":75000000,"gold":15000000}'::jsonb, 0.54, 'suspended', 20, 60, ARRAY[]::text[]),
    (2, 'telescope', '{"ore":10000000,"silicon":5000000}'::jsonb, 0.40, 'running', 0, 1, ARRAY[]::text[]),
    (3, 'smelter', '{"ore":15000000,"uranium":3000000}'::jsonb, 0.08, 'waiting', 0, 1, ARRAY['uranium'])
  ) AS works(plot, building, price, built, state, crew, pace, lacks) ORDER BY plot LOOP
    INSERT INTO buildings(body_id, key, level, tile_index, status, recipe, workforce, config)
      VALUES (home, site.building, 1, site.plot, 'constructing',
        CASE site.building WHEN 'waterworks' THEN 'water' WHEN 'smelter' THEN 'steel_l' END, 0,
        jsonb_build_object('worksMs', 21600000 / site.pace, 'investedPaid', '{}'::jsonb))
      RETURNING id INTO made;
    INSERT INTO works(body_id, building_id, kind, price, total_ms, done_ms, as_of, started_at, state, waiting_for, workers, requested_workers, terms)
      VALUES (home, made, 'build', site.price, 21600000 / site.pace, floor(21600000 / site.pace * site.built), stamp,
        stamp - interval '1 hour', site.state, site.lacks, 0, site.crew,
        jsonb_build_object('level', 1, 'industry', 1, 'engineer', 0, 'dayMs', 86400000 / site.pace));
  END LOOP;
  -- The simulation reads the store and the works once before the visit.
  INSERT INTO events(due_at, kind, payload) VALUES (stamp, 'stock_edge', jsonb_build_object('bodyId', home));
END $$;
