-- @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152
-- An empty object leaves the automatic protection active. Existing orders
-- retain their original signatures and the additional basket check.
ALTER TABLE ships ADD COLUMN fuel_limits jsonb NOT NULL DEFAULT '{}'::jsonb
  CONSTRAINT ship_fuel_limits CHECK (
    jsonb_typeof(fuel_limits) = 'object'
    AND fuel_limits - 'maxFuelT' - 'reserveU' = '{}'::jsonb
    AND (NOT (fuel_limits ? 'maxFuelT') OR
      (jsonb_typeof(fuel_limits->'maxFuelT') = 'number'
       AND (fuel_limits->>'maxFuelT')::numeric BETWEEN 0 AND 1000))
    AND (NOT (fuel_limits ? 'reserveU') OR
      (jsonb_typeof(fuel_limits->'reserveU') = 'number'
       AND (fuel_limits->>'reserveU')::numeric BETWEEN 0 AND 1000))
  );

-- The programme already loses its authority at the same change (078).
CREATE FUNCTION clear_ship_fuel_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.fuel_limits := '{}'::jsonb;
  NEW.auto_trade := '[]'::jsonb;
  NEW.auto_trade_refusal := NULL;
  RETURN NEW;
END;
$$;

CREATE TRIGGER ship_fuel_custody BEFORE UPDATE OF owner_id ON ships
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION clear_ship_fuel_orders();
