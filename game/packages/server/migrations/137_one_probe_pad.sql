-- @spec docs/BACKLOG.md#O5-25 | docs/SCHEMA.md §137 | docs/DESIGN_GUIDE.md §3.4.1 | docs/PROD_MIGRATIONS.md
-- One probe pad per planet. On each world the pad of the highest level stays,
-- then the one in service, then the oldest, then the smallest id. The others
-- leave and everything really paid for them goes back to the store of their
-- world, even above its storage, like a delivery:
--   - the finished stages: investedPaid, or the price table of this day for a
--     pad older than that record, as a demolition reads them. A ruin and a
--     founding record an empty payment and give nothing;
--   - what the open construction or level has taken up to this instant;
--   - the ore of an emergency repair under way, which will not be done.
-- A pad already under demolition is neither counted nor touched: half of it came
-- back when it was ordered and it leaves by itself.
-- The orders that a removed pad was making move to the kept pad. The builds of
-- the day stay. The owner of the world receives one report.
-- A fresh base runs this before 139, a base of the branch after it: `works` is
-- read only where it exists. Running it twice pays nothing twice.

CREATE TABLE IF NOT EXISTS removed_probe_pads (
  building_id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  kept_id uuid NOT NULL,
  removed_at timestamptz NOT NULL,
  -- The row as it was, its open work and what was waiting for it.
  building jsonb NOT NULL,
  work jsonb,
  events jsonb NOT NULL DEFAULT '[]',
  -- Tonnes put back in the store of the world, by resource.
  returned jsonb NOT NULL DEFAULT '{}'
);

CREATE TEMP TABLE pad_removal ON COMMIT DROP AS
SELECT id, body_id, kept_id FROM (
  SELECT id, body_id, first_value(id) OVER best AS kept_id, row_number() OVER best AS place
    FROM buildings WHERE key = 'probe_pad' AND status <> 'demolishing'
  WINDOW best AS (PARTITION BY body_id ORDER BY level DESC, (status = 'active') DESC, created_at, id)
) ranked WHERE place > 1;

INSERT INTO removed_probe_pads(building_id, body_id, kept_id, removed_at, building)
SELECT p.id, p.body_id, p.kept_id, date_trunc('milliseconds', statement_timestamp()), to_jsonb(b)
  FROM pad_removal p JOIN buildings b ON b.id = p.id;

DO $$
BEGIN
  IF to_regclass('works') IS NULL THEN RETURN; END IF;
  -- The work as it stands at the removal: built up to there, then stopped.
  UPDATE removed_probe_pads r SET work = to_jsonb(w) || jsonb_build_object(
      'done_ms', least(w.total_ms, w.done_ms + CASE WHEN w.state = 'running' THEN greatest(0, round(1000 * extract(epoch FROM
        least(r.removed_at, coalesce(w.turn_at, r.removed_at)) - w.as_of))::bigint) ELSE 0 END),
      'as_of', r.removed_at, 'state', 'waiting', 'waiting_for', '[]'::jsonb, 'turn_at', NULL)
    FROM pad_removal p, works w
   WHERE r.building_id = p.id AND w.building_id = p.id AND w.closed_at IS NULL;
END $$;

UPDATE removed_probe_pads r SET returned = coalesce((
  SELECT jsonb_object_agg(resource, trim_scale(tonnes)) FROM (
    SELECT resource, round(sum(tonnes), 6) AS tonnes FROM (
      -- The finished stages.
      SELECT e.key AS resource, e.value::numeric AS tonnes FROM jsonb_each_text(coalesce(
        nullif(r.building->'config'->'investedPaid', 'null'),
        (SELECT jsonb_object_agg(t.resource, t.tonnes) FROM (
           SELECT price.resource, sum(price.tonnes) AS tonnes
             FROM (VALUES (1,'ore',8), (1,'carbon',5), (2,'ore',24), (2,'carbon',15), (3,'ore',48), (3,'carbon',30))
                    AS price(level, resource, tonnes)
            WHERE price.level <= CASE WHEN r.work IS NULL
                    THEN coalesce((r.building->'config'->>'upgradeTo')::int, (r.building->>'level')::int)
                    ELSE (r.building->>'level')::int END
            GROUP BY price.resource) t))) e
      UNION ALL
      -- What the open work has taken, in whole grams, as the shared rule counts.
      SELECT e.key, CASE WHEN (r.work->>'prepaid')::boolean THEN e.value::numeric
             ELSE div(e.value::numeric * (r.work->>'done_ms')::numeric, (r.work->>'total_ms')::numeric) END / 1000000
        FROM jsonb_each_text(r.work->'price') e
      UNION ALL
      -- The emergency repair: the quote of the day it was ordered still holds,
      -- since a hit would have cancelled it.
      SELECT 'ore', ceil((armour - hp) / 200)::numeric
             + CASE WHEN r.building->>'abandoned_at' IS NULL THEN 0 ELSE (r.building->>'level')::int END
        FROM (SELECT armour, greatest(0, least(armour, coalesce((r.building->>'combat_hp')::float8, armour))) AS hp
                FROM (SELECT (ARRAY[1500,3000,6000])[(r.building->>'level')::int]::float8 AS armour) a) h
       WHERE r.building->>'repair_due_at' IS NOT NULL AND hp > 0
    ) parts GROUP BY resource
  ) sums WHERE tonnes > 0), '{}')
 WHERE r.building_id IN (SELECT id FROM pad_removal);

