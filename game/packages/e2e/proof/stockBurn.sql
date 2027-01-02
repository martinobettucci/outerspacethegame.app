-- @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192
-- @verifies docs/BACKLOG.md#O5-45 | docs/DESIGN_SYSTEM_APP.md §14.194 | docs/MANUAL_PLAN.md §10.172
-- One smelter at its best team on the empty starter world, ore to spare and two
-- star fuels in store. Every order happens on screen.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id AND b.tiles>0;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'smelter') ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    VALUES (home,'ore',300,0,now()),(home,'carbon',120,0,now()),
      (home,'fuel_cold',60,0,now()),(home,'fuel_hot',4,0,now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=now();
  INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,recipe,staffed_at)
    VALUES (home,'smelter',1,0,'active',35,100,'steel_l',now()-interval '400 days');
END $$;
