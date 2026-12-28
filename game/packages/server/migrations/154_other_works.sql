-- @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/SCHEMA.md §154
-- Stop the API and worker before migrating. A paid delivery without workId
-- keeps its event and date. No migration of an already paid price.
ALTER TABLE works
  ALTER COLUMN building_id DROP NOT NULL,
  ALTER COLUMN body_id DROP NOT NULL,
  ADD COLUMN ship_id uuid REFERENCES ships(id) ON DELETE CASCADE,
  ADD COLUMN cargo boolean NOT NULL DEFAULT false,
  ADD COLUMN host_id uuid,
  ADD COLUMN target_ship_id uuid,
  ADD COLUMN line_id uuid,
  ADD COLUMN gate_id uuid,
  ADD COLUMN payload jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN due_at timestamptz,
  ADD COLUMN limit_ms bigint,
  DROP CONSTRAINT works_kind_check,
  DROP CONSTRAINT works_crew,
  ADD CONSTRAINT works_kind_check CHECK (kind IN
    ('build','level','generic','ship','item','unit','install','remove','repair','port','gate','habitat','course','batch','retool')),
  ADD CONSTRAINT works_store CHECK (
    num_nonnulls(body_id,ship_id)=1 AND (NOT cargo OR ship_id IS NOT NULL)
    AND (kind='batch')=(cargo OR payload ? 'tank') AND (kind='gate')=(gate_id IS NOT NULL)
    AND (NOT (payload ? 'tank') OR (ship_id IS NOT NULL AND NOT cargo
      AND payload->>'tank' IN ('fuel_cold','fuel_hot','fuel_gas')))
    AND (kind IN ('build','level','generic'))=(building_id IS NOT NULL)
    AND (building_id IS NULL OR body_id IS NOT NULL)
    AND jsonb_typeof(payload)='object'
    AND (limit_ms IS NULL OR (limit_ms BETWEEN done_ms AND total_ms AND kind IN ('course','habitat','port')))),
  ADD CONSTRAINT works_crew CHECK (
    workers BETWEEN 0 AND requested_workers AND requested_workers BETWEEN 0 AND 100
    AND (kind IN ('build','level') OR requested_workers=0)
    AND (state<>'suspended' OR (requested_workers=0 AND cardinality(waiting_for)=0 AND turn_at IS NULL))
    AND (requested_workers=0 OR terms IS NOT NULL)
    AND (closed_at IS NULL OR requested_workers=0)
  );
CREATE INDEX works_ship ON works(ship_id,started_at,seq) WHERE closed_at IS NULL;
CREATE INDEX works_host ON works(host_id) WHERE closed_at IS NULL AND host_id IS NOT NULL;
CREATE INDEX works_recipient ON works(target_ship_id) WHERE closed_at IS NULL AND target_ship_id IS NOT NULL;
CREATE INDEX works_line ON works(line_id) WHERE closed_at IS NULL AND line_id IS NOT NULL;
CREATE UNIQUE INDEX works_gate ON works(gate_id,body_id) WHERE closed_at IS NULL AND gate_id IS NOT NULL;
CREATE UNIQUE INDEX works_single ON works(body_id,kind) WHERE closed_at IS NULL AND kind IN ('habitat','course');
CREATE INDEX IF NOT EXISTS works_event ON events((payload->>'workId')) WHERE processed_at IS NULL AND payload ? 'workId';

-- A new gate has no end until its goods arrive. The relay reads the date of
-- the gate itself and hides the planned report while there is none.
ALTER TABLE news_events DROP CONSTRAINT news_events_check5,
  ADD CONSTRAINT news_events_check5 CHECK (kind='gate_planned' OR scheduled_at IS NULL);

-- Only new repairs buy steel through the common queue. Keep the receipt
-- and its audit trail when the physical work has ended.
ALTER TABLE port_receipts ADD COLUMN IF NOT EXISTS work_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS port_work ON port_receipts(work_id) WHERE work_id IS NOT NULL;

-- Existing partial orbital contributions were physical payments. Further
-- contributions agree a bill. Only the outstanding quantities are due.
ALTER TABLE orbital_projects ADD COLUMN IF NOT EXISTS prepaid jsonb NOT NULL DEFAULT '{}';
UPDATE orbital_projects SET prepaid=jsonb_build_object('steel',paid_steel,'cells',paid_cells,
  'crystal',paid_crystal,'cores',paid_cores) WHERE started_at IS NULL AND prepaid='{}';

-- A workshop order always has its interval on a live or parked alarm.
-- Never guess a price, an interval or a clock scale on incomplete data.
CREATE TEMP TABLE pending_shop ON COMMIT DROP AS
SELECT o.*, coalesce(b.climate,'temperate') AS air, s.sealed_ms,
       coalesce(to_timestamp(s.sealed_ms/1000.0),date_trunc('milliseconds',statement_timestamp())) AS at,
       (SELECT ceil((a.payload->>'stepMs')::numeric)::bigint FROM (
          SELECT payload FROM events WHERE kind='work_step' AND processed_at IS NULL
          UNION ALL SELECT payload FROM custody_paused WHERE kind='work_step'
        ) a WHERE a.payload->>'orderId'=o.id::text LIMIT 1) AS interval_ms
  FROM work_orders o LEFT JOIN bodies b ON b.id=o.body_id LEFT JOIN sleeping_worlds s ON s.body_id=o.body_id;
