-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237
-- @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §§14.207, 14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207
-- One new, local seeded world per run. A world has the one crystal of its
-- climate and a deposit has one extractor, so each extractor stands on a world
-- of its own: level one at home over a deposit with a few hours left, a damaged
-- level two on Sarn, level three on Ilmar, and one on Tovik that its empty
-- deposit has stopped. The three new worlds copy the residents and the size of
-- the home world. Their seeds let an extractor reach level three. The crews are
-- the best ones for 350 residents, and every store lasts longer than the visit.
DO $$
DECLARE
  home bodies%ROWTYPE;
  spot record;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id AND b.climate = 'temperate';
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;

  FOR spot IN SELECT * FROM (VALUES
    ('Sarn', 'hot', 'extractor-room-hot-1'), ('Ilmar', 'cold', 'extractor-room-cold-5'), ('Tovik', 'hot', 'extractor-room-dry-1')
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

  DELETE FROM deposits WHERE body_id = home.id AND resource LIKE 'crystal\_%';
  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, 'crystal_extractor' FROM bodies WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 90), ('oxygen', 90), ('food_1', 60)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- What the ground still holds, what the racks hold, and the crew.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 'crystal_temperate', 6, 4, 24, 1, 12), ('Sarn', 'crystal_hot', 9000, 5400, 60, 2, 29),
    ('Ilmar', 'crystal_cold', 12000, 10800, 140, 3, 60), ('Tovik', 'crystal_hot', 800, 0, 9, 1, 12)
  ) AS s(label, crystal, initial, amount, stored, tier, crew) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    INSERT INTO deposits(body_id, resource, initial_t, amount_t) VALUES (spot.id, spot.crystal, spot.initial, spot.amount);
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of) VALUES (spot.id, spot.crystal, spot.stored, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
      VALUES (spot.id, 'crystal_extractor', spot.tier, 0, 'active', spot.crew, 100, 'extract:' || spot.crystal, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';
END $$;
