-- @spec docs/BACKLOG.md#O5-21 | docs/BACKLOG.md#O2-39 | docs/DAT.md §14.104
-- @verifies docs/BACKLOG.md#O5-21 | docs/DESIGN_SYSTEM_APP.md §14.122
-- State for farHabitat.play.ts, on a local atg_dev_proof_ database only, right
-- after `prepareCareer.ts orbital standing`. That career leaves no human on the
-- yard world. Same head count and ages, shared out between the three peoples
-- (the humans are whoever is not listed).
UPDATE bodies SET peoples = jsonb_build_object(
  'vess', jsonb_build_object('children', pop_children*0.3, 'actives', (population-pop_children-pop_seniors)*0.3, 'seniors', pop_seniors*0.3),
  'forged', jsonb_build_object('children', 0, 'actives', (population-pop_children-pop_seniors)*0.2, 'seniors', 0))
WHERE name = 'Rysh' AND current_database() LIKE 'atg\_dev\_proof\_%';
