-- @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141
-- @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141
-- Fresh proof database only. The first two seeded captains are neighbours.
-- No stored sight, forecast or grant. A machine on the target tests privacy.
WITH pair AS (
  SELECT b.id, p.email = 'demo@atg.local' AS observer
    FROM bodies b JOIN players p ON p.id=b.owner_id
   WHERE current_database() LIKE 'atg\_dev\_proof\_%'
     AND p.email IN ('demo@atg.local','neighbor@atg.local') AND b.starter_primary
), named AS (
  UPDATE bodies b SET name=CASE WHEN pair.observer THEN 'Daybreak' ELSE 'Meridian' END
    FROM pair WHERE b.id=pair.id RETURNING b.id, pair.observer
)
INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
SELECT id,'telescope',CASE WHEN observer THEN 2 ELSE 1 END,0,'active',20 FROM named
UNION ALL SELECT id,'solar_field',1,1,'active',0 FROM named WHERE NOT observer;
