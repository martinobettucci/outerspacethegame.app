-- @spec docs/BACKLOG.md#O1-102 | docs/SCHEMA.md §148 | docs/DAT.md §14.92
-- World generation searches all owners, including personal ships. Index
-- the whole leg, never a clock-dependent fix. An escort uses its leader.
CREATE INDEX ships_radar_routes ON ships USING gist
  ((CASE WHEN status='transit' AND origin_x IS NOT NULL AND dest_x IS NOT NULL
       AND departed_at IS NOT NULL AND arrives_at IS NOT NULL
       THEN box(point(origin_x,COALESCE(origin_y,0)), point(dest_x,COALESCE(dest_y,0)))
       ELSE box(point(x,y),point(x,y)) END))
  WHERE owner_id IS NOT NULL;
CREATE INDEX ships_radar_station ON ships ((COALESCE(follow_ship_id,id)))
  WHERE owner_id IS NOT NULL;
-- Rollback: DROP INDEX ships_radar_station, ships_radar_routes;
