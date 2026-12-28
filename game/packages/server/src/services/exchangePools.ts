/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3, §5 | docs/DESIGN_GUIDE.md §4.1, §5.1, §11.1–§11.2 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices } from '../messages/catalogue.js';
import type pg from 'pg';
import {
  EXCHANGE_SLOT_CUSTOMERS, MARKET_SLOTS_BY_LEVEL, REPRICE_MIN_INTERVAL_MS,
  isAmmSlot, liquidityDeposit, liquidityWithdrawal, validExchangeQuantity,
  type AmmSlot, type ExchangePosition, type ExchangeTerms, type MarketSlot, type SlotInput,
} from '@atg/shared';
import { recomputePlanetRates } from '../sim/rebase.js';
import {
  assertTradeAccess, changeCargo, exchangeTransaction, forbidden, grantExchangeClaim,
  lockShip, lockWorlds, missing, moveStock, ms, ownWorld, recordExchange, unavailable, writeHold,
  type Reader, type Row,
} from './exchangeBase.js';

export type PairSlots = (AmmSlot | MarketSlot | null)[];
type PortSlot = { bodyId: string; marketId: string; slotIndex: number };
type LiquidityAction = {
  action: 'add'; tonsX: number; shipId?: string;
  expected?: { x: string; y: string; maxY: number };
} | {
  action: 'remove'; pct: number;
  expected?: { x: string; y: string; minX: number; minY: number };
};

function liquidityQuote<T>(quote: () => T): T {
  try {
    return quote();
  } catch (error) {
    if (error instanceof RangeError) unavailable(notices.amountOutsidePoolPrecision);
    throw error;
  }
}

export function slotsOf(building: Row): PairSlots {
  return Array.isArray(building.config?.slots) ? building.config.slots : [];
}

export async function writeSlots(c: pg.PoolClient, id: string, slots: PairSlots) {
  await c.query(
    `UPDATE buildings SET config=config || jsonb_build_object('slots',$2::jsonb) WHERE id=$1`,
    [id, JSON.stringify(slots)],
  );
}

export async function lockSlot(c: pg.PoolClient, input: PortSlot, requireActive = true) {
  const { rows: [market] } = await c.query(
    `SELECT * FROM buildings WHERE body_id=$1 AND id=$2 AND key='market' FOR UPDATE`,
    [input.bodyId, input.marketId],
  );
  if (!market) missing(notices.unknownMarketPort);
  if (requireActive && market.status !== 'active') unavailable(notices.waitMarketReopen);
  if (!Number.isInteger(input.slotIndex) || input.slotIndex < 0 ||
      input.slotIndex >= MARKET_SLOTS_BY_LEVEL[market.level as 1 | 2 | 3]) {
    unavailable(notices.chooseSlotAvailableMarketLevel);
  }
  const slots = slotsOf(market);
  return { market, slots, slot: slots[input.slotIndex] };
}

export async function assertSlotUnlisted(c: Reader, marketId: string, index: number) {
  const { rowCount } = await c.query(
    `SELECT 1 FROM exchange_listings WHERE market_id=$1 AND slot_index=$2 AND status='open'`,
    [marketId, index],
  );
  if (rowCount) unavailable(notices.slotOccupiedByListing);
}

/** Called after locking the market, including legacy fixed-price and seed commands. */
export async function registerFixedPrice(
  c: pg.PoolClient, marketId: string, index: number, previous: MarketSlot | null | undefined,
  next: SlotInput, nowMs: number,
) {
  await assertSlotUnlisted(c, marketId, index);
  if (previous && previous.rate === next.rate && previous.give === next.give && previous.get === next.get) {
    return previous.rateUpdatedAtMs;
  }
  const { rows: [prior] } = await c.query(
    'SELECT priced_at FROM exchange_slot_policy WHERE market_id=$1 AND slot_index=$2',
    [marketId, index],
  );
  const last = prior?.priced_at ? ms(prior.priced_at) : previous?.rateUpdatedAtMs;
  const pricedAt = wallAt(nowMs);
  if (last !== undefined && pricedAt - last < REPRICE_MIN_INTERVAL_MS) {
    unavailable(notices.recentPriceChange);
  }
  await c.query(
    `INSERT INTO exchange_slot_policy(market_id,slot_index,priced_at) VALUES ($1,$2,$3)
     ON CONFLICT(market_id,slot_index) DO UPDATE SET priced_at=EXCLUDED.priced_at,visitor_lp=false`,
    [marketId, index, new Date(pricedAt)],
  );
  return pricedAt;
}

export async function registerPool(
  c: pg.PoolClient, marketId: string, index: number, playerId: string,
) {
  await assertSlotUnlisted(c, marketId, index);
  await c.query(
    `INSERT INTO exchange_liquidity(market_id,slot_index,player_id,units) VALUES ($1,$2,$3,1)`,
    [marketId, index, playerId],
  );
  await c.query(
    `INSERT INTO exchange_slot_policy(market_id,slot_index,visitor_lp) VALUES ($1,$2,false)
     ON CONFLICT(market_id,slot_index) DO UPDATE SET visitor_lp=false`, [marketId, index],
  );
}

