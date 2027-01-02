-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19
-- Film only, immediately after yardMoves.sql at x120. The four works
-- enter the same store at the same instant, in catalogue grams. Setting
-- turn_at to that instant makes the first reading serve them from stock.
-- There is no auxiliary industry on this world. Only the two serial
-- clocks reserve a line. No completion event or inventory is planted.
DO $$
DECLARE
  home bodies%ROWTYPE;
  remote uuid;
  slip uuid;
  district uuid;
  forge uuid;
  ring uuid;
  gate uuid;
  tank bigint;
  stone text;
  stamp timestamptz := date_trunc('milliseconds',clock_timestamp());
  hour_ms integer := 3600000 / 120;
  unit_ms bigint;
  weapon_ms bigint;
  government float8;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.* INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id
     AND p.politics='militarist' AND b.seed='yard:starter:demo:91';
  IF EXISTS (SELECT FROM works WHERE body_id=home.id) THEN RAISE EXCEPTION 'Orders already placed'; END IF;
  SELECT id INTO STRICT remote FROM bodies WHERE owner_id=home.owner_id AND seed='yard:nacre:1';
  SELECT id INTO STRICT slip FROM buildings WHERE body_id=home.id AND key='shipyard' AND level=1;
  SELECT id INTO STRICT district FROM buildings WHERE body_id=home.id AND key='military_district' AND level=3;
  SELECT id INTO STRICT forge FROM buildings WHERE body_id=home.id AND key='weapon_foundry' AND level=3;
  SELECT id INTO STRICT ring FROM buildings WHERE body_id=home.id AND key='stargate_yard' AND level=3;
  stone := CASE home.climate WHEN 'poison' THEN 'crystal_nox' ELSE 'crystal_'||home.climate END;
  -- The posted crew at each site has settled. The personal ship governs.
  government := CASE home.size WHEN 'l' THEN 0.5 ELSE 1 END;
  unit_ms := round(12*hour_ms / (government*exp(-0.5*power((25.0/300-0.7)/0.35,2))));
  weapon_ms := round(42*hour_ms / (government*exp(-0.5*power((27.0/300-0.7)/0.35,2))));
  INSERT INTO unit_queue(district_id,unit_key,level,duration_ms)
    VALUES (district,'tank_combined',3,unit_ms) RETURNING id INTO tank;
  INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,created_at)
    VALUES (home.id,remote,home.owner_id,'building',stamp) RETURNING id INTO gate;
  INSERT INTO works(body_id,host_id,line_id,gate_id,kind,payload,price,total_ms,as_of,started_at,turn_at)
  VALUES
    (home.id,slip,NULL,NULL,'ship',
      jsonb_build_object('planetId',home.id,'hostId',slip,'playerId',home.owner_id,
        'category','combat','size','m','name','Alcyon','engine','cold'),
      '{"steel_l":90000000,"steel_h":20000000,"fuel_cells":40000000}',
      ceil(24*hour_ms / exp(-0.5*power((17.0/60-0.7)/0.35,2))),stamp,stamp,stamp),
    (home.id,district,district,NULL,'unit',
      jsonb_build_object('bodyId',home.id,'queue',tank::text,'unitKey','tank_combined','level',3),
      '{"steel_l":57000000}',unit_ms,stamp,stamp,stamp),
    (home.id,forge,forge,NULL,'item',
      jsonb_build_object('bodyId',home.id,'hostId',forge,'itemKey','weapon_l3','foundry',true),
      '{"steel_h":90000000,"fuel_cells":40000000}',weapon_ms,stamp,stamp,stamp),
    (home.id,ring,NULL,gate,'gate',
      jsonb_build_object('bodyId',home.id,'gateId',gate,'site','stargate_yard'),
      jsonb_build_object('steel_h',400000000,'fuel_cells',250000000,stone,100000000),
      ceil(48*hour_ms / exp(-0.5*power((28.0/400-0.7)/0.35,2))),stamp,stamp,stamp);
END $$;
