-- @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/SCHEMA.md §145 | docs/DESIGN_GUIDE.md §§6.1–6.3
-- The six works and the two studies, in minerals. These prices do not
-- rewrite a paid work or create a machine on an existing world.
CREATE VIEW generator_catalogue (key, study, level_1, level_2, level_3) AS VALUES
  ('solar_field', '{"ore":8,"silicon":4}'::jsonb, '{"ore":4,"silicon":2}'::jsonb, '{"ore":12,"silicon":6}'::jsonb, '{"ore":24,"silicon":12}'::jsonb),
  ('wind_turbine', '{"ore":6,"carbon":2}'::jsonb, '{"ore":3,"carbon":1}'::jsonb, '{"ore":9,"carbon":3}'::jsonb, '{"ore":18,"carbon":6}'::jsonb);

-- A site still holds its tile and its card while being dismantled.
CREATE UNIQUE INDEX buildings_one_generator_of_each_kind
  ON buildings (body_id, key) WHERE key IN ('solar_field', 'wind_turbine');
ALTER TABLE buildings ADD CONSTRAINT generator_site CHECK (
  key NOT IN ('solar_field', 'wind_turbine') OR
  (tile_index IS NOT NULL AND workforce = 0 AND recipe IS NULL AND lines IS NULL AND run_pct IN (0, 100))
);

-- Extend the founding grant on settled natural worlds that already know
-- the four opening designs. Leave purchases without that grant alone.
INSERT INTO tech_unlocks (body_id, node_key)
SELECT b.id, g.key FROM bodies b CROSS JOIN generator_catalogue g
WHERE b.body_type='planet' AND b.owner_id IS NOT NULL AND NOT b.awaiting_founders
  AND NOT (b.config @> '{"artificial":true}') AND b.config->>'annihilated' IS NULL
  AND (SELECT count(*) FROM tech_unlocks t WHERE t.body_id=b.id
         AND t.node_key IN ('telescope','probe_pad','depot','mine'))=4
ON CONFLICT DO NOTHING;

-- Rollback before use: drop the generator_site constraint, the index
-- and the view. Keep granted knowledge. After use, restore the backup
-- with its matching code so that no paid work or stored plans are lost.
