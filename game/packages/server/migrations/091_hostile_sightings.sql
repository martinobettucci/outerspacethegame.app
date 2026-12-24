-- @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38
-- Historical identifiers are not tracking handles. A sale, a loss or
-- capture breaks the live link even if this hull comes back to the seller.
CREATE TABLE hostile_sightings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observer_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  attacker_id uuid NOT NULL,
  observed_ship_id uuid NOT NULL,
  live_ship_id uuid REFERENCES ships(id) ON DELETE SET NULL,
  incident_id uuid NOT NULL,
  aggressor text NOT NULL,
  callsign text NOT NULL,
  victim text NOT NULL,
  witnessed_at timestamptz NOT NULL,
  UNIQUE(observer_id,incident_id,observed_ship_id,attacker_id),
  CHECK (observer_id<>attacker_id),
  CHECK (live_ship_id IS NULL OR live_ship_id=observed_ship_id)
);
CREATE INDEX hostile_archive ON hostile_sightings(observer_id,witnessed_at DESC,id);
CREATE INDEX hostile_seen ON hostile_sightings(live_ship_id,observer_id,witnessed_at DESC)
  WHERE live_ship_id IS NOT NULL;
CREATE FUNCTION hostile_transfer() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE hostile_sightings SET live_ship_id=NULL WHERE live_ship_id=OLD.id;
  RETURN NEW;
END $$;
CREATE TRIGGER hostile_reassigned BEFORE UPDATE OF owner_id,status ON ships
 FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id OR
   (OLD.status IS DISTINCT FROM NEW.status AND NEW.status='derelict'))
 EXECUTE FUNCTION hostile_transfer();

ALTER TABLE fleet_expeditions
  ADD COLUMN sighting_id uuid REFERENCES hostile_sightings(id) ON DELETE CASCADE,
  ADD COLUMN remaining_pc double precision NOT NULL DEFAULT 0 CHECK(remaining_pc>=0),
  ADD COLUMN fuel_floor double precision NOT NULL DEFAULT 0 CHECK(fuel_floor>=0),
  ADD COLUMN scan_at timestamptz,
  DROP CONSTRAINT fleet_expeditions_kind_check,
  DROP CONSTRAINT fleet_expeditions_outcome_check,
  DROP CONSTRAINT fleet_expeditions_objective,
  ADD CONSTRAINT fleet_expeditions_kind_check CHECK (kind IN ('course','relief','vengeance')),
  ADD CONSTRAINT fleet_expeditions_outcome_check
    CHECK(outcome IN ('flying','arrived','joined','late','interrupted','lost','engaged','reserve','stopped','refused')),
  ADD CONSTRAINT fleet_expeditions_objective CHECK (
    (kind='relief' AND battle_id IS NOT NULL AND side IS NOT NULL AND sighting_id IS NULL) OR
    (kind='course' AND battle_id IS NULL AND side IS NULL AND sighting_id IS NULL) OR
    (kind='vengeance' AND battle_id IS NULL AND side IS NULL AND sighting_id IS NOT NULL)
  );
CREATE INDEX live_pursuit ON fleet_expeditions(sighting_id) WHERE kind='vengeance' AND outcome='flying';
