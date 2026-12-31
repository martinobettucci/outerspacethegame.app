-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230
-- One new, local seeded world per run. A world has one probe pad, so each
-- stands on a world of its own: level one at home, ready, with an empty rack; a
-- damaged level two on Sarn with one probe above; level three on Ilmar with a
-- probe of each kind above and the goods for an accessory; one on Tovik that is
-- short of silicon and has the goods for its next level; and one on Varna whose
-- five starts of the day are used. Every probe above a world has its receipt,
-- as an order leaves one: old ones on Sarn and Ilmar, those of today on Varna.
-- No works, no accessory and no departure is written here: the captain orders
-- them during the visit. The four new worlds copy the residents and the size of
-- the home world, and their seeds let a pad reach level three and make its
-- accessories. The crews are the best ones for 350 residents, and every store
-- lasts longer than the visit.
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
  UPDATE bodies SET name = 'Calder' WHERE id = home.id RETURNING * INTO STRICT home;

  FOR spot IN SELECT * FROM (VALUES
    ('Sarn', 'hot', 'probe-room-two-1'), ('Ilmar', 'cold', 'probe-room-three-2'),
    ('Tovik', 'hot', 'probe-room-short-1'), ('Varna', 'cold', 'probe-room-spent-1')
  ) AS w(label, climate, seed) LOOP
    INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
        population, pop_children, pop_seniors, peoples, pop_as_of, colonized_at, created_at)
      SELECT 'planet', spot.label, at.x, at.y, spot.seed, home.size, spot.climate, home.quality, home.tiles, home.owner_id,
        home.population, home.pop_children, home.pop_seniors, home.peoples, now(), now() - interval '400 days', clock_timestamp()
      FROM (SELECT home.x + reach * cos(turn) AS x, home.y + reach * sin(turn) AS y, reach
              FROM generate_series(27, 60, 3) AS reach, generate_series(0, 6, 0.7) AS turn) AS at
      WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x - at.x) < 4 AND abs(o.y - at.y) < 4)
      ORDER BY at.reach, at.x LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'No free place for %', spot.label; END IF;
  END LOOP;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, node FROM bodies, unnest(ARRAY['telescope', 'probe_pad', 'gear_probe_cradle']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 40), ('oxygen', 40), ('food_1', 30), ('food_3', 10), ('fuel_cells', 6), ('fuel_cold', 20)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The crew, then ore, silicon, light steel and carbon.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 14, 60, 40, 0, 0), ('Sarn', 2, 34, 120, 70, 0, 0), ('Ilmar', 3, 70, 150, 100, 30, 0),
    ('Tovik', 1, 14, 60, 4, 0, 20), ('Varna', 1, 14, 40, 25, 0, 0)
  ) AS s(label, tier, crew, ore, silicon, steel, carbon) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = 0, unemp_over_days = 0 WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'ore', spot.ore, 0, now()), (spot.id, 'silicon', spot.silicon, 0, now()),
             (spot.id, 'steel_l', spot.steel, 0, now()), (spot.id, 'carbon', spot.carbon, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    -- A pad stands on a service pier: it takes no plot.
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
      VALUES (spot.id, 'probe_pad', spot.tier, NULL, 'active', spot.crew, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';

  -- A probe hovers over the world that made it, with a quarter of its tank.
  WITH launched AS (
    INSERT INTO ships(owner_id, hull_category, name, x, y, status, hover_body_id, probe_level, fuel, created_at)
      SELECT home.owner_id, 'probe', 'Probe', w.x, w.y, 'hovering', w.id, p.kind, '{"cold":17.5}', now() - p.ago
        FROM bodies w JOIN (VALUES
          ('Sarn', 2, interval '9 days'),
          ('Ilmar', 1, interval '21 days'), ('Ilmar', 2, interval '16 days'), ('Ilmar', 3, interval '11 days'),
          ('Varna', 1, interval '7 hours'), ('Varna', 1, interval '6 hours'), ('Varna', 1, interval '5 hours'),
          ('Varna', 1, interval '4 hours'), ('Varna', 1, interval '3 hours')
        ) AS p(label, kind, ago) ON p.label = w.name AND w.owner_id = home.owner_id
      RETURNING id, hover_body_id, created_at
  )
  INSERT INTO probe_builds(probe_id, body_id, built_at) SELECT id, hover_body_id, created_at FROM launched;
END $$;
