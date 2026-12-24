-- @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31
-- A date belongs to a place, not to a pair. Two tenors that land at the
-- same instant share one event and one ledger. Existing lots stay spot.
CREATE TABLE bourse_maturities (
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  maturity_at timestamptz NOT NULL,
  PRIMARY KEY (body_id,maturity_at)
);
CREATE TABLE bourse_series (
  body_id uuid NOT NULL,
  days smallint NOT NULL CHECK (days IN (7,14,28)),
  opened_at timestamptz NOT NULL,
  maturity_at timestamptz NOT NULL CHECK (maturity_at > opened_at),
  PRIMARY KEY (body_id,days),
  FOREIGN KEY (body_id,maturity_at) REFERENCES bourse_maturities ON DELETE CASCADE
);

ALTER TABLE bourse_orders
  ADD COLUMN maturity_at timestamptz,
  ADD CHECK (maturity_at IS NULL OR expires_at <= maturity_at),
  ADD FOREIGN KEY (body_id,maturity_at) REFERENCES bourse_maturities;
ALTER TABLE bourse_trades ADD COLUMN maturity_at timestamptz;
ALTER TABLE bourse_titles
  ADD COLUMN maturity_at timestamptz,
  ADD FOREIGN KEY (body_id,maturity_at) REFERENCES bourse_maturities;
ALTER TABLE bourse_vault
  ADD COLUMN maturity_at timestamptz,
  DROP CONSTRAINT bourse_vault_pkey,
  ADD UNIQUE NULLS NOT DISTINCT (body_id,resource,maturity_at),
  ADD FOREIGN KEY (body_id,maturity_at) REFERENCES bourse_maturities;
CREATE INDEX bourse_dated_book ON bourse_orders(body_id,maturity_at,base,quote);
CREATE INDEX bourse_dated_last ON bourse_trades(body_id,maturity_at,base,quote,traded_at DESC,id DESC);
CREATE INDEX bourse_dated_title ON bourse_titles(body_id,maturity_at,resource,acquired_at,id);

-- A forward is not freight until its date. No load or carrier route can
-- address this collateral. Place and title payments need no remote lien.
CREATE TABLE bourse_forward_liens (
  id uuid PRIMARY KEY,
  body_id uuid NOT NULL,
  maturity_at timestamptz NOT NULL,
  player_id uuid NOT NULL REFERENCES players(id),
  resource text NOT NULL,
  depot_body_id uuid NOT NULL REFERENCES bodies(id) CHECK (depot_body_id <> body_id),
  amount_mt bigint NOT NULL CHECK (amount_mt BETWEEN 1 AND 9007199254740991),
  bond_mt bigint NOT NULL CHECK (bond_mt BETWEEN 0 AND amount_mt),
  FOREIGN KEY (body_id,maturity_at) REFERENCES bourse_maturities
);
CREATE INDEX bourse_forward_date ON bourse_forward_liens(body_id,maturity_at,resource);
CREATE INDEX bourse_forward_depot ON bourse_forward_liens(depot_body_id);
CREATE INDEX bourse_forward_player ON bourse_forward_liens(player_id,body_id);

-- One live row per indivisible right. Null writer depot means physical
-- cover carved out of a vaulted title, not a second pledge of that title.
-- A pending exercise has already paid both locks and the receipt allowance.
CREATE TABLE bourse_options (
  id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  writer_id uuid NOT NULL REFERENCES players(id),
  house_id uuid NOT NULL REFERENCES players(id),
  holder_id uuid REFERENCES players(id) CHECK (holder_id <> writer_id),
  kind text NOT NULL CHECK (kind IN ('call','put')),
  base text NOT NULL, quote text NOT NULL,
  base_mt bigint NOT NULL CHECK (base_mt BETWEEN 100 AND 1000000000),
  strike bigint NOT NULL CHECK (strike BETWEEN 1 AND 9007199254740991),
  quote_mt bigint NOT NULL CHECK (quote_mt BETWEEN 1 AND 9007199254740991),
  premium_resource text NOT NULL,
  premium_mt bigint NOT NULL CHECK (premium_mt BETWEEN 1 AND 1000000000),
  listed boolean NOT NULL DEFAULT true,
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  written_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > written_at),
  depot_body_id uuid REFERENCES bodies(id),
  bond_mt bigint NOT NULL CHECK (bond_mt>=0),
  exercise_at timestamptz,
  exercise_id uuid UNIQUE,
  exercise_depot_body_id uuid REFERENCES bodies(id),
  exercise_bond_mt bigint,
  CHECK (base COLLATE "C" < quote COLLATE "C"),
  CHECK (quote_mt = floor((base_mt::numeric * strike + 500000) / 1000000)),
  CHECK (bond_mt <= CASE kind WHEN 'call' THEN base_mt ELSE quote_mt END),
  CHECK (bond_mt=0 OR (depot_body_id IS NOT NULL AND depot_body_id<>body_id)),
  CHECK (holder_id IS NOT NULL OR listed),
  CHECK ((exercise_at IS NULL AND exercise_id IS NULL AND exercise_depot_body_id IS NULL AND exercise_bond_mt IS NULL)
    OR (exercise_at IS NOT NULL AND exercise_id IS NOT NULL AND exercise_depot_body_id IS NOT NULL
       AND exercise_bond_mt IS NOT NULL AND exercise_bond_mt>=0 AND holder_id IS NOT NULL AND NOT listed
       AND exercise_at>=written_at AND exercise_at<expires_at
       AND exercise_bond_mt <= CASE kind WHEN 'call' THEN quote_mt ELSE base_mt END
       AND (exercise_bond_mt=0 OR exercise_depot_body_id<>body_id)))
);
CREATE INDEX bourse_option_book ON bourse_options(body_id,base,quote,expires_at) WHERE listed;
CREATE INDEX bourse_option_deadline ON bourse_options(body_id,expires_at);
CREATE INDEX bourse_option_writer ON bourse_options(writer_id);
CREATE INDEX bourse_option_holder ON bourse_options(holder_id);
CREATE INDEX bourse_option_source ON bourse_options(depot_body_id);
CREATE INDEX bourse_option_exercise ON bourse_options(exercise_depot_body_id) WHERE exercise_at IS NOT NULL;

