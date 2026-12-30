-- @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195
-- @verifies docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195
-- Run after onePanel.sql. The same smelter can make one converter today.
-- A second converter still has its own file on the chart.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id = b.owner_id
   WHERE p.email = 'demo@atg.local' AND b.starter_primary AND b.starter_owner_id = p.id;
  IF NOT EXISTS (SELECT 1 FROM buildings WHERE body_id = home AND key = 'smelter' AND recipe = 'steel_l')
     OR EXISTS (SELECT 1 FROM tech_unlocks WHERE body_id = home AND node_key = 'gear_smelting_run') THEN
    RAISE EXCEPTION 'Expected the new smelter and the outstanding study';
  END IF;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'gear_arc_furnace') ON CONFLICT DO NOTHING;
END $$;
