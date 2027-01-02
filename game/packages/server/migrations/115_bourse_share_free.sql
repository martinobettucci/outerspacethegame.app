-- @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83
-- The owner opens any share of a stock to the exchange. Stored caps, orders,
-- bonds and rewards keep their values. A world without a row stays at 50 %.
-- Roll back by setting pct to 50 where it is above 50, then restoring the
-- former check (BETWEEN 0 AND 50). Signed orders and rewards stay as they are.
ALTER TABLE bourse_shares
  DROP CONSTRAINT bourse_shares_pct_check,
  ADD CONSTRAINT bourse_shares_pct_check CHECK (pct BETWEEN 0 AND 100);
