-- @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191
-- @verifies docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM_APP.md §14.213 | docs/MANUAL_PLAN.md §10.191
-- Two seeded worlds, both housed and fed. The first captain's is far from its
-- shares; the neighbour's is one point of its adults short of them. Their daily
-- count is due at once: the server itself opens the class of each. At the pace
-- of one, no other count comes during the visits.
DO $$
DECLARE
  captain record;
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  FOR captain IN SELECT * FROM (VALUES
    ('demo@atg.local', 60, 0.0), ('neighbor@atg.local', 20, 0.19)
  ) AS c(email, engineers, trained) LOOP
    SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
     WHERE p.email=captain.email AND b.starter_primary AND b.starter_owner_id=p.id;
    IF NOT EXISTS (SELECT 1 FROM buildings WHERE body_id=home AND key='residential' AND status='active') THEN
      INSERT INTO buildings(body_id,key,level,status,tile_index,workforce,config)
        SELECT home,'residential',1,'active',min(t),0,'{}' FROM generate_series(0,15) t
         WHERE NOT EXISTS (SELECT 1 FROM buildings WHERE body_id=home AND tile_index=t);
    END IF;
    UPDATE bodies SET trades=jsonb_build_object(
        'target', jsonb_build_object('civilian',100-captain.engineers,'engineer',captain.engineers,
          'medic',0,'official',0,'soldier',0),
        'active', jsonb_build_object('engineer',
          floor((population-pop_children-pop_seniors)*captain.trained)::int))
     WHERE id=home;
    INSERT INTO planet_stock(body_id,resource,amount_t)
      SELECT home, good, 20 FROM unnest(ARRAY['food_1','food_2','food_3','fuel_cells']) good
      ON CONFLICT (body_id,resource) DO UPDATE
        SET amount_t=greatest(planet_stock.amount_t,excluded.amount_t), as_of=now();
    UPDATE events SET due_at=now() WHERE processed_at IS NULL AND kind='pop_daily'
      AND lower(payload->>'bodyId')=lower(home::text);
    IF NOT FOUND THEN
      INSERT INTO events(due_at,kind,payload) VALUES (now(),'pop_daily',jsonb_build_object('bodyId',home));
    END IF;
  END LOOP;
END $$;
