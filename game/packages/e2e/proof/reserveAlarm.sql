-- @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98
-- @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98
-- @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.111
-- State for reserveAlarm.play.ts, on a local atg_dev_proof_ database only, right
-- after the seed. The home world of the demo captain turns hostile with no air
-- in store. A farm of staple rations covers both peoples, and the crew of a hull that holds
-- above the world takes more than the surplus from the food store.
UPDATE bodies b SET climate = 'hot' FROM players p
 WHERE p.id = b.owner_id AND p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%';

-- The other goods leave the depot, so that the farm has room for its crop.
DELETE FROM planet_stock s USING bodies b, players p
 WHERE s.body_id = b.id AND p.id = b.owner_id AND p.email = 'demo@atg.local'
   AND s.resource IN ('oxygen', 'ore', 'hydrogen', 'fuel_cold') AND current_database() LIKE 'atg\_dev\_proof\_%';

INSERT INTO buildings (body_id, key, level, tile_index, status, recipe, workforce, run_pct)
SELECT b.id, 'farm', 1, 0, 'active', 'food_1', 1, 26
  FROM bodies b JOIN players p ON p.id = b.owner_id
 WHERE p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%';

INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
SELECT b.id, v.resource, v.amount, now()
  FROM bodies b JOIN players p ON p.id = b.owner_id,
       (VALUES ('food_1', 1), ('food_3', 20), ('carbon', 20), ('phosphor', 20)) AS v(resource, amount)
 WHERE p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%'
ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = excluded.amount_t, as_of = excluded.as_of;

-- The hull carries no air of its own, so the world feeds its crew without any.
UPDATE ships s SET status = 'hovering', hover_body_id = b.id, docked_body_id = NULL, docked_at = NULL, x = b.x, y = b.y,
    survival = s.survival - 'oxygen'
  FROM bodies b, players p
 WHERE s.owner_id = p.id AND b.owner_id = p.id AND s.name = 'First hauler' AND b.id = s.docked_body_id
   AND p.email = 'demo@atg.local' AND current_database() LIKE 'atg\_dev\_proof\_%';

INSERT INTO npcs (owner_id, people, role, rarity, bound_host_type, bound_host_id, gender, face)
SELECT n.owner_id, 'human', 'engineer', 'common', 'ship', n.bound_host_id, n.gender, n.face
  FROM npcs n JOIN ships s ON s.id = n.bound_host_id JOIN players p ON p.id = s.owner_id,
       generate_series(1, 200) AS k
 WHERE p.email = 'demo@atg.local' AND s.name = 'First hauler' AND current_database() LIKE 'atg\_dev\_proof\_%';