DO $$
BEGIN
  IF EXISTS(SELECT FROM pending_shop WHERE interval_ms IS NULL OR interval_ms<=0
      OR steps_total<=0 OR steps_done NOT BETWEEN 0 AND steps_total OR kind NOT IN ('item','ship','unit')) THEN
    RAISE EXCEPTION 'Missing or invalid workshop alarm. Restore the matching queue before migration 154.';
  END IF;
END $$;
INSERT INTO works(id,body_id,ship_id,host_id,line_id,kind,payload,price,total_ms,done_ms,
                   as_of,started_at,state,turn_at)
SELECT o.id,o.body_id,o.ship_id,(o.payload->>'hostId')::uuid,coalesce(o.ship_id,o.factory_building_id),
       o.kind,CASE WHEN o.body_id IS NULL THEN o.payload
         WHEN EXISTS (SELECT FROM buildings b WHERE b.id=o.factory_building_id AND b.key='weapon_foundry')
         THEN o.payload||'{"foundry":true}'::jsonb ELSE o.payload||'{"factory":true}'::jsonb END,
       (SELECT coalesce(jsonb_object_agg(g.good,g.grams),'{}'::jsonb) FROM (
         SELECT CASE WHEN k.key='crystal_any' THEN CASE o.air
                  WHEN 'poison' THEN 'crystal_nox' ELSE 'crystal_'||o.air END
                ELSE k.key END AS good, sum(round(k.value::numeric*1000000)) AS grams
           FROM jsonb_each_text(o.cost) k GROUP BY 1
       ) g),
       interval_ms*steps_total,interval_ms*steps_done,at,created_at,
       CASE WHEN sealed_ms IS NULL THEN 'waiting' ELSE 'held' END,at
  FROM pending_shop o ORDER BY o.created_at,o.id;
DELETE FROM events e USING pending_shop o
 WHERE e.kind='work_step' AND e.processed_at IS NULL AND e.payload->>'orderId'=o.id::text;
DELETE FROM custody_paused e USING pending_shop o
 WHERE e.kind='work_step' AND e.payload->>'orderId'=o.id::text;
DELETE FROM work_orders WHERE id IN (SELECT id FROM pending_shop);
INSERT INTO events(due_at,kind,payload)
  SELECT DISTINCT at,'stock_edge',jsonb_build_object('bodyId',body_id) FROM pending_shop
    WHERE body_id IS NOT NULL AND sealed_ms IS NULL
  UNION ALL
  SELECT DISTINCT at,'work_step',jsonb_build_object('shipId',ship_id) FROM pending_shop WHERE ship_id IS NOT NULL;

-- These are lifetime guards. Only the ordinary delivery handlers create
-- output. A closed receipt must survive losing the original producer.
CREATE OR REPLACE FUNCTION works_lost() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM stargates WHERE status='building' AND id IN
    (SELECT gate_id FROM works WHERE host_id=OLD.id AND kind='gate' AND closed_at IS NULL);
  DELETE FROM orbital_projects WHERE id IN
    (SELECT (payload->>'projectId')::uuid FROM works WHERE host_id=OLD.id AND kind='habitat' AND closed_at IS NULL);
  -- A signed repair still owes its last grams and the buyer's change.
  -- Leave its clock for the port rebase that observes the missing shop.
  UPDATE works SET host_id=NULL WHERE host_id=OLD.id AND kind='port' AND closed_at IS NULL;
  DELETE FROM works WHERE (building_id=OLD.id OR host_id=OLD.id) AND closed_at IS NULL;
  UPDATE works SET line_id=NULL WHERE line_id=OLD.id AND closed_at IS NULL;
  RETURN NULL;
END $$;
CREATE OR REPLACE FUNCTION end_lost_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME='stargates' THEN
    DELETE FROM works WHERE gate_id=OLD.id AND closed_at IS NULL;
  ELSIF TG_TABLE_NAME='ships' THEN
    DELETE FROM works WHERE target_ship_id=OLD.id AND kind<>'port' AND closed_at IS NULL;
  ELSIF TG_TABLE_NAME='buildings' THEN
    DELETE FROM works WHERE host_id=OLD.id AND kind='repair' AND closed_at IS NULL;
  ELSIF TG_TABLE_NAME='unit_queue' THEN
    DELETE FROM works WHERE host_id=OLD.district_id AND kind='unit'
      AND payload->>'queue'=OLD.id::text AND closed_at IS NULL;
  ELSE
    DELETE FROM orbital_courses WHERE body_id=OLD.id AND EXISTS
      (SELECT FROM works WHERE body_id=OLD.id AND kind='course' AND closed_at IS NULL);
    DELETE FROM works WHERE body_id=OLD.id AND kind='course' AND closed_at IS NULL;
  END IF;
  RETURN NULL;
END $$;
CREATE OR REPLACE TRIGGER lost_gate_works AFTER DELETE ON stargates
  FOR EACH ROW EXECUTE FUNCTION end_lost_orders();
CREATE OR REPLACE TRIGGER lost_refit AFTER DELETE ON ships
  FOR EACH ROW EXECUTE FUNCTION end_lost_orders();
CREATE OR REPLACE TRIGGER lost_repair AFTER UPDATE OF condition_revision ON buildings
  FOR EACH ROW WHEN (OLD.condition_revision<>NEW.condition_revision) EXECUTE FUNCTION end_lost_orders();
CREATE OR REPLACE TRIGGER lost_unit_works AFTER DELETE ON unit_queue
  FOR EACH ROW EXECUTE FUNCTION end_lost_orders();
CREATE OR REPLACE TRIGGER lost_course AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id) EXECUTE FUNCTION end_lost_orders();

-- Reversal after any use requires restoring the matching backup and writers.
-- A former writer has no way to represent a suspended order or a partial bill.
