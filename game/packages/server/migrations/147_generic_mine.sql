-- @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/SCHEMA.md §147
-- The old extract: recipe keeps the concession while the work is open.
-- The reservation and the finished mine occupy the same unique place.
ALTER TABLE works DROP CONSTRAINT works_kind_check,
  ADD CONSTRAINT works_kind_check CHECK (kind IN ('build','level','generic'));

ALTER TABLE buildings ADD CONSTRAINT buildings_generic_mine CHECK (
  (recipe IS DISTINCT FROM 'generic_mine' OR
    (key='mine' AND level=3 AND status IN ('active','demolishing')))
  AND (NOT (config @> '{"genericMine":true}') OR
    (key='mine' AND level=3 AND status='constructing' AND recipe IS DISTINCT FROM 'generic_mine'))
);
CREATE UNIQUE INDEX buildings_one_generic_mine ON buildings(body_id)
  WHERE recipe='generic_mine' OR config @> '{"genericMine":true}';

-- Rollback before use only, with the API and worker stopped. After use,
-- restore the pre-migration backup with its code. Never guess a former seam.
-- BEGIN;
-- LOCK TABLE buildings, works IN ACCESS EXCLUSIVE MODE;
-- DO $$ BEGIN
--   IF EXISTS (SELECT FROM works WHERE kind='generic') OR EXISTS
--     (SELECT FROM buildings WHERE recipe='generic_mine' OR config @> '{"genericMine":true}')
--   THEN RAISE EXCEPTION 'Generic mine already in use'; END IF;
-- END $$;
-- DROP INDEX buildings_one_generic_mine;
-- ALTER TABLE buildings DROP CONSTRAINT buildings_generic_mine;
-- ALTER TABLE works DROP CONSTRAINT works_kind_check,
--   ADD CONSTRAINT works_kind_check CHECK (kind IN ('build','level'));
-- DELETE FROM schema_migrations WHERE name='147_generic_mine.sql';
-- COMMIT;
