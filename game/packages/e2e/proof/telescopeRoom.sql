-- @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §14.237
-- @verifies docs/BACKLOG.md#O1-122 | docs/DAT.md §14.226 | docs/DESIGN_SYSTEM_APP.md §14.237
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224
-- One new, local seeded world per run. A world has one telescope, so each
-- stands on a world of its own, far enough from the others to have other
-- neighbours: level one at home, a damaged level two on Sarn, level three on
-- Ilmar, and one on Tovik with too few people. The captain orders an accessory
-- at home and an upgrade on Tovik during the visit: their goods are here, and
-- the accessory is studied. The three new worlds copy the residents and the
-- size of the home world, and their seeds let the telescope reach level three.
-- Every store lasts longer than the visit.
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
    ('Sarn', 'hot', 'telescope-room-two-1', 90, 0.6), ('Ilmar', 'cold', 'telescope-room-three-1', 150, 2.6), ('Tovik', 'temperate', 'telescope-room-short-2', 45, 4.4)
  ) AS w(label, climate, seed, far, bearing) LOOP
    INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
        population, pop_children, pop_seniors, peoples, pop_as_of, colonized_at, created_at)
      SELECT 'planet', spot.label, at.x, at.y, spot.seed, home.size, spot.climate, home.quality, home.tiles, home.owner_id,
        home.population, home.pop_children, home.pop_seniors, home.peoples, now(), now() - interval '400 days', clock_timestamp()
      FROM (SELECT home.x + reach * cos(turn) AS x, home.y + reach * sin(turn) AS y, reach, turn
              FROM generate_series(spot.far, spot.far + 45, 5) AS reach, generate_series(spot.bearing, spot.bearing + 1.2, 0.2) AS turn) AS at
      WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x - at.x) < 4 AND abs(o.y - at.y) < 4)
      ORDER BY at.reach, at.turn LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'No free place for %', spot.label; END IF;
  END LOOP;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, node FROM bodies, unnest(ARRAY['telescope', 'gear_signal_mirror']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 40), ('oxygen', 40), ('food_1', 30), ('food_3', 15), ('silicon', 40), ('gold', 8), ('ore', 40)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The crew of each telescope and the Forged of its world. Three people are too few on Tovik.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 10, 0), ('Sarn', 2, 24, 40), ('Ilmar', 3, 50, 60), ('Tovik', 1, 3, 20)
  ) AS s(label, tier, crew, forged) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = 0, unemp_over_days = 0,
      peoples = jsonb_build_object('vess', '{"children":12,"actives":50,"seniors":15}'::jsonb)
        || CASE WHEN spot.forged > 0 THEN jsonb_build_object('forged', jsonb_build_object('actives', spot.forged, 'seniors', 0)) ELSE '{}' END
     WHERE id = spot.id;
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
      VALUES (spot.id, 'telescope', spot.tier, 0, 'active', spot.crew, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';
END $$;
