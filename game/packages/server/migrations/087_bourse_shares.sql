-- @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30
-- Honour previously signed commitments. Only the budget for new remote
-- pledges changes. Never release a principal, a bond or a reward here.
UPDATE bourse_shares SET pct = 50 WHERE pct > 50;
ALTER TABLE bourse_shares
  DROP CONSTRAINT bourse_shares_pct_check,
  ADD CONSTRAINT bourse_shares_pct_check CHECK (pct BETWEEN 0 AND 50);
