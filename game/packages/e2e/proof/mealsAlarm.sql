-- @spec docs/BACKLOG.md#O5-27 | docs/DAT.md §14.98
-- @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98
-- @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.111
-- State for mealsAlarm.play.ts, on a local atg_dev_proof_ database only, right
-- after the seed. The demo world has no farm. It holds a little of each food, a
-- few days of real meals for its Humans and its Vess together.
INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
SELECT b.id, v.resource, v.amount, now()
  FROM bodies b JOIN players p ON p.id = b.owner_id,
       (VALUES ('food_1', 0.6), ('food_2', 0.3), ('food_3', 0.1)) AS v(resource, amount)
 WHERE p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%'
ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = excluded.amount_t, as_of = excluded.as_of;
