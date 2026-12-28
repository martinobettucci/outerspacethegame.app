-- @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15
-- @verifies docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.157, 14.174 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/MOVEMENTS.md §02 | docs/ANIMATION.md §23 | docs/AUDIO_PLAN.md §15
-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148
-- One new demonstration world per visit or service test. The six live
-- concessions all have stock. The last, exhausted one must stay dark.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id = home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET tiles = greatest(tiles, 11) WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'mine'), (home, 'farm') ON CONFLICT DO NOTHING;
  INSERT INTO deposits(body_id, resource, initial_t, amount_t)
    SELECT home, resource, 12000, CASE WHEN resource = 'gold' THEN 0 ELSE 12000 END
      FROM unnest(ARRAY['carbon', 'lithium', 'ore', 'hydrogen', 'oxygen', 'deuterium', 'gold']) AS d(resource)
    ON CONFLICT (body_id, resource) DO UPDATE SET initial_t = EXCLUDED.initial_t, amount_t = EXCLUDED.amount_t,
      rate_t_per_day = 0, as_of = now();
  -- Leave enough headroom at the fast clock for the same orders to be read.
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'carbon', 70, 0, now()), (home, 'water', 80, 0, now()), (home, 'phosphor', 45, 0, now()),
           (home, 'sulfur', 45, 0, now()), (home, 'silicon', 45, 0, now()), (home, 'food_1', 18, 0, now()),
           (home, 'oxygen', 12, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  -- 189 of the 191 active residents, including eight on the separator.
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, lines, staffed_at)
    SELECT home, kind, tier, plot, 'active', crew, 100, product, foods::jsonb, now() - interval '400 days'
    FROM (VALUES
      ('mine', 1, 0, 12, 'extract:carbon', NULL),
      ('mine', 2, 1, 16, 'extract:lithium', NULL),
      ('mine', 3, 2, 30, 'extract:ore', NULL),
      ('mine', 1, 3, 10, 'extract:hydrogen', NULL),
      ('mine', 2, 4, 14, 'extract:oxygen', NULL),
      ('mine', 3, 5, 18, 'extract:deuterium', NULL),
      ('mine', 3, 6, 8, 'generic_mine', NULL),
      ('farm', 1, 7, 12, 'food_1', NULL),
      ('farm', 2, 8, 20, 'food_1', '[{"recipe":"food_1","on":true},{"recipe":"food_2","on":true}]'),
      ('farm', 3, 9, 45, 'food_1', '[{"recipe":"food_1","on":true},{"recipe":"food_2","on":true},{"recipe":"food_3","on":true}]'),
      ('mine', 1, 10, 4, 'extract:gold', NULL)
    ) AS sites(kind, tier, plot, crew, product, foods);
END $$;