export function amendMarket(
  pool: pg.Pool, playerId: string, input: PortSlot & (
    { action: 'close' } | { action: 'terms'; acceptsVisitors: boolean; terms: ExchangeTerms }
  ),
) {
  return exchangeTransaction(pool, async (c) => {
    await ownWorld(c, input.bodyId, playerId);
    const { market, slots, slot } = await lockSlot(c, input);
    if (!slot) missing(notices.pairAlreadyClosed);
    if (input.action === 'close') {
      if (isAmmSlot(slot)) unavailable(notices.withdrawBeforeClosingPool);
      slots[input.slotIndex] = null;
    } else {
      const t = input.terms;
      if ([t.dailyLimitT, t.absoluteLimitT].some((n) => n !== 0 && !validExchangeQuantity(n)) ||
          t.whitelist.length > EXCHANGE_SLOT_CUSTOMERS) unavailable(notices.invalidMarketLimits);
      slot.dailyLimitT = t.dailyLimitT;
      slot.absoluteLimitT = t.absoluteLimitT;
      slot.whitelist = [...new Set(t.whitelist)];
      await c.query(
        `INSERT INTO exchange_slot_policy(market_id,slot_index,visitor_lp) VALUES ($1,$2,$3)
         ON CONFLICT(market_id,slot_index) DO UPDATE SET visitor_lp=EXCLUDED.visitor_lp`,
        [market.id, input.slotIndex, isAmmSlot(slot) && input.acceptsVisitors],
      );
    }
    await writeSlots(c, market.id, slots);
    return { ok: true };
  });
}

async function providers(c: pg.PoolClient, marketId: string, index: number) {
  const { rows } = await c.query(
    `SELECT player_id,units FROM exchange_liquidity
     WHERE market_id=$1 AND slot_index=$2 ORDER BY player_id FOR UPDATE`, [marketId, index],
  );
  const total = rows.reduce((sum, r) => sum + Number(r.units), 0);
  return { rows, total };
}

