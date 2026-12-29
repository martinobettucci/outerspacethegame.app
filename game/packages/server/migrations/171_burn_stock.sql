-- @spec docs/BACKLOG.md#O5-45 | docs/SCHEMA.md §171 | docs/DAT.md §14.192 | docs/DESIGN_GUIDE.md §6.5
-- A smelter burns surplus stock: a paid work of kind 'burn' with no building,
-- hosted by the smelter. No existing row changes.
ALTER TABLE works
  DROP CONSTRAINT works_kind_check,
  ADD CONSTRAINT works_kind_check CHECK (kind IN
    ('build','level','generic','ship','item','unit','install','remove','repair','port','gate','habitat','course','batch','retool','burn'));
-- A smelter burns one order at a time.
CREATE UNIQUE INDEX works_burn ON works(host_id) WHERE closed_at IS NULL AND kind='burn';

-- Return: migrations/return/171_burn_stock.sql.
