-- @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§4–5,8 | docs/SCHEMA.md §085 | docs/DAT.md §14.31
-- A contingent right to part of one existing seal, never additional stock.
-- Burning the parcel extinguishes this right. Delivery pays it before
-- releasing the shipper's surplus. Do not infer holders for historical trips.
CREATE TABLE bourse_restitution (
  trip_id uuid NOT NULL REFERENCES bourse_parcels(trip_id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES players(id),
  amount_mt bigint NOT NULL CHECK (amount_mt > 0),
  PRIMARY KEY (trip_id, player_id)
);
