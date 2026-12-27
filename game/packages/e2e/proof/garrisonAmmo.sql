-- @spec docs/BACKLOG.md#O4-25 | docs/COMBAT.md §30 | docs/DAT.md §14.151
-- @verifies docs/BACKLOG.md#O4-25 | docs/DAT.md §14.151 | docs/MANUAL_PLAN.md §10.130
-- State for garrisonAmmo.play.ts, on a local atg_dev_proof_ database only, right
-- after the seed. Each demonstration world gets one light turret in service and a
-- store that shows one state: demo@ fires at full power, lucky@ has ore alone,
-- neighbor@ has no ore.
INSERT INTO ground_units (body_id, owner_id, unit_key, level, hp, status, powered)
SELECT b.id, p.id, 'turret_light', 1, 150, 'installed', true
  FROM bodies b JOIN players p ON p.id = b.owner_id
 WHERE b.is_starter AND current_database() LIKE 'atg\_dev\_proof\_%'
   AND (p.email IN ('demo@atg.local', 'neighbor@atg.local') OR p.email LIKE 'lucky-%@atg.local');

INSERT INTO planet_stock (body_id, resource, amount_t, rate_t_per_day, as_of)
SELECT b.id, v.resource, v.amount, 0, now()
  FROM bodies b JOIN players p ON p.id = b.owner_id
  JOIN (VALUES
      ('demo@atg.local', 'ore', 30), ('demo@atg.local', 'carbon', 5), ('demo@atg.local', 'steel_l', 0.75),
      ('demo@atg.local', 'fuel_cells', 20),
      ('lucky', 'ore', 30), ('lucky', 'carbon', 0), ('lucky', 'steel_l', 0), ('lucky', 'fuel_cells', 20),
      ('neighbor@atg.local', 'ore', 0.15), ('neighbor@atg.local', 'carbon', 5),
      ('neighbor@atg.local', 'steel_l', 5), ('neighbor@atg.local', 'fuel_cells', 20)
    ) AS v(email, resource, amount)
    ON v.email = p.email OR (v.email = 'lucky' AND p.email LIKE 'lucky-%@atg.local')
 WHERE b.is_starter AND current_database() LIKE 'atg\_dev\_proof\_%'
ON CONFLICT (body_id, resource) DO UPDATE
   SET amount_t = excluded.amount_t, rate_t_per_day = 0, as_of = excluded.as_of;
