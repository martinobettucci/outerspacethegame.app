-- @spec docs/BACKLOG.md#O4-24 | docs/SCHEMA.md §172 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222
-- The envoy is historical. A death must leave the offer for the next
-- ground_hour to settle. Existing instructions and clocks stay in place.
ALTER TABLE ground_operations
  ADD COLUMN leaflet_phase text,
  ADD COLUMN leaflet_envoy uuid,
  ADD COLUMN leaflet_sent_at timestamptz,
  ADD COLUMN leaflet_due_at timestamptz,
  ADD COLUMN leaflet_closed_at timestamptz,
  ADD CONSTRAINT ground_leaflet CHECK (
    CASE WHEN leaflet_phase IS NULL THEN
      leaflet_envoy IS NULL AND leaflet_sent_at IS NULL
      AND leaflet_due_at IS NULL AND leaflet_closed_at IS NULL
    ELSE
      leaflet_envoy IS NOT NULL AND touched_at IS NOT NULL
      AND leaflet_sent_at IS NOT NULL AND leaflet_sent_at >= touched_at
      AND leaflet_due_at IS NOT NULL AND leaflet_due_at > leaflet_sent_at
      AND CASE WHEN leaflet_phase IN ('offered','countered') THEN
        phase='fighting' AND leaflet_closed_at IS NULL AND next_at <= leaflet_due_at
      ELSE
        leaflet_phase IN ('refused','withdrawn','surrendered','void')
        AND leaflet_closed_at IS NOT NULL AND leaflet_closed_at >= leaflet_sent_at
      END
    END
  );
CREATE INDEX ground_leaflet_site ON ground_operations(body_id,leaflet_sent_at)
  WHERE leaflet_sent_at IS NOT NULL;
