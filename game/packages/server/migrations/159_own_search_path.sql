-- @spec docs/BACKLOG.md#O6-92 | docs/SCHEMA.md §159 | docs/DAT.md §14.178
-- A dump is loaded with an empty search path. These functions, called by CHECK
-- constraints, name other functions: they carry their own path.
ALTER FUNCTION trades_fit(jsonb, numeric, numeric) SET search_path = public;
ALTER FUNCTION ground_party_size(jsonb) SET search_path = public;
ALTER FUNCTION ground_valid_order(jsonb) SET search_path = public;
-- Rollback: ALTER FUNCTION ... RESET search_path for the three functions.
