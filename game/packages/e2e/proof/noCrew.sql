-- @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174
-- @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/MANUAL_PLAN.md §10.152
-- A single source of drinking water. Part of the crew can be sent back
-- without displacing another team. Deliveries and orders happen on screen.
DO $$
DECLARE
  home uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT b.id INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE p.email='demo@atg.local' AND b.starter_primary AND b.starter_owner_id=p.id AND b.tiles>0;
  IF EXISTS (SELECT 1 FROM buildings WHERE body_id=home) THEN
    RAISE EXCEPTION 'The starter world must still be empty';
  END IF;
  INSERT INTO tech_unlocks(body_id, node_key) VALUES (home, 'waterworks') ON CONFLICT DO NOTHING;
  INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of)
    VALUES (home,'water',2,0,now()),(home,'hydrogen',80,0,now()),(home,'oxygen',60,0,now())
    ON CONFLICT (body_id, resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,rate_t_per_day=0,as_of=now();
  INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,run_pct,recipe,staffed_at)
    VALUES (home,'waterworks',2,0,'active',48,100,'water',now()-interval '400 days');
END $$;
