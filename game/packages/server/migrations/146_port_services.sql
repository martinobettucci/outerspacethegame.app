-- @spec docs/BACKLOG.md#O3-10 | docs/SCHEMA.md §146 | docs/DAT.md §14.152 | docs/EXCHANGE.md §12
-- Existing visits keep their deadlines. The migrator settles older workshop
-- rates with the clock of the universe before committing this transaction.
CREATE TABLE port_prices (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  service text NOT NULL CHECK (service IN ('landing','berth','parking','repair','fuel_cold','fuel_hot','fuel_gas',
                                          'food_1','food_2','food_3','water','oxygen','fuel_cells')),
  mode text NOT NULL CHECK (mode IN ('default','fixed','gift')),
  ally text NOT NULL CHECK (ally IN ('same','half','free')),
  resource text,
  unit_t double precision,
  PRIMARY KEY (body_id,service),
  CHECK (CASE WHEN mode='fixed' THEN resource IS NOT NULL AND resource<>service AND
         unit_t IS NOT NULL AND unit_t BETWEEN 0.000001 AND 1000000
         ELSE resource IS NULL AND unit_t IS NULL END)
);

CREATE TABLE port_reserves (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  resource text NOT NULL CHECK (resource IN ('steel_l','steel_h','fuel_cold','fuel_hot','fuel_gas',
                                            'food_1','food_2','food_3','water','oxygen','fuel_cells')),
  tons double precision NOT NULL CHECK (tons BETWEEN 0 AND 1000000),
  PRIMARY KEY (body_id,resource)
);

ALTER TABLE ships ADD COLUMN port_repair_until_ms double precision,
                  ADD COLUMN port_collection boolean NOT NULL DEFAULT false;

-- A free collection is personal and ends on the next change of title or room.
CREATE FUNCTION leave_port_collection() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status <> 'warehoused' OR NEW.warehouse_id IS NOT NULL
     OR NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    NEW.port_collection := false;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER leave_port_collection
  BEFORE UPDATE OF status,owner_id,warehouse_id ON ships
  FOR EACH ROW WHEN (OLD.port_collection) EXECUTE FUNCTION leave_port_collection();

-- Ship identifiers on a receipt survive a loss or change of title.
CREATE TABLE port_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref uuid NOT NULL,
  first_line boolean NOT NULL DEFAULT true,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  port_name text NOT NULL,
  host_id uuid NOT NULL REFERENCES players(id),
  player_id uuid NOT NULL REFERENCES players(id),
  ship_id uuid NOT NULL,
  payer_id uuid NOT NULL,
  service text NOT NULL,
  ally boolean NOT NULL,
  line jsonb NOT NULL,
  payment jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  day_ms double precision NOT NULL CHECK (day_ms>0 AND day_ms<'Infinity'),
  state text NOT NULL CHECK (state IN ('open','done','left','steel','closed')),
  as_of timestamptz NOT NULL,
  delivered double precision NOT NULL DEFAULT 0 CHECK (delivered>=0 AND delivered<'Infinity'),
  rate double precision NOT NULL DEFAULT 0 CHECK (rate>=0 AND rate<'Infinity'),
  until_ms double precision,
  materials jsonb NOT NULL DEFAULT '{}',
  earned jsonb NOT NULL DEFAULT '{}',
  used jsonb NOT NULL DEFAULT '{}',
  returned jsonb NOT NULL DEFAULT '{}',
  UNIQUE (player_id,ref,service),
  CHECK (player_id<>host_id AND service=line->>'service'),
  CHECK (state<>'open' OR service IN ('repair','berth','parking'))
);
CREATE UNIQUE INDEX port_ticket ON port_receipts(player_id,ref) WHERE first_line;
CREATE UNIQUE INDEX port_open_ship ON port_receipts(ship_id,service) WHERE state='open';
CREATE INDEX port_open_body ON port_receipts(body_id,ship_id) WHERE state='open';
CREATE INDEX port_buyer ON port_receipts(player_id,started_at DESC,id DESC);
CREATE INDEX port_ship ON port_receipts(player_id,ship_id);
CREATE INDEX port_payer ON port_receipts(player_id,payer_id);

CREATE TABLE port_postings (
  receipt_id uuid NOT NULL REFERENCES port_receipts(id) ON DELETE CASCADE,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  host_id uuid NOT NULL REFERENCES players(id),
  service text NOT NULL,
  -- A bin can run out partway through a millisecond. Use the same
  -- instants for the stored intervals and the unposted projection.
  started_ms double precision NOT NULL,
  posted_ms double precision NOT NULL,
  earned jsonb NOT NULL,
  used jsonb NOT NULL,
  CHECK (posted_ms>=started_ms AND posted_ms<'Infinity' AND started_ms>'-Infinity')
);
CREATE INDEX port_reading ON port_postings(body_id,host_id,posted_ms);
CREATE INDEX port_posted_line ON port_postings(receipt_id);

-- Rollback with writes stopped, after the last open order has ended.
-- BEGIN ROLLBACK 146
-- DO $$ BEGIN
--   IF EXISTS (SELECT FROM port_receipts WHERE state='open') THEN
--     RAISE EXCEPTION 'Port advances remain';
--   END IF;
-- END $$;
-- DELETE FROM events WHERE kind='port_day';
-- DROP TABLE port_postings,port_receipts,port_reserves,port_prices;
-- DROP TRIGGER leave_port_collection ON ships;
-- DROP FUNCTION leave_port_collection();
-- ALTER TABLE ships DROP COLUMN port_repair_until_ms, DROP COLUMN port_collection;
-- DELETE FROM schema_migrations WHERE name='146_port_services.sql';
-- END ROLLBACK 146
