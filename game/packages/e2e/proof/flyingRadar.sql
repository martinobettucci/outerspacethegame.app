-- @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29
-- @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29
-- A pass through radar only, two parsecs off the line so no stop falls due.
-- @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92
-- @verifies docs/BACKLOG.md#O1-102 | docs/DESIGN_SYSTEM_APP.md §14.97
-- Fresh seeded proof only. One idle scout and an unowned world halfway
-- home. No flight, sight grant, report or chart entry is precomputed.
WITH home AS (
  SELECT b.id, b.owner_id, b.x, b.y, CASE WHEN b.x > 300 THEN -1 ELSE 1 END AS direction
  FROM bodies b JOIN players p ON p.id=b.owner_id
  WHERE current_database() LIKE 'atg\_dev\_proof\_%'
    AND p.email='demo@atg.local' AND b.starter_primary
), named AS (
  UPDATE bodies SET name='Lowhaven' FROM home WHERE bodies.id=home.id
), scout AS (
  INSERT INTO ships(owner_id,hull_category,name,x,y,status,probe_level,fuel)
  SELECT owner_id,'probe','Farwatch',x+direction*270,y,'idle',1,'{"cold":17.5}' FROM home
)
INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
SELECT 'planet','Aster Vale',x+direction*135,y+2,'flying-radar-world','m','temperate','B',12 FROM home;
