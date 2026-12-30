-- @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196
-- @verifies docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196
-- One captain can visit both colonies. The first is hungry. Its count
-- opens a class on the empty table. The other has no housing and no water,
-- but enough fuel cells and spare parts. A fresh pair for each order at ×1.
DO $$
DECLARE
  home bodies%ROWTYPE;
  foundry uuid;
  shares jsonb := '{"civilian":40,"engineer":60,"medic":0,"official":0,"soldier":0}';
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id AND b.tiles>=3;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home.id) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  UPDATE bodies SET name='Mira', peoples='{"vess":{"children":12,"actives":50,"seniors":15},
    "forged":{"actives":30,"seniors":10}}', trades=jsonb_build_object('target',shares,'active','{}'::jsonb)
    WHERE id=home.id;
  INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,config,staffed_at)
    VALUES (home.id,'residential',1,'active',0,10,'{}',now()-interval '400 days');
  INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,
      population,pop_children,pop_seniors,peoples,trades,pop_as_of,colonized_at,created_at)
    SELECT 'planet','Nacre',at.x,at.y,'forged-world-1',home.size,'hot',home.quality,home.tiles,home.owner_id,
      220,0,20,'{"forged":{"actives":200,"seniors":20}}',
      jsonb_build_object('target',shares,'active','{"engineer":120}'::jsonb),
      now(),now()-interval '400 days',clock_timestamp()
      FROM (SELECT home.x+reach*cos(turn) AS x,home.y+reach*sin(turn) AS y,reach
              FROM generate_series(6,60,3) AS reach,generate_series(0,6,0.7) AS turn) AS at
     WHERE NOT EXISTS (SELECT 1 FROM bodies o WHERE abs(o.x-at.x)<3 AND abs(o.y-at.y)<3)
     ORDER BY at.reach,at.x LIMIT 1 RETURNING id INTO foundry;
  IF foundry IS NULL THEN RAISE EXCEPTION 'No free place for Nacre'; END IF;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    SELECT world,good,CASE WHEN good IN ('fuel_cells','silicon') THEN 40
      WHEN world=home.id AND good IN ('water','oxygen') THEN 40 ELSE 0 END,0,now()
    FROM unnest(ARRAY[home.id,foundry]) AS world,
         unnest(ARRAY['water','oxygen','food_1','food_2','food_3','fuel_cells','silicon']) AS good
    ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=excluded.amount_t,rate_t_per_day=0,as_of=now();
  UPDATE events SET due_at=now() WHERE processed_at IS NULL AND kind='pop_daily'
    AND lower(payload->>'bodyId')=lower(home.id::text);
  IF NOT FOUND THEN
    INSERT INTO events(due_at,kind,payload) VALUES (now(),'pop_daily',jsonb_build_object('bodyId',home.id));
  END IF;
END $$;
