-- @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/MANUAL_PLAN.md §10.192
-- @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214
-- On a freshly seeded proof database only. Name the neighbour's home, give
-- the neighbour a banner, leave one of its haulers over Demo's home and one of
-- Demo's probes in sight of the neighbour's home.
DO $$
DECLARE
  host uuid;
  demo uuid;
  banner uuid;
  home record;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT id INTO STRICT host FROM players WHERE email='neighbor@atg.local';
  UPDATE bodies SET name='Solenne' WHERE owner_id=host AND starter_primary;
  IF NOT FOUND THEN RAISE EXCEPTION 'Missing neighbour home'; END IF;
  INSERT INTO factions(owner_id,name,tag,crest,charter,minted_at)
    VALUES(host,'Free Harbours','FH','orbit','Every crew finds a dock here.',now())
    RETURNING id INTO banner;
  INSERT INTO faction_members(faction_id,player_id,role) VALUES(banner,host,'owner');
  SELECT b.x,b.y INTO STRICT home FROM bodies b JOIN players p ON p.id=b.owner_id
    WHERE p.email='demo@atg.local' AND b.starter_primary;
  INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,engine_type,fuel,survival)
  VALUES (host,'cargo','s','Lanterne',home.x,home.y,'idle','cold','{"cold":60}',
          '{"water":0.48,"food_2":0.48,"oxygen":0.288}');
  SELECT id INTO STRICT demo FROM players WHERE email='demo@atg.local';
  INSERT INTO ships(owner_id,hull_category,name,x,y,status,probe_level,fuel)
  SELECT demo,'probe','Kestrel',x-30,y,'idle',1,'{"cold":70}' FROM bodies WHERE owner_id=host AND starter_primary;
END $$;
