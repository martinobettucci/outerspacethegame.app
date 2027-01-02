-- @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/SCHEMA.md §149 | docs/DAT.md §14.154
-- A crew is reserved on one site. No rewrite of clocks, amounts or prices.
ALTER TABLE works
  ADD COLUMN workers integer NOT NULL DEFAULT 0,
  ADD COLUMN requested_workers integer NOT NULL DEFAULT 0,
  ADD COLUMN terms jsonb,
  ADD COLUMN progress_step jsonb,
  DROP CONSTRAINT works_state_check,
  ADD CONSTRAINT works_state_check CHECK (state IN ('running','waiting','held','suspended')),
  ADD CONSTRAINT works_crew CHECK (
    workers BETWEEN 0 AND requested_workers AND requested_workers BETWEEN 0 AND 100
    AND (kind IN ('build','level') OR (requested_workers=0 AND state<>'suspended'))
    AND (state<>'suspended' OR (requested_workers=0 AND cardinality(waiting_for)=0 AND turn_at IS NULL))
    AND (requested_workers=0 OR terms IS NOT NULL)
    AND (closed_at IS NULL OR requested_workers=0)
  ),
  ADD CONSTRAINT works_terms CHECK (terms IS NULL OR (
    jsonb_typeof(terms)='object' AND kind IN ('build','level')
    AND terms->'level' IN ('1'::jsonb,'2'::jsonb,'3'::jsonb)
    AND jsonb_typeof(terms->'dayMs')='number' AND terms->'dayMs' > '0'::jsonb
    AND jsonb_typeof(terms->'industry')='number' AND terms->'industry' > '0'::jsonb
    AND jsonb_typeof(terms->'engineer')='number' AND terms->'engineer' BETWEEN '0'::jsonb AND '1'::jsonb
    AND (NOT (terms ? 'agreed') OR jsonb_typeof(terms->'agreed')='boolean')
  ) IS TRUE),
  ADD CONSTRAINT works_step CHECK (progress_step IS NULL OR
    CASE WHEN jsonb_typeof(progress_step)='array' THEN jsonb_array_length(progress_step)=2
      AND jsonb_typeof(progress_step->0)='string' AND jsonb_typeof(progress_step->1)='string'
      AND progress_step->>0 ~ '^[1-9][0-9]*$' AND progress_step->>1 ~ '^[1-9][0-9]*$'
    ELSE false END);

-- Reverse before use only, with writers stopped. After use restore code and backup together.
-- BEGIN;
-- LOCK TABLE works IN ACCESS EXCLUSIVE MODE;
-- DO $$ BEGIN
--   IF EXISTS (SELECT FROM works WHERE terms IS NOT NULL OR progress_step IS NOT NULL
--     OR requested_workers>0 OR state='suspended')
--     OR EXISTS (SELECT FROM tech_unlocks WHERE node_key IN ('prefabrication_1','prefabrication_2','prefabrication_3'))
--   THEN RAISE EXCEPTION 'Construction pace already in use'; END IF;
-- END $$;
-- ALTER TABLE works DROP CONSTRAINT works_state_check, DROP CONSTRAINT works_crew,
--   DROP CONSTRAINT works_terms, DROP CONSTRAINT works_step,
--   ADD CONSTRAINT works_state_check CHECK (state IN ('running','waiting','held')),
--   DROP COLUMN workers, DROP COLUMN requested_workers, DROP COLUMN terms, DROP COLUMN progress_step;
-- DELETE FROM schema_migrations WHERE name='149_construction_pace.sql';
-- COMMIT;
