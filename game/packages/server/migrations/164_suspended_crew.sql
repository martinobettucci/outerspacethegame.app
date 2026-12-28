-- @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/SCHEMA.md §164
-- A suspended construction or level remembers the crew that was ordered and
-- holds nobody. No row changes: sites suspended before keep no crew.
ALTER TABLE works
  DROP CONSTRAINT works_crew,
  ADD CONSTRAINT works_crew CHECK (
    workers BETWEEN 0 AND requested_workers AND requested_workers BETWEEN 0 AND 100
    AND (kind IN ('build','level') OR requested_workers=0)
    AND (state<>'suspended' OR (workers=0 AND cardinality(waiting_for)=0 AND turn_at IS NULL))
    AND (requested_workers=0 OR terms IS NOT NULL)
    AND (closed_at IS NULL OR requested_workers=0)
  );

-- A new owner keeps the suspension, not the crew that the former one ordered.
CREATE FUNCTION atg_forget_suspended_crew() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE works SET requested_workers=0
   WHERE body_id=NEW.id AND closed_at IS NULL AND state='suspended' AND requested_workers>0;
  RETURN NEW;
END;
$$;
CREATE TRIGGER atg_forget_suspended_crew AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION atg_forget_suspended_crew();

-- Rollback, services stopped, with the former code: the remembered crews are lost.
-- DROP TRIGGER atg_forget_suspended_crew ON bodies;
-- DROP FUNCTION atg_forget_suspended_crew();
-- UPDATE works SET requested_workers=0 WHERE state='suspended';
-- ALTER TABLE works DROP CONSTRAINT works_crew, ADD CONSTRAINT works_crew CHECK (
--   workers BETWEEN 0 AND requested_workers AND requested_workers BETWEEN 0 AND 100
--   AND (kind IN ('build','level') OR requested_workers=0)
--   AND (state<>'suspended' OR (requested_workers=0 AND cardinality(waiting_for)=0 AND turn_at IS NULL))
--   AND (requested_workers=0 OR terms IS NOT NULL)
--   AND (closed_at IS NULL OR requested_workers=0));
-- DELETE FROM schema_migrations WHERE name='164_suspended_crew.sql';
