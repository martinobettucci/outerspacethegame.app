-- @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39
CREATE TABLE fleet_reviews (
  owner_id uuid PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  draft jsonb NOT NULL,
  comparison jsonb NOT NULL,
  approved_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  CHECK(expires_at>approved_at)
);
CREATE INDEX fleet_review_expiry ON fleet_reviews(expires_at);
-- A sale immediately ends any right to follow. The prepaid passage
-- remains a physical flight, settled by its own arrival event.
CREATE FUNCTION fleet_lost_target() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  WITH ended AS (
    UPDATE fleet_expeditions SET outcome='lost',scan_at=NULL
      WHERE sighting_id=OLD.id AND outcome='flying' RETURNING id
  )
  UPDATE fleet_passages SET released=true WHERE expedition_id IN(SELECT id FROM ended);
  DELETE FROM fleet_reviews WHERE owner_id=OLD.observer_id AND draft#>>'{goal,sightingId}'=OLD.id::text;
  RETURN NEW;
END $$;
CREATE TRIGGER fleet_lost_target AFTER UPDATE OF live_ship_id ON hostile_sightings
 FOR EACH ROW WHEN(NEW.live_ship_id IS NULL AND OLD.live_ship_id IS NOT NULL)
 EXECUTE FUNCTION fleet_lost_target();
