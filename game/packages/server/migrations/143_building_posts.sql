-- @spec docs/BACKLOG.md#O2-51 | docs/SCHEMA.md §143 | docs/DAT.md §14.155
-- A projection of the permanent host, never a second writable binding.
-- The other hosts and people in hand have a null key and do not compete.
ALTER TABLE npcs
  ADD COLUMN building_id uuid GENERATED ALWAYS AS
    (CASE WHEN bound_host_type = 'building' THEN bound_host_id END) STORED,
  ADD CONSTRAINT npcs_post_present CHECK
    (bound_host_type <> 'building' OR (owner_id IS NOT NULL AND bound_host_id IS NOT NULL)),
  ADD CONSTRAINT npcs_one_post UNIQUE (building_id),
  ADD CONSTRAINT npcs_post_host FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE;

-- A change of title with or without payment keeps the same people at
-- their posts. Loss of the colony has its own, dated death record.
CREATE FUNCTION atg_transfer_posts() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE npcs n SET owner_id=NEW.owner_id
    FROM buildings b WHERE b.body_id=NEW.id AND n.building_id=b.id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER atg_transfer_posts AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS NOT NULL AND NEW.owner_id IS NOT NULL AND OLD.owner_id <> NEW.owner_id)
  EXECUTE FUNCTION atg_transfer_posts();

-- Rollback before the first appointment, services stopped:
-- DROP TRIGGER atg_transfer_posts ON bodies;
-- DROP FUNCTION atg_transfer_posts();
-- ALTER TABLE npcs DROP CONSTRAINT npcs_post_present, DROP COLUMN building_id;
-- Once occupied, restore the matching backup of the game instead.
