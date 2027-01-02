-- @spec docs/BACKLOG.md#O1-102 | docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92, §14.156 | docs/SCHEMA.md §150
-- @verifies docs/BACKLOG.md#O1-102 | docs/BACKLOG.md#O1-103 | docs/DESIGN_SYSTEM_APP.md §14.97, §14.160 | docs/MANUAL_PLAN.md §10.79, §10.137
-- One fresh, seeded proof sky per view. Give the neighbour an outlying
-- colony clear of the starting systems, their shields and other radars.
DO $chain$
DECLARE
  explorer uuid;
  host uuid;
  colony uuid;
  freighter uuid;
  patrol uuid;
  centre int;
  latitude CONSTANT int := 500000;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT id INTO STRICT explorer FROM players WHERE email='demo@atg.local';
  SELECT id INTO STRICT host FROM players WHERE email='neighbor@atg.local';
  SELECT candidate INTO STRICT centre FROM generate_series(20000,980000,20000) AS candidate
    WHERE NOT EXISTS (SELECT FROM bodies WHERE abs(x-candidate)<1000 AND abs(y-latitude)<1000)
      AND NOT EXISTS (SELECT FROM ships WHERE abs(x-candidate)<1000 AND abs(y-latitude)<1000)
    ORDER BY candidate LIMIT 1;

  INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,
                     colonized_at,population,pop_children,pop_seniors,pop_as_of)
  VALUES ('planet','Solenne',centre,latitude,'explore-chain-solenne','m','temperate','B',12,host,
          now(),5000,350,120,now()) RETURNING id INTO colony;
  INSERT INTO deposits(body_id,resource,initial_t,amount_t) VALUES (colony,'ore',480,480);
  INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
  VALUES (colony,'warehouse',1,'active',50,0);
  INSERT INTO planet_stock(body_id,resource,amount_t) VALUES
    (colony,'water',120),(colony,'food_2',120),(colony,'med_2',24);

  -- The scout (60 pc) starts 100 pc from Solenne and 68 pc from Vigil.
  -- The visiting cargo ship (20 pc) cannot see Solenne from its berth.
  INSERT INTO ships(owner_id,hull_category,name,x,y,status,probe_level,fuel)
  VALUES (explorer,'probe','Kestrel',centre-100,latitude,'idle',1,'{"cold":70}');
  INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,engine_type,fuel,survival)
  VALUES (explorer,'cargo','s','Petrel',centre+32,latitude,'idle','cold','{"cold":60}',
          '{"water":0.014,"food_2":0.014,"oxygen":0.0084}') RETURNING id INTO freighter;
  INSERT INTO npcs(owner_id,people,role,rarity,bound_host_type,bound_host_id,gender,face)
  VALUES (explorer,'human','pilot','common','ship',freighter,'she',1);

  -- A crewed combat L has its own battery. In open space it fires on
  -- command with fuel aboard. Only a ground battery draws ammunition.
  INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,engine_type,fuel,survival)
  VALUES (host,'combat','l','Vigil',centre-32,latitude,'idle','cold','{"cold":400}',
          '{"water":0.48,"food_2":0.48,"oxygen":0.288}') RETURNING id INTO patrol;
  INSERT INTO npcs(owner_id,people,role,rarity,bound_host_type,bound_host_id,gender,face)
  SELECT host,'human','soldier','common','ship',patrol,'she',1 FROM generate_series(1,8);
END;
$chain$;
