-- @spec docs/BACKLOG.md#O4 | docs/SCHEMA.md §060 | docs/COMBAT.md §4/§6 | docs/DESIGN_GUIDE.md §6/§10.1
-- Units retain an identity from yard to carrier to field. Restoring the
-- pre-rollout backup is required to reverse this asset-bearing migration.
CREATE TABLE unit_cards (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  unit_key text NOT NULL CHECK (unit_key IN
    ('turret_light','turret_heavy','cannon','tank_ground','tank_antiair','tank_combined')),
  PRIMARY KEY (body_id, unit_key)
);

CREATE TABLE unit_queue (
  id bigserial PRIMARY KEY,
  district_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  unit_key text NOT NULL,
  level integer NOT NULL CHECK (level BETWEEN 1 AND 3),
  duration_ms bigint NOT NULL CHECK (duration_ms > 0),
  ready_at timestamptz,
  blocked boolean NOT NULL DEFAULT false,
  CHECK (NOT blocked OR ready_at IS NOT NULL)
);
CREATE INDEX unit_queue_fifo ON unit_queue(district_id, id);
CREATE UNIQUE INDEX unit_queue_working ON unit_queue(district_id)
 WHERE ready_at IS NOT NULL;

CREATE TABLE ground_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES players(id),
  body_id uuid REFERENCES bodies(id) ON DELETE CASCADE,
  ship_id uuid REFERENCES ships(id) ON DELETE CASCADE,
  warehouse_id uuid REFERENCES buildings(id) ON DELETE SET NULL,
  unit_key text NOT NULL CHECK (unit_key IN
    ('turret_light','turret_heavy','cannon','tank_ground','tank_antiair','tank_combined')),
  level integer NOT NULL CHECK (level BETWEEN 1 AND 3),
  size text GENERATED ALWAYS AS (
    CASE WHEN unit_key = 'turret_light' THEN 's'
         WHEN unit_key IN ('tank_ground','tank_antiair') THEN 'm' ELSE 'l' END
  ) STORED,
  hp double precision NOT NULL CHECK (hp > 0),
  status text NOT NULL DEFAULT 'stored' CHECK (status IN
    ('stored','cargo','installing','installed','returning','impounded','escrow')),
  powered boolean NOT NULL DEFAULT false,
  service_at timestamptz,
  transition_at timestamptz,
  posture text NOT NULL DEFAULT 'respond' CHECK (posture IN ('hold','respond','unknown','all')),
  priority text NOT NULL DEFAULT 'focus' CHECK (priority IN ('focus','weakest','strongest')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (level <= 2 OR unit_key IN ('tank_ground','tank_antiair','tank_combined')),
  CHECK ((status = 'cargo' AND ship_id IS NOT NULL AND body_id IS NULL AND warehouse_id IS NULL)
      OR (status <> 'cargo' AND ship_id IS NULL AND body_id IS NOT NULL)),
  CHECK (NOT powered OR status IN ('installed','impounded','returning'))
);
CREATE INDEX ground_units_world ON ground_units(body_id, status, size);
CREATE INDEX ground_units_ship ON ground_units(ship_id) WHERE ship_id IS NOT NULL;
CREATE INDEX ground_units_owner ON ground_units(owner_id);

-- Keep a scalar read model on the locked hull. All cargo, trading and
-- conversion paths can then apply the same weighted hold check atomically.
ALTER TABLE ships ADD COLUMN vehicle_containers integer NOT NULL DEFAULT 0
  CHECK (vehicle_containers >= 0);
CREATE FUNCTION maintain_vehicle_containers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.ship_id IS NOT NULL THEN
    UPDATE ships SET vehicle_containers = vehicle_containers -
      CASE OLD.size WHEN 's' THEN 1 WHEN 'm' THEN 2 ELSE 4 END
     WHERE id = OLD.ship_id;
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.ship_id IS NOT NULL THEN
    UPDATE ships SET vehicle_containers = vehicle_containers +
      CASE NEW.size WHEN 's' THEN 1 WHEN 'm' THEN 2 ELSE 4 END
     WHERE id = NEW.ship_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER maintain_vehicle_containers AFTER INSERT OR DELETE OR UPDATE OF
  ship_id, unit_key ON ground_units FOR EACH ROW EXECUTE FUNCTION maintain_vehicle_containers();

-- A carrier changing hands takes its loaded freight with it. Ownerless
-- wrecks keep their existing inventory until salvage resolves.
CREATE FUNCTION transfer_vehicle_freight() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE ground_units SET owner_id = NEW.owner_id WHERE ship_id = NEW.id;
  RETURN NULL;
END $$;
CREATE TRIGGER transfer_vehicle_freight AFTER UPDATE OF owner_id ON ships
  FOR EACH ROW WHEN (NEW.owner_id IS NOT NULL AND NEW.owner_id IS DISTINCT FROM OLD.owner_id)
  EXECUTE FUNCTION transfer_vehicle_freight();
