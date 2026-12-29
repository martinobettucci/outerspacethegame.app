-- @spec docs/BACKLOG.md#O5-45 | docs/SCHEMA.md §171 | docs/DAT.md §14.192
-- Stop writers, back up first and restore the former code with this return.
-- Refused while a burning is open: stop it in the game first. The receipts of
-- the stopped burnings go; goods, dates and every other work stay.
SELECT pg_advisory_xact_lock(727002);
DO $$ BEGIN
  IF EXISTS (SELECT FROM works WHERE kind='burn' AND closed_at IS NULL)
  THEN RAISE EXCEPTION 'A burning is still open'; END IF;
END $$;
DELETE FROM works WHERE kind='burn';
DROP INDEX works_burn;
ALTER TABLE works
  DROP CONSTRAINT works_kind_check,
  ADD CONSTRAINT works_kind_check CHECK (kind IN
    ('build','level','generic','ship','item','unit','install','remove','repair','port','gate','habitat','course','batch','retool'));
DELETE FROM schema_migrations WHERE name = '171_burn_stock.sql';
