-- @spec docs/BACKLOG.md#O6-39 | docs/SCHEMA.md §096 | docs/DAT.md §14.62
ALTER TABLE bodies ADD COLUMN workforce_remainder integer NOT NULL DEFAULT 0
   CHECK (workforce_remainder >= 0 AND workforce_remainder < 1000000000);
