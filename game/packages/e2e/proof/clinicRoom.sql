-- @spec docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §14.212
-- @verifies docs/BACKLOG.md#O1-59 | docs/BACKLOG.md#O1-122 | docs/DAT.md §§14.204, 14.235 | docs/DESIGN_SYSTEM_APP.md §14.212
-- One new, local seeded world per run. Illness and medicine belong to a whole
-- world and each world has one clinic, so each stands on a world of its own:
-- level one at home with a little illness, a damaged level two on Sarn with
-- much illness, level three on Ilmar with some, and one on Tovik that has no
-- medicine left. The captain takes the crew away during the visit. The three
-- new worlds copy the residents and the size of the home world, and their
-- seeds let the clinic grow. The crews are the best ones for 350 residents.
-- Illness changes once a day only, and every store lasts longer than the visit.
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
    ('Sarn', 'hot', 'clinic-room-two-5'), ('Ilmar', 'cold', 'clinic-room-three-3'), ('Tovik', 'hot', 'clinic-room-short-1')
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
    SELECT id, node FROM bodies, unnest(ARRAY['lab', 'clinic']) AS node
     WHERE owner_id = home.owner_id ON CONFLICT DO NOTHING;
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home.id;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    SELECT b.id, item, tons, 0, now() FROM bodies b,
      (VALUES ('water', 60), ('oxygen', 60), ('food_1', 40), ('food_3', 20)) AS store(item, tons)
     WHERE b.owner_id = home.owner_id
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();

  -- The crew, the Forged of the world, who are never ill, its illness, and its three medicines in tonnes.
  FOR spot IN SELECT b.id, s.* FROM bodies b JOIN (VALUES
    (home.name, 1, 28, 0, 0.02, 0.5, 0.12, 0.05), ('Sarn', 2, 67, 40, 0.36, 0.3, 0.05, 0.2),
    ('Ilmar', 3, 140, 60, 0.2, 0.1, 0.4, 0.3), ('Tovik', 1, 28, 20, 0.24, 0, 0, 0)
  ) AS s(label, tier, crew, forged, ill, bandages, sachets, cold) ON s.label = b.name AND b.owner_id = home.owner_id LOOP
    UPDATE bodies SET illness = spot.ill, unemp_over_days = 0,
      peoples = jsonb_build_object('vess', '{"children":12,"actives":50,"seniors":15}'::jsonb)
        || CASE WHEN spot.forged > 0 THEN jsonb_build_object('forged', jsonb_build_object('actives', spot.forged, 'seniors', 0)) ELSE '{}' END
     WHERE id = spot.id;
    INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
      VALUES (spot.id, 'med_1', spot.bandages, 0, now()), (spot.id, 'med_2', spot.sachets, 0, now()), (spot.id, 'med_3', spot.cold, 0, now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
    INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, staffed_at)
      VALUES (spot.id, 'clinic', spot.tier, 0, 'active', spot.crew, now() - interval '400 days');
  END LOOP;
  UPDATE buildings b SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
    FROM bodies w WHERE w.id = b.body_id AND w.owner_id = home.owner_id AND w.name = 'Sarn';
END $$;
