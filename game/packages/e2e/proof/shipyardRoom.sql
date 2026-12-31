-- @spec docs/BACKLOG.md#O1-122 | docs/DESIGN_SYSTEM_APP.md §14.237
-- @verifies docs/BACKLOG.md#O1-122 | docs/DESIGN_SYSTEM_APP.md §14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231
-- One new, local seeded world per run. Each yard stands on a world of its own,
-- as the yards of one world would share its steel. Level one at home has no
-- order: the captain orders the first hull there. On Sarn a damaged level two
-- plates a medium combat hull. On Ilmar a level three fits the engines of a
-- large cargo hull and makes an accessory. On Tovik the light steel ran out
-- under the frames of a small civil hull. On Orsa a level one closes a medium
-- civil hull, and the goods for its next level are there: the captain orders
-- those works during the visit. Each slip lies in the open: its sky, its land and
-- its weather are those of its world, two hot ones, two cold ones and the home world.
-- An order here is written as the yard writes it: the price of its level, the
-- hours of its size with the crew of the yard, and only the work done so far.
-- What that work took has left the store. Its first turn is due at once, so the
-- first reading serves it from the store and sets its own alarm. No hull, article
-- or end is planted. A small and a medium hull leave from the ground of their
-- world. The large one has a place in the warehouse of Ilmar.
DO $$
DECLARE
  home bodies%ROWTYPE;
  spot record;
  slip uuid;
  stamp timestamptz := date_trunc('milliseconds', clock_timestamp());
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND p.politics = 'industrialist' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET name = 'Calder' WHERE id = home.id RETURNING * INTO STRICT home;

  -- These seeds let a yard reach the level that stands there, and level two on Tovik and on Orsa.
  FOR spot IN SELECT * FROM (VALUES
    ('Sarn', 'hot', 'yard-room-two-1'), ('Ilmar', 'cold', 'yard-room-three-4'),
    ('Tovik', 'hot', 'yard-room-short-1'), ('Orsa', 'cold', 'yard-room-works-5')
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
    SELECT id, node FROM bodies, unnest(ARRAY['spaceport', 'warehouse', 'shipyard']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, CASE WHEN id = home.id THEN 'gear_gravity_sling' ELSE 'gear_jump_primer' END FROM bodies
     WHERE owner_id = home.owner_id AND (id = home.id OR name = 'Ilmar') ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 40), ('oxygen', 40), ('food_1', 30), ('food_3', 10)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The yard, its engine and its crew, then the tonnes of light steel, heavy steel, fuel cells and ore.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 42, 'engine_cold', 130, 20, 45, 6), ('Sarn', 2, 101, 'engine_hot', 60, 10, 24, 6),
    ('Ilmar', 3, 180, 'engine_gas', 45, 260, 120, 6), ('Tovik', 1, 42, 'engine_cold', 0, 8, 22, 6),
    ('Orsa', 1, 42, 'engine_gas', 145, 12, 40, 240)
  ) AS s(label, tier, crew, engine, light, heavy, cells, ore) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = 0, unemp_over_days = 0 WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'steel_l', spot.light, 0, now()), (spot.id, 'steel_h', spot.heavy, 0, now()),
             (spot.id, 'fuel_cells', spot.cells, 0, now()), (spot.id, 'ore', spot.ore, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
      VALUES (spot.id, 'shipyard', spot.tier, 0, 'active', spot.crew, 100, spot.engine, now() - interval '400 days');
  END LOOP;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT id, item, tons, 0, now() FROM bodies, (VALUES ('silicon', 15), ('gold', 4)) AS store(item, tons)
     WHERE owner_id = home.owner_id AND name = 'Ilmar'
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
    SELECT id, 'warehouse', 1, 1, 'active', 14, now() - interval '400 days' FROM bodies
     WHERE owner_id = home.owner_id AND name = 'Ilmar';
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';

  -- The hulls under way: price in grams at this level, hours, pace of the crew, and the share of the work done.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    ('Sarn', 'combat', 'm', 'Bright Halberd', 'hot', '{"steel_l":67500000,"steel_h":15000000,"fuel_cells":30000000}'::jsonb, 24, 1.0, 0.58),
    ('Ilmar', 'cargo', 'l', 'Long Harvest', 'gas', '{"steel_h":300000000,"fuel_cells":150000000}'::jsonb, 72, 0.96, 0.83),
    ('Tovik', 'civil', 's', 'Little Plover', 'cold', '{"steel_l":35000000,"fuel_cells":10000000}'::jsonb, 12, 1.0, 0.27),
    ('Orsa', 'civil', 'm', 'Quiet Meadow', 'gas', '{"steel_l":110000000,"fuel_cells":30000000}'::jsonb, 24, 1.0, 0.95)
  ) AS s(label, category, size, hull, engine, price, hours, pace, done) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    SELECT id INTO STRICT slip FROM buildings WHERE body_id = spot.id AND key = 'shipyard';
    INSERT INTO works(body_id, host_id, kind, payload, price, total_ms, done_ms, as_of, started_at, turn_at)
      SELECT spot.id, slip, 'ship',
        jsonb_build_object('planetId', spot.id, 'hostId', slip, 'playerId', home.owner_id,
          'category', spot.category, 'size', spot.size, 'name', spot.hull, 'engine', spot.engine),
        spot.price, t.total, round(t.total * spot.done), stamp, stamp - spot.done * spot.hours * interval '1 hour', stamp
        FROM (SELECT ceil(spot.hours * 3600000 / spot.pace)::bigint AS total) AS t;
    IF spot.label = 'Ilmar' THEN
      INSERT INTO works(body_id, host_id, kind, payload, price, total_ms, done_ms, as_of, started_at, turn_at)
        SELECT spot.id, slip, 'item',
          jsonb_build_object('bodyId', spot.id, 'itemKey', 'jump_primer', 'hostId', slip, 'foundry', false),
          '{"steel_l":30000000,"silicon":20000000,"gold":5000000}', t.total, round(t.total * 0.45), stamp, stamp - interval '22 hours', stamp
          FROM (SELECT ceil(48 * 3600000 / 0.96)::bigint AS total) AS t;
    END IF;
  END LOOP;
END $$;