export function changeLiquidity(
  pool: pg.Pool, playerId: string, input: PortSlot & LiquidityAction,
  nowMs = gameNow(), ownerOnly = false,
) {
  return exchangeTransaction(pool, async (c) => {
    const world = (await lockWorlds(c, [input.bodyId])).get(input.bodyId)!;
    const owner = world.owner_id === playerId;
    if (ownerOnly && !owner) forbidden(notices.ownerDebitPlanetaryStock);
    const { marketId, slotIndex } = input;
    const { slots, slot } = await lockSlot(c, input, input.action === 'add');
    if (!isAmmSlot(slot)) missing(notices.noActivePoolSlot);
    const { rows, total } = await providers(c, marketId, slotIndex);
    const held = Number(rows.find((r) => r.player_id === playerId)?.units ?? 0);
    const { x, y, rx, ry } = slot.pool;
    if (input.expected && (input.expected.x !== x || input.expected.y !== y)) {
      unavailable(notices.pairChangedCheckCurrentReserves);
    }
    if (total <= 0) unavailable(notices.noProviderRecordPool);
    let deltaX: number, deltaY: number;
    if (input.action === 'add') {
      if (!validExchangeQuantity(input.tonsX)) unavailable(notices.enterPositiveDeposit);
      const deposit = liquidityQuote(() => liquidityDeposit(rx, ry, total, input.tonsX));
      if (input.expected && deposit.y > input.expected.maxY) {
        unavailable(notices.matchingDepositIncreasedReviewCurrent);
      }
      if (!validExchangeQuantity(deposit.y)) unavailable(notices.matchingDepositOutsidePermittedRange);
      deltaX = deposit.x;
      deltaY = deposit.y;
      if (!owner) {
        const { rows: [policy] } = await c.query(
          'SELECT visitor_lp FROM exchange_slot_policy WHERE market_id=$1 AND slot_index=$2',
          [marketId, slotIndex],
        );
        await assertTradeAccess(c, world.id, playerId);
        if (!policy?.visitor_lp || (slot.whitelist.length && !slot.whitelist.includes(playerId))) {
          forbidden(notices.ownerNotOpenedPool);
        }
        if (!input.shipId) unavailable(notices.selectDockedVessel);
        const ship = await lockShip(c, world.id, playerId, input.shipId);
        await settleStore(c, ship, nowMs);
        changeCargo(ship, x, -deposit.x);
        changeCargo(ship, y, -deposit.y);
        await writeHold(c, ship, nowMs);
        // The visitor retains title to the deposit. Crossing the port still voids protection.
        await recordExchange(c, playerId, world.owner_id, 0, 0, nowMs);
      }
      await c.query(
        `INSERT INTO exchange_liquidity(market_id,slot_index,player_id,units)
         VALUES ($1,$2,$3,$4) ON CONFLICT(market_id,slot_index,player_id)
         DO UPDATE SET units=exchange_liquidity.units+EXCLUDED.units`,
        [marketId, slotIndex, playerId, deposit.units],
      );
    } else {
      if (!held) forbidden(notices.noLiquidityNamePool);
      if (!Number.isFinite(input.pct) || input.pct <= 0 || input.pct > 100) {
        unavailable(notices.chooseWithdrawalUp100);
      }
      const share = liquidityQuote(() => liquidityWithdrawal(rx, ry, total, held, input.pct));
      if (input.expected && (share.x + 1e-12 < input.expected.minX || share.y + 1e-12 < input.expected.minY)) {
        unavailable(notices.projectedWithdrawalChangedCheckCurrent);
      }
      deltaX = -share.x;
      deltaY = -share.y;
      if (share.closes && rows.length !== 1) unavailable(notices.poolSharesStillHeld);
      if (share.closes) slots[slotIndex] = null;
      if (share.units === held) {
        await c.query(
          'DELETE FROM exchange_liquidity WHERE market_id=$1 AND slot_index=$2 AND player_id=$3',
          [marketId, slotIndex, playerId],
        );
      } else {
        await c.query(
          'UPDATE exchange_liquidity SET units=$4 WHERE market_id=$1 AND slot_index=$2 AND player_id=$3',
          [marketId, slotIndex, playerId, held - share.units],
        );
      }
      if (!owner) {
        await grantExchangeClaim(c, world.id, playerId, { resource: x, tons: share.x }, 'liquidity', nowMs);
        await grantExchangeClaim(c, world.id, playerId, { resource: y, tons: share.y }, 'liquidity', nowMs);
      }
    }
    if (slots[slotIndex]) {
      slot.pool.rx += deltaX;
      slot.pool.ry += deltaY;
      if (!(slot.pool.rx > 0) || !(slot.pool.ry > 0) || slot.pool.rx === rx || slot.pool.ry === ry) {
        unavailable(notices.changeBelowPoolPrecision);
      }
    }
    await writeSlots(c, marketId, slots);
    if (owner) await moveStock(c, world.id, { [x]: -deltaX, [y]: -deltaY }, nowMs);
    else await recomputePlanetRates(c, world.id, nowMs);
    // Keep the legacy owner response. Never send other customers' whitelists to a guest.
    return { slots: owner ? slots : [], x: Math.abs(deltaX), y: Math.abs(deltaY) };
  });
}

export async function listPositions(c: Reader, playerId: string): Promise<ExchangePosition[]> {
  const { rows } = await c.query(
    `SELECT l.market_id,l.slot_index,l.units,m.body_id,b.name,
            m.config->'slots'->l.slot_index AS slot,
            (SELECT sum(p.units) FROM exchange_liquidity p
              WHERE p.market_id=l.market_id AND p.slot_index=l.slot_index) AS total
       FROM exchange_liquidity l JOIN buildings m ON m.id=l.market_id
       JOIN bodies b ON b.id=m.body_id WHERE l.player_id=$1 ORDER BY b.name,m.id,l.slot_index`,
    [playerId],
  );
  return rows.flatMap((r) => !isAmmSlot(r.slot) ? [] : [{
    bodyId: r.body_id, marketId: r.market_id, port: r.name, slotIndex: r.slot_index,
    ...r.slot.pool, share: Number(r.units) / Number(r.total),
  }]);
}

/** A building leaving the world pays every claimant. Ownership changes alone never dissolve a pool. */
export async function releaseExchangePool(c: pg.PoolClient, marketId: string, nowMs: number) {
  const { rows: [market] } = await c.query(
    "SELECT * FROM buildings WHERE id=$1 AND key='market' FOR UPDATE", [marketId],
  );
  if (!market) return;
  const slots = slotsOf(market);
  let changed = false;
  for (const [index, slot] of slots.entries()) {
    if (!isAmmSlot(slot)) continue;
    const { rows, total } = await providers(c, marketId, index);
    if (!total) unavailable(notices.missingPoolOwner);
    for (const r of rows) {
      const fraction = Number(r.units) / total;
      const { x, y, rx, ry } = slot.pool;
      await grantExchangeClaim(c, market.body_id, r.player_id, { resource: x, tons: rx * fraction }, 'market_closed', nowMs);
      await grantExchangeClaim(c, market.body_id, r.player_id, { resource: y, tons: ry * fraction }, 'market_closed', nowMs);
    }
    slots[index] = null;
    changed = true;
  }
  if (changed) {
    await writeSlots(c, marketId, slots);
    await c.query('DELETE FROM exchange_liquidity WHERE market_id=$1', [marketId]);
  }
}
