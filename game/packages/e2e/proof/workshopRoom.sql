-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211
-- One new, local seeded world per run. The Forged and their orders belong to a
-- whole world, so each workshop stands on a world of its own: level one at home
-- with new Forged to assemble, a damaged level two on Sarn that overhauls worn
-- ones, level three on Ilmar with both jobs, and one on Tovik that no silicon
-- has stopped. The captain orders the articles on Ilmar during the visit: their
-- goods are here, and the one that needs a study has it. The three new worlds
-- copy the residents and the size of the home world, and their seeds let a
-- workshop reach level three. The crews are the best ones for 350 residents,
-- and every store lasts longer than the visit.
DO $$
DECLARE
  home bodies%ROWTYPE;
  spot record;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;

  FOR spot IN SELECT * FROM (VALUES
    ('Sarn', 'hot', 'workshop-room-two-1'), ('Ilmar', 'cold', 'workshop-room-three-1'), ('Tovik', 'hot', 'workshop-room-short-2')
  ) AS w(label, climate, seed) LOOP
    INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
        population, pop_children, pop_seniors, peoples, pop_as_of, colonized_at, created_at)
      SELECT 'planet', spot.label, at.x, at.y, spot.seed, home.size, spot.climate, home.quality, home.tiles, home.owner_id,
        home.population, home.pop_children, home.pop_seniors, home.peoples, now(), now() - interval '400 days', clock_timestamp()
      FROM (SELECT home.x + reach * cos(turn) AS x, home.y + reach * sin(turn) AS y, reach
              FROM generate_series(6, 60, 3) AS reach, generate_series(0, 6, 0.7) AS turn) AS at
      WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x - at.x) < 3 AND abs(o.y - at.y) < 3)
      ORDER BY at.reach, at.x LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'No free place for %', spot.label; END IF;
  END LOOP;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, node FROM bodies, unnest(ARRAY['workshop', 'gear_repair_cassette']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 60), ('oxygen', 60), ('food_1', 40), ('food_3', 20)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The crew, the Forged of the world in service and worn out, those to assemble, and the goods of the workshop.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 28, 0, 0, 40, 4, 3, 3, 0), ('Sarn', 2, 67, 40, 14, 0, 6, 6, 8, 0),
    ('Ilmar', 3, 140, 60, 6, 100, 60, 30, 30, 12), ('Tovik', 1, 28, 0, 0, 30, 5, 0, 4, 0)
  ) AS s(label, tier, crew, fit, worn, wanted, steel, silicon, cells, gold) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET chassis_order = spot.wanted, chassis_recycle = 0, illness = 0, unemp_over_days = 0,
      peoples = jsonb_build_object('vess', '{"children":12,"actives":50,"seniors":15}'::jsonb)
        || CASE WHEN spot.fit > 0 THEN jsonb_build_object('forged', jsonb_build_object('actives', spot.fit, 'seniors', spot.worn)) ELSE '{}' END
     WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'steel_l', spot.steel, 0, now()), (spot.id, 'silicon', spot.silicon, 0, now()),
             (spot.id, 'fuel_cells', spot.cells, 0, now()), (spot.id, 'gold', spot.gold, 0, now()),
             (spot.id, 'crystal_temperate', spot.gold, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
      VALUES (spot.id, 'workshop', spot.tier, 0, 'active', spot.crew, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';
END $$;
