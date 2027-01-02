-- @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37
-- Fleet identity is private. Leadership belongs to the lowest remaining
-- ordinal, independent of status changes and the lifetime of a paid leg.
CREATE TABLE fleet_formations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 48),
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0)
);
CREATE INDEX fleet_register ON fleet_formations(owner_id,id);
CREATE TABLE fleet_members (
  ship_id uuid PRIMARY KEY REFERENCES ships(id) ON DELETE CASCADE,
  formation_id uuid NOT NULL REFERENCES fleet_formations(id) ON DELETE CASCADE,
  priority integer NOT NULL CHECK(priority>0),
  UNIQUE (formation_id,priority)
);
-- Ship routes stay authoritative. Keep the approved point and the identity
-- of the intended battle even if the battle or formation ends before arrival.
CREATE TABLE fleet_expeditions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  formation_id uuid,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('course','relief')),
  battle_id uuid,
  side text CHECK (side IN ('attack','defense')),
  x double precision NOT NULL,
  y double precision NOT NULL,
  started_at timestamptz NOT NULL,
  due_at timestamptz NOT NULL,
  leg integer NOT NULL DEFAULT 1 CHECK(leg>0),
  outcome text NOT NULL DEFAULT 'flying'
    CHECK (outcome IN ('flying','arrived','joined','late','interrupted')),
  CONSTRAINT fleet_expeditions_objective CHECK((kind='relief' AND battle_id IS NOT NULL AND side IS NOT NULL)
     OR (kind='course' AND battle_id IS NULL AND side IS NULL))
);
CREATE INDEX fleet_post ON fleet_expeditions(owner_id,started_at DESC,id);
CREATE TABLE fleet_passages (
  ship_id uuid NOT NULL,
  expedition_id uuid NOT NULL REFERENCES fleet_expeditions(id) ON DELETE CASCADE,
  arrival_event bigint UNIQUE NOT NULL,
  arrived boolean NOT NULL DEFAULT false,
  released boolean NOT NULL DEFAULT false,
  PRIMARY KEY(expedition_id,ship_id)
);
CREATE UNIQUE INDEX fleet_one_passage ON fleet_passages(ship_id) WHERE NOT released;
CREATE TABLE combat_ground_turns (
  engagement_id uuid NOT NULL REFERENCES combat_engagements(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES ground_units(id) ON DELETE CASCADE,
  fired_round integer NOT NULL CHECK(fired_round>0),
  PRIMARY KEY(engagement_id,unit_id)
);
CREATE FUNCTION fleet_release() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE prior uuid;
BEGIN
  DELETE FROM fleet_members WHERE ship_id=OLD.id RETURNING formation_id INTO prior;
  IF FOUND THEN
    UPDATE fleet_formations SET revision=revision+1 WHERE id=prior;
    DELETE FROM fleet_formations WHERE id=prior
      AND NOT EXISTS (SELECT FROM fleet_members WHERE formation_id=prior);
  END IF;
  UPDATE fleet_passages SET released=true WHERE ship_id=OLD.id AND NOT released;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER fleet_ship_gone BEFORE DELETE ON ships FOR EACH ROW EXECUTE FUNCTION fleet_release();
CREATE TRIGGER fleet_ship_reassigned BEFORE UPDATE OF owner_id,follow_ship_id,status ON ships
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id
    OR (OLD.follow_ship_id IS NULL AND NEW.follow_ship_id IS NOT NULL)
    OR (OLD.status IS DISTINCT FROM NEW.status AND NEW.status='derelict'))
  EXECUTE FUNCTION fleet_release();
