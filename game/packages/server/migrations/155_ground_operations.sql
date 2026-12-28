-- @spec docs/BACKLOG.md#O4-23 | docs/SCHEMA.md §155 | docs/COMBAT.md §29 | docs/DAT.md §14.166
-- Empty by default. In particular a queued combat_operation from 061/ O4.21
-- neither acquires a party nor loses its original settlement deadline.
CREATE FUNCTION ground_whole(r jsonb, keys text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(jsonb_typeof(r)='object' AND r ?& keys AND r - keys='{}'::jsonb
    AND NOT EXISTS (SELECT FROM jsonb_each(r) p
      WHERE jsonb_typeof(p.value)<>'number' OR p.value::text !~ '^[0-9]+$'), false)
$$;

CREATE FUNCTION ground_party_size(p jsonb) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN ground_whole(p->'people',ARRAY['human','forged','vess'])
    AND ground_whole(p->'trades',ARRAY['engineer','official','medic','soldier','civilian'])
    AND (SELECT sum(n::numeric) FROM jsonb_each_text(p->'trades') t(k,n)) =
        (SELECT sum(n::numeric) FROM jsonb_each_text(p->'people') t(k,n))
    THEN (SELECT sum(n::numeric) FROM jsonb_each_text(p->'people') t(k,n)) ELSE -1 END
$$;

CREATE FUNCTION ground_valid_order(o jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(ground_whole(o->'call',ARRAY['engineer','official','medic','soldier','civilian'])
    AND o->>'leaflet' IN ('accept','refuse') AND jsonb_typeof(o->'priority')='array', false)
$$;

ALTER TABLE ships ADD COLUMN ground_party jsonb,
  ADD CONSTRAINT ground_passengers CHECK (ground_party IS NULL OR (
    hull_category='civil' AND settlers_origin_body_id IS NOT NULL AND
    ground_party ?& ARRAY['id','origin','aboard','lost','containers'] AND
    ground_party_size(ground_party->'aboard') BETWEEN 1 AND settlers_actives AND
    ground_party_size(ground_party->'lost') >= 0 AND
    (ground_party->>'containers')::integer BETWEEN 1 AND vehicle_containers));

-- This passenger group occupies the same physical capacity as freight.
-- A captured hull keeps its passengers as ordinary settlers. Nobody inherits
-- the other commander's order. A derelict cannot deliver a lost passenger.
CREATE FUNCTION ground_ship_roll() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id AND OLD.ground_party IS NOT NULL THEN
    NEW.ground_party := NULL;
    IF NEW.owner_id IS NULL THEN
      NEW.founding_supplies := NULL;
      NEW.settlers := 0;
      NEW.settlers_children := 0;
      NEW.settlers_actives := 0;
      NEW.settlers_seniors := 0;
      NEW.settlers_peoples := '{}';
      NEW.settlers_trades := '{}';
      NEW.settlers_origin_body_id := NULL;
    END IF;
  END IF;
  NEW.vehicle_containers := NEW.vehicle_containers
    - COALESCE((OLD.ground_party->>'containers')::integer,0)
    + COALESCE((NEW.ground_party->>'containers')::integer,0);
  RETURN NEW;
END $$;
CREATE TRIGGER ground_ship_roll BEFORE UPDATE OF owner_id,ground_party ON ships
  FOR EACH ROW EXECUTE FUNCTION ground_ship_roll();

CREATE TABLE ground_reviews (
  ship_id uuid PRIMARY KEY REFERENCES ships(id) ON DELETE CASCADE,
  id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  draft jsonb NOT NULL,
  basis jsonb NOT NULL
);
CREATE TABLE ground_orders (
  body_id uuid PRIMARY KEY REFERENCES bodies(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  revision integer NOT NULL CHECK (revision > 0),
  instructions jsonb NOT NULL CHECK (ground_valid_order(instructions))
);
CREATE FUNCTION ground_reset_orders() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM ground_orders WHERE body_id=NEW.id;
  RETURN NULL;
END $$;
CREATE TRIGGER ground_reset_orders AFTER UPDATE OF owner_id ON bodies
  FOR EACH ROW WHEN (OLD.owner_id IS DISTINCT FROM NEW.owner_id)
  EXECUTE FUNCTION ground_reset_orders();

-- Keep the result independently of a hold. Its actor can be destroyed
-- (061 cascades the hold) while people are still alive ashore.
CREATE TABLE ground_operations (
  id uuid PRIMARY KEY,
  body_id uuid NOT NULL REFERENCES bodies(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES players(id),
  defender_id uuid NOT NULL REFERENCES players(id),
  actor_id uuid NOT NULL,
  started_at timestamptz NOT NULL,
  war_at timestamptz NOT NULL,
  attack_version integer NOT NULL DEFAULT 0 CHECK (attack_version >= 0),
  defence_version integer NOT NULL DEFAULT 0 CHECK (defence_version >= 0),
  priority uuid[] NOT NULL DEFAULT '{}',
  command jsonb CHECK (command IS NULL OR ground_valid_order(command)),
  touched_at timestamptz,
  next_at timestamptz,
  ended_at timestamptz,
  phase text NOT NULL DEFAULT 'descent' CHECK (phase IN ('descent','fighting','taken','repelled','cancelled')),
  battle jsonb,
  last_fire_at timestamptz,
  fired jsonb NOT NULL DEFAULT '{}',
  CHECK (owner_id <> defender_id),
  CHECK ((ended_at IS NULL) = (phase IN ('descent','fighting'))),
  CHECK ((next_at IS NOT NULL) = (phase='fighting')),
  CHECK ((battle IS NULL) = (touched_at IS NULL)),
  CHECK (battle IS NULL OR (ground_party_size(battle->'attacker')>=0 AND ground_party_size(battle->'defender')>=0
    AND ground_party_size(battle->'attackDead')>=0 AND ground_party_size(battle->'defenceDead')>=0
    AND (battle->>'earliest')::integer IN (24,36) AND (battle->>'hour')::integer BETWEEN 0 AND 120
    AND NOT (battle ?| ARRAY['posts','reserve'])))
);
CREATE UNIQUE INDEX ground_one_front ON ground_operations(body_id) WHERE ended_at IS NULL;
CREATE INDEX ground_attacker ON ground_operations(owner_id,started_at DESC);
CREATE INDEX ground_defender ON ground_operations(defender_id,started_at DESC);

CREATE TABLE ground_landings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid NOT NULL REFERENCES ground_operations(id) ON DELETE CASCADE,
  ship_id uuid NOT NULL,
  manifest jsonb NOT NULL CHECK (ground_party_size(manifest->'aboard')>0 AND ground_party_size(manifest->'lost')>=0),
  plan jsonb NOT NULL,
  step integer NOT NULL DEFAULT 0 CHECK (step BETWEEN 0 AND 2),
  due_at timestamptz,
  landed_at timestamptz,
  phase text NOT NULL DEFAULT 'descent' CHECK (phase IN ('descent','turned','wreck','waiting','ashore')),
  CHECK ((phase='descent')=(due_at IS NOT NULL)),
  CHECK ((phase IN ('waiting','ashore'))=(landed_at IS NOT NULL))
);
CREATE UNIQUE INDEX ground_one_descent ON ground_landings(ship_id) WHERE phase='descent';
CREATE INDEX ground_by_operation ON ground_landings(operation_id,phase,due_at);

-- Building and unit identifiers are historical. Destroying a building
-- must not erase the casualties or enlarge the surviving majority.
CREATE TABLE ground_sites (
  operation_id uuid NOT NULL REFERENCES ground_operations(id) ON DELETE CASCADE,
  building_id uuid NOT NULL,
  post jsonb NOT NULL,
  destroyed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (operation_id,building_id),
  CHECK (post ?& ARRAY['id','limit','control','attackLost','defenceLost','attackCarry','defenceCarry','idleHours','restart']
    AND (post->>'id')::uuid=building_id AND (post->>'limit')::integer>0
    AND (post->>'control')::integer BETWEEN 0 AND 10000
    AND (post->>'attackLost')::integer>=0 AND (post->>'defenceLost')::integer>=0
    AND (post->>'attackCarry')::integer BETWEEN 0 AND 9999
    AND (post->>'defenceCarry')::integer BETWEEN 0 AND 9999
    AND (post->>'idleHours')::integer>=0 AND (post->>'restart')::integer BETWEEN 0 AND 6)
);
-- A closed service is never an active service with a missing rate (full speed).
-- A new attack may overlap the time needed to reopen after a previous title.
ALTER TABLE buildings DROP CONSTRAINT buildings_status_check, DROP CONSTRAINT buildings_generic_mine,
  ADD COLUMN ground_stop uuid, ADD COLUMN ground_reopens_at timestamptz,
  ADD CONSTRAINT buildings_status_check CHECK (status IN ('constructing','active','demolishing','retooling','occupied')),
  ADD CONSTRAINT buildings_generic_mine CHECK (
    (recipe IS DISTINCT FROM 'generic_mine' OR
      (key='mine' AND level=3 AND status IN ('active','occupied','demolishing')))
    AND (NOT (config @> '{"genericMine":true}') OR
      (key='mine' AND level=3 AND status='constructing' AND recipe IS DISTINCT FROM 'generic_mine'))
  ),
  ADD CONSTRAINT ground_reopening CHECK (
    (status='occupied') = (ground_stop IS NOT NULL OR ground_reopens_at IS NOT NULL)
  );

-- Rollback before use only, with API and worker stopped. After the first
-- loading restore the database backup and its binaries together. Removing
-- the live rolls alone would strand adults and release occupied containers.
-- ALTER TABLE buildings DROP CONSTRAINT buildings_status_check, DROP CONSTRAINT buildings_generic_mine,
--   DROP COLUMN ground_reopens_at, DROP COLUMN ground_stop,
--   ADD CONSTRAINT buildings_status_check CHECK (status IN ('constructing','active','demolishing','retooling')),
--   ADD CONSTRAINT buildings_generic_mine CHECK (
--     (recipe IS DISTINCT FROM 'generic_mine' OR
--       (key='mine' AND level=3 AND status IN ('active','demolishing')))
--     AND (NOT (config @> '{"genericMine":true}') OR
--       (key='mine' AND level=3 AND status='constructing' AND recipe IS DISTINCT FROM 'generic_mine'))
--   );
-- DROP TABLE ground_sites, ground_landings, ground_operations;
-- DROP TRIGGER ground_reset_orders ON bodies;
-- DROP FUNCTION ground_reset_orders();
-- DROP TABLE ground_orders, ground_reviews;
-- DROP TRIGGER ground_ship_roll ON ships;
-- DROP FUNCTION ground_ship_roll();
-- ALTER TABLE ships DROP COLUMN ground_party;
-- DROP FUNCTION ground_valid_order(jsonb), ground_party_size(jsonb);
-- DROP FUNCTION ground_whole(jsonb,text[]);
