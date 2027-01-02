-- @spec docs/BACKLOG.md#O5-40 | docs/SCHEMA.md §162 | docs/DAT.md §14.183 | docs/DESIGN_GUIDE.md §6.4
-- The structure has no plot. Its plots are the numbers from `bodies.tiles` up,
-- so the unique index on (body_id, tile_index) covers them as it is.
ALTER TABLE buildings
  ADD COLUMN power_cut_at timestamptz,
  DROP CONSTRAINT buildings_status_check,
  ADD CONSTRAINT buildings_status_check CHECK (
    status IN ('constructing','active','demolishing','retooling','occupied','unpowered')),
  DROP CONSTRAINT buildings_tile_contract,
  ADD CONSTRAINT buildings_tile_contract CHECK (
    (key IN ('probe_pad','artificial_land')) = (tile_index IS NULL)),
  ADD CONSTRAINT buildings_power CHECK (
    (power_cut_at IS NULL OR key='artificial_land') AND
    (status<>'unpowered' OR tile_index IS NOT NULL)),
  ADD CONSTRAINT buildings_land_alone CHECK (
    key<>'artificial_land' OR (workforce=0 AND recipe IS NULL AND status<>'occupied'));

CREATE UNIQUE INDEX buildings_one_land_per_body ON buildings (body_id) WHERE key='artificial_land';

-- NULL: known by the DNA of the world, or before this rule. A number: read on
-- a schema that the DNA lacks, and the last level that it allows.
ALTER TABLE tech_unlocks ADD COLUMN level_cap smallint CHECK (level_cap BETWEEN 1 AND 3);

-- The migration then gives the schemas in store the level of their world.
-- The DNA is drawn by the code: `gradeStoredSchemas` in `db/migrate.ts`.
