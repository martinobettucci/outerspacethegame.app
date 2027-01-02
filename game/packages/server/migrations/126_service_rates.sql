-- @spec docs/BACKLOG.md#O5-23 | docs/SCHEMA.md §126 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107
-- The rate of each service of a world that is short of staff.
--
-- One key per kind of building without a recipe, from the bottom of the curve to
-- 1 excluded. A kind at its full rate is not written, so a world with enough
-- staff, a world never computed again and a star all read '{}'.
-- Every existing world starts there and gets its first reading at its next
-- computation of rates, one game day later at the latest.
--
-- The value is derived: it is written by the computation of the rates only,
-- on the row of the world that this computation already holds.
-- Rollback, former server stopped: ALTER TABLE bodies DROP COLUMN service_rates.
-- Nothing is lost.
ALTER TABLE bodies ADD COLUMN service_rates jsonb NOT NULL DEFAULT '{}'
  CONSTRAINT bodies_service_rates_object CHECK (jsonb_typeof(service_rates) = 'object');
