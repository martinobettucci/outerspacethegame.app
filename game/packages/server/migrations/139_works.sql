-- @spec docs/BACKLOG.md#O5-28 | docs/SCHEMA.md §139 | docs/DAT.md §14.143
-- A construction or a level takes its goods as it progresses. Works already
-- paid keep what was paid: nobody pays twice.
CREATE TABLE works (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigserial NOT NULL,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  -- No foreign key: the receipt of an abandoned work outlives its building.
  building_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('build','level')),
  -- Whole grams by resource.
  price jsonb NOT NULL CHECK (jsonb_typeof(price)='object'),
  total_ms bigint NOT NULL CHECK (total_ms>0),
  done_ms bigint NOT NULL DEFAULT 0 CHECK (done_ms BETWEEN 0 AND total_ms),
  as_of timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'waiting' CHECK (state IN ('running','waiting','held')),
  waiting_for text[] NOT NULL DEFAULT '{}',
  turn_at timestamptz,
  prepaid boolean NOT NULL DEFAULT false,
  started_at timestamptz NOT NULL,
  told_at timestamptz,
  closed_at timestamptz,
  receipt jsonb,
  CHECK ((closed_at IS NULL)=(receipt IS NULL))
);
CREATE UNIQUE INDEX works_open ON works(building_id) WHERE closed_at IS NULL;
CREATE INDEX works_body ON works(body_id,seq) WHERE closed_at IS NULL;

-- The building is gone, with what its works had used.
CREATE FUNCTION works_lost() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM works WHERE building_id=OLD.id AND closed_at IS NULL;
  RETURN NULL;
END $$;
CREATE TRIGGER works_lost AFTER DELETE ON buildings FOR EACH ROW EXECUTE FUNCTION works_lost();

-- Price of the levels on the day of this migration, to tell the level under
-- way from the stages already finished.
CREATE TEMP TABLE level_price(key text, level int, cost jsonb) ON COMMIT DROP;
INSERT INTO level_price VALUES
  ('telescope',2,'{"ore":30,"silicon":15}'::jsonb),
  ('telescope',3,'{"ore":60,"silicon":30}'::jsonb),
  ('probe_pad',2,'{"ore":24,"carbon":15}'::jsonb),
  ('probe_pad',3,'{"ore":48,"carbon":30}'::jsonb),
  ('depot',2,'{"ore":30,"steel_l":10}'::jsonb),
  ('depot',3,'{"ore":60,"steel_l":30}'::jsonb),
  ('warehouse',2,'{"ore":80,"steel_l":40}'::jsonb),
  ('warehouse',3,'{"ore":160,"steel_l":80}'::jsonb),
  ('mine',2,'{"ore":24}'::jsonb),
  ('mine',3,'{"ore":48}'::jsonb),
  ('farm',2,'{"carbon":24,"hydrogen":9}'::jsonb),
  ('farm',3,'{"carbon":48,"hydrogen":18}'::jsonb),
  ('waterworks',2,'{"ore":24,"hydrogen":9}'::jsonb),
  ('waterworks',3,'{"ore":48,"hydrogen":18}'::jsonb),
  ('smelter',2,'{"ore":45,"uranium":9}'::jsonb),
  ('smelter',3,'{"ore":90,"uranium":18}'::jsonb),
  ('crystal_extractor',2,'{"ore":39,"lithium":15}'::jsonb),
  ('crystal_extractor',3,'{"ore":78,"lithium":30}'::jsonb),
  ('refinery',2,'{"ore":90,"steel_l":30}'::jsonb),
  ('refinery',3,'{"ore":180,"steel_l":60}'::jsonb),
  ('fuelcell_plant',2,'{"ore":180,"steel_l":60,"crystal_any":30}'::jsonb),
  ('fuelcell_plant',3,'{"ore":360,"steel_l":120,"crystal_any":60}'::jsonb),
  ('spaceport',2,'{"ore":120,"steel_l":60}'::jsonb),
  ('spaceport',3,'{"ore":240,"steel_l":120}'::jsonb),
  ('workshop',2,'{"ore":45,"silicon":15}'::jsonb),
  ('workshop',3,'{"ore":90,"silicon":30}'::jsonb),
  ('market',2,'{"ore":100,"carbon":40,"fuel_cells":25}'::jsonb),
  ('market',3,'{"ore":200,"carbon":80,"fuel_cells":50}'::jsonb),
  ('residential',2,'{"ore":30,"carbon":30}'::jsonb),
  ('residential',3,'{"ore":150,"carbon":150,"fuel_cells":50}'::jsonb),
  ('lab',2,'{"ore":120,"silicon":45,"lithium":15}'::jsonb),
  ('lab',3,'{"ore":240,"silicon":90,"lithium":30}'::jsonb),
  ('clinic',2,'{"ore":120,"silicon":45,"med_1":15}'::jsonb),
  ('clinic',3,'{"ore":240,"silicon":90,"med_1":30}'::jsonb),
  ('obs_station',2,'{"ore":90,"silicon":60}'::jsonb),
  ('obs_station',3,'{"ore":180,"silicon":120}'::jsonb),
  ('shipyard',2,'{"ore":225,"steel_l":120,"fuel_cells":30}'::jsonb),
  ('shipyard',3,'{"steel_l":400,"steel_h":100,"fuel_cells":50}'::jsonb),
  ('military_district',2,'{"ore":450,"steel_h":225,"fuel_cells":150}'::jsonb),
  ('military_district',3,'{"ore":900,"steel_h":450,"fuel_cells":300}'::jsonb),
  ('weapon_foundry',2,'{"steel_h":375,"fuel_cells":225,"gold":30}'::jsonb),
  ('weapon_foundry',3,'{"steel_h":750,"fuel_cells":450,"gold":60}'::jsonb),
  ('research_center',2,'{"ore":450,"silicon":300,"fuel_cells":150}'::jsonb),
  ('research_center',3,'{"ore":900,"silicon":600,"fuel_cells":300}'::jsonb),
  ('diplomatic_district',2,'{"ore":375,"steel_l":150,"fuel_cells":150,"gold":30}'::jsonb),
  ('diplomatic_district',3,'{"ore":750,"steel_l":300,"fuel_cells":300,"gold":60}'::jsonb),
  ('casino',2,'{"ore":300,"steel_l":150,"fuel_cells":225,"gold":45}'::jsonb),
  ('casino',3,'{"ore":600,"steel_l":300,"fuel_cells":450,"gold":90}'::jsonb),
  ('commerce_district',2,'{"ore":375,"steel_l":225,"fuel_cells":150}'::jsonb),
  ('commerce_district',3,'{"ore":750,"steel_l":450,"fuel_cells":300}'::jsonb),
  ('faction_hq',2,'{"ore":450,"steel_l":225,"fuel_cells":150}'::jsonb),
  ('faction_hq',3,'{"ore":900,"steel_l":450,"fuel_cells":300}'::jsonb),
  ('stargate_yard',2,'{"steel_h":1500,"fuel_cells":750,"crystal_any":300}'::jsonb),
  ('stargate_yard',3,'{"steel_h":3000,"fuel_cells":1500,"crystal_any":600}'::jsonb),
  ('terraformer',2,'{"steel_h":3000,"fuel_cells":2250,"crystal_any":750}'::jsonb),
  ('terraformer',3,'{"steel_h":6000,"fuel_cells":4500,"crystal_any":1500}'::jsonb),
  ('artificial_planet_yard',2,'{"steel_h":7500,"fuel_cells":4500,"crystal_any":1500}'::jsonb),
  ('artificial_planet_yard',3,'{"steel_h":15000,"fuel_cells":9000,"crystal_any":3000}'::jsonb);
