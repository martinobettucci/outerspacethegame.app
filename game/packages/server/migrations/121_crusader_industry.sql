-- @spec docs/BACKLOG.md#O2-46 | docs/SCHEMA.md §121 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100
-- A Crusader builds probes, printed plans and ground vehicles aboard. A
-- receipt names the world or the ship that built the probe, a finished
-- vehicle waits in the ship's warehouses, and an order may be a vehicle.
-- Rollback: only while no receipt, vehicle or order belongs to a Crusader.
-- Restore 060's CHECK, function and trigger, 070's NOT NULL and 040's list
-- of kinds, then drop probe_builds.ship_id. Otherwise restore the backup.
ALTER TABLE probe_builds
  ALTER COLUMN body_id DROP NOT NULL,
  ADD COLUMN ship_id uuid REFERENCES ships(id) ON DELETE CASCADE,
  ADD CONSTRAINT probe_builds_site CHECK (num_nonnulls(body_id, ship_id) = 1);
CREATE INDEX probe_builds_carrier_window ON probe_builds(ship_id, built_at) WHERE ship_id IS NOT NULL;

ALTER TABLE work_orders DROP CONSTRAINT work_orders_kind_check;
ALTER TABLE work_orders
  ADD CONSTRAINT work_orders_kind_check CHECK (kind IN ('ship', 'item', 'building', 'unit')),
  ADD CONSTRAINT work_orders_unit_aboard CHECK (kind <> 'unit' OR ship_id IS NOT NULL);

-- 060 left this constraint unnamed. Find it by what it says.
DO $$
DECLARE rule text;
BEGIN
  SELECT conname INTO STRICT rule FROM pg_constraint
   WHERE conrelid = 'ground_units'::regclass AND contype = 'c'
     AND pg_get_constraintdef(oid) LIKE '%ship_id IS NOT NULL%';
  EXECUTE format('ALTER TABLE ground_units DROP CONSTRAINT %I', rule);
END $$;
ALTER TABLE ground_units ADD CONSTRAINT ground_units_place CHECK (
  (ship_id IS NOT NULL AND body_id IS NULL AND warehouse_id IS NULL AND status IN ('cargo', 'stored'))
  OR (ship_id IS NULL AND body_id IS NOT NULL AND status <> 'cargo'));

-- Only freight takes room in the hold. A vehicle stored in the warehouses
-- of a Crusader does not.
CREATE OR REPLACE FUNCTION maintain_vehicle_containers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.status = 'cargo' THEN
    UPDATE ships SET vehicle_containers = vehicle_containers -
      CASE OLD.size WHEN 's' THEN 1 WHEN 'm' THEN 2 ELSE 4 END
     WHERE id = OLD.ship_id;
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.status = 'cargo' THEN
    UPDATE ships SET vehicle_containers = vehicle_containers +
      CASE NEW.size WHEN 's' THEN 1 WHEN 'm' THEN 2 ELSE 4 END
     WHERE id = NEW.ship_id;
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER maintain_vehicle_containers ON ground_units;
CREATE TRIGGER maintain_vehicle_containers AFTER INSERT OR DELETE OR UPDATE OF
  ship_id, status, unit_key ON ground_units FOR EACH ROW EXECUTE FUNCTION maintain_vehicle_containers();
