-- @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §5 | docs/SCHEMA.md §085 | docs/DAT.md §14
-- Spot only. Restore the ledger, hulls, stocks, claims and event queue together.
CREATE TABLE bourse_visits (
  player_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  PRIMARY KEY (player_id, body_id)
);

-- A Sovereign pilots the personal hull. A newly built, as yet empty hull
-- is not proof of a visit. Crew can be assigned after the hull arrives.
CREATE VIEW bourse_crewed_stops AS
 SELECT s.id AS ship_id, s.owner_id AS player_id, b.id AS body_id
 FROM ships s JOIN bodies b ON b.id = CASE s.status
   WHEN 'docked' THEN s.docked_body_id WHEN 'hovering' THEN s.hover_body_id END
 WHERE b.body_type='planet' AND s.owner_id IS NOT NULL AND s.hull_category <> 'probe'
   AND (s.hull_category='personal' OR EXISTS (
     SELECT FROM npcs n WHERE n.bound_host_type='ship' AND n.bound_host_id=s.id));

INSERT INTO bourse_visits(player_id,body_id)
 SELECT owner_id,id FROM bodies WHERE body_type='planet' AND owner_id IS NOT NULL
 UNION SELECT player_id,body_id FROM bourse_crewed_stops;

CREATE FUNCTION bourse_visit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE hull uuid;
BEGIN
  IF TG_TABLE_NAME='ships' THEN hull := NEW.id;
  ELSE hull := NEW.bound_host_id;
  END IF;
  INSERT INTO bourse_visits(player_id,body_id)
    SELECT player_id,body_id FROM bourse_crewed_stops WHERE ship_id=hull
    ON CONFLICT DO NOTHING;
  RETURN NULL;
END $$;
CREATE TRIGGER bourse_ship_visit AFTER INSERT OR UPDATE OF
  status,docked_body_id,hover_body_id,owner_id ON ships FOR EACH ROW
  WHEN (NEW.status IN ('docked','hovering') AND NEW.hull_category <> 'probe')
  EXECUTE FUNCTION bourse_visit();
CREATE TRIGGER bourse_crew_visit AFTER INSERT OR UPDATE OF bound_host_type,bound_host_id
  ON npcs FOR EACH ROW WHEN (NEW.bound_host_type='ship') EXECUTE FUNCTION bourse_visit();

CREATE TABLE bourse_places (
  body_id uuid PRIMARY KEY REFERENCES bodies(id),
  is_open boolean NOT NULL DEFAULT false
);
CREATE TABLE bourse_shares (
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  resource text NOT NULL,
  pct smallint NOT NULL CHECK (pct BETWEEN 0 AND 100),
  PRIMARY KEY (body_id,resource)
);

