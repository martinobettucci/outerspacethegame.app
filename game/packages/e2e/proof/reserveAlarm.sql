-- @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205
-- @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.227 | docs/MANUAL_PLAN.md §10.205
-- @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98
-- @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98
-- @verifies docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/MANUAL_PLAN.md §10.111
-- Two independent readings. A colony that loses both living peoples for
-- lack of air cannot tell us when they will eat their last meal.
DO $$
DECLARE
  home bodies%ROWTYPE;
  dry uuid;
  hauler uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;

  INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,
      population,pop_children,pop_seniors,peoples,pop_as_of,colonized_at,created_at)
    SELECT 'planet','Silex',at.x,at.y,'reserve-air',home.size,'hot',home.quality,home.tiles,home.owner_id,
      350,64,95,'{"vess":{"children":12,"actives":50,"seniors":15}}',now(),now(),clock_timestamp()
      FROM (SELECT home.x+reach*cos(turn) AS x,home.y+reach*sin(turn) AS y,reach
              FROM generate_series(6,60,3) AS reach,generate_series(0,6,0.7) AS turn) AS at
     WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x-at.x)<3 AND abs(o.y-at.y)<3)
     ORDER BY at.reach,at.x LIMIT 1 RETURNING id INTO dry;
  IF dry IS NULL THEN RAISE EXCEPTION 'No free place for Silex'; END IF;
  INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
    VALUES (dry,'food_1',50,now()),(dry,'water',50,now());

  -- The farm covers its residents even after several counts. The visiting
  -- crew consumes the last food in store, beyond what the harvest leaves.
  UPDATE bodies SET name='Prairie',climate='temperate',size='s',pop_as_of=now() WHERE id=home.id;
  INSERT INTO buildings(body_id,key,level,tile_index,status,recipe,workforce,run_pct,staffed_at)
    VALUES (home.id,'farm',1,0,'active','food_1',25,5,now()-interval '400 days');
  INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
    SELECT home.id,good,amount,now() FROM (VALUES
      ('food_1',0.4),('food_2',0),('food_3',0.15),('water',100),('carbon',60),('phosphor',60)) AS v(good,amount)
    ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=excluded.amount_t,as_of=now();
  UPDATE ships SET status='hovering',hover_body_id=home.id,docked_body_id=NULL,docked_at=NULL,x=home.x,y=home.y
    WHERE owner_id=home.owner_id AND name='First hauler' AND docked_body_id=home.id RETURNING id INTO STRICT hauler;
  INSERT INTO npcs(owner_id,people,role,rarity,bound_host_type,bound_host_id,gender,face)
    SELECT n.owner_id,'human','engineer','common','ship',hauler,n.gender,n.face
      FROM npcs n, generate_series(1,200) AS k
     WHERE n.bound_host_id=hauler AND n.bound_host_type='ship';
END $$;
