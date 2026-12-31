-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215
-- @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215
-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 | docs/DESIGN_SYSTEM_APP.md §14.203
-- One new, local seeded world per run. Five mines on plots 0 to 4: an ore pit
-- whose deposit has a few hours left, a dry extraction with a damaged structure,
-- a well, an Autonomous Generic Mine, and a mine that its empty deposit has stopped.
-- The deposits of the demo world are replaced, so the list of the planet panel
-- and the faces of the mines tell the same thing. The sulfur has none: a mine
-- fitted for it gathers traces. The ordinary mines have their best crews for 350 residents
-- and leave some adults free. The store stays under the level that slows work.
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
  UPDATE bodies SET tiles = greatest(tiles, 5) WHERE id = home;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'mine') ON CONFLICT DO NOTHING;
  DELETE FROM deposits WHERE body_id = home;
  INSERT INTO deposits(body_id, resource, initial_t, amount_t)
    VALUES (home, 'ore', 12, 4), (home, 'carbon', 6000, 5100), (home, 'hydrogen', 9000, 6300),
           (home, 'uranium', 400, 400), (home, 'gold', 300, 0);
  UPDATE planet_stock SET amount_t = least(amount_t, 12), rate_t_per_day = 0, as_of = now() WHERE body_id = home;
  INSERT INTO planet_stock(body_id, resource, amount_t, rate_t_per_day, as_of)
    VALUES (home, 'ore', 40, 0, now()), (home, 'carbon', 70, 0, now()), (home, 'hydrogen', 60, 0, now()),
           (home, 'water', 60, 0, now()), (home, 'oxygen', 40, 0, now()), (home, 'food_1', 18, 0, now()),
           (home, 'gold', 9, 0, now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = EXCLUDED.amount_t, rate_t_per_day = 0, as_of = now();
  INSERT INTO buildings(body_id, key, level, tile_index, status, workforce, run_pct, recipe, staffed_at)
    SELECT home, 'mine', tier, plot, 'active', crew, 100, product, CASE WHEN crew > 0 THEN now() - interval '400 days' END
    FROM (VALUES
      (1, 0, 12, 'extract:ore'),
      (2, 1, 29, 'extract:carbon'),
      (3, 2, 60, 'extract:hydrogen'),
      (3, 3, 0, 'generic_mine'),
      (1, 4, 12, 'extract:gold')
    ) AS sites(tier, plot, crew, product);
  UPDATE buildings SET combat_hp = 1, incident_at = now(), condition_revision = condition_revision + 1
   WHERE body_id = home AND tile_index = 1;
END $$;
