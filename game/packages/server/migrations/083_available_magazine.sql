-- @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21
-- Capacity uses planet_items itself. Selectors on unlocked stock
-- run while the caller owns the physical world's update lock.
CREATE VIEW available_planet_items AS
SELECT p.* FROM planet_items p
WHERE NOT EXISTS (
  SELECT 1 FROM custody_receipts r WHERE r.subject_id=p.id
    AND r.kind IN ('article','card') AND r.phase IN ('packing','sealed')
);
