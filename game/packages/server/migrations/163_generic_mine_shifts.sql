-- @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/SCHEMA.md §163
-- In the same transaction the game migrator settles the stored rates of
-- open worlds with a running separator and recomputes their crews and edges.
-- Keep the calendar before the timeline in the normal lock order. No assignments.
-- Rollback after settlement needs the matching backup and code (SCHEMA §163).
SELECT pg_advisory_xact_lock(727091);
SELECT pg_advisory_xact_lock(727002);
