-- @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/SCHEMA.md §157
-- Empty on a deployment. Each turn appends a segment. Only the high
-- water mark of the last segment moves between turns.
CREATE TABLE dev_clock (
  revision integer PRIMARY KEY CHECK (revision > 0),
  base bigint NOT NULL CHECK (base BETWEEN 1 AND 9007199254740991),
  speed bigint NOT NULL CHECK (speed = base OR speed IN (0, 1, 4, 60, 240, 600, 1200, 3600)),
  wall_ms bigint NOT NULL,
  world_ms bigint NOT NULL,
  remainder bigint NOT NULL CHECK (remainder >= 0 AND remainder < base),
  seen_ms bigint NOT NULL CHECK (seen_ms >= wall_ms)
);

-- Rollback before use: DROP TABLE dev_clock;
-- After activation restore the saved database with its matching code.
