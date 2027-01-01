-- @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13
-- @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13
-- Six independent hosts, one private warehouse and one shared store.
-- This starter draw admits the foundry at level three and the router
-- study. The personal craft governs the military line. One of the
-- foundries is going up a level. The captain suspended those works.
DO $$
DECLARE
  home bodies%ROWTYPE;
  stamp timestamptz := date_trunc('milliseconds', clock_timestamp());
  site record;
  host uuid;
  total bigint;
  government float8;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id;
  IF EXISTS (SELECT FROM buildings WHERE body_id=home.id)
    OR EXISTS (SELECT FROM works WHERE body_id=home.id)
    OR NOT EXISTS (SELECT FROM ships WHERE owner_id=home.owner_id AND hull_category='personal'
      AND status='docked' AND docked_body_id=home.id) THEN
    RAISE EXCEPTION 'Start with bare ground and the personal craft at home';
  END IF;
  UPDATE players SET politics='militarist' WHERE id=home.owner_id;
  -- Keep the same size, climate, grade and seven minerals as the
  -- demonstration world. Match their amounts to the new draw.
  UPDATE bodies SET seed='foundry:starter:demo:77', size='s', climate='temperate', quality='D', tiles=10, illness=0,
    unemp_over_days=0, peoples=peoples-'forged', chassis_order=0 WHERE id=home.id RETURNING * INTO STRICT home;
  UPDATE deposits AS d SET resource=ground.resource, initial_t=ground.tonnes, amount_t=ground.tonnes, as_of=stamp
    FROM (VALUES ('ore', 3822), ('carbon', 3948), ('hydrogen', 4475), ('oxygen', 4496),
                 ('silicon', 3904), ('crystal_temperate', 2379), ('gold', 3153)) AS ground(resource, tonnes)
   WHERE d.body_id=home.id AND (d.resource=ground.resource OR (d.resource='lithium' AND ground.resource='gold'));
  INSERT INTO tech_unlocks(body_id,node_key)
    SELECT home.id, unnest(ARRAY['depot','warehouse','spaceport','military_district','weapon_foundry','gear_salvo_router'])
    ON CONFLICT DO NOTHING;

  -- Tonnes remaining after the paid part of the orders below. Heavy steel
  -- alone ran out. The two lighter weapons and the board can still run.
  UPDATE planet_stock SET amount_t=least(amount_t,1),rate_t_per_day=0,as_of=stamp WHERE body_id=home.id;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    SELECT home.id,good,tons,0,stamp FROM (VALUES
      ('water',60),('oxygen',60),('food_1',40),('food_3',15),('ore',50),
      ('steel_l',150),('steel_h',0),('silicon',23),('fuel_cells',92),('gold',13)
    ) AS stock(good,tons)
    ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=EXCLUDED.as_of;
  INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,staffed_at)
    VALUES (home.id,'warehouse',1,6,'active',14,stamp-interval '400 days');
  -- The level change keeps the lower building. Its normal day and cost
  -- are those of a level-two order with no workers or other benefit.
  INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
    VALUES (home.id,'weapon_foundry',1,4,'constructing',0,
      '{"upgradeTo":2,"worksMs":86400000}') RETURNING id INTO host;
  INSERT INTO works(body_id,building_id,kind,price,total_ms,done_ms,as_of,started_at,state,terms)
    VALUES (home.id,host,'level','{"steel_h":375000000,"fuel_cells":225000000,"gold":30000000}',
      86400000,21600000,stamp,stamp-interval '6 hours','suspended',
      '{"key":"weapon_foundry","level":2,"industry":1,"engineer":0,"dayMs":86400000}');

  -- Full days, settled hands, no post bonus. The duration is fixed when
  -- the order enters the line. An idle bench has no order at all.
  government := CASE home.size WHEN 'l' THEN 0.5 ELSE 1 END;
  FOR site IN SELECT * FROM (VALUES
    (0,1,42, 60,168,'weapon_l2',   '{"steel_l":60000000,"fuel_cells":15000000}'::jsonb,0.47),
    (1,2,46,144, 84,'weapon_l2',   '{"steel_l":60000000,"fuel_cells":15000000}'::jsonb,0.79),
    (2,3,51,300, 42,'salvo_router','{"steel_l":25000000,"silicon":15000000}'::jsonb,0.72),
    (3,1,14, 60,168,'weapon_l3',   '{"steel_h":90000000,"fuel_cells":40000000}'::jsonb,0.21),
    (5,1,14, 60,168,NULL,NULL,0)
  ) AS s(plot,tier,crew,optimal,hours,item,price,share) ORDER BY plot LOOP
    INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,staffed_at)
      VALUES (home.id,'weapon_foundry',site.tier,site.plot,'active',site.crew,100,stamp-interval '400 days')
      RETURNING id INTO host;
    IF site.item IS NULL THEN CONTINUE; END IF;
    total := round(site.hours*3600000.0 / (government*exp(-0.5*power((site.crew::float8/site.optimal-0.7)/0.35,2))));
    INSERT INTO works(body_id,host_id,line_id,kind,payload,price,total_ms,done_ms,as_of,started_at,turn_at)
      VALUES (home.id,host,host,'item',
        jsonb_build_object('bodyId',home.id,'hostId',host,'foundry',true,'itemKey',site.item),site.price,
        total,round(total*site.share),stamp,stamp-round(total*site.share)*interval '1 millisecond',stamp);
    IF site.plot=1 THEN
      UPDATE buildings SET combat_hp=1,incident_at=stamp,condition_revision=condition_revision+1 WHERE id=host;
      -- A later ticket on the same host waits behind the seated piece.
      INSERT INTO works(body_id,host_id,line_id,kind,payload,price,total_ms,as_of,started_at,turn_at)
        VALUES (home.id,host,host,'item',
          jsonb_build_object('bodyId',home.id,'hostId',host,'foundry',true,'itemKey','salvo_router'),
          '{"steel_l":25000000,"silicon":15000000}',total,stamp,stamp,stamp);
    END IF;
  END LOOP;
  INSERT INTO events(due_at,kind,payload) VALUES (stamp,'stock_edge',jsonb_build_object('bodyId',home.id));
END $$;
