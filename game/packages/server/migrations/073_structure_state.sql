-- @spec docs/BACKLOG.md#O4 | docs/SCHEMA.md §073 | docs/COMBAT.md §10 | docs/ANIMATION.md §3
ALTER TABLE buildings
  ADD COLUMN incident_at timestamptz,
  ADD COLUMN abandoned_at timestamptz,
  ADD COLUMN repair_due_at timestamptz,
  ADD COLUMN condition_revision integer NOT NULL DEFAULT 0 CHECK (condition_revision>=0);

-- Unknown prior damage is already cold. The abandonment date of preexisting
-- ruins is unknown. Use the observation time, never an invented attack time.
UPDATE buildings t SET abandoned_at=now()
  FROM bodies b WHERE b.id=t.body_id AND b.owner_id IS NULL;

CREATE FUNCTION atg_preserve_site_condition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN
    UPDATE buildings
       SET repair_due_at=NULL,condition_revision=condition_revision+1,
           abandoned_at=CASE WHEN NEW.owner_id IS NULL THEN coalesce(abandoned_at,now()) ELSE abandoned_at END
     WHERE body_id=NEW.id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER atg_change_site_ownership AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW EXECUTE FUNCTION atg_preserve_site_condition();
