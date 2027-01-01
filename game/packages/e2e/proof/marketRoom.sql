-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237
-- @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.236 | docs/DESIGN_SYSTEM_APP.md §§14.222, 14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222
-- One new, local seeded world per run, with one market on each of four worlds.
-- At home a level one trades close to its limit, next to the first hauler. The
-- damaged level two on Sarn has a slot at its limit and a free one, and no hull.
-- The level three on Ilmar has a slot that trades, a sealed auction and a pool,
-- a hull at the quay and the warehouse that the lot came from. On Tovik nothing is
-- left of what the slot hands out, and no hull is there. The neighbour made the
-- trades some hours ago and has left. The three new worlds copy the residents and
-- the size of the home world, and their seeds let the market grow. The crews are the
-- best ones for 350 residents. A trade counts for a whole day and the auction ends
-- in two, so nothing changes by itself during the visit.
DO $$
DECLARE
  home bodies%ROWTYPE;
  spot record;
  neighbour uuid;
  hall uuid;
  store uuid;
  sale uuid;
  article uuid := gen_random_uuid();
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  SELECT id INTO STRICT neighbour FROM players WHERE email = 'neighbor@atg.local';
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM ships WHERE docked_body_id = home.id AND status = 'docked' AND hull_category = 'cargo') THEN
    RAISE EXCEPTION 'The first hauler must be at the quay';
  END IF;

  FOR spot IN SELECT * FROM (VALUES
    ('Sarn', 'hot', 'market-room-two-1'), ('Ilmar', 'cold', 'market-room-three-1'), ('Tovik', 'hot', 'market-room-short-1')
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
    SELECT id, node FROM bodies, unnest(ARRAY['market', 'warehouse']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 60), ('oxygen', 60), ('food_1', 40), ('food_3', 20), ('ore', 30)) AS goods(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- What the first slot of each world takes and hands out, its limit of the day,
  -- what was traded today at that rate, and what is left to hand out.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 28, 0, 'ore', 'water', 40, 36, 60), ('Sarn', 2, 67, 40, 'water', 'ore', 20, 20, 30),
    ('Ilmar', 3, 140, 60, 'silicon', 'steel_l', 50, 20, 25), ('Tovik', 1, 28, 20, 'water', 'steel_l', 40, 10, 0)
  ) AS s(label, tier, crew, forged, takes, hands, most, traded, left_t) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = 0, unemp_over_days = 0,
      peoples = jsonb_build_object('vess', '{"children":12,"actives":50,"seniors":15}'::jsonb)
        || CASE WHEN spot.forged > 0 THEN jsonb_build_object('forged', jsonb_build_object('actives', spot.forged, 'seniors', 0)) ELSE '{}' END
     WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of) VALUES (spot.id, spot.hands, spot.left_t, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at, config)
      VALUES (spot.id, 'market', spot.tier, 0, 'active', spot.crew, now() - interval '400 days',
        jsonb_build_object('slots', jsonb_build_array(jsonb_build_object('give', spot.takes, 'get', spot.hands, 'rate', 0.5,
          'dailyLimitT', spot.most, 'absoluteLimitT', 0, 'whitelist', '[]'::jsonb,
          'rateUpdatedAtMs', floor(extract(epoch FROM now() - interval '30 days') * 1000)))))
      RETURNING id INTO hall;
    INSERT INTO exchange_slot_policy(market_id, slot_index, priced_at) VALUES (hall, 0, now() - interval '30 days');
    INSERT INTO trades(market_building_id, body_id, trader, slot_index, gave_resource, gave_t, got_resource, got_t, created_at)
      VALUES (hall, spot.id, neighbour, 0, spot.takes, spot.traded, spot.hands, spot.traded * 0.5, now() - interval '3 hours');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';

  -- Ilmar: its pool in the third slot, its hull, then the article under seal in the second one.
  SELECT w.id, w.x, w.y, b.id AS market INTO STRICT spot FROM bodies w JOIN buildings b ON b.body_id = w.id
   WHERE w.owner_id = home.owner_id AND w.name = 'Ilmar';
  UPDATE buildings SET config = jsonb_set(config, '{slots}', (config->'slots') || jsonb_build_array(NULL, jsonb_build_object(
      'mode', 'amm', 'pool', jsonb_build_object('x', 'gold', 'y', 'carbon', 'rx', 60.1, 'ry', 90,
        'seededAtMs', floor(extract(epoch FROM now() - interval '30 days') * 1000)),
      'dailyLimitT', 40, 'absoluteLimitT', 0, 'whitelist', '[]'::jsonb)))
   WHERE id = spot.market;
  INSERT INTO exchange_liquidity(market_id, slot_index, player_id, units) VALUES (spot.market, 2, home.owner_id, 1);
  INSERT INTO exchange_slot_policy(market_id, slot_index, visitor_lp) VALUES (spot.market, 2, false);
  INSERT INTO trades(market_building_id, body_id, trader, slot_index, gave_resource, gave_t, got_resource, got_t, created_at)
    VALUES (spot.market, spot.id, neighbour, 2, 'carbon', 15, 'gold', 11.9, now() - interval '2 hours');
  INSERT INTO ships(owner_id, hull_category, hull_size, name, x, y, status, docked_body_id, docked_at, engine_type, fuel, survival)
    VALUES (home.owner_id, 'cargo', 'm', 'Long Errand', spot.x, spot.y, 'docked', spot.id, now() - interval '5 hours', 'cold',
      '{"cold":60}', '{"water":0.48,"food_2":0.48,"oxygen":0.288}');
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at, config)
    VALUES (spot.id, 'warehouse', 1, 1, 'active', 20, now() - interval '400 days', '{"visibility":"public"}') RETURNING id INTO store;
  INSERT INTO exchange_listings(body_id, market_id, slot_index, seller_id, port_owner_id, warehouse_id, asset_kind, asset_id, lot,
      resource, reserve_t, bond_cells, created_at, ends_at, fuel_rates)
    VALUES (spot.id, spot.market, 1, home.owner_id, home.owner_id, store, 'item', article,
      jsonb_build_object('kind', 'item', 'id', article, 'key', 'ram_scoop', 'name', 'Ram scoop', 'warehouseId', store, 'public', true),
      'gold', 8, 1, now() - interval '4 hours', now() + interval '2 days', '{"fuel_cold":2,"fuel_hot":2,"fuel_gas":2}') RETURNING id INTO sale;
  INSERT INTO events(due_at, kind, payload) VALUES (now() + interval '2 days', 'exchange_close', jsonb_build_object('listingId', sale));
END $$;
