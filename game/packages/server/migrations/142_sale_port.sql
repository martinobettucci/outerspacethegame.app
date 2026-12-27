-- @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §§5, 11.7 | docs/SCHEMA.md §142
-- Older listings required the seller's own market. NULL means the seller,
-- never today's owner: a stale sale cannot pass for a third-party sale.
ALTER TABLE exchange_listings ADD COLUMN port_owner_id uuid REFERENCES players(id);

-- Rollback after settling or voiding third-party sales and stopping orders:
-- ALTER TABLE exchange_listings DROP COLUMN port_owner_id;
