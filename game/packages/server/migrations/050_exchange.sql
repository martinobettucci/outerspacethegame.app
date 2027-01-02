-- @spec docs/BACKLOG.md#O3 | docs/SCHEMA.md §050_exchange | docs/EXCHANGE.md §2–§6 | docs/DESIGN_GUIDE.md §6, §11
-- Inventory in a legacy world remains private until its owner puts it on display.
ALTER TABLE planet_items ADD COLUMN warehouse_id uuid REFERENCES buildings(id) ON DELETE SET NULL;
CREATE INDEX planet_items_warehouse ON planet_items(warehouse_id) WHERE warehouse_id IS NOT NULL;

-- Keep one quota and one pinned vessel for old and new manual proposals.
-- Scalar columns retain the fungible terms. Discrete lots use a stable asset key
-- in get_resource/give_resource and a quantity of one, plus the typed parcel.
ALTER TABLE manual_offers
  ADD COLUMN get_asset jsonb,
  ADD COLUMN give_asset jsonb,
  ADD COLUMN revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  ADD COLUMN seller_id uuid REFERENCES players(id);
UPDATE manual_offers o SET seller_id = b.owner_id FROM bodies b WHERE b.id = o.body_id;
CREATE INDEX manual_offers_seller_recent ON manual_offers(seller_id, created_at DESC);
CREATE INDEX manual_offers_once ON manual_offers(buyer_id,body_id,get_resource) WHERE status = 'open';

-- A public notice is distinct from custody. No JSON slot may overwrite an open notice.
-- Snapshots keep history readable after a market is lost. Asset identifiers can name
-- an escrowed item removed from stock, an independent vehicle, a person or a world.
CREATE TABLE exchange_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_id uuid NOT NULL REFERENCES bodies(id),
  market_id uuid REFERENCES buildings(id) ON DELETE SET NULL,
  slot_index integer NOT NULL CHECK (slot_index BETWEEN 0 AND 2),
  seller_id uuid NOT NULL REFERENCES players(id),
  warehouse_id uuid REFERENCES buildings(id) ON DELETE SET NULL,
  asset_kind text NOT NULL CHECK (asset_kind IN ('item','ship','unit','planet','npc')),
  asset_id uuid NOT NULL,
  lot jsonb NOT NULL,
  resource text NOT NULL,
  reserve_t double precision NOT NULL CHECK (reserve_t > 0 AND reserve_t < 'Infinity'),
  bond_cells double precision NOT NULL CHECK (bond_cells > 0 AND bond_cells < 'Infinity'),
  created_at timestamptz NOT NULL,
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','sold','void','withdrawn','unsold')),
  closed_at timestamptz,
  reason text,
  winner_id uuid REFERENCES players(id),
  paid_t double precision CHECK (paid_t > 0 AND paid_t <= '1000000'),
  CHECK ((status = 'open') = (closed_at IS NULL)),
  CHECK ((status = 'sold') = (winner_id IS NOT NULL AND paid_t IS NOT NULL)),
  CHECK (winner_id IS DISTINCT FROM seller_id),
  CHECK (ends_at IS NULL OR ends_at > created_at)
);
CREATE UNIQUE INDEX exchange_listing_per_slot ON exchange_listings(market_id,slot_index)
  WHERE status = 'open';
CREATE UNIQUE INDEX exchange_listing_per_asset ON exchange_listings(asset_kind,asset_id)
  WHERE status = 'open';
CREATE INDEX exchange_listing_relist ON exchange_listings(asset_kind,asset_id,closed_at DESC);
CREATE INDEX exchange_listing_market ON exchange_listings(body_id) WHERE status = 'open';
CREATE INDEX exchange_listing_seller ON exchange_listings(seller_id,created_at DESC);
CREATE INDEX exchange_listing_warehouse ON exchange_listings(warehouse_id) WHERE status = 'open';

CREATE TABLE exchange_bids (
  listing_id uuid NOT NULL REFERENCES exchange_listings(id),
  bidder_id uuid NOT NULL REFERENCES players(id),
  max_t double precision NOT NULL CHECK (max_t > 0 AND max_t <= '1000000'),
  placed_at timestamptz NOT NULL,
  PRIMARY KEY (listing_id,bidder_id)
);
CREATE INDEX exchange_bids_bidder ON exchange_bids(bidder_id,placed_at DESC);

-- A claim is already owned. Collecting it cannot constitute a second transfer.
CREATE TABLE exchange_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body_id uuid NOT NULL REFERENCES bodies(id),
  player_id uuid NOT NULL REFERENCES players(id),
  reason text NOT NULL,
  resource text,
  tons double precision CHECK (tons > 0 AND tons < 'Infinity'),
  item_key text,
  item_id uuid,
  created_at timestamptz NOT NULL,
  collected_at timestamptz,
  CHECK ((resource IS NOT NULL AND tons IS NOT NULL AND item_key IS NULL AND item_id IS NULL)
    OR (resource IS NULL AND tons IS NULL AND item_key IS NOT NULL))
);
CREATE INDEX exchange_claims_pending ON exchange_claims(player_id,created_at)
  WHERE collected_at IS NULL;

-- Price timestamps outlive removal of a fixed slot. Changing a customer list
-- does not restart this clock. Preserve pre-upgrade throttles.
CREATE TABLE exchange_slot_policy (
  market_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  slot_index integer NOT NULL CHECK (slot_index BETWEEN 0 AND 2),
  visitor_lp boolean NOT NULL DEFAULT false,
  priced_at timestamptz,
  PRIMARY KEY (market_id,slot_index)
);
INSERT INTO exchange_slot_policy(market_id,slot_index,priced_at)
SELECT m.id,s.n-1,to_timestamp((s.slot->>'rateUpdatedAtMs')::double precision / 1000)
FROM buildings m CROSS JOIN LATERAL
  jsonb_array_elements(COALESCE(m.config->'slots','[]')) WITH ORDINALITY AS s(slot,n)
WHERE m.key='market' AND s.slot ? 'rateUpdatedAtMs';

-- The lien belongs to its provider, even if ownership of the market changes.
CREATE TABLE exchange_liquidity (
  market_id uuid NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  slot_index integer NOT NULL CHECK (slot_index BETWEEN 0 AND 2),
  player_id uuid NOT NULL REFERENCES players(id),
  units double precision NOT NULL CHECK (units > 0 AND units < 'Infinity'),
  PRIMARY KEY (market_id,slot_index,player_id)
);
CREATE INDEX exchange_liquidity_owner ON exchange_liquidity(player_id);
INSERT INTO exchange_liquidity(market_id,slot_index,player_id,units)
SELECT m.id,s.n-1,b.owner_id,1
FROM buildings m JOIN bodies b ON b.id=m.body_id CROSS JOIN LATERAL
  jsonb_array_elements(COALESCE(m.config->'slots','[]')) WITH ORDINALITY AS s(slot,n)
WHERE m.key='market' AND b.owner_id IS NOT NULL AND s.slot->>'mode'='amm';

-- Journal hover orders at the real slot for cap accounting. Keep their source.
ALTER TABLE trades ADD COLUMN orbital boolean NOT NULL DEFAULT false;
UPDATE trades SET orbital=true WHERE slot_index=-3;
-- Rollback must first unwind outstanding property as described in EXCHANGE §6.
