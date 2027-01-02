-- @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155
-- @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155
-- One fresh, seeded proof sky per screen and language. The two captains
-- start with every ship stopped. Neither an order nor a report is staged.
DO $watch$
DECLARE
  host uuid;
  guest uuid;
  centre int;
  latitude CONSTANT int := 500000;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT id INTO STRICT host FROM players WHERE email='demo@atg.local';
  SELECT id INTO STRICT guest FROM players WHERE email='neighbor@atg.local';
  SELECT candidate INTO STRICT centre FROM generate_series(20000,980000,20000) AS candidate
    WHERE NOT EXISTS (SELECT FROM bodies WHERE abs(x-candidate)<1000 AND abs(y-latitude)<1000)
      AND NOT EXISTS (SELECT FROM ships WHERE abs(x-candidate)<1000 AND abs(y-latitude)<1000)
    ORDER BY candidate LIMIT 1;
  UPDATE bodies SET name='Sentry Bay' WHERE owner_id=host AND starter_primary;
  INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
    VALUES ('planet','Northreach',centre+135,latitude+2,'radar-ships-northreach','m','temperate','B',12);
  -- The visitor can see the destination through its own scout. The
  -- crossing is two parsecs off centre and clear of every line stop.
  INSERT INTO ships(owner_id,hull_category,name,x,y,status,probe_level,fuel) VALUES
    (host,'probe','Sentinel',centre,latitude,'idle',1,'{"cold":70}'),
    (guest,'probe','Swift',centre+10,latitude+10,'idle',1,'{"cold":70}'),
    (guest,'probe','Skua',centre+10,latitude+10,'idle',1,'{"cold":70}'),
    (guest,'probe','Farpoint',centre+135,latitude+2,'idle',1,'{"cold":70}'),
    (guest,'probe','Petrel',centre-135,latitude+2,'idle',1,'{"cold":70}');
END;
$watch$;
