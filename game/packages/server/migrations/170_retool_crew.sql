-- @spec docs/BACKLOG.md#O5-46 | docs/SCHEMA.md §170 | docs/DAT.md §14.194 | docs/DESIGN_GUIDE.md §6.0
-- A retool and the conversion of a generic mine take a crew, as a construction
-- does. The migrator then writes the terms of the works already open, in this
-- transaction: no date, progress or price moves.
ALTER TABLE works
  DROP CONSTRAINT works_crew,
  ADD CONSTRAINT works_crew CHECK (
    workers BETWEEN 0 AND requested_workers AND requested_workers BETWEEN 0 AND 100
    AND (kind IN ('build','level','generic','retool') OR requested_workers=0)
    AND (state<>'suspended' OR (workers=0 AND cardinality(waiting_for)=0 AND turn_at IS NULL))
    AND (requested_workers=0 OR terms IS NOT NULL)
    AND (closed_at IS NULL OR requested_workers=0)
  ),
  DROP CONSTRAINT works_terms,
  ADD CONSTRAINT works_terms CHECK (terms IS NULL OR (
    jsonb_typeof(terms)='object' AND kind IN ('build','level','generic','retool')
    AND terms->'level' IN ('1'::jsonb,'2'::jsonb,'3'::jsonb)
    AND jsonb_typeof(terms->'dayMs')='number' AND terms->'dayMs' > '0'::jsonb
    AND jsonb_typeof(terms->'industry')='number' AND terms->'industry' > '0'::jsonb
    AND jsonb_typeof(terms->'engineer')='number' AND terms->'engineer' BETWEEN '0'::jsonb AND '1'::jsonb
    AND (NOT (terms ? 'agreed') OR jsonb_typeof(terms->'agreed')='boolean')
    AND (NOT (terms ? 'studied') OR terms->'studied' IN ('0'::jsonb,'1'::jsonb,'2'::jsonb,'3'::jsonb))
  ) IS TRUE);

-- Return: migrations/return/170_retool_crew.sql.