INSERT INTO planet_stock(body_id, resource, amount_t)
SELECT r.body_id, e.key, sum(e.value::numeric)
  FROM removed_probe_pads r JOIN pad_removal p ON p.id = r.building_id, jsonb_each_text(r.returned) e
 GROUP BY r.body_id, e.key
ON CONFLICT (body_id, resource) DO UPDATE SET amount_t = planet_stock.amount_t + EXCLUDED.amount_t;

-- What waited for a removed pad goes with it, whether its world runs or sleeps.
UPDATE removed_probe_pads r SET events =
  coalesce((SELECT jsonb_agg(to_jsonb(e)) FROM events e
             WHERE e.processed_at IS NULL AND e.kind IN ('construction_complete','structure_mended')
               AND e.payload->>'buildingId' = r.building_id::text), '[]')
  || coalesce((SELECT jsonb_agg(to_jsonb(e)) FROM custody_paused e
             WHERE e.kind IN ('construction_complete','structure_mended')
               AND e.payload->>'buildingId' = r.building_id::text), '[]')
 WHERE r.building_id IN (SELECT id FROM pad_removal);
DELETE FROM events e USING pad_removal p
 WHERE e.processed_at IS NULL AND e.kind IN ('construction_complete','structure_mended')
   AND e.payload->>'buildingId' = p.id::text;
DELETE FROM custody_paused e USING pad_removal p
 WHERE e.kind IN ('construction_complete','structure_mended') AND e.payload->>'buildingId' = p.id::text;

-- A construction paid by stages, before 139: its stages are in investedPaid.
DELETE FROM events e USING work_orders w, pad_removal p
 WHERE w.payload->>'buildingId' = p.id::text AND e.processed_at IS NULL AND e.kind = 'work_step'
   AND e.payload->>'orderId' = w.id::text;
DELETE FROM custody_paused e USING work_orders w, pad_removal p
 WHERE w.payload->>'buildingId' = p.id::text AND e.kind = 'work_step' AND e.payload->>'orderId' = w.id::text;
DELETE FROM work_orders w USING pad_removal p WHERE w.payload->>'buildingId' = p.id::text;

-- What a removed pad was making is made at the kept one.
UPDATE work_orders w SET payload = jsonb_set(w.payload, '{hostId}', to_jsonb(p.kept_id::text))
  FROM pad_removal p WHERE w.payload->>'hostId' = p.id::text;
UPDATE events e SET payload = jsonb_set(e.payload, '{hostId}', to_jsonb(p.kept_id::text))
  FROM pad_removal p WHERE e.processed_at IS NULL AND e.payload->>'hostId' = p.id::text;
UPDATE custody_paused e SET payload = jsonb_set(e.payload, '{hostId}', to_jsonb(p.kept_id::text))
  FROM pad_removal p WHERE e.payload->>'hostId' = p.id::text;

-- The trigger of 139 takes the open work with its building.
DELETE FROM buildings b USING pad_removal p WHERE b.id = p.id;

CREATE UNIQUE INDEX IF NOT EXISTS buildings_one_probe_pad_per_body
  ON buildings (body_id) WHERE key = 'probe_pad' AND status <> 'demolishing';

