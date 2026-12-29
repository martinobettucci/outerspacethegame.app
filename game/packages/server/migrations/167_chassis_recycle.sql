-- @spec docs/BACKLOG.md#O5-44 | docs/SCHEMA.md §167 | docs/DAT.md §14.191 | docs/DESIGN_GUIDE.md §3.2-v2 n
-- `chassis_recycle` is the standing order of the workshop to take Forged apart,
-- to the inhabitant, beside `chassis_order`. It belongs to the owner: it
-- returns to zero when the world changes hands. No existing row changes.
--
-- Reverse, with the API and the worker stopped, matching services. Orders still
-- waiting are lost; nothing was taken for them. Restore the function from
-- 144_silicon_share.sql, then:
--   CREATE OR REPLACE FUNCTION forget_colony_orders() RETURNS trigger LANGUAGE plpgsql AS $$
--   BEGIN
--     NEW.chassis_order := 0;
--     RETURN NEW;
--   END $$;
--   ALTER TABLE bodies DROP COLUMN chassis_recycle;
--   DELETE FROM schema_migrations WHERE name = '167_chassis_recycle.sql';
ALTER TABLE bodies ADD COLUMN chassis_recycle numeric(9,3) NOT NULL DEFAULT 0
  CONSTRAINT bodies_chassis_recycle_check CHECK (chassis_recycle BETWEEN 0 AND 10000);

CREATE OR REPLACE FUNCTION forget_colony_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.chassis_order := 0;
  NEW.chassis_recycle := 0;
  RETURN NEW;
END $$;
