-- @spec docs/BACKLOG.md#O5-33 | docs/SCHEMA.md §120 | docs/DAT.md §14.98
-- Stop the API and worker before applying. Keep the existing trigger and its
-- owner-change condition. Only the silicon preference is discarded.
-- Rollback with both stopped: restore the column and check below, then replace
-- forget_colony_orders() with its body from 120_resident_peoples.sql using
-- CREATE OR REPLACE FUNCTION. Restore saved preferences if available, otherwise
-- all worlds use the default. Remove 144_silicon_share.sql from schema_migrations.
-- ALTER TABLE bodies ADD COLUMN silicon_order text[] NOT NULL DEFAULT '{parts,meals,fleet}'
--   CONSTRAINT bodies_silicon_order_check
--   CHECK (cardinality(silicon_order) = 3 AND silicon_order @> '{parts,meals,fleet}');

CREATE OR REPLACE FUNCTION forget_colony_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.chassis_order := 0;
  RETURN NEW;
END $$;

ALTER TABLE bodies
  DROP CONSTRAINT bodies_silicon_order_check,
  DROP COLUMN silicon_order;
