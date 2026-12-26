-- @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/SCHEMA.md §060/103 | docs/DESIGN_GUIDE.md §6–7 | docs/DAT.md §14.23 | docs/MANUAL_PLAN.md §5
-- A packed hull has no independent title or berth. The carrier is the
-- only source of position and ownership, including while ownerless.
-- Roll back from the pre-migration backup if any freight has embarked.
ALTER TABLE ships DROP CONSTRAINT ships_status_check;
ALTER TABLE ships
  ADD CONSTRAINT ships_status_check CHECK (status IN
    ('docked','hovering','transit','idle','stranded','derelict','warehoused','colonizing','cargo')),
  ADD COLUMN freight_ship_id uuid REFERENCES ships(id) ON DELETE CASCADE,
  -- Standing orders of the captain who stowed the hull. 061 and 089 reset
  -- them on any change of title, which packing is not.
  ADD COLUMN freight_orders jsonb,
  ADD CONSTRAINT freight_doctrine CHECK (status = 'cargo' OR freight_orders IS NULL),
  ADD CONSTRAINT freight_location CHECK ((status = 'cargo') = (freight_ship_id IS NOT NULL)),
  ADD CONSTRAINT inert_freight CHECK (status <> 'cargo' OR (
    freight_ship_id <> id AND owner_id IS NULL AND docked_body_id IS NULL
    AND warehouse_id IS NULL AND docked_at IS NULL AND NOT guest_parked
    AND hover_body_id IS NULL AND follow_ship_id IS NULL
    AND claiming_target_id IS NULL AND transfer_target_id IS NULL
    AND hull_category IN ('cargo','civil','combat') AND hull_size IS NOT NULL
    AND NOT (hull_category = 'combat' AND hull_size = 'l')
    AND settlers = 0 AND vehicle_containers = 0 AND item_cargo = '[]'::jsonb
    AND item_cargo_ids = '[]'::jsonb AND cargo = '{}'::jsonb
    AND installing_item IS NULL AND morphing_shield IS NULL
  ));
CREATE INDEX freight_carrier ON ships(freight_ship_id) WHERE freight_ship_id IS NOT NULL;

-- Share 060's hold meter. Updating only the meter never fires this trigger.
-- The zero-meter constraint above also prevents a nested carrier.
CREATE FUNCTION maintain_hull_containers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' AND OLD.freight_ship_id IS NOT NULL THEN
    UPDATE ships SET vehicle_containers = vehicle_containers -
      CASE OLD.hull_size WHEN 's' THEN 1 WHEN 'm' THEN 2 ELSE 4 END
      WHERE id = OLD.freight_ship_id;
  END IF;
  IF TG_OP <> 'DELETE' AND NEW.freight_ship_id IS NOT NULL THEN
    UPDATE ships SET vehicle_containers = vehicle_containers +
      CASE NEW.hull_size WHEN 's' THEN 1 WHEN 'm' THEN 2 ELSE 4 END
      WHERE id = NEW.freight_ship_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER maintain_hull_containers
  AFTER INSERT OR DELETE OR UPDATE OF freight_ship_id, hull_size ON ships
  FOR EACH ROW EXECUTE FUNCTION maintain_hull_containers();
