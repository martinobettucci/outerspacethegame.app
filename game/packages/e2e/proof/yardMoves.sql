-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18
-- A fresh migrated and seeded proof world. The service test places the
-- orders itself. The filmed visit adds yardRunning.sql before login.
DO $$
DECLARE
  home bodies%ROWTYPE;
  remote uuid;
  stone text;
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
  -- A military government grants both arms orders. The four buildings
  -- have a local level cap of three on this draw, including the shipyard.
  UPDATE players SET politics='militarist' WHERE id=home.owner_id;
  UPDATE bodies SET seed='yard:starter:demo:91', tiles=greatest(tiles,7),
    peoples=peoples-'forged', chassis_order=0 WHERE id=home.id;
  INSERT INTO tech_unlocks(body_id,node_key)
    SELECT home.id, unnest(ARRAY['depot','warehouse','spaceport','shipyard','military_district',
      'unit_tank_combined','weapon_foundry','stargate_yard'])
    ON CONFLICT DO NOTHING;
  -- The second end has no yard. The travelling order belongs at home.
  INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,
      population,pop_children,pop_seniors,peoples,pop_as_of,colonized_at,created_at)
    SELECT 'planet','Nacre',spot.x,spot.y,'yard:nacre:1',home.size,'temperate',home.quality,home.tiles,
      home.owner_id,home.population,home.pop_children,home.pop_seniors,home.peoples-'forged',
      now(),now()-interval '400 days',clock_timestamp()
      FROM (SELECT home.x + reach*cos(turn) AS x, home.y + reach*sin(turn) AS y, reach
        FROM generate_series(6,60,3) AS reach, generate_series(0,6,0.7) AS turn) AS spot
      WHERE NOT EXISTS (SELECT FROM bodies b WHERE abs(b.x-spot.x)<3 AND abs(b.y-spot.y)<3)
      ORDER BY spot.reach,spot.x LIMIT 1 RETURNING id INTO remote;
  IF remote IS NULL THEN RAISE EXCEPTION 'No free place for Nacre'; END IF;

  -- Leave enough free hands for the level change and retirements. The
  -- warehouse holds the tank and can receive the medium hull on delivery.
  INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,recipe,staffed_at)
    SELECT home.id,kind,tier,plot,'active',crew,100,product,now()-interval '400 days'
      FROM (VALUES
        ('shipyard',1,0,17,'engine_cold'), ('military_district',3,1,25,NULL),
        ('weapon_foundry',3,2,27,NULL), ('stargate_yard',3,3,28,NULL),
        ('warehouse',3,4,8,NULL), ('depot',3,5,30,NULL), ('depot',3,6,30,NULL)
      ) AS sites(kind,tier,plot,crew,product);
  stone := CASE home.climate WHEN 'poison' THEN 'crystal_nox' ELSE 'crystal_'||home.climate END;
  UPDATE planet_stock SET amount_t=least(amount_t,1),rate_t_per_day=0,as_of=now() WHERE body_id=home.id;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    VALUES (home.id,'ore',235,0,now()),(home.id,'steel_l',350,0,now()),(home.id,'steel_h',535,0,now()),
      (home.id,'fuel_cells',390,0,now()),(home.id,stone,110,0,now()),
      (home.id,'water',60,0,now()),(home.id,'oxygen',40,0,now()),(home.id,'food_1',40,0,now()),
      (remote,'water',60,0,now()),(remote,'food_1',40,0,now())
    ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=now();
END $$;
