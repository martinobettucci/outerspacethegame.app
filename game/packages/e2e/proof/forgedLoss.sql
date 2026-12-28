-- @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157
-- @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157
-- A fresh local demonstration world with births, spare parts and room for
-- a workshop. Once the captain signs in, only the captain can change it.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id AND b.tiles>=7;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;

  -- Keep the original pyramid and jobs. Of the 350k residents, 54k are Forged.
  UPDATE bodies SET peoples='{"forged":{"actives":28.4,"seniors":25.6},
    "vess":{"children":12,"actives":50,"seniors":15}}'::jsonb,
    chassis_order=0, illness=0, unemp_over_days=0, colonized_at=now()
    WHERE id=home;
  INSERT INTO tech_unlocks(body_id,node_key)
    VALUES (home,'mine'),(home,'residential'),(home,'workshop') ON CONFLICT DO NOTHING;
  INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,config,staffed_at)
    VALUES (home,'residential',1,'active',5,10,'{}',now()-interval '400 days');
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    VALUES (home,'ore',50,0,now()),(home,'silicon',30,0,now()),(home,'steel_l',30,0,now()),
      (home,'fuel_cells',30,0,now()),(home,'food_1',30,0,now()),(home,'food_3',30,0,now()),
      (home,'water',30,0,now()),(home,'oxygen',30,0,now())
    ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=GREATEST(planet_stock.amount_t,EXCLUDED.amount_t),
      rate_t_per_day=0,as_of=now();
END $$;
