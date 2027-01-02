-- @spec docs/BACKLOG.md#O5-40 | docs/SCHEMA.md §162 | docs/DAT.md §14.183
-- Run in a transaction with writers stopped, then start the former version.
-- The former version knows no artificial land. Take it down in the game first:
-- the owner then gets the materials back. This return refuses to lose one.
DO $$
BEGIN
  IF EXISTS (SELECT FROM buildings WHERE key='artificial_land') THEN
    RAISE EXCEPTION '162: dismantle the artificial land of every world first';
  END IF;
  IF EXISTS (SELECT FROM works WHERE kind='item' AND closed_at IS NULL
               AND payload->>'itemKey' ~ '^plan_.*_l[23]$') THEN
    RAISE EXCEPTION '162: let the schemas under print finish first';
  END IF;
  IF EXISTS (SELECT FROM manual_offers WHERE status='open'
               AND (get_asset->>'key' ~ '^plan_.*_l[23]$' OR give_asset->>'key' ~ '^plan_.*_l[23]$')) THEN
    RAISE EXCEPTION '162: close the open offers for schemas first';
  END IF;
  IF EXISTS (SELECT FROM exchange_listings WHERE status='open' AND lot->>'key' ~ '^plan_.*_l[23]$') THEN
    RAISE EXCEPTION '162: close the open auctions of schemas first';
  END IF;
  IF EXISTS (SELECT FROM ships, jsonb_object_keys(coalesce(crusader_items,'{}'::jsonb)) k WHERE k ~ '^plan_.*_l[23]$') THEN
    RAISE EXCEPTION '162: unload the schemas stored aboard first';
  END IF;
END $$;

-- A schema goes back to its single key. Nothing else about it changes.
UPDATE planet_items SET item_key=left(item_key,-3) WHERE item_key ~ '^plan_.*_l[23]$';
UPDATE exchange_claims SET item_key=left(item_key,-3) WHERE item_key ~ '^plan_.*_l[23]$';
UPDATE ships SET item_cargo=(
    SELECT jsonb_agg(CASE WHEN k ~ '^plan_.*_l[23]$' THEN left(k,-3) ELSE k END ORDER BY n)
      FROM jsonb_array_elements_text(item_cargo) WITH ORDINALITY t(k,n))
  WHERE item_cargo::text ~ '"plan_[a-z_]+_l[23]"';

-- A foreign design would become an ordinary one there. It is forgotten.
DELETE FROM tech_unlocks WHERE level_cap IS NOT NULL;
ALTER TABLE tech_unlocks DROP COLUMN level_cap;
DROP INDEX buildings_one_land_per_body;
ALTER TABLE buildings
  DROP CONSTRAINT buildings_land_alone, DROP CONSTRAINT buildings_power,
  DROP CONSTRAINT buildings_tile_contract, DROP CONSTRAINT buildings_status_check,
  DROP COLUMN power_cut_at,
  ADD CONSTRAINT buildings_status_check CHECK (
    status IN ('constructing','active','demolishing','retooling','occupied')),
  ADD CONSTRAINT buildings_tile_contract CHECK (
    (key='probe_pad' AND tile_index IS NULL) OR (key<>'probe_pad' AND tile_index IS NOT NULL));
DELETE FROM schema_migrations WHERE name='162_artificial_land.sql';
