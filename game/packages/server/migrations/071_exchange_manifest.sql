-- @spec docs/BACKLOG.md#O3 | docs/SCHEMA.md §071_exchange_manifest | docs/EXCHANGE.md §4.1/§6 | docs/DESIGN_GUIDE.md §6/§11
-- Preserve portable item provenance without changing the existing gear-key
-- arrays and aggregate stores exposed to clients. A missing entry denotes
-- legacy or newly fabricated equipment that never had an inventory UUID.
ALTER TABLE ships
  ADD COLUMN item_cargo_ids jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(item_cargo_ids) = 'array'),
  ADD COLUMN crusader_item_ids jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(crusader_item_ids) = 'object'),
  ADD COLUMN accessory_ids jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(accessory_ids) = 'object');
