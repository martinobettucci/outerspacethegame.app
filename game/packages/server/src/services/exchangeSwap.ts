/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.2, 11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { gameNow } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices } from '../messages/catalogue.js';
import { bargain } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–6 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import { manualService } from './flightCustody.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1, §3 | docs/DESIGN_GUIDE.md §3.5, §6, §11.1–§11.2, §18 */
import {
  bestExchangeRoute, isAmmSlot, isExchangeResource, quoteExchangeLeg, remainingInputs,
  validExchangeQuantity, type ExchangeLeg, type ExchangePath, type FuelSignature, type ResourceBundle, type ResourceId,
} from '@atg/shared';
import type pg from 'pg';
import {
  assertTradeAccess, changeCargo, forbidden, insufficient, lockShip,
  lockWorlds, marketModifiers, missing, moveStock, readStock, recordExchange, unavailable,
  writeHold, type Row,
} from './exchangeBase.js';
import { exchangeMarkets } from './exchangeBook.js';
import { lockSlot, writeSlots } from './exchangePools.js';
import { settlePayment, type Payment, type Tender } from './fuelPayment.js';

type SwapLocation =
  | { action: 'route'; bodyId: string; give: string; get: string }
  | { action: 'fixed'; marketId: string; slotIndex: number }
  | { action: 'amm'; marketId: string; slotIndex: number; give: string };

export type SwapRequest = SwapLocation & {
  shipId: string;
  giveT: number;
  /** A stale quote may improve, but cannot change the confirmed direction or minimum net output. */
  expected?: { give: string; get: string; minimumT: number };
  /** The type of fuel, and the most of it, that may replace the missing good. */
  fuel?: FuelSignature;
};

export async function lockedPaths(c: pg.PoolClient, world: Row, player: string, nowMs: number) {
  const { dailyMultiplier, houseBp } = await marketModifiers(c, world.id, world.owner_id, player);
  const book = await exchangeMarkets(c, player, {
    id: world.id, own: world.owner_id === player, name: world.name, ships: [],
  }, await readStock(c, world.id, nowMs), houseBp, [], nowMs, true);
  const paths: ExchangePath[] = [];
  for (const market of book) {
    for (const pair of market.slots) {
      if (pair && pair.mode !== 'listing') paths.push({ marketId: market.id, pair });
    }
  }
  return { paths, dailyMultiplier };
}

/** For direct orders, distinguish a policy refusal from an unavailable route. */
function direct(
  order: Exclude<SwapRequest, { action: 'route' }>, paths: ExchangePath[], dailyMultiplier: number,
): ExchangeLeg {
  const path = paths.find((p) => p.marketId === order.marketId && p.pair.index === order.slotIndex);
  if (!path) missing(notices.noActiveMarketPairSlot);
  const p = path.pair;
  if (p.mode !== order.action) unavailable(notices.checkWhetherSlotHoldsFixed);
  if (!p.available) forbidden(notices.pairRestrictedCustomerList);
  const { daily, lifetime } = remainingInputs(p, dailyMultiplier);
  if (order.giveT > daily + 1e-9) {
    unavailable(order.expected ? notices.orderExceedsRemainingDailyLimit : notices.orderExceedsRemainingDailyLimitSlot);
  }
  if (order.giveT > lifetime + 1e-9) unavailable(notices.orderExceedsLifetimeLimit);
  const give = order.action === 'amm' ? order.give : p.mode === 'fixed' ? p.give : '';
  if (!isExchangeResource(give)) unavailable(notices.chooseValidInputResource);
  const leg = quoteExchangeLeg(path, give, order.giveT, dailyMultiplier);
  if (!leg) {
    if (p.mode === 'fixed' && p.stockT !== null && order.giveT * p.rate > p.stockT) insufficient(notices.marketCannotCoverOutput);
    unavailable(notices.pairCannotSettleOrder);
  }
  return leg;
}

/** Applies either a direct price or an AMM path to the physical inventories.
 * Only the first input leaves the ship. Only the final output enters the destination.
 * A pool keeps its two goods: the world takes the fuel and puts the missing
 * good of its own free stock into the pool. */
