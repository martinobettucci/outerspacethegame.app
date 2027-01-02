-- @spec docs/BACKLOG.md#O5-46 | docs/SCHEMA.md §170 | docs/DAT.md §14.194
-- Stop writers, back up first and restore the former code with this return.
-- Refused while a crew is ordered on a retool or a conversion: recall it in the
-- game first. Dates, progress and goods stay.
SELECT pg_advisory_xact_lock(727002);
DO $$ BEGIN
  IF EXISTS (SELECT FROM works WHERE kind IN ('generic','retool') AND requested_workers>0)
  THEN RAISE EXCEPTION 'A crew is still ordered on a retool or a conversion'; END IF;
END $$;
UPDATE works SET terms=NULL WHERE kind IN ('generic','retool') AND terms IS NOT NULL;
ALTER TABLE works
  DROP CONSTRAINT works_crew,
  ADD CONSTRAINT works_crew CHECK (
    workers BETWEEN 0 AND requested_workers AND requested_workers BETWEEN 0 AND 100
    AND (kind IN ('build','level') OR requested_workers=0)
    AND (state<>'suspended' OR (workers=0 AND cardinality(waiting_for)=0 AND turn_at IS NULL))
    AND (requested_workers=0 OR terms IS NOT NULL)
    AND (closed_at IS NULL OR requested_workers=0)
  ),
  DROP CONSTRAINT works_terms,
  ADD CONSTRAINT works_terms CHECK (terms IS NULL OR (
    jsonb_typeof(terms)='object' AND kind IN ('build','level')
    AND terms->'level' IN ('1'::jsonb,'2'::jsonb,'3'::jsonb)
    AND jsonb_typeof(terms->'dayMs')='number' AND terms->'dayMs' > '0'::jsonb
    AND jsonb_typeof(terms->'industry')='number' AND terms->'industry' > '0'::jsonb
    AND jsonb_typeof(terms->'engineer')='number' AND terms->'engineer' BETWEEN '0'::jsonb AND '1'::jsonb
    AND (NOT (terms ? 'agreed') OR jsonb_typeof(terms->'agreed')='boolean')
  ) IS TRUE);
DELETE FROM schema_migrations WHERE name = '170_retool_crew.sql';
