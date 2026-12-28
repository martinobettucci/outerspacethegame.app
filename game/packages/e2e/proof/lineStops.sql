-- @spec docs/BACKLOG.md#O2-47 | docs/SCHEMA.md §153 | docs/FLIGHT.md §29
-- @verifies docs/BACKLOG.md#O2-47 | docs/DAT.md §14.163
-- Seeded disposable sky only. Two ordinary 20 pc radars show the ends.
-- No stored course, discovery, payment or event. One straight line.
WITH crew AS (
  SELECT a.id AS captain, b.id AS host, lane.x, 110000 AS y
  FROM players a CROSS JOIN players b CROSS JOIN generate_series(110000,910000,1000) AS lane(x)
  WHERE current_database() LIKE 'atg\_dev\_proof\_%'
    AND a.email='demo@atg.local' AND b.email='neighbor@atg.local'
    AND NOT EXISTS (SELECT FROM bodies z WHERE abs(z.y-110000)<500 AND abs(z.x-lane.x)<600)
    AND NOT EXISTS (SELECT FROM ships h WHERE abs(h.y-110000)<500 AND abs(h.x-lane.x)<600)
  ORDER BY x LIMIT 1
), home AS (
  UPDATE bodies SET name='Northbank' FROM crew
  WHERE owner_id=captain AND starter_primary
), planets AS (
  INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,line_toll)
  SELECT 'planet', label, x+dx, y+dy, 'line-stops-'||label,'m','temperate','B',12,
         CASE WHEN toll IS NOT NULL THEN host END,CASE WHEN toll IS NOT NULL THEN 5000 ELSE 0 END,toll
  FROM crew CROSS JOIN (VALUES
    ('Barca',8,0,'{"resource":"ore","tons":0.125}'::jsonb),
    ('Vesper',32,0,'{"resource":"water","tons":0.01}'::jsonb),
    ('Tycho',50,1,'{"resource":"water","tons":1}'::jsonb),
    ('Lantern',76,0,NULL)) AS p(label,dx,dy,toll)
  RETURNING id,name
), rates AS (
  INSERT INTO world_fuel_rates(body_id,resource,fuel,rate)
  SELECT id,'water','fuel_cold',1000 FROM planets WHERE name IN ('Vesper','Tycho')
), hulls AS (
  INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,survival,cargo)
  SELECT captain,'cargo','s',label,x+dx,y,'idle','{"cold":50}','cold',
         '{"water":1,"food_2":1}','{"ore":1}'
  FROM crew CROSS JOIN (VALUES ('Oriel',0),('Signal',76)) AS h(label,dx)
  RETURNING id,owner_id
)
INSERT INTO npcs(gender,face,owner_id,people,role,rarity,bound_host_type,bound_host_id)
SELECT 'she',1,owner_id,'human','pilot','common','ship',id FROM hulls;
