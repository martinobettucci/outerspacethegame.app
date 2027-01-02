-- @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §20 | docs/SCHEMA.md §095
-- An existing flight can finish without a receipt. Its draw order is unrecoverable.
ALTER TABLE ships ADD COLUMN flight_leg jsonb CHECK (
  flight_leg IS NULL OR (
    jsonb_typeof(flight_leg) = 'object'
    AND flight_leg ?& ARRAY['id','draws']
    AND jsonb_typeof(flight_leg->'id') = 'string'
    AND jsonb_typeof(flight_leg->'draws') = 'array'
  )
);
CREATE INDEX events_flight_leg ON events ((payload->>'legId'))
  WHERE processed_at IS NULL AND payload ? 'legId';
