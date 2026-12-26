-- @spec docs/BACKLOG.md#O3 | docs/SCHEMA.md §044_diplomacy_access | docs/DIPLOMACY.md §4–§6 | docs/DESIGN_GUIDE.md §4.1/§6/§8.6/§9.4
-- Owner grants, current doctrine and the physical origin of a visiting hull.
-- Backwards compatible defaults keep all guest facilities opt-in. Preserve
-- assignments on rollback. Restore the backup only through the release plan.
CREATE TABLE planet_permits (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES players(id),
  ally boolean NOT NULL DEFAULT false,
  banned boolean NOT NULL DEFAULT false,
  combat boolean NOT NULL DEFAULT false,
  PRIMARY KEY (body_id, guest_id),
  CHECK (NOT (banned AND (ally OR combat)))
);
CREATE INDEX permits_guest ON planet_permits(guest_id,body_id);
CREATE TABLE planet_facilities (
  body_id uuid PRIMARY KEY REFERENCES bodies(id) ON DELETE CASCADE,
  parking boolean NOT NULL DEFAULT false,
  garrison boolean NOT NULL DEFAULT false,
  repairs text NOT NULL DEFAULT 'self' CHECK (repairs IN ('self','friends','everyone'))
);
CREATE TABLE hostilities (
  player_a uuid NOT NULL REFERENCES players(id),
  player_b uuid NOT NULL REFERENCES players(id),
  begun_at timestamptz NOT NULL DEFAULT now(),
  truce_by uuid REFERENCES players(id),
  PRIMARY KEY (player_a,player_b),
  CHECK (player_a < player_b),
  CHECK (truce_by IS NULL OR truce_by IN (player_a,player_b))
);
CREATE INDEX hostilities_player_b ON hostilities(player_b);
ALTER TABLE stargates ADD COLUMN restricted boolean NOT NULL DEFAULT false;
CREATE TABLE gate_permits (
  gate_id uuid NOT NULL REFERENCES stargates(id) ON DELETE CASCADE,
  guest_id uuid NOT NULL REFERENCES players(id),
  PRIMARY KEY (gate_id,guest_id)
);

ALTER TABLE ships
  ADD COLUMN warehouse_id uuid REFERENCES buildings(id) ON DELETE SET NULL,
  ADD COLUMN guest_parked boolean NOT NULL DEFAULT false,
  ADD COLUMN flight_origin_id uuid REFERENCES bodies(id) ON DELETE SET NULL;
CREATE INDEX stored_hulls ON ships(docked_body_id,warehouse_id,hull_size)
  WHERE status = 'warehoused';
CREATE INDEX pending_launch ON events((payload->>'shipId'))
  WHERE kind = 'ship_retrieved' AND processed_at IS NULL;

CREATE VIEW active_planet_shares AS
  SELECT s.* FROM planet_shares s
  JOIN bodies b ON b.id = s.body_id AND b.owner_id = s.giver_id
  LEFT JOIN buildings t ON t.id = s.telescope_id AND t.body_id = b.id
     AND t.key = 'telescope' AND t.status = 'active'
  LEFT JOIN planet_permits p ON p.body_id = s.body_id AND p.guest_id = s.guest_id
  LEFT JOIN hostilities h ON h.player_a = LEAST(s.giver_id, s.guest_id)
                        AND h.player_b = GREATEST(s.giver_id, s.guest_id)
  WHERE (s.kind = 'planet' OR t.id IS NOT NULL)
    AND NOT COALESCE(p.banned,false) AND h.player_a IS NULL;

-- Only an uninterrupted free flight from a body can qualify as neighbouring.
-- Capture at launch so a client cannot submit an arbitrary departure point.
CREATE FUNCTION diplomacy_hull_departure() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'transit' AND (OLD.status <> 'transit'
      OR NEW.departed_at IS DISTINCT FROM OLD.departed_at
      OR NEW.dest_body_id IS DISTINCT FROM OLD.dest_body_id) THEN
    NEW.flight_origin_id := CASE
      WHEN OLD.status = 'docked' THEN OLD.docked_body_id
      WHEN OLD.status = 'hovering' THEN OLD.hover_body_id
      ELSE NULL END;
  ELSIF NEW.status NOT IN ('transit','hovering') THEN
    NEW.flight_origin_id := NULL;
  END IF;
  IF NEW.status <> 'warehoused' THEN
    NEW.warehouse_id := NULL;
    NEW.guest_parked := false;
  ELSIF OLD.owner_id IS DISTINCT FROM NEW.owner_id THEN
    NEW.guest_parked := false;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER diplomacy_hull_departure
  BEFORE UPDATE OF status, departed_at, dest_body_id, owner_id ON ships
  FOR EACH ROW EXECUTE FUNCTION diplomacy_hull_departure();

-- Ownership is the final authority even if a future sale, conquest or loss
-- path forgets to call an application hook. A stale mandate cannot revive
-- when the same player later re-colonizes this world.
CREATE FUNCTION diplomacy_change_owner() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM planet_shares WHERE body_id = OLD.id;
  DELETE FROM planet_permits WHERE body_id = OLD.id;
  DELETE FROM planet_facilities WHERE body_id = OLD.id;
  UPDATE diplomatic_rooms SET closed_at = now()
    WHERE body_id = OLD.id AND closed_at IS NULL;
  UPDATE scan_reports SET status = 'withdrawn', settled_at = now()
    WHERE port_id = OLD.id AND status = 'offered';
  UPDATE buildings SET config = config - 'guestParking' - 'reservedForAllies' - 'landing'
    WHERE body_id = OLD.id AND key IN ('warehouse','spaceport')
      AND config ?| ARRAY['guestParking','reservedForAllies','landing'];
  DELETE FROM gate_permits p USING stargates g
    WHERE p.gate_id = g.id AND OLD.id IN (g.a_body_id,g.b_body_id);
  -- The gate's current endpoint stakeholders retain access. Remain closed
  -- to third parties if the previous holder had restricted the route.
  UPDATE stargates g
     SET owner_id = COALESCE(NEW.owner_id, other.owner_id, g.owner_id)
    FROM bodies other
   WHERE OLD.id IN (g.a_body_id, g.b_body_id)
     AND other.id = CASE WHEN g.a_body_id = OLD.id THEN g.b_body_id ELSE g.a_body_id END
     AND g.owner_id IS DISTINCT FROM other.owner_id
     AND g.owner_id IS DISTINCT FROM NEW.owner_id;
  RETURN NEW;
END $$;
CREATE TRIGGER diplomacy_change_owner AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION diplomacy_change_owner();
