-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229
-- One new, local seeded world per run. A world has one research center, so each
-- stands on a world of its own: level one at home, a damaged level two on Sarn,
-- level three on Ilmar, and one on Tovik that is short of crew and has the goods
-- for its next level. No order, work or study is written here: the captain gives
-- the orders during the visit. The three new worlds copy the size of the home
-- world, and their seeds let a center grow and make its accessory. The crews are
-- the best ones for the level. Ilmar has more residents, because a full crew of
-- level three is larger than all the adults of a young world. Every store lasts
-- longer than the visit.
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
    ('Sarn', 'hot', 'research-room-two-4', 0.6, 1.0), ('Ilmar', 'cold', 'research-room-three-13', 2.6, 1.6), ('Tovik', 'temperate', 'research-room-short-2', 4.4, 1.0)
  ) AS w(label, climate, seed, bearing, crowd) LOOP
    INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
        population, pop_children, pop_seniors, pop_as_of, colonized_at, created_at)
      SELECT 'planet', spot.label, at.x, at.y, spot.seed, home.size, spot.climate, home.quality, home.tiles, home.owner_id,
        home.population * spot.crowd, home.pop_children * spot.crowd, home.pop_seniors * spot.crowd, now(), now() - interval '400 days', clock_timestamp()
      FROM (SELECT home.x + reach * cos(turn) AS x, home.y + reach * sin(turn) AS y, reach, turn
              FROM generate_series(30, 75, 5) AS reach, generate_series(spot.bearing, spot.bearing + 1.2, 0.2) AS turn) AS at
      WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x - at.x) < 4 AND abs(o.y - at.y) < 4)
      ORDER BY at.reach, at.turn LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'No free place for %', spot.label; END IF;
  END LOOP;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, node FROM bodies, unnest(ARRAY['lab', 'research_center', 'gear_survey_suite']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 14), ('oxygen', 14), ('food_1', 10), ('food_3', 6)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The crew, then ore, silicon, fuel cells and gold: an accessory at home, the next level on Tovik.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 50, 5, 35, 0, 12), ('Sarn', 2, 120, 5, 0, 0, 0), ('Ilmar', 3, 250, 5, 0, 0, 0), ('Tovik', 1, 20, 450, 300, 150, 0)
  ) AS s(label, tier, crew, ore, silicon, cells, gold) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = 0, unemp_over_days = 0 WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'ore', spot.ore, 0, now()), (spot.id, 'silicon', spot.silicon, 0, now()),
             (spot.id, 'fuel_cells', spot.cells, 0, now()), (spot.id, 'gold', spot.gold, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
      VALUES (spot.id, 'research_center', spot.tier, 0, 'active', spot.crew, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';
END $$;
