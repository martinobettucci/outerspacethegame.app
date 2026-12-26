-- @spec docs/BACKLOG.md#O2-50 | docs/SCHEMA.md §132 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.135
-- The captain's switch of a beacon transponder. Off when fitted: the trigger
-- turns it off whenever the part leaves the hull or the hull changes hands.
-- Rollback, with the former server stopped: drop the trigger, its function,
-- the index and the column. Only the switch positions are lost.
ALTER TABLE ships ADD COLUMN transponder_on boolean NOT NULL DEFAULT false;
CREATE INDEX ships_transponder_on ON ships(owner_id) WHERE transponder_on;

CREATE FUNCTION transponder_reset() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id
      OR NOT COALESCE(NEW.accessories ?| ARRAY['beacon_transponder','beacon_transponder_enhanced'], false) THEN
    NEW.transponder_on := false;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER transponder_reset BEFORE UPDATE OF accessories, owner_id ON ships
  FOR EACH ROW EXECUTE FUNCTION transponder_reset();
