-- @spec docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206
-- @verifies docs/BACKLOG.md#O2-60 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.217 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.228 | docs/MANUAL_PLAN.md §10.206
-- The first hauler has the missing coolant. Only the captain unloads it.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id AND b.tiles>=6;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET name='Nacre',population=54,pop_children=0,pop_seniors=47.2,
    peoples='{"forged":{"actives":6.8,"seniors":47.2}}',trades='{}',clock_deadlines='{}',pop_as_of=now()
    WHERE id=home;
  INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,recipe,config,staffed_at)
    VALUES (home,'mine',3,'active',0,1,'extract:ore','{}',now()),
           (home,'mine',3,'active',1,1,'extract:carbon','{}',now()),
           (home,'mine',3,'active',2,1,'extract:hydrogen','{}',now()),
           (home,'crystal_extractor',1,'active',3,1,'extract:crystal_temperate','{}',now()),
           (home,'spaceport',1,'active',4,0,NULL,'{}',now()),
           (home,'waterworks',1,'active',5,0,'water','{}',now());
  INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of)
    SELECT home,good,100,100,now() FROM unnest(ARRAY['ore','carbon','hydrogen','crystal_temperate']) AS good
    ON CONFLICT(body_id,resource) DO UPDATE SET initial_t=100,amount_t=100,as_of=now();
  UPDATE planet_stock SET amount_t=0,rate_t_per_day=0,as_of=now() WHERE body_id=home;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    VALUES (home,'water',0,0,now()),(home,'fuel_cells',0.7,0,now()),(home,'silicon',1,0,now())
    ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=excluded.amount_t;
  UPDATE ships SET cargo='{"water":3}',docked_at=now()-interval '2 days'
    WHERE docked_body_id=home AND issued_name='hauler' AND hull_category='cargo' AND status='docked';
  IF NOT FOUND THEN RAISE EXCEPTION 'The first hauler must be at the quay'; END IF;
END $$;
