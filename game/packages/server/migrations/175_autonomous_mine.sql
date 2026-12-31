-- @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/SCHEMA.md §175
-- Stop writers and use db/migrate.ts. The saved stock and deposit slopes
-- stay untouched here. They pay through one instant of the saved clock.
SELECT pg_advisory_xact_lock(727091);
SELECT pg_advisory_xact_lock(727002);

-- Lock affected worlds first, including closed ones. Their clocks stay put.
SELECT b.id FROM bodies b
 WHERE 'generic_mine'=ANY(b.uncrewed_industries)
    OR EXISTS (SELECT FROM buildings p WHERE p.body_id=b.id AND p.recipe='generic_mine')
 ORDER BY b.id FOR UPDATE;

-- A conversion still in progress has its original recipe and keeps its crew.
UPDATE buildings SET workforce=0, staffed_at=NULL
 WHERE recipe='generic_mine' AND (workforce<>0 OR staffed_at IS NOT NULL);
UPDATE bodies SET uncrewed_industries=array_remove(uncrewed_industries, 'generic_mine')
 WHERE 'generic_mine'=ANY(uncrewed_industries);
ALTER TABLE buildings ADD CONSTRAINT buildings_autonomous_mine
  CHECK (recipe IS DISTINCT FROM 'generic_mine' OR workforce=0);
