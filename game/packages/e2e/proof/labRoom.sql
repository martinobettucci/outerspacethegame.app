-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §§14.223, 14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223
-- One new, local seeded world per run. A world has one lab and one lab makes one
-- medicine, so each stands on a world of its own: level one at home on the first
-- medicine, a damaged level two on Sarn on the second, level three on Ilmar on
-- the third, one on Tovik that has no sulfur, and one on Orsa whose colony has a
-- full store. The captain orders an accessory at home during the visit: the
-- steel, the silicon and the phosphor that it takes are here, and the four
-- accessories of a lab are studied. The captain also changes the medicine there: the ingredient of
-- each one is in store. The four new worlds copy the residents and the size of
-- the home world, and their seeds let the lab stand at its level. The one on
-- Tovik can still grow. The crews are the best ones for 350 residents. Every
-- store that is not full stays under the level that slows work, and lasts longer
-- than the visit. Orsa holds a little more than its room: its residents eat
-- there, and the store is still full when the captain leaves.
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
    ('Sarn', 'hot', 'lab-room-two-1'), ('Ilmar', 'cold', 'lab-room-three-4'),
    ('Tovik', 'hot', 'lab-room-short-2'), ('Orsa', 'cold', 'lab-room-full-5')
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
    SELECT id, node FROM bodies, unnest(ARRAY['waterworks', 'lab']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT home.id, unnest(ARRAY['gear_cryo_larder', 'gear_med_synth', 'gear_apothecary_still', 'gear_cryo_stasis_pod']) ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('oxygen', 60), ('food_1', 40)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The lab of each world, then the tonnes of water, of the three ingredients and of the medicine that it makes.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 28, 'med_1', 24, 26, 20, 30, 14), ('Sarn', 2, 67, 'med_2', 40, 0, 52, 0, 46),
    ('Ilmar', 3, 140, 'med_3', 110, 0, 0, 90, 60), ('Tovik', 1, 28, 'med_2', 24, 0, 0, 0, 5),
    ('Orsa', 2, 67, 'med_1', 50, 48, 0, 0, 320)
  ) AS s(label, tier, crew, product, water, lithium, sulfur, phosphor, made) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'water', spot.water, 0, now()), (spot.id, 'lithium', spot.lithium, 0, now()),
             (spot.id, 'sulfur', spot.sulfur, 0, now()), (spot.id, 'phosphor', spot.phosphor, 0, now()),
             (spot.id, spot.product, spot.made, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
      VALUES (spot.id, 'lab', spot.tier, 0, 'active', spot.crew, 100, spot.product, now() - interval '400 days');
  END LOOP;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home.id, 'steel_l', 30, 0, now()), (home.id, 'silicon', 25, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The rest of the room of Orsa is under ore, and 20 tonnes more. The room without a depot follows the size of the world.
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, 'ore', (CASE b.size WHEN 's' THEN 800 WHEN 'm' THEN 1000 ELSE 1200 END) + 20 - sum(s.amount_t), 0, now()
      FROM bodies b JOIN planet_stock s ON s.body_id = b.id AND s.resource <> 'ore'
     WHERE b.owner_id = home.owner_id AND b.name = 'Orsa' GROUP BY b.id, b.size
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';
END $$;