export async function deliverSwap(
  c: pg.PoolClient, world: Row, ship: Row, legs: ExchangeLeg[], nowMs: number,
  delivery: 'cargo' | 'stores' = 'cargo', orbital = false,
  tender: Tender = {}, spendable?: ResourceBundle,
): Promise<Payment> {
  await settleStore(c, ship, nowMs);
  const first = legs[0]!;
  const last = legs.at(-1)!;
  if (!Number.isFinite(last.gotT) || last.gotT <= 1e-9) unavailable(notices.chooseLargerOrder);
  const paid = await settlePayment(c, {
    ship, bodyId: world.id, resource: first.give, dueT: first.gaveT, buying: last.get, nowMs, tender, spendable,
    delivery: delivery === 'cargo' ? { resource: last.get, tons: last.gotT } : undefined,
    channel: orbital ? 'orbit' : first.pool ? 'pool' : 'pair',
  });
  if (delivery === 'cargo') changeCargo(ship, last.get, last.gotT);
  const delta: ResourceBundle = {};
  const move = (resource: ResourceId, tons: number) => { delta[resource] = (delta[resource] ?? 0) + tons; };
  if (paid.fuel && paid.fuel.resource !== first.give) move(paid.fuel.resource, paid.fuel.tons);
  for (const leg of legs) {
    const missing = leg === first ? paid.replacedT : 0;
    if (leg.pool) {
      const current = await lockSlot(c, { marketId: leg.marketId, bodyId: world.id, slotIndex: leg.pair.index });
      const slot = current.slot;
      if (!isAmmSlot(slot) || leg.pair.mode !== 'amm' || slot.pool.rx !== leg.pair.rx || slot.pool.ry !== leg.pair.ry) {
        unavailable(notices.poolChangedReviewCurrentReserves);
      }
      const { newRIn, newROut } = leg.pool;
      slot.pool.rx = slot.pool.x === leg.give ? newRIn : newROut;
      slot.pool.ry = slot.pool.x === leg.give ? newROut : newRIn;
      await writeSlots(c, leg.marketId, current.slots);
      move(leg.give, leg.houseFeeT - missing);
    } else {
      move(leg.give, leg.gaveT - missing);
      move(leg.get, -leg.gotT);
    }
    const {rows:[sale]} = await c.query(
      `INSERT INTO trades(market_building_id,body_id,trader,slot_index,gave_resource,gave_t,
                          got_resource,got_t,created_at,orbital)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [leg.marketId, world.id, ship.owner_id, leg.pair.index, leg.give, leg.gaveT,
        leg.get, leg.gotT, new Date(nowMs), orbital],
    );
    await bargain(c,nowMs,{id:String(sale.id),trader:ship.owner_id,owner:world.owner_id,world:world.id,ship:ship.id,channel:leg.pool?'liquidity_pool':'posted',
   give:leg.give,take:leg.get,given:leg.gaveT,taken:leg.gotT,fee:leg.pool?leg.houseFeeT:0});
  }
  await writeHold(c, ship, nowMs);
  await recordExchange(c, ship.owner_id, world.owner_id, paid.receivedT, last.gotT, nowMs);
  await moveStock(c, world.id, delta, nowMs);
  return paid;
}

async function marketAddress(c: pg.PoolClient, marketId: string): Promise<string> {
  const { rows: [market] } = await c.query("SELECT body_id FROM buildings WHERE id=$1 AND key='market'", [marketId]);
  if (!market) missing(notices.unknownMarket);
  return market.body_id;
}

export function executeSwap(
  pool: pg.Pool, player: string, input: SwapRequest, nowMs = gameNow(),
) {
  return manualService(pool, input.shipId, (c) => swapOnClient(c, player, input, nowMs));
}

export async function swapOnClient(
  c: pg.PoolClient, player: string, input: SwapRequest, nowMs: number,
  tender: Tender = { fuel: input.fuel }, spendable?: ResourceBundle,
) {
  if (!validExchangeQuantity(input.giveT)) unavailable(notices.choosePositiveOrderSize);
  const bodyId = input.action === 'route' ? input.bodyId : await marketAddress(c, input.marketId);
  const world = (await lockWorlds(c, [bodyId])).get(bodyId)!;
  if (!world.owner_id) unavailable(notices.portNoLongerOccupied);
  const { paths, dailyMultiplier } = await lockedPaths(c, world, player, nowMs);
  const ship = await lockShip(c, bodyId, player, input.shipId);
  await assertTradeAccess(c, bodyId, player);
  let legs: ExchangeLeg[];
  if (input.action === 'route') {
    if (!isExchangeResource(input.give) || !isExchangeResource(input.get) || input.give === input.get) {
      unavailable(notices.chooseTwoDifferentResources);
    }
    legs = bestExchangeRoute(paths, input.give, input.get, input.giveT, dailyMultiplier);
    if (!legs.length) unavailable(input.expected ? notices.noExecutableRoutePort : notices.noViableTradeRoute);
  } else {
    legs = [direct(input, paths, dailyMultiplier)];
  }
  const first = legs[0]!, last = legs.at(-1)!;
  if (input.expected && (input.expected.give !== first.give || input.expected.get !== last.get ||
      !Number.isFinite(input.expected.minimumT) || input.expected.minimumT > last.gotT)) {
    unavailable(notices.priceChangedReviewNewQuote);
  }
  const { fuel, replacedT } = await deliverSwap(c, world, ship, legs, nowMs, 'cargo', false, tender, spendable);
  return {
    ...(fuel && { paidFuel: { resource: fuel.resource, tons: fuel.tons }, replacedT }),
    gaveT: first.gaveT, gotT: last.gotT, gotResource: last.get,
    midResource: legs.length === 2 ? first.get : null as ResourceId | null,
    lpFeeT: first.lpFeeT, houseFeeT: first.houseFeeT, spotAfter: first.pool?.spotAfter ?? 0,
    legs: legs.map((l) => ({
      buildingId: l.marketId, slotIndex: l.pair.index, give: l.give, gaveT: l.gaveT, got: l.get,
      gotT: l.gotT, lpFeeT: l.lpFeeT, houseFeeT: l.houseFeeT,
    })),
  };
}
