-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225
-- One new, local seeded world per run. A world has one station, so each stands
-- on a world of its own: level one at home on a calm watch, a damaged level two
-- on Sarn, level three on Ilmar, and one on Tovik that is short of crew and has
-- the goods for its next level. Over Ilmar stand a warship of the neighbour
-- without a crew, which neither fires nor leaves, a hauler of the same captain
-- and a small combat hull of the visitor. No battle, order, work or report is
-- written here: the captain orders the article, the works and the fire during
-- the visit. The three new worlds copy the residents and the size of the home
-- world, and their seeds let a station grow and make its two accessories. The
-- crews are the best ones for 350 residents, and every store lasts longer than
-- the visit.
DO $$
DECLARE
  home bodies%ROWTYPE;
  watch bodies%ROWTYPE;
  guest uuid;
  spot record;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  SELECT id INTO STRICT guest FROM players WHERE email = 'neighbor@atg.local';
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET name = 'Calder' WHERE id = home.id RETURNING * INTO STRICT home;

  FOR spot IN SELECT * FROM (VALUES
    ('Sarn', 'hot', 'obs-room-two-1'), ('Ilmar', 'cold', 'obs-room-three-9'), ('Tovik', 'hot', 'obs-room-short-11')
  ) AS w(label, climate, seed) LOOP
    INSERT INTO bodies(body_type, name, x, y, seed, size, climate, quality, tiles, owner_id,
        population, pop_children, pop_seniors, peoples, pop_as_of, colonized_at, created_at)
      SELECT 'planet', spot.label, at.x, at.y, spot.seed, home.size, spot.climate, home.quality, home.tiles, home.owner_id,
        home.population, home.pop_children, home.pop_seniors, home.peoples, now(), now() - interval '400 days', clock_timestamp()
      -- Further apart than two stations of level three can see.
      FROM (SELECT home.x + reach * cos(turn) AS x, home.y + reach * sin(turn) AS y, reach
              FROM generate_series(27, 60, 3) AS reach, generate_series(0, 6, 0.7) AS turn) AS at
      WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x - at.x) < 3 AND abs(o.y - at.y) < 3)
        AND NOT EXISTS (SELECT 1 FROM bodies o WHERE o.owner_id = home.owner_id AND (o.x - at.x) ^ 2 + (o.y - at.y) ^ 2 < 26 ^ 2)
      ORDER BY at.reach, at.x LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'No free place for %', spot.label; END IF;
  END LOOP;

  INSERT INTO tech_unlocks(body_id, node_key)
    SELECT id, node FROM bodies, unnest(ARRAY['telescope', 'obs_station', 'gear_flare_dampers', 'gear_beacon_transponder']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 40), ('oxygen', 40), ('food_1', 30), ('food_3', 10), ('fuel_cells', 6)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The crew, then ore, light steel, silicon and gold: shots, an article, or the next level.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 28, 5, 2, 0, 0), ('Sarn', 2, 67, 5, 2, 0, 0), ('Ilmar', 3, 140, 20, 40, 40, 8), ('Tovik', 1, 12, 100, 0, 70, 0)
  ) AS s(label, tier, crew, ore, steel, silicon, gold) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = 0, unemp_over_days = 0 WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'ore', spot.ore, 0, now()), (spot.id, 'steel_l', spot.steel, 0, now()),
             (spot.id, 'silicon', spot.silicon, 0, now()), (spot.id, 'gold', spot.gold, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
      VALUES (spot.id, 'obs_station', spot.tier, 0, 'active', spot.crew, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';

  INSERT INTO ground_units(body_id, owner_id, unit_key, level, hp, status, powered)
    SELECT b.id, home.owner_id, g.unit, 1, g.hp, 'installed', true FROM bodies b JOIN (VALUES
      (home.name, 'turret_light', 150), (home.name, 'tank_antiair', 220), ('Sarn', 'cannon', 200),
      ('Ilmar', 'turret_light', 150), ('Ilmar', 'turret_heavy', 400), ('Ilmar', 'tank_antiair', 220)
    ) AS g(label, unit, hp) ON g.label = b.name AND b.owner_id = home.owner_id;

  SELECT * INTO STRICT watch FROM bodies WHERE owner_id = home.owner_id AND name = 'Ilmar';
  -- Near its own home a young captain is under protection, and nobody may fire at the ship.
  IF EXISTS (SELECT 1 FROM bodies WHERE owner_id = guest AND (x - watch.x) ^ 2 + (y - watch.y) ^ 2 <= 100 ^ 2) THEN
    RAISE EXCEPTION 'Ilmar is too near the neighbour';
  END IF;
  INSERT INTO ships(owner_id, hull_category, hull_size, name, x, y, status, hover_body_id, engine_type, fuel, survival,
      combat_posture, combat_retaliate, combat_evade) VALUES
    (guest, 'combat', 'l', 'Ash Petrel', watch.x, watch.y, 'hovering', watch.id, 'cold', '{"cold":60}',
      '{"water":20,"food_2":20,"oxygen":20}', 'hold', false, false),
    (guest, 'cargo', 's', 'Lanterne', watch.x - 6, watch.y + 4, 'idle', NULL, 'cold', '{"cold":60}',
      '{"water":0.48,"food_2":0.48,"oxygen":0.288}', 'hold', false, false),
    (home.owner_id, 'combat', 's', 'Kestrel', watch.x + 4, watch.y - 3, 'idle', NULL, 'cold', '{"cold":30}',
      '{"water":0.2,"food_2":0.2,"oxygen":0.1}', 'hold', false, false);
END $$;