-- Only an exercised strike is a trade in the pair. Premium history is a
-- separate record of goods already posted once into the spot ledger.
CREATE TABLE bourse_premiums (
  option_id uuid NOT NULL,
  revision integer NOT NULL,
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  seller_id uuid NOT NULL REFERENCES players(id),
  buyer_id uuid NOT NULL REFERENCES players(id),
  resource text NOT NULL,
  amount_mt bigint NOT NULL CHECK (amount_mt>0),
  fee_mt bigint NOT NULL CHECK (fee_mt BETWEEN 0 AND amount_mt),
  paid_at timestamptz NOT NULL,
  PRIMARY KEY (option_id,revision),
  CHECK (buyer_id<>seller_id)
);

CREATE OR REPLACE VIEW bourse_positions AS
 SELECT body_id,resource,player_id,maturity_at,
        sum(balance)::bigint AS amount_mt, min(due_at) AS due_at,
        CASE WHEN count(DISTINCT depot)=1 THEN min(depot::text)::uuid END AS depot_body_id,
        sum(locked)::bigint AS locked_mt, sum(bond)::bigint AS bond_mt
 FROM (
   SELECT body_id,resource,player_id,maturity_at,amount_mt AS balance,NULL::timestamptz AS due_at,
          NULL::uuid AS depot,0::bigint AS locked,0::bigint AS bond FROM bourse_titles
   UNION ALL
   SELECT t.body_id,t.resource,t.player_id,NULL,-t.owed_mt,t.due_at,t.from_body_id,
          CASE WHEN p.trip_id IS NULL THEN t.owed_mt ELSE 0 END,t.bond_mt
     FROM bourse_trips t LEFT JOIN bourse_parcels p ON p.trip_id=t.id WHERE t.owed_mt>0
   UNION ALL
   SELECT body_id,resource,player_id,maturity_at,-amount_mt,NULL,depot_body_id,amount_mt,bond_mt
     FROM bourse_forward_liens
 ) AS lots GROUP BY body_id,resource,player_id,maturity_at HAVING sum(balance)<>0;

-- Keep the existing view identity so bourse_escrow, the census and the
-- share check all see precisely the same deposited principal and bonds.
CREATE OR REPLACE VIEW bourse_locks AS
 SELECT id AS ref,body_id,player_id,depot_body_id,
        CASE side WHEN 'sell' THEN base ELSE quote END AS resource,
        locked_mt,bond_mt,'order'::text AS kind FROM bourse_orders WHERE depot_body_id IS NOT NULL
 UNION ALL
 SELECT t.id,t.body_id,t.player_id,t.from_body_id,t.resource,
        CASE WHEN p.trip_id IS NULL THEN t.amount_mt ELSE 0 END,t.bond_mt,
        CASE WHEN t.due_at IS NULL THEN 'withdrawal' ELSE 'trip' END
 FROM bourse_trips t LEFT JOIN bourse_parcels p ON p.trip_id=t.id
 WHERE p.trip_id IS NULL OR t.bond_mt>0
 UNION ALL
 SELECT id,body_id,player_id,reward_body_id,reward_resource,reward_mt,0,'reward'
 FROM bourse_trips WHERE reward_mt IS NOT NULL
 UNION ALL
 SELECT id,body_id,player_id,depot_body_id,resource,amount_mt,bond_mt,'forward'
 FROM bourse_forward_liens
 UNION ALL
 SELECT id,body_id,writer_id,depot_body_id,CASE kind WHEN 'call' THEN base ELSE quote END,
        CASE kind WHEN 'call' THEN base_mt ELSE quote_mt END,bond_mt,'writer'
 FROM bourse_options
 UNION ALL
 SELECT exercise_id,body_id,holder_id,exercise_depot_body_id,CASE kind WHEN 'call' THEN quote ELSE base END,
        CASE kind WHEN 'call' THEN quote_mt ELSE base_mt END,exercise_bond_mt,'exercise'
 FROM bourse_options WHERE exercise_at IS NOT NULL;
