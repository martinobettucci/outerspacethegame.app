-- @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189
-- @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189
-- @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/DAT.md §14.182 | docs/SCHEMA.md §161
-- @verifies docs/BACKLOG.md#O3-15 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159
-- On the disposable sky alone, shorten the distance so each whole trip
-- fits a played visit. Registration, pilots, tanks and channel are from
-- the seed. No term, order, arrival or event is inserted by this fixture.
DO $route$
DECLARE
  captain uuid;
  guest uuid;
  home uuid;
  port uuid;
BEGIN
  IF current_database() NOT LIKE 'atg\_dev\_proof\_%' THEN
    RAISE EXCEPTION 'A fresh local proof database is required';
  END IF;
  SELECT id INTO STRICT captain FROM players WHERE email='horizon@atg.local';
  SELECT id INTO STRICT guest FROM players WHERE email ~ '^meridian-[0-9]+@atg[.]local$';
  SELECT id INTO STRICT home FROM bodies WHERE owner_id=captain AND starter_primary;
  SELECT id INTO STRICT port FROM bodies WHERE owner_id=guest AND starter_primary;
  IF EXISTS (SELECT FROM bodies WHERE abs(x-200000)<1000 AND abs(y-500000)<1000)
    OR EXISTS (SELECT FROM ships WHERE abs(x-200000)<1000 AND abs(y-500000)<1000)
    OR NOT EXISTS (SELECT FROM channels WHERE player_a=least(captain,guest) AND player_b=greatest(captain,guest))
    OR (SELECT count(*) FROM ships WHERE docked_body_id IN (home,port) AND status='docked') <> 10 THEN
    RAISE EXCEPTION 'The seeded meeting lane is not ready';
  END IF;
  PERFORM id FROM bodies WHERE id IN (home,port) ORDER BY id FOR UPDATE;
  PERFORM id FROM ships WHERE docked_body_id IN (home,port) ORDER BY id FOR UPDATE;
  UPDATE bodies SET x=CASE WHEN id=home THEN 200000 ELSE 200012 END,
    y=500000,name=CASE WHEN id=home THEN 'Aster' ELSE 'Vega' END WHERE id IN (home,port);
  UPDATE ships s SET x=b.x,y=b.y FROM bodies b WHERE s.docked_body_id=b.id AND b.id IN (home,port);
END;
$route$;
