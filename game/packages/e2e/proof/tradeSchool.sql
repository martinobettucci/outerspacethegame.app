-- @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140
-- @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.146, 14.163 | docs/MANUAL_PLAN.md §10.140
-- One local seeded world per visit. There are no meals ashore, a full
-- cargo hold at the quay and no order for a class. No change during play.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id;
  INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,config)
    VALUES(home,'residential',1,'active',5,0,'{}');
  UPDATE ships SET cargo='{"food_1":3}'::jsonb
    WHERE docked_body_id=home AND issued_name='hauler' AND hull_category='cargo' AND hull_size='s' AND status='docked';
  IF NOT FOUND THEN RAISE EXCEPTION 'The first hauler must be at the quay'; END IF;
  UPDATE planet_stock SET amount_t=0, rate_t_per_day=0, as_of=now()
    WHERE body_id=home AND resource IN ('food_1','food_2','food_3');
END $$;
