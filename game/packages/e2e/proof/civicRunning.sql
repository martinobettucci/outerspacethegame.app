-- @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20
-- @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20
-- Film at ×120 only, immediately after civicMoves.sql. The local council
-- has started each project. No hull, fitted module or grade is granted.
DO $$
DECLARE
  air buildings%ROWTYPE;
  yard buildings%ROWTYPE;
  player uuid;
  ticket uuid;
  project uuid;
  stamp timestamptz := date_trunc('milliseconds',clock_timestamp());
  hour_ms integer := 3600000 / 120;
  cycle_ms bigint;
  hull_ms bigint;
  due timestamptz;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT id INTO STRICT player FROM players WHERE email='demo@atg.local' AND politics='diplomatic';
  SELECT t.* INTO STRICT air FROM buildings t JOIN bodies b ON b.id=t.body_id
    WHERE b.seed='civic:wild:air:9' AND b.owner_id=player AND b.quality='C' AND t.key='terraformer'
      AND t.status='active' AND t.level=3 AND t.workforce=23;
  SELECT t.* INTO STRICT yard FROM buildings t JOIN bodies b ON b.id=t.body_id
    WHERE b.seed='civic:wild:ring:50' AND b.owner_id=player AND t.key='artificial_planet_yard'
      AND t.status='active' AND t.level=3 AND t.workforce=116;
  IF EXISTS (SELECT FROM works WHERE body_id IN (air.body_id,yard.body_id)) THEN
    RAISE EXCEPTION 'Orders already placed';
  END IF;
  -- Mature crews at the normal population scale, no specialist at either post.
  cycle_ms := ceil(24*hour_ms / exp(-0.5*power((23.0/300-0.7)/0.35,2)));
  hull_ms := ceil(60*24::bigint*hour_ms / exp(-0.5*power((116.0/500-0.7)/0.35,2)));
  due := stamp+cycle_ms*interval '1 millisecond';
  INSERT INTO terraform_cycles(body_id,building_id,owner_id,grade,started_at,due_at)
    VALUES (air.body_id,air.id,player,'C',stamp,due) RETURNING id INTO ticket;
  INSERT INTO events(due_at,kind,payload) VALUES
    (due,'terraform_complete',jsonb_build_object('bodyId',air.body_id,'orderId',ticket));

  INSERT INTO orbital_projects(body_id,revision,paid_steel,paid_cells,paid_crystal,paid_cores,started_at,ready_at)
    VALUES (yard.body_id,1,15000,8000,2000,10,stamp,stamp+hull_ms*interval '1 millisecond')
    RETURNING id INTO project;
  INSERT INTO works(body_id,host_id,kind,payload,price,total_ms,limit_ms,as_of,started_at,turn_at)
    VALUES (yard.body_id,yard.id,'habitat',
      jsonb_build_object('bodyId',yard.body_id,'projectId',project,'site','artificial_planet_yard',
        'cores',10,'mounted','[]'::jsonb,'priorCores',0,'prior','{}'::jsonb),
      '{"steel_h":15000000000,"fuel_cells":8000000000,"crystal_temperate":2000000000}',
      hull_ms,ceil(hull_ms/10.0),stamp,stamp,stamp);
END $$;