-- Conquest and sale unwind open orders in their own transaction *before*
-- redistribution. Neither the old share instructions nor the opening
-- authorization can follow the title to a different owner.
CREATE FUNCTION bourse_owner_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    UPDATE bourse_places SET is_open=false WHERE body_id=NEW.id;
    DELETE FROM bourse_shares WHERE body_id=NEW.id;
  END IF;
  IF NEW.owner_id IS NOT NULL THEN
    INSERT INTO bourse_visits(player_id,body_id) VALUES(NEW.owner_id,NEW.id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER bourse_owner_change AFTER INSERT OR UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (NEW.body_type='planet') EXECUTE FUNCTION bourse_owner_change();

-- One live order is its own reservation. A NULL depot reserves a title
-- and never adds physical inventory to the census.
CREATE TABLE bourse_orders (
  id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  player_id uuid NOT NULL REFERENCES players(id),
  base text NOT NULL, quote text NOT NULL, side text NOT NULL CHECK (side IN ('buy','sell')),
  price bigint NOT NULL CHECK (price BETWEEN 1 AND 9007199254740991),
  open_mt bigint NOT NULL CHECK (open_mt > 0),
  filled_mt bigint NOT NULL DEFAULT 0 CHECK (filled_mt >= 0),
  depot_body_id uuid REFERENCES bodies(id),
  locked_mt bigint NOT NULL CHECK (locked_mt > 0),
  bond_mt bigint NOT NULL CHECK (bond_mt >= 0),
  placed_at timestamptz NOT NULL,
  hours smallint NOT NULL CHECK (hours IN (24,72,168)),
  expires_at timestamptz NOT NULL CHECK (expires_at > placed_at),
  CHECK (base COLLATE "C" < quote COLLATE "C"),
  CHECK (bond_mt=0 OR (depot_body_id IS NOT NULL AND depot_body_id<>body_id))
);
CREATE INDEX bourse_book ON bourse_orders(body_id,base,quote,side,price,placed_at,id);
CREATE INDEX bourse_issuer ON bourse_orders(player_id,body_id);
CREATE INDEX bourse_depot ON bourse_orders(depot_body_id) WHERE depot_body_id IS NOT NULL;

CREATE TABLE bourse_trades (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  base text NOT NULL, quote text NOT NULL,
  maker_id uuid NOT NULL, taker_id uuid NOT NULL,
  price bigint NOT NULL CHECK (price > 0),
  base_mt bigint NOT NULL CHECK (base_mt > 0),
  quote_mt bigint NOT NULL CHECK (quote_mt > 0),
  base_fee_mt bigint NOT NULL CHECK (base_fee_mt BETWEEN 0 AND base_mt),
  quote_fee_mt bigint NOT NULL CHECK (quote_fee_mt BETWEEN 0 AND quote_mt),
  traded_at timestamptz NOT NULL,
  UNIQUE (taker_id,maker_id),
  CHECK (base COLLATE "C" < quote COLLATE "C")
);
CREATE INDEX bourse_last ON bourse_trades(body_id,base,quote,traded_at DESC,id DESC);

-- The spot maturity is common to all these lots. A delivery deadline
-- belongs to a particular debt, never to the netting key.
CREATE TABLE bourse_vault (
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  resource text NOT NULL,
  amount_mt bigint NOT NULL CHECK (amount_mt >= 0),
  PRIMARY KEY (body_id,resource)
);
CREATE TABLE bourse_titles (
  id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  resource text NOT NULL,
  player_id uuid NOT NULL REFERENCES players(id),
  amount_mt bigint NOT NULL CHECK (amount_mt > 0),
  acquired_at timestamptz NOT NULL
);
CREATE INDEX bourse_title_fifo ON bourse_titles(body_id,resource,acquired_at,id);
CREATE INDEX bourse_title_holder ON bourse_titles(player_id,body_id);

-- A debt travels to the place. A withdrawn title travels from the place.
-- If netting closes an obligation at sea, its surplus travels under
-- the original seal and becomes a personal claim only on arrival.
CREATE TABLE bourse_trips (
  id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bourse_places(body_id),
  player_id uuid NOT NULL REFERENCES players(id),
  resource text NOT NULL,
  from_body_id uuid NOT NULL REFERENCES bodies(id),
  to_body_id uuid NOT NULL REFERENCES bodies(id),
  amount_mt bigint NOT NULL CHECK (amount_mt > 0),
  owed_mt bigint NOT NULL CHECK (owed_mt BETWEEN 0 AND amount_mt),
  bond_mt bigint NOT NULL DEFAULT 0 CHECK (bond_mt >= 0),
  created_at timestamptz NOT NULL,
  due_at timestamptz,
  reward_body_id uuid REFERENCES bodies(id),
  reward_resource text,
  reward_mt bigint,
  carrier_id uuid REFERENCES players(id),
  reserved_ship_id uuid REFERENCES ships(id),
  load_until timestamptz,
  CHECK (from_body_id<>to_body_id),
  CHECK ((due_at IS NOT NULL AND to_body_id=body_id AND due_at>created_at)
      OR (due_at IS NULL AND from_body_id=body_id AND owed_mt=0 AND bond_mt=0)),
  CHECK (owed_mt>0 OR bond_mt=0),
  CHECK ((reward_body_id IS NULL AND reward_resource IS NULL AND reward_mt IS NULL)
      OR (reward_body_id IS NOT NULL AND reward_resource IS NOT NULL AND reward_mt IS NOT NULL AND reward_mt>0)),
  CHECK (carrier_id IS NULL OR (reward_mt IS NOT NULL AND carrier_id<>player_id)),
  CHECK ((reserved_ship_id IS NULL AND load_until IS NULL)
      OR (reserved_ship_id IS NOT NULL AND load_until IS NOT NULL AND carrier_id IS NOT NULL))
);
CREATE INDEX bourse_delivery ON bourse_trips(body_id,resource,due_at,id);
CREATE INDEX bourse_trip_owner ON bourse_trips(player_id);
CREATE INDEX bourse_origin ON bourse_trips(from_body_id);
CREATE INDEX bourse_destination ON bourse_trips(to_body_id);
CREATE INDEX bourse_reward ON bourse_trips(reward_body_id) WHERE reward_body_id IS NOT NULL;
CREATE INDEX bourse_reserved ON bourse_trips(reserved_ship_id) WHERE reserved_ship_id IS NOT NULL;

-- A partial load has a separate trip identity. Reference the hull without
-- cascading: its custodian must settle loss before the hull can disappear.
CREATE TABLE bourse_parcels (
  trip_id uuid PRIMARY KEY REFERENCES bourse_trips(id) ON DELETE CASCADE,
  ship_id uuid NOT NULL REFERENCES ships(id),
  containers integer NOT NULL CHECK (containers>0)
);
CREATE INDEX bourse_on_board ON bourse_parcels(ship_id);
CREATE FUNCTION maintain_bourse_containers() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    UPDATE ships SET vehicle_containers=vehicle_containers-OLD.containers WHERE id=OLD.ship_id;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    UPDATE ships SET vehicle_containers=vehicle_containers+NEW.containers WHERE id=NEW.ship_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER maintain_bourse_containers AFTER INSERT OR DELETE OR UPDATE OF
  ship_id,containers ON bourse_parcels FOR EACH ROW EXECUTE FUNCTION maintain_bourse_containers();

-- A reservation belongs to one pilot. There is no transferable mandate.
CREATE FUNCTION release_bourse_reservations() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE bourse_trips SET carrier_id=NULL,reserved_ship_id=NULL,load_until=NULL
   WHERE reserved_ship_id=OLD.id;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF EXISTS (SELECT FROM bourse_parcels WHERE ship_id=OLD.id) THEN
    RAISE EXCEPTION 'Unsettled sealed freight';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bourse_reservation_delete BEFORE DELETE ON ships
  FOR EACH ROW EXECUTE FUNCTION release_bourse_reservations();
CREATE TRIGGER bourse_reservation_transfer BEFORE UPDATE OF owner_id ON ships
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION release_bourse_reservations();

CREATE VIEW bourse_positions AS
 SELECT body_id,resource,player_id,NULL::timestamptz AS maturity_at,
        sum(balance)::bigint AS amount_mt, min(due_at) AS due_at,
        CASE WHEN count(DISTINCT depot)=1 THEN min(depot::text)::uuid END AS depot_body_id,
        sum(locked)::bigint AS locked_mt, sum(bond)::bigint AS bond_mt
 FROM (
   SELECT body_id,resource,player_id,amount_mt AS balance,NULL::timestamptz AS due_at,
          NULL::uuid AS depot,0::bigint AS locked,0::bigint AS bond FROM bourse_titles
   UNION ALL
   SELECT t.body_id,t.resource,t.player_id,-t.owed_mt,t.due_at,t.from_body_id,
          CASE WHEN p.trip_id IS NULL THEN t.owed_mt ELSE 0 END,t.bond_mt
     FROM bourse_trips t LEFT JOIN bourse_parcels p ON p.trip_id=t.id WHERE t.owed_mt>0
 ) AS lots GROUP BY body_id,resource,player_id HAVING sum(balance)<>0;

-- Only physical goods. Transferring a package to a hold moves its
-- principal out of this view, leaving the bond in the original depot.
CREATE VIEW bourse_locks AS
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
 FROM bourse_trips WHERE reward_mt IS NOT NULL;

CREATE VIEW bourse_escrow AS
 SELECT resource,locked_mt+bond_mt AS amount_mt FROM bourse_locks
 UNION ALL SELECT resource,amount_mt FROM bourse_vault
 UNION ALL SELECT t.resource,t.amount_mt FROM bourse_parcels p JOIN bourse_trips t ON t.id=p.trip_id;
