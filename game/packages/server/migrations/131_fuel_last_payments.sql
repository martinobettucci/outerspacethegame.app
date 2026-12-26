-- @spec docs/BACKLOG.md#O3-8 | docs/SCHEMA.md §131 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.133
-- Star-fuel for the last payments: accepted manual offers, sealed bids and the
-- orders, premiums, exercises and haulage pay of the Exchange.
-- Rollback: see docs/PROD_MIGRATIONS.md, migration 131.

-- {resource, rate, maxT}: the type that the proposer signed, the rate of the
-- port on that day and the most that may be taken. NULL: the asked good only.
-- paid: what left the ship when fuel was used, good by good, for the history.
ALTER TABLE manual_offers ADD COLUMN fuel jsonb, ADD COLUMN paid jsonb;

-- Tonnes of each star-fuel for one tonne of the asked good, kept by a sealed
-- sale from its opening. NULL: no deposit in fuel has needed them yet.
ALTER TABLE exchange_listings ADD COLUMN fuel_rates jsonb;
-- [{resource, tons}] in the order of deposit, what the port holds for one bid.
-- NULL: a bid older than this migration, its whole maximum in the asked good.
ALTER TABLE exchange_bids ADD COLUMN deposit jsonb;

-- A haulage reward shared between the asked good and one star-fuel. The fuel
-- part is returned, split and claimed beside the good.
ALTER TABLE bourse_trips
  ADD COLUMN reward_fuel text CHECK (reward_fuel IN ('fuel_cold','fuel_hot','fuel_gas')),
  ADD COLUMN reward_fuel_mt bigint CHECK (reward_fuel_mt > 0),
  ADD CONSTRAINT bourse_reward_fuel CHECK ((reward_fuel IS NULL) = (reward_fuel_mt IS NULL)
    AND (reward_fuel IS NULL OR reward_mt IS NOT NULL));

-- A signed exercise waits with both deposits and the rate that shared them.
ALTER TABLE bourse_options
  ADD COLUMN exercise_good_mt bigint CHECK (exercise_good_mt >= 0),
  ADD COLUMN exercise_fuel text CHECK (exercise_fuel IN ('fuel_cold','fuel_hot','fuel_gas')),
  ADD COLUMN exercise_fuel_mt bigint CHECK (exercise_fuel_mt > 0),
  ADD COLUMN exercise_fuel_bond_mt bigint CHECK (exercise_fuel_bond_mt >= 0),
  ADD COLUMN exercise_rate double precision CHECK (exercise_rate > 0),
  ADD CONSTRAINT bourse_exercise_fuel CHECK (
    num_nulls(exercise_good_mt,exercise_fuel,exercise_fuel_mt,exercise_fuel_bond_mt,exercise_rate) IN (0,5)
    AND (exercise_fuel IS NULL OR exercise_at IS NOT NULL));

-- The premium history keeps the fuel part beside the good.
ALTER TABLE bourse_premiums
  ADD COLUMN fuel text CHECK (fuel IN ('fuel_cold','fuel_hot','fuel_gas')),
  ADD COLUMN fuel_mt bigint CHECK (fuel_mt > 0),
  ADD COLUMN fuel_fee_mt bigint CHECK (fuel_fee_mt >= 0),
  ADD CONSTRAINT bourse_premium_fuel CHECK (num_nulls(fuel,fuel_mt,fuel_fee_mt) IN (0,3));

-- The view keeps its identity, so bourse_escrow, the census and the share
-- check count the fuel deposits with the others.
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
 SELECT id,body_id,player_id,reward_body_id,reward_fuel,reward_fuel_mt,0,'reward'
 FROM bourse_trips WHERE reward_fuel_mt IS NOT NULL
 UNION ALL
 SELECT id,body_id,player_id,depot_body_id,resource,amount_mt,bond_mt,'forward'
 FROM bourse_forward_liens
 UNION ALL
 SELECT id,body_id,writer_id,depot_body_id,CASE kind WHEN 'call' THEN base ELSE quote END,
        CASE kind WHEN 'call' THEN base_mt ELSE quote_mt END,bond_mt,'writer'
 FROM bourse_options
 UNION ALL
 SELECT exercise_id,body_id,holder_id,exercise_depot_body_id,CASE kind WHEN 'call' THEN quote ELSE base END,
        coalesce(exercise_good_mt, CASE kind WHEN 'call' THEN quote_mt ELSE base_mt END),exercise_bond_mt,'exercise'
 FROM bourse_options WHERE exercise_at IS NOT NULL
 UNION ALL
 SELECT exercise_id,body_id,holder_id,exercise_depot_body_id,exercise_fuel,
        exercise_fuel_mt,exercise_fuel_bond_mt,'exercise'
 FROM bourse_options WHERE exercise_fuel IS NOT NULL;
