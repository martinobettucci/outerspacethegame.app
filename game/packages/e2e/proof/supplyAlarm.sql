-- @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205
-- @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205
-- One new development seed per visit. The pump draws from a store of air.
-- The captain can switch an idle ore mine to oxygen. It takes no crew
-- or supplies in this visit and no oxygen is arriving.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET name='Lume', size='s', quality='B', climate='temperate', tiles=greatest(tiles,3),
    population=1700, pop_children=630, pop_seniors=150, pop_as_of=now(), colonized_at=now(),
    illness=0, peoples='{}', trades='{}', clock_deadlines='{}', unemp_over_days=0 WHERE id=home;
  INSERT INTO tech_unlocks(body_id,node_key)
    SELECT home, unnest(ARRAY['mine','waterworks','residential']) ON CONFLICT DO NOTHING;
  INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of)
    VALUES (home,'oxygen',500,500,now()),(home,'ore',500,500,now())
    ON CONFLICT (body_id,resource) DO UPDATE SET initial_t=500,amount_t=500,rate_t_per_day=0,as_of=now();
  UPDATE planet_stock SET amount_t=0, rate_t_per_day=0, as_of=now() WHERE body_id=home;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    VALUES (home,'water',4,0,now()),(home,'hydrogen',160,0,now()),(home,'oxygen',18,0,now()),
           (home,'food_2',200,0,now()),(home,'med_2',30,0,now())
    ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=excluded.amount_t;
  INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,recipe,run_pct,staffed_at)
    VALUES (home,'waterworks',2,'active',0,84,'water',10,now()),
           (home,'residential',2,'active',1,26,NULL,100,now()),
           (home,'mine',1,'active',2,0,'extract:ore',100,now());
  UPDATE events SET due_at=now()+interval '1 day' WHERE kind='pop_daily'
    AND processed_at IS NULL AND payload->>'bodyId'=home::text;
  INSERT INTO events(due_at,kind,payload) VALUES (now(),'stock_edge',jsonb_build_object('bodyId',home));
END $$;