-- Each world that runs reads its crews, its works and its rates again at the
-- instant its goods came back.
INSERT INTO events(due_at, kind, payload)
SELECT DISTINCT r.removed_at, 'stock_edge', jsonb_build_object('bodyId', r.body_id)
  FROM removed_probe_pads r JOIN pad_removal p ON p.id = r.building_id JOIN bodies b ON b.id = r.body_id
 WHERE b.owner_id IS NOT NULL AND NOT b.awaiting_founders
   AND NOT EXISTS (SELECT 1 FROM sleeping_worlds s WHERE s.body_id = b.id);

-- One report for each world, in English: the server reads it in French.
INSERT INTO combat_reports(player_id, incident_id, event_at, kind, title, detail)
SELECT b.owner_id, lost.kept_id, lost.removed_at, 'ground', b.name || ' · one probe pad per planet',
       lost.pads || CASE WHEN lost.pads = 1 THEN ' extra probe pad removed. ' ELSE ' extra probe pads removed. ' END
       || coalesce('Returned to this world’s store: ' || goods.line || '.',
            'Nothing had been paid for ' || CASE WHEN lost.pads = 1 THEN 'it' ELSE 'them' END || ', so nothing is returned.')
  FROM (SELECT r.body_id, r.kept_id, r.removed_at, count(*) AS pads
          FROM removed_probe_pads r JOIN pad_removal p ON p.id = r.building_id
         GROUP BY r.body_id, r.kept_id, r.removed_at) lost
  JOIN bodies b ON b.id = lost.body_id
  LEFT JOIN LATERAL (
    SELECT string_agg(resource || ' ' || trim_scale(tonnes) || ' T', ', ' ORDER BY resource) AS line FROM (
      SELECT e.key AS resource, round(sum(e.value::numeric), 2) AS tonnes
        FROM removed_probe_pads r JOIN pad_removal p ON p.id = r.building_id, jsonb_each_text(r.returned) e
       WHERE r.body_id = lost.body_id GROUP BY e.key) t
     WHERE tonnes > 0) goods ON true
 WHERE b.owner_id IS NOT NULL;

-- Rollback, API and worker stopped. Goods already spent are not taken back
-- beyond what the store holds, the report stays, and the orders moved to the kept
-- pad stay there. A construction paid by stages before 139 comes back without its
-- order. A work comes back stopped where it was, and starts again when the worker
-- reads the store.
-- BEGIN;
-- DROP INDEX buildings_one_probe_pad_per_body;
-- INSERT INTO buildings SELECT (jsonb_populate_record(null::buildings, r.building)).* FROM removed_probe_pads r;
-- INSERT INTO works SELECT (jsonb_populate_record(null::works, r.work || jsonb_build_object('as_of', now()))).*
--   FROM removed_probe_pads r WHERE r.work IS NOT NULL;
-- UPDATE buildings b SET completes_at = NULL FROM removed_probe_pads r WHERE b.id = r.building_id AND r.work IS NOT NULL;
-- UPDATE planet_stock s SET amount_t = greatest(0, s.amount_t - t.tonnes) FROM (
--   SELECT r.body_id, e.key AS resource, sum(e.value::numeric) AS tonnes
--     FROM removed_probe_pads r, jsonb_each_text(r.returned) e GROUP BY 1, 2) t
--  WHERE s.body_id = t.body_id AND s.resource = t.resource;
-- INSERT INTO events(due_at, kind, payload)
--   SELECT (x->>'due_at')::timestamptz, x->>'kind', x->'payload'
--     FROM removed_probe_pads r, jsonb_array_elements(r.events) x
--    WHERE NOT x ? 'receipt_id' AND (r.work IS NULL OR x->>'kind' <> 'construction_complete');
-- INSERT INTO custody_paused SELECT (jsonb_populate_record(null::custody_paused, x)).*
--   FROM removed_probe_pads r, jsonb_array_elements(r.events) x WHERE x ? 'receipt_id';
-- INSERT INTO events(due_at, kind, payload)
--   SELECT now(), 'stock_edge', jsonb_build_object('bodyId', w.body_id)
--     FROM (SELECT DISTINCT body_id FROM removed_probe_pads) w
--    WHERE NOT EXISTS (SELECT 1 FROM sleeping_worlds s WHERE s.body_id = w.body_id);
-- DROP TABLE removed_probe_pads;
-- DELETE FROM schema_migrations WHERE name = '137_one_probe_pad.sql';
-- COMMIT;
