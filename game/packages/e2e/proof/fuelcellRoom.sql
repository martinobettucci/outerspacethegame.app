-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.202 | docs/DESIGN_SYSTEM_APP.md §14.210
-- Two new, local seeded worlds per run. At home, plots 0, 1 and 2 show the
-- three levels of the fuel cell plant on two crystals, and the second one is
-- damaged. The captain orders a ship accessory at the first one during the
-- visit: the steel and the silicon that it takes are here, and its technology is
-- studied. Every good of the three lines lasts longer than the visit.
-- The plant on Sarn has crystals and no silicon: it stands from the first look.
-- Sarn copies the residents and the size of the home world. The crews are the
-- best ones for 350 residents.
DO $$
DECLARE
  home bodies%ROWTYPE;
  sarn uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id AND b.tiles >= 3;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;

  INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
      population, pop_children, pop_seniors, peoples, pop_as_of, colonized_at, created_at)
    SELECT 'planet', 'Sarn', at.x, at.y, 'fuelcell-room-hot-1', home.size, 'hot', home.quality, home.tiles, home.owner_id,
      home.population, home.pop_children, home.pop_seniors, home.peoples, now(), now() - interval '400 days', clock_timestamp()
    FROM (SELECT home.x + reach * cos(turn) AS x, home.y + reach * sin(turn) AS y, reach
            FROM generate_series(6, 60, 3) AS reach, generate_series(0, 6, 0.7) AS turn) AS at
    WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x - at.x) < 3 AND abs(o.y - at.y) < 3)
    ORDER BY at.reach, at.x LIMIT 1
    RETURNING id INTO sarn;
  IF sarn IS NULL THEN RAISE EXCEPTION 'No free place for Sarn'; END IF;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT world, node FROM unnest(ARRAY[home.id, sarn]) AS world, unnest(ARRAY['refinery', 'fuelcell_plant', 'gear_cell_cracker']) AS node
    ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home.id, 'crystal_hot', 90, 0, now()), (home.id, 'crystal_nox', 120, 0, now()), (home.id, 'crystal_temperate', 30, 0, now()),
           (home.id, 'silicon', 110, 0, now()), (home.id, 'steel_l', 70, 0, now()), (home.id, 'fuel_cells', 60, 0, now()),
           (home.id, 'water', 40, 0, now()), (home.id, 'oxygen', 20, 0, now()), (home.id, 'food_1', 18, 0, now()),
           (sarn, 'crystal_hot', 70, 0, now()), (sarn, 'silicon', 0, 0, now()), (sarn, 'fuel_cells', 25, 0, now()),
           (sarn, 'water', 90, 0, now()), (sarn, 'oxygen', 90, 0, now()), (sarn, 'food_1', 60, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT world, 'fuelcell_plant', tier, plot, 'active', crew, 100, product, now() - interval '400 days'
    FROM (VALUES (home.id, 1, 0, 12, 'cells_from_hot'), (home.id, 2, 1, 29, 'cells_from_hot'), (home.id, 3, 2, 60, 'cells_from_nox'),
                 (sarn, 1, 0, 12, 'cells_from_hot')) AS sites(world, tier, plot, crew, product);
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home.id AND tile_index = 1;
END $$;
