-- @spec docs/BACKLOG.md#O2 | docs/SCHEMA.md §070 | docs/FLIGHT.md §3/§4 | docs/PROD_MIGRATIONS.md §70
-- Pay out each legacy fitting exactly once. Allow an overfull hold to
-- unload safely. A kit and a portable item are two independent purchases.
-- Restore the pre-migration snapshot for rollback (FLIGHT §4).
UPDATE ships SET item_cargo = item_cargo || '["colonizer"]'::jsonb
 WHERE colony_kit;
ALTER TABLE ships DROP COLUMN colony_kit;

-- A probe's production history survives loss, sale and re-anchoring.
-- The probe ID is a receipt, intentionally independent of the ships table.
CREATE TABLE probe_builds (
  probe_id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  built_at timestamptz NOT NULL
);
CREATE INDEX probe_builds_window ON probe_builds(body_id, built_at);

-- Historical craft prior to the receipt ledger have incomplete histories.
-- Only charge a planet if we can tie the probe to a launch there or it
-- has not left its own natal hover. Never bill a remote destination.
INSERT INTO probe_builds(probe_id, body_id, built_at)
SELECT s.id, b.id, s.created_at
  FROM ships s JOIN bodies b ON b.id = COALESCE(s.flight_origin_id,
    CASE WHEN s.status = 'hovering' AND s.departed_at IS NULL
          AND NOT EXISTS (
            SELECT FROM events e WHERE e.kind = 'ship_arrival'
              AND e.payload->>'shipId' = s.id::text
          ) THEN s.hover_body_id END)
 WHERE s.hull_category = 'probe' AND b.body_type = 'planet'
   AND (s.flight_origin_id IS NOT NULL OR (s.x = b.x AND s.y = b.y))
   AND NOT EXISTS (
     SELECT FROM events e WHERE e.kind = 'ship_arrival'
       AND e.payload->>'shipId' = s.id::text
       AND e.processed_at IS NOT NULL AND e.due_at < s.departed_at
   );
