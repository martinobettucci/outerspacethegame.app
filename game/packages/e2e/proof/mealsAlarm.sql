-- @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98
-- @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.111
-- State for mealsAlarm.play.ts, on a local atg_dev_proof_ database only, right
-- after the seed. A food farm and a silicon mine keep the emergency diet of the
-- Vess of the demo world going, and about two days of cultured meals are left.
INSERT INTO buildings (body_id, key, level, tile_index, status, recipe, workforce)
SELECT b.id, v.key, 1, v.tile, 'active', v.recipe, 40
  FROM bodies b JOIN players p ON p.id = b.owner_id,
       (VALUES ('farm', 0, 'food_1'), ('mine', 1, 'extract:silicon')) AS v(key, tile, recipe)
 WHERE p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%';

INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
SELECT b.id, v.resource, v.amount, now()
  FROM bodies b JOIN players p ON p.id = b.owner_id,
       (VALUES ('food_3', 0.1), ('carbon', 30), ('phosphor', 30)) AS v(resource, amount)
 WHERE p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%'
ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = excluded.amount_t, as_of = excluded.as_of;
