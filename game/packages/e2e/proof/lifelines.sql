-- @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205
-- @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205
-- The first waterworks must clear an actual alarm. The untouched opening
-- stocks last longer than the forecast. Leave every construction cost intact.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id AND b.tiles>=2;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE planet_stock SET amount_t=CASE resource WHEN 'water' THEN 2 WHEN 'food_1' THEN 2
      WHEN 'food_3' THEN 0.5 ELSE 0 END, as_of=now()
    WHERE body_id=home AND resource IN ('water','food_1','food_2','food_3');
END $$;
