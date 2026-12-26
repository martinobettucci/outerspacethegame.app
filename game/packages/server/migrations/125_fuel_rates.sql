-- @spec docs/BACKLOG.md#O3-8 | docs/SCHEMA.md §125 | docs/EXCHANGE.md §§11.1–11.7 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.106
-- Rates that the owner of a world sets for payments in star-fuel, and the
-- last reason why an automatic purchase bought nothing.
-- Rollback: stop the server, then DROP TABLE world_fuel_rates and ALTER TABLE
-- ships DROP COLUMN auto_trade_refusal. The rates chosen meanwhile are lost
-- and every world returns to the proposal. No stock, hold or tank is touched.

-- One row per rate that an owner has set. No row: the world follows the
-- proposal of the game, which is computed and never stored here.
CREATE TABLE world_fuel_rates (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  resource text NOT NULL,
  fuel text NOT NULL CHECK (fuel IN ('fuel_cold','fuel_hot','fuel_gas')),
  -- Tonnes of fuel for one tonne of the good.
  rate double precision NOT NULL CHECK (rate >= 0.001 AND rate <= 1000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (body_id, resource, fuel),
  -- A type is worth itself.
  CHECK (resource <> fuel)
);

-- {resource: {at, detail}}, one entry per order that bought nothing at its last
-- check. Read by the owner of the ship only. NULL when nothing was refused.
ALTER TABLE ships ADD COLUMN auto_trade_refusal jsonb;