CREATE TEMP TABLE climate_crystal(climate text, crystal text) ON COMMIT DROP;
INSERT INTO climate_crystal VALUES
  ('hot','crystal_hot'),
  ('cold','crystal_cold'),
  ('temperate','crystal_temperate'),
  ('poison','crystal_nox');

-- Tonnes, "crystal_any" included, to whole grams of real goods.
CREATE FUNCTION pg_temp.grams(cost jsonb, climate text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT coalesce(jsonb_object_agg(resource, g), '{}') FROM (
    SELECT CASE WHEN e.key='crystal_any' THEN c.crystal ELSE e.key END AS resource,
           sum(round(e.value::numeric*1000000)) AS g
      FROM jsonb_each_text(cost) e
      LEFT JOIN climate_crystal c ON c.climate=grams.climate
     GROUP BY 1 HAVING sum(round(e.value::numeric*1000000))>0) goods $$;
-- What is left of a payment in tonnes once some grams are counted elsewhere.
CREATE FUNCTION pg_temp.less(paid jsonb, taken jsonb, climate text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT coalesce(jsonb_object_agg(p.key, trim_scale(rest/1000000)), '{}') FROM (
    SELECT e.key, e.value::numeric-coalesce((taken->>e.key)::numeric,0) AS rest
      FROM jsonb_each_text(pg_temp.grams(paid,climate)) e) p WHERE rest>0 $$;

CREATE TEMP TABLE under_works ON COMMIT DROP AS
SELECT b.id, b.body_id, body.climate, coalesce(b.config->'investedPaid','{}') AS invested,
       (b.config->>'upgradeTo')::int AS next_level, b.completes_at, b.created_at,
       r.sealed_ms, body.owner_id IS NULL OR body.awaiting_founders AS idle,
       o.id AS order_id, o.cost, o.steps_done, o.steps_total, o.created_at AS ordered_at,
       greatest(1, coalesce((b.config->>'worksMs')::numeric,
         (CASE coalesce((b.config->>'upgradeTo')::int,1) WHEN 1 THEN 6 WHEN 2 THEN 24 ELSE 72 END)*3600000
       ))::bigint AS total_ms,
       coalesce(to_timestamp(r.sealed_ms/1000.0), date_trunc('milliseconds', statement_timestamp())) AS at
  FROM buildings b JOIN bodies body ON body.id=b.body_id
  LEFT JOIN sleeping_worlds r ON r.body_id=b.body_id
  LEFT JOIN work_orders o ON o.kind='building' AND o.payload->>'buildingId'=b.id::text
 WHERE b.status='constructing';

INSERT INTO works(body_id,building_id,kind,price,total_ms,done_ms,as_of,state,prepaid,started_at)
SELECT u.body_id, u.id, CASE WHEN u.next_level IS NULL THEN 'build' ELSE 'level' END,
       CASE WHEN u.order_id IS NOT NULL THEN pg_temp.grams(u.cost,u.climate)
            WHEN u.next_level IS NULL THEN pg_temp.grams(u.invested,u.climate)
            ELSE pg_temp.grams(coalesce(p.cost,'{}'),u.climate) END,
       u.total_ms,
       CASE WHEN u.order_id IS NOT NULL THEN u.total_ms*u.steps_done/u.steps_total
            ELSE least(u.total_ms, greatest(0, u.total_ms
              - ceil(extract(epoch FROM coalesce(u.completes_at,u.at)-u.at)*1000)::bigint)) END,
       u.at, CASE WHEN u.sealed_ms IS NOT NULL OR u.idle THEN 'held'
                  WHEN u.order_id IS NULL THEN 'running' ELSE 'waiting' END,
       u.order_id IS NULL, coalesce(u.ordered_at, u.completes_at-u.total_ms*interval '1 millisecond', u.created_at)
  FROM under_works u LEFT JOIN level_price p ON p.key=(SELECT key FROM buildings WHERE id=u.id) AND p.level=u.next_level
 ORDER BY 10, u.id;

-- The stage under way leaves the finished ones: its row holds it now.
UPDATE buildings b SET config=jsonb_set(coalesce(b.config,'{}'),'{investedPaid}',
    pg_temp.less(u.invested,
      CASE WHEN w.prepaid THEN w.price ELSE (
        SELECT coalesce(jsonb_object_agg(e.key, floor(e.value::numeric*u.steps_done/u.steps_total)),'{}')
          FROM jsonb_each_text(w.price) e) END, u.climate))
    || jsonb_build_object('worksMs', w.total_ms),
  completes_at=CASE WHEN w.prepaid THEN b.completes_at END
  FROM under_works u JOIN works w ON w.building_id=u.id WHERE b.id=u.id;

DELETE FROM events e USING work_orders o
 WHERE o.kind='building' AND e.kind='work_step' AND e.processed_at IS NULL AND e.payload->>'orderId'=o.id::text;
DELETE FROM custody_paused e USING work_orders o
 WHERE o.kind='building' AND e.kind='work_step' AND e.payload->>'orderId'=o.id::text;
DELETE FROM work_orders WHERE kind='building';
ALTER TABLE work_orders DROP CONSTRAINT work_orders_kind_check;
ALTER TABLE work_orders ADD CONSTRAINT work_orders_kind_check CHECK (kind IN ('ship','item','unit'));

-- Each world that runs looks at its works at once.
INSERT INTO events(due_at,kind,payload)
SELECT DISTINCT at,'stock_edge',jsonb_build_object('bodyId',body_id) FROM under_works WHERE sealed_ms IS NULL AND NOT idle;

DROP FUNCTION pg_temp.less(jsonb,jsonb,text), pg_temp.grams(jsonb,text);

-- Rollback, API and simulation stopped. A work under way becomes paid in full:
-- BEGIN;
-- UPDATE buildings b SET completes_at=coalesce(b.completes_at, now()+(w.total_ms-w.done_ms)*interval '1 millisecond'),
--   config=jsonb_set(b.config,'{investedPaid}', coalesce(b.config->'investedPaid','{}') || (
--     SELECT coalesce(jsonb_object_agg(e.key, e.value::numeric/1000000
--       + coalesce((b.config->'investedPaid'->>e.key)::numeric,0)),'{}') FROM jsonb_each_text(w.price) e))
--   FROM works w WHERE w.building_id=b.id AND w.closed_at IS NULL;
-- DELETE FROM events WHERE kind='construction_complete' AND processed_at IS NULL;
-- INSERT INTO events(due_at,kind,payload) SELECT completes_at,'construction_complete',
--   jsonb_build_object('buildingId',id) FROM buildings WHERE status='constructing';
-- ALTER TABLE work_orders DROP CONSTRAINT work_orders_kind_check;
-- ALTER TABLE work_orders ADD CONSTRAINT work_orders_kind_check CHECK (kind IN ('ship','item','building','unit'));
-- DROP TRIGGER works_lost ON buildings; DROP FUNCTION works_lost(); DROP TABLE works;
-- COMMIT;
