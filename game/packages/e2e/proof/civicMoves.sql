-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20
-- New migrated proof career. Keep orders for the service to place.
-- A personal ship and three separate councils can license all six sites.
DO $$
DECLARE
  home bodies%ROWTYPE;
  colony record;
  target uuid;
  district uuid;
  shore uuid;
  air uuid;
  yard uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id;
  IF EXISTS (SELECT FROM buildings WHERE body_id=home.id)
    OR EXISTS (SELECT FROM works WHERE body_id=home.id)
    OR EXISTS (SELECT FROM bodies WHERE owner_id=home.owner_id AND id<>home.id)
    OR EXISTS (SELECT FROM npcs WHERE bound_host_type='planet' AND bound_host_id=home.id)
    OR NOT EXISTS (SELECT FROM ships WHERE owner_id=home.owner_id AND hull_category='personal'
      AND status='docked' AND docked_body_id=home.id) THEN
    RAISE EXCEPTION 'Start with bare ground and the personal craft at home';
  END IF;

  district := home.id;
  UPDATE players SET politics='diplomatic' WHERE id=home.owner_id;
  UPDATE bodies SET name='Aster', seed='civic:starter:demo:14', size='m', tiles=greatest(tiles,6),
    peoples=peoples-'forged', chassis_order=0 WHERE id=district;
  -- Each of the other worlds has its own natural plans, slots and governor.
  FOR colony IN SELECT * FROM (VALUES
    ('Beryl','civic:wild:market:3','l','merchant'),
    ('Cirrus','civic:wild:air:9','m','pilot'),
    ('Dione','civic:wild:ring:50','m','engineer')
  ) AS council(title,draw,grade,post) LOOP
    INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,
        population,pop_children,pop_seniors,peoples,pop_as_of,colonized_at,created_at)
      SELECT 'planet',colony.title,spot.x,spot.y,colony.draw,colony.grade,'temperate','C',home.tiles,
        home.owner_id,home.population,home.pop_children,home.pop_seniors,home.peoples-'forged',
        now(),now()-interval '400 days',clock_timestamp()
      FROM (SELECT home.x + reach*cos(turn) AS x, home.y + reach*sin(turn) AS y, reach
        FROM generate_series(6,60,3) AS reach, generate_series(0,6,0.7) AS turn) AS spot
      WHERE NOT EXISTS (SELECT FROM bodies b WHERE abs(b.x-spot.x)<3 AND abs(b.y-spot.y)<3)
      ORDER BY spot.reach,spot.x LIMIT 1 RETURNING id INTO target;
    IF target IS NULL THEN RAISE EXCEPTION 'No free orbit'; END IF;
    INSERT INTO npcs(owner_id,people,role,rarity,bound_host_type,bound_host_id,stat_rolls,gender,face)
      VALUES (home.owner_id,'human',colony.post,'common','planet',target,'{}','she',1);
    CASE colony.title
      WHEN 'Beryl' THEN shore := target;
      WHEN 'Cirrus' THEN air := target;
      WHEN 'Dione' THEN yard := target;
    END CASE;
  END LOOP;
  INSERT INTO tech_unlocks(body_id,node_key)
    SELECT district, unnest(ARRAY['depot','market','diplomatic_district','faction_hq'])
    UNION ALL SELECT shore, unnest(ARRAY['depot','market','casino','artificial_land'])
    UNION ALL SELECT air, unnest(ARRAY['waterworks','lab','terraformer'])
    UNION ALL SELECT yard, unnest(ARRAY['depot','spaceport','shipyard','stargate_yard','artificial_planet_yard'])
    ON CONFLICT DO NOTHING;
  INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,recipe,staffed_at)
    SELECT world,kind,tier,plot,'active',crew,100,NULL,now()-interval '400 days'
    FROM (VALUES
      (district,'diplomatic_district',1,0,28), (district,'faction_hq',3,1,92),
      (shore,'casino',3,0,115), (shore,'artificial_land',3,NULL,0),
      (air,'terraformer',3,0,23), (yard,'artificial_planet_yard',3,0,116)
    ) AS sites(world,kind,tier,plot,crew);

  -- The habitat pays as it advances. These are the first deliveries only.
  UPDATE planet_stock SET amount_t=least(amount_t,1),rate_t_per_day=0,as_of=now() WHERE body_id=district;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    SELECT world,good,qty,0,now() FROM unnest(ARRAY[district,shore,air,yard]) AS colonies(world)
      CROSS JOIN (VALUES ('water',60),('oxygen',40),('food_1',40)) AS provisions(good,qty)
    UNION ALL SELECT world,good,qty,0,now() FROM (VALUES
      (district,'ore',380), (district,'steel_l',155), (district,'gold',32), (district,'fuel_cells',170),
      (shore,'fuel_cells',300), (yard,'steel_h',475), (yard,'fuel_cells',255), (yard,'crystal_temperate',65)
    ) AS goods(world,good,qty)
    ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=now();
END $$;
