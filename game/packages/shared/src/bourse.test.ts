/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/BOURSE.md §3 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @verifies docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @verifies docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @verifies docs/BACKLOG.md#O3-2 | docs/BOURSE.md §1–6, §8, §10 | docs/GAME_BOOK.md §13 | docs/DESIGN_GUIDE.md §11 */
import { describe, expect, it } from 'vitest';
import { EXCHANGE_HOUR_MS, isExchangeResource } from './exchange.js';
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';
import { SeededStream } from './rng.js';
import { containersUsed } from './ships.js';
import {
  BOURSE_BOND_BP, BOURSE_CARRIER_GUARANTEES_CARGO, BOURSE_DEFAULT_SHARE_PCT, BOURSE_DELIVERY_DAYS,
  BOURSE_HOUSE_BP, BOURSE_LATE_DAYS, BOURSE_LOAD_HOURS, BOURSE_MAX_MT, BOURSE_MAX_SHARE_PCT, BOURSE_MIN_MT,
  BOURSE_MT_PER_T, BOURSE_ORDER_HOURS, BOURSE_PRICE_SCALE, BOURSE_VITAL_DAYS,
  allocateBourseLoss, bourseBondMt, bourseBook, bourseContainers, bourseExecution, bourseGiveGet,
  bourseHouseFeeMt, bourseLock, boursePair, boursePosition, bourseQuoteMt, bourseShareRoomMt,
  bourseTerms, bourseTitleCover, bourseVitalMinimumMt, checkBourseCover, closeBourseDeadlines, compareBoursePlaces,
  deliverBourse, matchBourseOrder, netBoursePosition, settleBourseFills, splitBourseLien,
  validateBourseOrder, withdrawBourse,
  type BourseDepot, type BourseFill, type BourseLast, type BourseLedger, type BourseLien,
  type BourseMarket, type BourseOrder, type BoursePlace, type BourseRequest, type BourseSide,
  type BourseTitle, type BourseWorldStock,
} from './bourse.js';

const market: BourseMarket = { placeId: 'Ornev', base: 'ore', quote: 'water', maturityMs: null };
const remote: BourseDepot = { kind: 'world', bodyId: 'Mine' };
const local: BourseDepot = { kind: 'place' };
const title: BourseDepot = { kind: 'title' };
const day = 24 * EXCHANGE_HOUR_MS;
const owner = 'host';
const max = Number.MAX_SAFE_INTEGER;

function order(id: string, side: BourseSide, patch: Partial<BourseOrder> = {}): BourseOrder {
  return {
    ...market, id, playerId: id, side, baseMt: 1_000, limitMicros: 1_000_000, duration: 24,
    placedAtMs: 1, depot: remote, ...patch,
  };
}

function match(incoming: BourseOrder, orders: readonly BourseOrder[], feeBp = BOURSE_HOUSE_BP) {
  const result = matchBourseOrder(incoming, orders, owner, null, feeBp);
  if (!result.ok) throw new Error(result.code);
  return result;
}

function empty(resource: ResourceId, key: BourseMarket = market): BourseLedger {
  return { placeId: key.placeId, maturityMs: key.maturityMs, resource, vaultMt: 0, titles: [], liens: [] };
}

function settleOne(fill: BourseFill, tradeId: string, base: BourseLedger, quote: BourseLedger) {
  return settleBourseFills([{ fill, tradeId }], base, quote);
}

function post(fill: BourseFill, id = 'trade') {
  return settleOne(fill, id, empty(fill.base, fill), empty(fill.quote, fill));
}

function held(id: string, amountMt: number, atMs: number, playerId = id): BourseTitle {
  return { id, playerId, amountMt, atMs };
}

function owed(id: string, amountMt: number, bondMt: number, dueAtMs = 100): BourseLien {
  return { id, playerId: 'shipper', depotId: 'Mine', amountMt, bondMt, dueAtMs };
}

const stock: BourseWorldStock = {
  freeMt: { water: 3_860, ore: 1_100 }, lockedMt: 0,
  population: { children: 100, actives: 800, seniors: 100 }, climate: 'hot',
};

describe('Orders and integer units', () => {
  it('uses the entire exchange catalogue in both directions and rejects pseudo-resources', () => {
    for (const resource of ALL_RESOURCE_IDS) {
      expect(isExchangeResource(resource)).toBe(true);
      const other = resource === 'water' ? 'ore' : 'water';
      const pair = boursePair(resource, other)!;
      expect(pair.base < pair.quote).toBe(true);
      expect(boursePair(other, resource)).toEqual({ ...pair, side: pair.side === 'buy' ? 'sell' : 'buy' });
      expect(bourseGiveGet({ ...pair, baseMt: 500, limitMicros: 1_000_000 })).toEqual({
        give: resource, giveMt: 500, get: other, getMt: 500,
      });
    }
    for (const key of ['crystal_any', 'pod', 'gold ', 'Ore', '', '__proto__', 'constructor']) {
      expect(boursePair(key, 'water')).toBeNull();
      expect(bourseTerms('water', 150, key, 100)).toEqual({ ok: false, code: 'invalid_resource' });
    }
    expect(boursePair('water', 'water')).toBeNull();
    expect(bourseTerms('ore', 100, 'ore', 100)).toEqual({ ok: false, code: 'same_resource' });
  });

  it('converts an intended barter to a conservative tick and back', () => {
    for (const [give, giveMt, get, getMt, side, limitMicros] of [
      ['ore', 300, 'water', 100, 'sell', 333_334],
      ['water', 100, 'ore', 300, 'buy', 333_333],
      ['ore', 7_000, 'water', 17_500, 'sell', 2_500_000],
      ['water', 20_000, 'ore', 10_000, 'buy', 2_000_000],
    ] as const) {
      const result = bourseTerms(give, giveMt, get, getMt);
      if (!result.ok) throw new Error(result.code);
      expect(result.terms).toMatchObject({ base: 'ore', quote: 'water', side, limitMicros });
      expect(bourseGiveGet(result.terms)).toEqual({ give, giveMt, get, getMt });
    }
    expect(bourseTerms('ore', 100, 'water', max)).toMatchObject({ code: 'overflow' });
    expect(bourseTerms('water', 1, 'ore', 1_000_000_000)).toMatchObject({ code: 'invalid_limit' });
    expect(bourseTerms('ore', 0, 'water', 100)).toMatchObject({ code: 'invalid_amount' });
  });

  it('admits both size endpoints and only 24, 72, 168 hours or immediate with a limit', () => {
    expect([BOURSE_MIN_MT, BOURSE_MAX_MT, BOURSE_MT_PER_T, BOURSE_PRICE_SCALE])
      .toEqual([100, 1_000_000_000, 1_000, 1_000_000]);
    expect(BOURSE_ORDER_HOURS).toEqual([24, 72, 168]);
    for (const baseMt of [100, 1_000_000_000]) {
      for (const duration of [...BOURSE_ORDER_HOURS, 'immediate'] as const) {
        expect(validateBourseOrder(order('q', 'buy', { baseMt, duration }))).toBeNull();
      }
    }
    for (const baseMt of [-1, 0, 1, 99, 100.1, 1_000_000_001, max + 1, NaN, Infinity]) {
      expect(validateBourseOrder(order('q', 'buy', { baseMt }))).toEqual({ ok: false, code: 'invalid_amount' });
    }
    for (const limitMicros of [0, -1, 1.1, max + 1, NaN, Infinity, undefined]) {
      const input = order('q', 'sell', { duration: 'immediate', limitMicros });
      expect(matchBourseOrder(input, [], owner)).toEqual({ ok: false, code: 'invalid_limit' });
    }
    expect(validateBourseOrder(order('q', 'sell', { limitMicros: 499 }))).toMatchObject({ code: 'zero_quote' });
    expect(validateBourseOrder(order('q', 'sell', { limitMicros: 500 }))).toBeNull();
  });

  it('refuses malformed canonical fields using stable codes', () => {
    const valid = order('q', 'sell');
    for (const raw of [null, undefined, true, 1, 'order', []]) {
      expect(validateBourseOrder(raw)).toEqual({ ok: false, code: 'invalid_order' });
    }
    for (const [patch, code] of [
      [{ base: 'fake' }, 'invalid_resource'], [{ quote: 'ore' }, 'same_resource'],
      [{ base: 'water', quote: 'ore' }, 'invalid_pair'], [{ side: 'short' }, 'invalid_side'],
      [{ id: '' }, 'invalid_order'], [{ playerId: ' ' }, 'invalid_order'], [{ placeId: '' }, 'invalid_order'],
      [{ maturityMs: NaN }, 'invalid_time'], [{ placedAtMs: -1 }, 'invalid_time'],
      [{ placedAtMs: max }, 'invalid_time'], [{ duration: 48 }, 'invalid_duration'],
      [{ depot: { kind: 'elsewhere' } }, 'invalid_depot'], [{ depot: null }, 'invalid_depot'],
      [{ depot: { kind: 'world', bodyId: 'Ornev' } }, 'invalid_depot'],
    ] as const) {
      expect(validateBourseOrder({ ...valid, ...patch })).toEqual({ ok: false, code });
    }
  });

  it('rounds half up with large exact products and refuses unsafe results including the bond', () => {
    expect([4_999, 5_000, 5_001, 14_999, 15_000].map((p) => bourseQuoteMt(100, p))).toEqual([0, 1, 1, 1, 2]);
    expect(bourseQuoteMt(999_999_999, 8_000_000_500_001)).toBe(8_000_000_492_000_999);
    expect(bourseQuoteMt(999_999_999, 8_000_000_500_000)).toBe(8_000_000_492_000_000);
    expect(bourseQuoteMt(max, 1_000_000)).toBe(max);
    expect(() => bourseQuoteMt(max, 1_000_001)).toThrow('overflow');
    expect(() => bourseQuoteMt(-1, 1)).toThrow('invalid_amount');
    expect(() => bourseQuoteMt(1, 0)).toThrow('invalid_limit');
    const size = { baseMt: 1_000_000_000, limitMicros: 9_000_000_000_000 };
    expect(validateBourseOrder(order('q', 'buy', size))).toEqual({ ok: false, code: 'overflow' });
    const bid = order('q', 'buy', { ...size, depot: local, playerId: owner });
    expect(validateBourseOrder(bid)).toBeNull();
    expect(bourseLock(bid).totalMt).toBe(9_000_000_000_000_000);
    expect(validateBourseOrder({ ...bid, limitMicros: max })).toEqual({ ok: false, code: 'overflow' });
    const fill = match(bid, [order('s', 'sell', size)]).fills[0]!;
    expect(fill.quoteMt).toBe(9_000_000_000_000_000);
    expect(fill.quoteFeeMt).toBe(22_500_000_000_000);
    expect(JSON.parse(JSON.stringify(fill))).toEqual(fill);
  });

  it('reports an unsafe average or aggregate without returning approximate numbers', () => {
    const expensive = order('large', 'sell', { baseMt: 101, limitMicros: max });
    const request = { ...market, playerId: 't', atMs: 1, baseMt: 101, side: 'buy' as const };
    expect(bourseExecution(request, [expensive], owner)).toMatchObject({ averageMicros: null, blocked: 'overflow' });
    const bids = ['a', 'b'].map((id) => order(id, 'buy', {
      baseMt: 500_000_000, limitMicros: 10_000_000_000_000,
    }));
    expect(matchBourseOrder(order('q', 'sell', { baseMt: 1_000_000_000 }), bids, owner))
      .toEqual({ ok: false, code: 'overflow' });
    expect(checkBourseCover(order('q', 'buy'), {
      ...stock, freeMt: { water: max }, population: { children: 0, actives: max, seniors: 0 },
    })).toEqual({ ok: false, code: 'vital_minimum', missingMt: 1_100 });
  });

  it('uses one whole container per started tonne of a sealed parcel', () => {
    for (const mt of [0, 1, 999, 1_000, 1_001, BOURSE_MAX_MT]) {
      expect(bourseContainers(mt)).toBe(containersUsed({ ore: mt / BOURSE_MT_PER_T }));
    }
    expect(bourseContainers(max)).toBe(9_007_199_254_741);
    expect(() => bourseContainers(0.5)).toThrow('invalid_amount');
  });
});

describe('One named depot, full cover', () => {
  it('locks the given leg at the limit and charges only a remote world the rounded-up bond', () => {
    expect([BOURSE_BOND_BP, BOURSE_HOUSE_BP, BOURSE_DEFAULT_SHARE_PCT, BOURSE_MAX_SHARE_PCT]).toEqual([1_000, 25, 50, 100]);
    for (const depot of [remote, local, title]) {
      const principal = order('q', 'sell', { depot, baseMt: 101, limitMicros: 2_000_000 });
      const bond = depot.kind === 'world';
      expect(bourseLock(principal)).toEqual({
        resource: 'ore', principalMt: 101, bondMt: bond ? 11 : 0, totalMt: bond ? 112 : 101,
      });
      expect(bourseLock({ ...principal, side: 'buy' })).toEqual({
        resource: 'water', principalMt: 202, bondMt: bond ? 21 : 0, totalMt: bond ? 223 : 202,
      });
    }
    expect(bourseBondMt(max, remote)).toBe(900_719_925_474_100);
    expect(checkBourseCover(order('s', 'sell'), { ...stock, freeMt: { ore: 2_200 } })).toBeNull();
    expect(checkBourseCover(order('s', 'sell'), stock)).toEqual({ ok: false, code: 'share_cap', missingMt: 550 });
    expect(checkBourseCover(order('s', 'sell', { baseMt: 1_102, depot: local }), stock))
      .toEqual({ ok: false, code: 'insufficient_stock', missingMt: 2 });
    const resale = order('s', 'sell', { depot: title });
    expect(checkBourseCover(resale, { availableTitleMt: 1_000 })).toBeNull();
    expect(checkBourseCover(resale, { availableTitleMt: 959 }))
      .toEqual({ ok: false, code: 'insufficient_title', missingMt: 41 });
    expect(checkBourseCover(resale, stock)).toMatchObject({ code: 'invalid_stock' });
    expect(checkBourseCover(order('s', 'sell'), { availableTitleMt: 5_000 })).toMatchObject({ code: 'invalid_stock' });
  });

  it('rejects a guest claiming the place as an owned world on either side', () => {
    const guest = order('guest', 'buy', { depot: local });
    const partner = order('trader', 'sell');
    expect(matchBourseOrder(guest, [partner], owner)).toEqual({ ok: false, code: 'invalid_depot' });
    expect(matchBourseOrder(partner, [guest], owner)).toEqual({ ok: false, code: 'invalid_depot' });
    expect(bourseExecution({ ...partner, atMs: 1 }, [guest], owner)).toMatchObject({ blocked: 'invalid_depot' });
  });

  it('leaves three days of current weighted rations, counting the bond and ambient air', () => {
    const { population } = stock;
    expect(BOURSE_VITAL_DAYS).toBe(3);
    expect(bourseVitalMinimumMt('water', population, 'cold')).toBe(2_760);
    for (const climate of ['hot', 'cold', 'poison'] as const) {
      expect(bourseVitalMinimumMt('oxygen', population, climate)).toBe(1_656);
    }
    expect(bourseVitalMinimumMt('oxygen', population, 'temperate')).toBe(0);
    for (const resource of ['ore', 'heavy_water', 'med_2', 'fuel_cells'] as const) {
      expect(bourseVitalMinimumMt(resource, population, 'hot')).toBe(0);
    }
    // 1000 adults of each people, in real meals: 3 T for the humans, 2.4 T for the Vess, nothing for a Forged.
    const group = { children: 0, actives: 1_000, seniors: 0 };
    const mixed = { children: 0, actives: 3_000, seniors: 0, others: { forged: group, vess: group } };
    expect(bourseVitalMinimumMt('food_1', mixed, 'cold')).toBe(5_400);
    expect(bourseVitalMinimumMt('water', mixed, 'cold')).toBe(3_000 + 2_400 + 900);
    expect(bourseVitalMinimumMt('oxygen', mixed, 'cold')).toBe(1_800 + 900);
    const child = { actives: 0, children: 1, seniors: 0 };
    expect(bourseVitalMinimumMt('oxygen', child, 'hot')).toBe(2);
    expect(bourseVitalMinimumMt('water', child, 'cold', 2)).toBe(1);
    expect(checkBourseCover(order('b', 'buy'), stock)).toBeNull();
    expect(checkBourseCover(order('b', 'buy'), { ...stock, freeMt: { water: 3_859 } }))
      .toEqual({ ok: false, code: 'vital_minimum', missingMt: 1 });
    const air = order('a', 'sell', { base: 'oxygen', depot: local });
    const world = { ...stock, freeMt: { oxygen: 2_600 } };
    expect(checkBourseCover(air, world)).toEqual({ ok: false, code: 'vital_minimum', missingMt: 56 });
    expect(checkBourseCover(air, { ...world, climate: 'temperate' })).toBeNull();
  });

  it('keeps three days of real meals for both peoples', () => {
    const local: BourseDepot = { kind: 'place' };
    // 1000 adult Vess need 2.4 T of real meals.
    const group = { children: 0, actives: 1_000, seniors: 0 }, nobody = { children: 0, actives: 0, seniors: 0 };
    const alone = { ...group, others: { forged: nobody, vess: group } };
    const both = { children: 0, actives: 2_000, seniors: 0, others: { forged: nobody, vess: group } };
    const sell = (base: ResourceId, baseMt: number, freeMt: Partial<Record<ResourceId, number>>, population = alone) =>
      checkBourseCover(order('v', 'sell', { base, baseMt, depot: local }), { ...stock, population, freeMt, sharePct: 100 });
    const refused = (missingMt: number) => ({ ok: false, code: 'vital_minimum', missingMt });
    expect(sell('food_3', 100, { food_3: 2_400 })).toEqual(refused(100));
    expect(sell('food_3', 100, { food_3: 2_500 })).toBeNull();
    // 3.2 T of staple rations are worth 2.4 T, and 4.8 T of preserved food too.
    expect(sell('food_3', 2_400, { food_3: 2_400, food_1: 3_200 })).toBeNull();
    expect(sell('food_3', 2_400, { food_3: 2_400, food_1: 3_100 })).toEqual(refused(75));
    expect(sell('food_1', 100, { food_1: 3_300 })).toBeNull();
    expect(sell('food_2', 200, { food_2: 5_000 })).toBeNull();
    expect(sell('food_2', 201, { food_2: 5_000 })).toEqual(refused(1));
    // Silicon feeds nobody.
    expect(sell('silicon', 400, { silicon: 400 })).toBeNull();
    // Two peoples: 3 T and 2.4 T of real meals, each on its fine food first.
    expect(sell('food_1', 100, { food_2: 3_000, food_3: 2_400, food_1: 100 }, both)).toBeNull();
    expect(sell('food_2', 100, { food_2: 3_100, food_3: 2_400 }, both)).toBeNull();
    // What the humans leave is worth half for the Vess: 1 T for the last 0.5 T.
    expect(sell('food_2', 100, { food_2: 4_100, food_3: 1_900 }, both)).toBeNull();
    expect(sell('food_2', 100, { food_2: 4_000, food_3: 1_900 }, both)).toEqual(refused(100));
    // Both lack: only staple rations are left, 5.4 T of meals from 7.2 T.
    expect(sell('food_1', 100, { food_1: 7_300 }, both)).toBeNull();
    expect(sell('food_1', 100, { food_1: 7_200 }, both)).toEqual(refused(100));
  });

  it('protects every food of the world by its value, and locks only the selected one', () => {
    // 2.76 T of real meals for these humans. The order asks 1.1 T.
    for (const [base, other, enough] of [
      ['food_1', 'food_2', 1_935], ['food_2', 'food_1', 2_214], ['food_3', 'food_1', 2_947],
    ] as const) {
      const food = order('f', 'sell', { base });
      const pantry = (n: number) => ({ ...stock, freeMt: { [base]: 2_200, [other]: n } });
      expect(bourseVitalMinimumMt(base, stock.population, 'temperate')).toBe(2_760);
      expect(checkBourseCover(food, pantry(enough))).toBeNull();
      expect(checkBourseCover(food, pantry(enough - 1))).toMatchObject({ ok: false, code: 'vital_minimum' });
      expect(checkBourseCover(food, { ...pantry(9_000), sharePct: 25 }))
        .toEqual({ ok: false, code: 'share_cap', missingMt: 550 });
    }
  });

  it('uses free plus already locked as the share denominator, with exact headroom', () => {
    expect(bourseShareRoomMt(900, 100, 50)).toBe(400);
    expect(bourseShareRoomMt(901, 100, 50)).toBe(400);
    expect(bourseShareRoomMt(901, 100, 0)).toBe(0);
    expect(bourseShareRoomMt(901, 100)).toBe(400);
    expect(bourseShareRoomMt(900, 100, 100)).toBe(900);
    expect(() => bourseShareRoomMt(max, max, 101)).toThrow('invalid_share');
    expect(bourseShareRoomMt(max, max, 50)).toBe(0);
    const world = { ...stock, lockedMt: 100, sharePct: 50, freeMt: { ore: 900 } };
    const sale = order('s', 'sell', { baseMt: 400, depot: local });
    expect(checkBourseCover(sale, world)).toBeNull();
    expect(checkBourseCover({ ...sale, depot: remote }, world))
      .toEqual({ ok: false, code: 'share_cap', missingMt: 40 });
    expect(checkBourseCover(sale, { ...world, sharePct: 0 })).toBeNull();
    expect(checkBourseCover({ ...sale, depot: remote }, { ...world, sharePct: 0 }))
      .toMatchObject({ code: 'share_cap', missingMt: 440 });
    for (const sharePct of [NaN, -1, 0.1, 101]) {
      expect(checkBourseCover(sale, { ...stock, sharePct })).toMatchObject({ code: 'invalid_share' });
    }
    expect(checkBourseCover(sale, { ...stock, lockedMt: -1 })).toMatchObject({ code: 'invalid_stock' });
    expect(checkBourseCover(sale, { ...stock, freeMt: { ore: Infinity } })).toMatchObject({ code: 'invalid_stock' });
  });
});

describe('The owner opens any part of a stock', () => {
  it('opens the whole stock at one hundred while the vital minimum still stays', () => {
    const sale = order('s', 'sell', { baseMt: 2_000 });
    const world = { ...stock, freeMt: { ore: 2_200 } };
    expect(checkBourseCover(sale, { ...world, sharePct: 100 })).toBeNull();
    expect(checkBourseCover(sale, world)).toEqual({ ok: false, code: 'share_cap', missingMt: 1_100 });
    expect(checkBourseCover(sale, { ...world, sharePct: 99 }))
      .toEqual({ ok: false, code: 'share_cap', missingMt: 22 });
    const water = order('w', 'buy', { baseMt: 1_000 });
    expect(checkBourseCover(water, { ...stock, sharePct: 100, freeMt: { water: 3_859 } }))
      .toEqual({ ok: false, code: 'vital_minimum', missingMt: 1 });
  });
});

describe('Executable priority, payment and depth', () => {
  const bid = order('buyer', 'buy', { placedAtMs: 100, baseMt: 350, limitMicros: 3_000_000 });
  const asks = [
    order('z', 'sell', { baseMt: 100, limitMicros: 2_000_000, placedAtMs: 5 }),
    order('cheap', 'sell', { baseMt: 100, limitMicros: 1_000_000, placedAtMs: 9 }),
    order('high', 'sell', { baseMt: 100, limitMicros: 3_000_001 }),
    order('a', 'sell', { baseMt: 100, limitMicros: 2_000_000, placedAtMs: 5 }),
    order('old', 'sell', { baseMt: 100, limitMicros: 2_000_000, placedAtMs: 2 }),
  ];
  const previous: BourseLast = { ...market, priceMicros: 8_000_000, atMs: 80 };

  it('takes the cheapest ask, then oldest, then ID at each resting price without mutating the inputs', () => {
    const snapshot = JSON.stringify([bid, asks]);
    const result = match(bid, asks);
    expect(result).toEqual(match(bid, [...asks].reverse()));
    expect(JSON.stringify([bid, asks])).toBe(snapshot);
    expect(result.fills.map((f) => [f.restingOrderId, f.baseMt, f.priceMicros, f.quoteMt])).toEqual([
      ['cheap', 100, 1_000_000, 100], ['old', 100, 2_000_000, 200],
      ['a', 100, 2_000_000, 200], ['z', 50, 2_000_000, 100],
    ]);
    expect(result.last).toEqual({ ...market, priceMicros: 2_000_000, atMs: 100 });
    expect(result.makers.at(-1)?.remaining?.baseMt).toBe(50);
    expect(result.incoming).toEqual({
      orderId: 'buyer', remaining: null, cancelledMt: 0,
      released: { resource: 'water', principalMt: 450, bondMt: 45, totalMt: 495 },
    });
    const tail = result.makers.at(-1)!.remaining!;
    expect(match(order('later', 'buy', { limitMicros: 2_000_000, placedAtMs: 110 }), [tail])
      .fills[0]?.baseMt).toBe(50);
  });

  it('takes the highest bids first, including equality, and stops before a worse price', () => {
    const incoming = order('seller', 'sell', { limitMicros: 2_000_000, placedAtMs: 10 });
    const bids = [1_999_999, 2_000_000, 2_500_000].map((limitMicros, i) =>
      order(String(i), 'buy', { baseMt: 200, limitMicros }));
    const result = match(incoming, bids);
    expect(result.fills.map((f) => [f.restingOrderId, f.quoteMt])).toEqual([['2', 500], ['1', 400]]);
    expect(result.last?.priceMicros).toBe(2_000_000);
    expect(result.incoming.remaining).toEqual({ ...incoming, baseMt: 600 });
    expect(result.incoming.released.totalMt).toBe(0);
    expect(result.makers.every((change) => !change.remaining)).toBe(true);
  });

  it('rejects a reached self-cross atomically and names the conflicting order', () => {
    const own = order('own', 'sell', { playerId: 'buyer', limitMicros: 1_500_000 });
    expect(matchBourseOrder(bid, [...asks, own], owner, previous))
      .toEqual({ ok: false, code: 'self_match', conflictingOrderId: 'own' });
    expect(match({ ...bid, baseMt: 100 }, [...asks, own]).fills.map((f) => f.restingOrderId)).toEqual(['cheap']);
    expect(match(bid, [{ ...own, limitMicros: 4_000_000 }]).fills).toEqual([]);
    expect(bourseExecution({ ...bid, atMs: 100 }, [own], owner)).toEqual({
      baseMt: 0, quoteMt: 0, averageMicros: null, feeResource: 'ore', feeMt: 0, feeBp: 25, blocked: 'self_match',
    });
  });

  it('never crosses a different book, a stale, future, same-side or immediate order', () => {
    const now = 3 * day;
    const incoming = { ...bid, placedAtMs: now };
    const other = order('resting', 'sell', { duration: 72, placedAtMs: 0 });
    const ignored = [
      other, { ...other, id: 'later', placedAtMs: now + 1 },
      order('elsewhere', 'sell', { placeId: 'Rysh', placedAtMs: now }),
      order('term', 'sell', { maturityMs: 10 * day, placedAtMs: now }),
      order('other', 'sell', { base: 'gold', placedAtMs: now }),
      order('buy', 'buy', { placedAtMs: now }),
      order('instant', 'sell', { duration: 'immediate', placedAtMs: now }),
    ];
    expect(matchBourseOrder(incoming, ignored, owner, previous)).toMatchObject({
      ok: true, fills: [], makers: [], last: previous, incoming: { remaining: incoming, cancelledMt: 0 },
    });
    expect(match({ ...incoming, placedAtMs: now - 1 }, [other]).fills).toHaveLength(1);
    expect(match(incoming, []).last).toBeNull();
    expect(() => match(bid, [other, other])).toThrow('duplicate_order');
  });

  it('cancels the immediate remainder and releases both the unspent limit and its bond', () => {
    const immediate = { ...bid, duration: 'immediate' as const };
    const partial = match(immediate, [asks[1]!]);
    expect(partial.incoming).toMatchObject({
      remaining: null, cancelledMt: 250, released: { principalMt: 950, bondMt: 95 },
    });
    const none = match(immediate, []);
    expect(none.incoming).toEqual({
      orderId: bid.id, remaining: null, cancelledMt: 350, released: bourseLock(bid),
    });
    expect(none.last).toBeNull();
    const resting = match(bid, [asks[1]!]);
    expect(resting.incoming.remaining?.baseMt).toBe(250);
    expect(resting.incoming.released).toMatchObject({ principalMt: 200, bondMt: 20 });
  });

  it('skips zero-quote fragments and can take a later nonzero fill without touching the skipped maker', () => {
    const tiny = { ...bid, baseMt: 101, limitMicros: 1_000_000 };
    const first = order('first', 'sell', { baseMt: 100, limitMicros: 5_000 });
    const dust = order('dust', 'sell', { baseMt: 100, limitMicros: 6_000 });
    const later = order('later', 'sell', { baseMt: 100, limitMicros: 500_000 });
    const noFill = match(tiny, [dust, first]);
    expect(noFill.fills.map((f) => f.quoteMt)).toEqual([1]);
    expect(noFill.incoming.remaining?.baseMt).toBe(1);
    expect(noFill.last?.priceMicros).toBe(5_000);
    const continued = match(tiny, [later, first, dust]);
    expect(continued.fills.map((f) => [f.restingOrderId, f.baseMt, f.quoteMt]))
      .toEqual([['first', 100, 1], ['later', 1, 1]]);
    expect(continued.makers.map((m) => m.orderId)).toEqual(['first', 'later']);
    const tail = match(order('take', 'buy', { baseMt: 100 }), [{ ...first, baseMt: 101 }]);
    expect(tail.makers[0]).toMatchObject({ cancelledMt: 1, remaining: null, released: { principalMt: 1 } });
  });

  it('never spends a reserved bond when individual half-up fills exceed the whole bid budget', () => {
    const limited = order('t', 'buy', { baseMt: 200, limitMicros: 1_005_000 });
    const halves = ['a', 'b'].map((id) => order(id, 'sell', { baseMt: 100, limitMicros: 1_005_000 }));
    expect(bourseLock(limited)).toMatchObject({ principalMt: 201, bondMt: 21 });
    const result = match(limited, halves);
    expect(result.fills.map((f) => [f.baseMt, f.quoteMt])).toEqual([[100, 101], [99, 99]]);
    expect(result.fills.reduce((sum, f) => sum + f.buyer.bondMt, 0)).toBe(20);
    expect(result.incoming).toMatchObject({
      remaining: null, cancelledMt: 1, released: { principalMt: 1, bondMt: 1, totalMt: 2 },
    });
    const preview = bourseExecution({ ...limited, atMs: 1 }, halves, owner);
    expect(preview).toMatchObject({ baseMt: 199, quoteMt: 200, averageMicros: 1_005_025 });
    const makerBid = match(halves[0]!, [limited]);
    expect(makerBid.makers[0]).toMatchObject({ remaining: { baseMt: 99 }, cancelledMt: 1 });
    expect(bourseLock(makerBid.makers[0]!.remaining!).principalMt).toBe(99);
    expect(makerBid.makers[0]?.released.principalMt).toBe(1);
  });

  it('displays anonymous level quantities and ages only the last execution in this market', () => {
    const book = bourseBook(market, [...asks, bid, order('low', 'buy')], previous, 110);
    expect(book).toEqual({
      bids: [{ priceMicros: 3_000_000, baseMt: 350 }, { priceMicros: 1_000_000, baseMt: 1_000 }],
      asks: [
        { priceMicros: 1_000_000, baseMt: 100 }, { priceMicros: 2_000_000, baseMt: 300 },
        { priceMicros: 3_000_001, baseMt: 100 },
      ],
      last: { priceMicros: 8_000_000, ageMs: 30 },
    });
    expect(bourseBook(market, asks, previous, 0)).toEqual({ bids: [], asks: [], last: null });
    expect(bourseBook(market, asks, { ...previous, placeId: 'other' }, day + 100))
      .toEqual({ bids: [], asks: [], last: null });
  });

  it('charges each gross receipt separately, never the trading owner', () => {
    expect([0, 399, 400, 799, 800, max].map((n) => bourseHouseFeeMt(n, 'guest', owner)))
      .toEqual([0, 1, 1, 2, 2, 22_517_998_136_853]);
    expect(bourseHouseFeeMt(10_000, owner, owner)).toBe(0);
    expect(() => bourseHouseFeeMt(0.5, 'guest', owner)).toThrow('invalid_amount');
    const purchase = order('buyer', 'buy', { limitMicros: 2_000_000 });
    const sale = order('seller', 'sell', { limitMicros: 2_000_000 });
    expect(match(purchase, [sale]).fills[0]).toMatchObject({ baseFeeMt: 3, quoteFeeMt: 5 });
    expect(match({ ...purchase, playerId: owner }, [sale]).fills[0]).toMatchObject({ baseFeeMt: 0, quoteFeeMt: 5 });
    expect(match(purchase, [{ ...sale, playerId: owner }]).fills[0]).toMatchObject({ baseFeeMt: 3, quoteFeeMt: 0 });
    const small = ['x', 'y'].map((id) => order(id, 'sell', { baseMt: 250 }));
    expect(bourseExecution({ ...purchase, atMs: 2 }, small, owner)).toMatchObject({ baseMt: 500, feeMt: 2 });
  });
});

describe('Positions, title resale and vault settlement', () => {
  it('At Ornev, buy 10 T of ore for 20 T of water, then resell 7 T of that ore for 17.5 T of water. Without the house fee: 3 T of ore to withdraw and 2.5 T of water to deliver.', () => {
    const buy = order('buy', 'buy', { playerId: 'trader', baseMt: 10_000, limitMicros: 2_000_000 });
    const mine = order('mine', 'sell', { playerId: owner, baseMt: 10_000, limitMicros: 2_000_000, depot: local });
    const first = match(buy, [mine], 0);
    expect(first.fills[0]).toMatchObject({ baseMt: 10_000, quoteMt: 20_000, baseFeeMt: 0, quoteFeeMt: 0 });
    const bought = post(first.fills[0]!, 'purchase');
    expect(bought.base.ledger.vaultMt).toBe(10_000);
    expect(boursePosition(bought.base.ledger, 'trader')).toBe(10_000);
    expect(boursePosition(bought.quote.ledger, 'trader')).toBe(-20_000);
    const resale = order('resell', 'sell', {
      playerId: 'trader', baseMt: 7_000, limitMicros: 2_500_000, placedAtMs: 2, depot: title,
    });
    const other = order('other', 'buy', { baseMt: 7_000, limitMicros: 2_500_000 });
    const second = match(resale, [other], 0);
    expect(second.fills[0]).toMatchObject({ baseMt: 7_000, quoteMt: 17_500, baseFeeMt: 0, quoteFeeMt: 0 });
    const sold = settleOne(second.fills[0]!, 'resale', bought.base.ledger, bought.quote.ledger);
    expect(boursePosition(sold.base.ledger, 'trader')).toBe(3_000);
    expect(boursePosition(sold.quote.ledger, 'trader')).toBe(-2_500);
    expect(sold.quote.ledger.liens.find((l) => l.playerId === 'trader'))
      .toMatchObject({ amountMt: 2_500, bondMt: 250 });
    expect(sold.quote.released).toEqual([{
      lienId: 'purchase/lien', playerId: 'trader', depotId: 'Mine', principalMt: 17_500, bondMt: 1_750,
    }]);
    expect(sold.base.ledger.vaultMt).toBe(10_000);
    expect(sold.quote.ledger.vaultMt).toBe(0);
    const pickup = withdrawBourse(sold.base.ledger, 'trader', 10_000);
    expect(pickup.withdrawnMt).toBe(3_000);
    expect(pickup.ledger.vaultMt).toBe(7_000);
    expect(boursePosition(pickup.ledger, 'other')).toBe(7_000);
  });

  it('keeps two places and two maturities separate even for the same player and resource', () => {
    const buy = order('guest', 'buy');
    const sell = order('seller', 'sell');
    const first = match(buy, [sell], 0).fills[0]!;
    const ornev = post(first);
    for (const key of [{ ...market, placeId: 'Rysh' }, { ...market, maturityMs: 28 * day }]) {
      const other = match({ ...sell, ...key, playerId: 'guest' }, [{ ...buy, ...key, playerId: 'second' }], 0);
      const fill = other.fills[0]!;
      const otherPlace = post(fill);
      expect(boursePosition(ornev.base.ledger, 'guest')).toBe(1_000);
      expect(boursePosition(otherPlace.base.ledger, 'guest')).toBe(-1_000);
      expect(ornev.quote.ledger.liens).toHaveLength(1);
      expect(otherPlace.base.ledger.liens).toHaveLength(1);
      expect(() => settleOne(fill, 'wrong', ornev.base.ledger, otherPlace.quote.ledger)).toThrow('wrong_ledger');
      expect(() => settleOne(first, 'wrong', ornev.base.ledger, otherPlace.quote.ledger)).toThrow('wrong_ledger');
    }
    expect(() => settleOne(first, 'wrong', ornev.quote.ledger, ornev.base.ledger)).toThrow('wrong_ledger');
  });

  it('nets either sign, releases only matched collateral and carries indivisible residue to the end', () => {
    expect(netBoursePosition(-11, 5, 2)).toEqual({
      positionMt: -6, lockMt: 6, bondMt: 2, releasedMt: 5, releasedBondMt: 0,
    });
    expect(netBoursePosition(-6, 9, 2)).toEqual({
      positionMt: 3, lockMt: 0, bondMt: 0, releasedMt: 6, releasedBondMt: 2,
    });
    expect(netBoursePosition(600, -1_000, 100)).toEqual({
      positionMt: -400, lockMt: 400, bondMt: 40, releasedMt: 600, releasedBondMt: 60,
    });
    expect(netBoursePosition(-50, -10, 6)).toMatchObject({ lockMt: 60, releasedMt: 0, bondMt: 6 });
    expect(netBoursePosition(50, 10, 0)).toMatchObject({ positionMt: 60, releasedMt: 0, lockMt: 0 });
    expect(netBoursePosition(-max, max - 1, 900_719_925_474_100)).toMatchObject({ lockMt: 1, bondMt: 1 });
    expect(() => netBoursePosition(-1, 1, 2)).toThrow('invalid_bond');
    expect(() => netBoursePosition(max, 1, 0)).toThrow('overflow');
  });

  it('credits both house fees as titles and nets a home trader’s fee income against their delivery', () => {
    const purchase = order('buyer', 'buy');
    const sale = order('seller', 'sell');
    const both = post(match(purchase, [sale]).fills[0]!);
    for (const { ledger } of [both.base, both.quote]) {
      expect(boursePosition(ledger, owner)).toBe(3);
      expect(ledger.titles.map((t) => t.amountMt)).toEqual([997, 3]);
      expect(ledger.vaultMt).toBe(0);
      expect(ledger.liens[0]).toMatchObject({ amountMt: 1_000, bondMt: 100, dueAtMs: 1 + 10 * day });
    }
    const home = post(match(purchase, [{ ...sale, playerId: owner }]).fills[0]!);
    expect(boursePosition(home.base.ledger, owner)).toBe(-997);
    expect(boursePosition(home.quote.ledger, owner)).toBe(1_000);
    expect(home.base.released[0]).toMatchObject({ playerId: owner, principalMt: 3, bondMt: 0 });
    const soldHere = post(match(purchase, [{ ...sale, playerId: owner, depot: local }]).fills[0]!);
    const boughtHere = post(match({ ...purchase, playerId: owner, depot: local }, [sale]).fills[0]!);
    expect(soldHere.base.ledger).toMatchObject({ vaultMt: 1_000, liens: [] });
    expect(boughtHere.quote.ledger).toMatchObject({ vaultMt: 1_000, liens: [] });
    const fill = match(purchase, [sale]).fills[0]!;
    expect(() => post({ ...fill, buyer: { ...fill.buyer, bondMt: 0 } })).toThrow('invalid_fill');
    expect(() => post({ ...fill, baseFeeMt: 0 })).toThrow('invalid_fill');
  });

  it('nets the earliest trips first across depots and releases a newly covered debit against a title', () => {
    const active: BourseLedger = {
      ...empty('ore'), titles: [held('creditor', 1_400, 0)],
      liens: [
        { ...owed('second', 900, 90, 15), depotId: 'Outpost' }, owed('first', 500, 50, 10),
      ],
    };
    const fill = match(order('shipper', 'buy'), [order('creditor', 'sell')], 0).fills[0]!;
    const next = settleOne(fill, 'offset', active, empty('water'));
    expect(next.base.released.map((r) => [r.depotId, r.principalMt, r.bondMt]))
      .toEqual([['Mine', 1_000, 100], ['Mine', 500, 50], ['Outpost', 500, 50]]);
    expect(next.base.ledger.liens).toEqual([{ ...owed('second', 400, 40, 15), depotId: 'Outpost' }]);
    expect(boursePosition(next.base.ledger, 'creditor')).toBe(400);
    expect(boursePosition(next.base.ledger, 'shipper')).toBe(-400);
    expect(active.liens[0]?.amountMt).toBe(900);
  });

  it('resells an in-transit title without duplicating the vault or granting an uncovered sale', () => {
    const prior = post(match(order('a', 'buy'), [order('b', 'sell')], 0).fills[0]!);
    const resale = match(order('resale', 'sell', { playerId: 'a', depot: title }), [order('c', 'buy')], 0);
    const fill = resale.fills[0]!;
    expect(() => post(fill)).toThrow('insufficient_title');
    const moved = settleOne(fill, 'move', prior.base.ledger, prior.quote.ledger);
    expect(moved.base.ledger.vaultMt).toBe(0);
    expect(boursePosition(moved.base.ledger, 'a')).toBe(0);
    expect(boursePosition(moved.base.ledger, 'c')).toBe(1_000);
    expect(moved.base.ledger.liens).toEqual(prior.base.ledger.liens);
    expect(withdrawBourse(moved.base.ledger, 'c', 1_000).withdrawnMt).toBe(0);
    expect(() => settleOne({ ...fill, quoteMt: 0 }, 'zero', prior.base.ledger, prior.quote.ledger))
      .toThrow('invalid_fill');
  });

  it('can pay the entire one milli-tonne quote to the house without an empty receipt', () => {
    const tiny = { baseMt: 100, limitMicros: 10_000 };
    const fill = match(order('buyer', 'buy', tiny), [order('seller', 'sell', tiny)]).fills[0]!;
    expect(fill).toMatchObject({ baseMt: 100, quoteMt: 1, baseFeeMt: 1, quoteFeeMt: 1 });
    const result = post(fill);
    expect(result.quote.ledger.titles).toMatchObject([{ playerId: owner, amountMt: 1 }]);
    expect(boursePosition(result.quote.ledger, 'seller')).toBe(0);
    expect(boursePosition(result.quote.ledger, 'buyer')).toBe(-1);
    expect(boursePosition(result.base.ledger, 'buyer')).toBe(99);
    expect(boursePosition(result.base.ledger, owner)).toBe(1);
    expect(boursePosition(result.base.ledger, 'seller')).toBe(-100);
  });

  it('protects a later title payment from an earlier world debit within the same match', () => {
    const worldBid = order('higher', 'buy', { playerId: 'Red', baseMt: 100, limitMicros: 1_500_000 });
    const titleBid = order('lower', 'buy', { playerId: 'Red', baseMt: 100, depot: title });
    const sale = order('seller', 'sell', { baseMt: 200 });
    const { fills } = match(sale, [worldBid, titleBid]);
    expect(fills.map((f) => f.quoteMt)).toEqual([150, 100]);
    const trades = fills.map((fill) => ({ fill, tradeId: fill.restingOrderId }));
    const water = { ...empty('water'), vaultMt: 120, titles: [held('Red', 120, 0)] };
    const result = settleBourseFills(trades, empty('ore'), water);
    expect(result.quote.released).toEqual([
      { playerId: 'Red', depotId: 'Mine', lienId: 'higher/lien', principalMt: 20, bondMt: 2 },
    ]);
    expect(result.quote.ledger.liens).toMatchObject([{ playerId: 'Red', amountMt: 130, bondMt: 13 }]);
    expect(boursePosition(result.quote.ledger, 'seller')).toBe(248);
    expect(boursePosition(result.quote.ledger, owner)).toBe(2);
    expect(result.quote.ledger.vaultMt).toBe(120);
    expect(boursePosition(result.base.ledger, 'Red')).toBe(198);
    expect(boursePosition(result.base.ledger, owner)).toBe(2);
    expect(water.titles[0]?.amountMt).toBe(120);
    expect(() => settleBourseFills(trades, empty('ore'), empty('water'))).toThrow('insufficient_title');
    expect(() => settleBourseFills([trades[0]!, trades[0]!], empty('ore'), water)).toThrow('invalid_batch');
  });

  it('settles a large match without changing its inputs or combining rounding across trades', () => {
    const makers = Array.from({ length: 1_000 }, (_, i) =>
      Object.freeze(order('maker-' + i, 'sell', { baseMt: 999 })));
    const buyer = order('buyer', 'buy', { baseMt: 999_000 });
    const result = match(buyer, Object.freeze(makers));
    const base = Object.freeze(empty('ore')), quote = Object.freeze(empty('water'));
    const trades = result.fills.map((fill) => ({ tradeId: fill.restingOrderId, fill: Object.freeze(fill) }));
    const settled = settleBourseFills(Object.freeze(trades), base, quote);
    expect(result.fills).toHaveLength(1_000);
    expect(boursePosition(settled.base.ledger, 'buyer')).toBe(996_000);
    expect(boursePosition(settled.base.ledger, owner)).toBe(3_000);
    expect(boursePosition(settled.quote.ledger, owner)).toBe(3_000);
    expect(boursePosition(settled.quote.ledger, 'buyer')).toBe(-999_000);
    expect(settled.quote.ledger.liens.reduce((sum, l) => sum + l.bondMt, 0)).toBe(99_900);
    expect(base.titles).toEqual([]);
    expect(quote.liens).toEqual([]);
  });

  it('delivers in parts, returns the bond to its depot and allows first-served withdrawal up to unpledged title', () => {
    const state: BourseLedger = {
      ...empty('ore'), titles: [held('A', 600, 0), held('B', 400, 1)], liens: [owed('load', 1_000, 100)],
    };
    const part = deliverBourse(state, 'load', 333);
    expect(part.released).toEqual([
      { lienId: 'load', playerId: 'shipper', depotId: 'Mine', principalMt: 0, bondMt: 33 },
    ]);
    expect(part.ledger).toMatchObject({ vaultMt: 333, liens: [{ amountMt: 667, bondMt: 67 }] });
    const first = withdrawBourse(part.ledger, 'B', 500, 100);
    expect(first.withdrawnMt).toBe(300);
    const second = withdrawBourse(first.ledger, 'A', 600);
    expect(second.withdrawnMt).toBe(33);
    expect(second.ledger.vaultMt).toBe(0);
    const rest = deliverBourse(second.ledger, 'load', 667);
    expect(rest.released[0]?.bondMt).toBe(67);
    expect(rest.ledger).toMatchObject({ vaultMt: 667, liens: [] });
    expect(withdrawBourse(rest.ledger, 'A', 10).withdrawnMt).toBe(10);
    expect(() => deliverBourse(rest.ledger, 'load', 1)).toThrow('unknown_lien');
    expect(() => deliverBourse(state, 'load', 1_001)).toThrow('invalid_amount');
    expect(() => deliverBourse(state, 'load', 0)).toThrow('invalid_amount');
    expect(() => withdrawBourse({ ...state, vaultMt: 1 }, 'A', 1)).toThrow('unbalanced_vault');
  });
});

describe('Delivery deadlines and convoy loss', () => {
  const state: BourseLedger = {
    ...empty('ore'), vaultMt: 200,
    titles: [held('later', 200, 3), held('middle', 600, 2), held('first', 400, 1)],
    liens: [owed('load', 1_000, 100)],
  };

  it('pays oldest title first at the depot, keeps the vault and never repeats a claim', () => {
    expect([BOURSE_DELIVERY_DAYS, BOURSE_LOAD_HOURS, BOURSE_LATE_DAYS, BOURSE_CARRIER_GUARANTEES_CARGO])
      .toEqual([10, 24, 7, false]);
    expect(closeBourseDeadlines(state, 99).claims).toEqual([]);
    const due = closeBourseDeadlines(state, 100);
    expect(due.claims).toEqual([
      { lienId: 'load', titleId: 'first', playerId: 'first', depotId: 'Mine', resource: 'ore',
        principalMt: 400, bondMt: 40, totalMt: 440 },
      { lienId: 'load', titleId: 'middle', playerId: 'middle', depotId: 'Mine', resource: 'ore',
        principalMt: 600, bondMt: 60, totalMt: 660 },
    ]);
    expect(due.ledger).toMatchObject({ vaultMt: 200, titles: [held('later', 200, 3)], liens: [] });
    expect(closeBourseDeadlines(due.ledger, 101)).toEqual({ ledger: due.ledger, claims: [] });
    expect(state.liens[0]?.amountMt).toBe(1_000);
    expect(state.titles[0]?.id).toBe('later');
  });

  it('breaks equal-time ties by ID, closes only due amounts and distributes every bond mT', () => {
    const tiny: BourseLedger = {
      ...empty('water'), titles: [held('c', 13, 1), held('b', 5, 1), held('a', 3, 1)],
      liens: [owed('future', 5, 1, 200), owed('z', 5, 1), owed('a-load', 11, 2)],
    };
    const close = closeBourseDeadlines(tiny, 150);
    expect(close.claims.map((c) => [c.lienId, c.titleId, c.principalMt, c.bondMt])).toEqual([
      ['a-load', 'a', 3, 0], ['a-load', 'b', 5, 1], ['a-load', 'c', 3, 1], ['z', 'c', 5, 1],
    ]);
    expect(close.ledger.liens).toEqual([owed('future', 5, 1, 200)]);
    expect(close.ledger.titles).toEqual([held('c', 5, 1)]);
    const final = closeBourseDeadlines(close.ledger, 200);
    expect(final.claims[0]?.totalMt).toBe(6);
    expect(final.ledger).toEqual(empty('water'));
  });

  it('burns the parcel, uses its bond then free stock, writes off newest first and returns the reward', () => {
    const reward = { resource: 'gold', amountMt: 111 } as const;
    const loss = allocateBourseLoss(state, 'load', 150, reward);
    expect(loss).toMatchObject({
      burnedMt: 1_000, fromBondMt: 100, fromStockMt: 150, freeMt: 0, writeOffMt: 750, returnedReward: reward,
    });
    expect(loss.writeOffs).toEqual([held('later', 200, 3), held('middle', 550, 2)]);
    expect(loss.ledger).toMatchObject({ vaultMt: 200, liens: [owed('load', 250, 0)] });
    expect(boursePosition(loss.ledger, 'first')).toBe(400);
    expect(boursePosition(loss.ledger, 'middle')).toBe(50);
    expect(boursePosition(loss.ledger, 'later')).toBe(0);
    expect(boursePosition(loss.ledger, 'shipper')).toBe(-250);
    expect(closeBourseDeadlines(loss.ledger, 100).claims[0]).toMatchObject({ principalMt: 250, bondMt: 0 });
    const recovered = deliverBourse(loss.ledger, 'load', 250);
    expect(recovered.ledger.vaultMt).toBe(450);
    expect(recovered.released[0]?.bondMt).toBe(0);
    expect(() => allocateBourseLoss(state, 'load', -1)).toThrow('invalid_amount');
  });

  it('replaces a fully recoverable loss without touching titles or charging the carrier', () => {
    const covered = allocateBourseLoss(state, 'load', 1_500);
    expect(covered).toMatchObject({
      burnedMt: 1_000, fromBondMt: 100, fromStockMt: 900, freeMt: 600, writeOffMt: 0,
      writeOffs: [], returnedReward: null,
    });
    expect(covered.ledger.liens).toEqual([owed('load', 1_000, 0)]);
    expect(covered.ledger.titles).toEqual(state.titles);
    const again = allocateBourseLoss(covered.ledger, 'load', 0);
    expect(again.writeOffMt).toBe(1_000);
    expect(again.ledger.liens).toEqual([]);
    expect(again.ledger.titles).toEqual([held('first', 200, 1)]);
  });

  it('isolates a partial load and reverses the title tie-break for an uncovered loss', () => {
    const equalAge = { ...state, titles: [held('a', 600, 1), held('z', 600, 1)] };
    const split = splitBourseLien(equalAge, 'load', 'parcel', 333);
    expect(split.liens).toEqual([owed('load', 667, 67), owed('parcel', 333, 33)]);
    const lost = allocateBourseLoss(split, 'parcel', 0);
    expect(lost.writeOffs).toEqual([held('z', 300, 1)]);
    expect(lost.ledger.liens).toEqual([owed('load', 667, 67), owed('parcel', 33, 0)]);
    expect(() => splitBourseLien(state, 'load', 'duplicate', 1_000)).toThrow('invalid_amount');
    expect(() => splitBourseLien(state, 'load', 'load', 10)).toThrow('invalid_lot');
  });

  it('reserves titles across pairs and cancels any unsupported order after a loss', () => {
    const first = order('a', 'sell', { playerId: 'middle', depot: title, baseMt: 100 });
    const another = order('b', 'buy', {
      base: 'gold', quote: 'ore', playerId: 'middle', depot: title, baseMt: 200, limitMicros: 2_000_000,
    });
    const orders = [
      another, first, { ...first, id: 'foreign', placeId: 'Rysh' },
      { ...first, id: 'term', maturityMs: 200 }, { ...first, id: 'stale', duration: 'immediate' as const },
      { ...first, id: 'other', playerId: 'first' }, { ...first, id: 'stock', depot: remote },
    ];
    const cover = bourseTitleCover(state, 'middle', orders, 10);
    expect(cover).toEqual({ reservedMt: 500, availableTitleMt: 100, cancelOrderIds: [] });
    expect(checkBourseCover({ ...first, id: 'new', baseMt: 101 }, cover))
      .toEqual({ ok: false, code: 'insufficient_title', missingMt: 1 });
    expect(withdrawBourse(state, 'middle', 500, cover.reservedMt).withdrawnMt).toBe(100);
    const loss = allocateBourseLoss(state, 'load', 250);
    expect(bourseTitleCover(loss.ledger, 'middle', orders, 10))
      .toEqual({ reservedMt: 100, availableTitleMt: 50, cancelOrderIds: ['b'] });
    expect(bourseTitleCover(state, 'middle', orders, day + 1))
      .toEqual({ reservedMt: 0, availableTitleMt: 600, cancelOrderIds: [] });
    expect(bourseTitleCover(closeBourseDeadlines(state, 100).ledger, 'middle', orders, 100))
      .toEqual({ reservedMt: 0, availableTitleMt: 0, cancelOrderIds: ['a', 'b'] });
  });
});

describe('Price and route comparison', () => {
  const request: BourseRequest = {
    base: 'ore', quote: 'water', maturityMs: null, playerId: 'pilot', side: 'buy', baseMt: 2_500, atMs: 200,
  };
  function place(placeId: string, price: number, distance: number): BoursePlace {
    return {
      placeId, ownerId: owner, open: true, visited: true,
      orders: [
        order('high', 'sell', { placeId, limitMicros: price + 1_000_000 }),
        order('low', 'sell', { placeId, limitMicros: price }),
        order('bid', 'buy', { placeId, limitMicros: price - 5_000 }),
      ],
      last: { ...market, placeId, atMs: 80, priceMicros: 900_000 },
      trip: {
        distanceMilliPc: distance, durationMilliDays: 2_250, fuel: { resource: 'fuel_cold', amountMt: 3_900 },
        tolls: [{ resource: 'water', amountMt: 222 }, { resource: 'gold', amountMt: 333 }],
      },
    };
  }

  it('uses the executable part, per-fill fees, price limits and a null average for empty depth', () => {
    const far = place('Ornev', 1_000_000, 42_500);
    const full = bourseExecution({ ...request, placeId: far.placeId }, far.orders, owner);
    expect(full).toEqual({
      baseMt: 2_000, quoteMt: 3_000, averageMicros: 1_500_000, feeResource: 'ore', feeMt: 6, feeBp: 25, blocked: null,
    });
    const partial = bourseExecution({ ...request, placeId: far.placeId, baseMt: 1_500 }, far.orders, owner);
    expect(partial).toMatchObject({ baseMt: 1_500, quoteMt: 2_000, averageMicros: 1_333_333, feeMt: 5 });
    expect(bourseExecution({ ...request, placeId: far.placeId, limitMicros: 1_500_000 }, far.orders, owner))
      .toMatchObject({ baseMt: 1_000, averageMicros: 1_000_000, feeMt: 3 });
    expect(bourseExecution({ ...request, placeId: far.placeId }, [], owner))
      .toMatchObject({ baseMt: 0, averageMicros: null, feeMt: 0, blocked: null });
    expect(bourseExecution({ ...request, placeId: far.placeId, side: 'sell' }, far.orders, owner))
      .toMatchObject({ baseMt: 1_000, quoteMt: 995, averageMicros: 995_000, feeResource: 'water', feeMt: 3 });
  });

  it('lists visited or owned open places, preserves separate travel costs and omits private book data', () => {
    const far = place('Ornev', 1_000_000, 42_500);
    const near = place('Rysh', 2_000_000, 3_250);
    const home = { ...place('Home', 3_000_000, 0), ownerId: 'pilot', visited: false };
    const places = [
      near, { ...place('Suspended', 1_000_000, 4), open: false },
      { ...place('Hidden', 200_000, 3), visited: false },
      { ...place('Empty', 200_000, 3), orders: [], trip: null, last: null }, home, far,
    ];
    const byPrice = compareBoursePlaces(request, places);
    expect(byPrice.map((r) => r.placeId)).toEqual(['Ornev', 'Rysh', 'Home', 'Empty']);
    expect(byPrice[0]).toEqual({
      placeId: 'Ornev', baseMt: 2_000, quoteMt: 3_000, averageMicros: 1_500_000,
      feeResource: 'ore', feeMt: 6, feeBp: 25, blocked: null, last: { priceMicros: 900_000, ageMs: 120 }, trip: far.trip,
    });
    expect(byPrice[2]).toMatchObject({ feeMt: 0, feeBp: 0 });
    expect(byPrice[3]).toMatchObject({ averageMicros: null, last: null, trip: null });
    expect(compareBoursePlaces(request, places, 'distance').map((r) => r.placeId))
      .toEqual(['Home', 'Rysh', 'Ornev', 'Empty']);
    expect(compareBoursePlaces({ ...request, side: 'sell' }, places).map((r) => r.placeId))
      .toEqual(['Home', 'Rysh', 'Ornev', 'Empty']);
    expect(JSON.stringify(byPrice)).not.toMatch(/playerId|ownerId|restingOrderId|Hidden|Suspended/);
  });

  it('sorts exact executable ratios before rounding and breaks true ties by place ID', () => {
    const big = 2_000_001;
    const even = (placeId: string) => ({
      ...place(placeId, 1_000_000, 1), orders: [order('single', 'sell', { placeId, baseMt: big })],
    });
    const higher = {
      ...even('A'), orders: [
        order('bulk', 'sell', { placeId: 'A', baseMt: big - 100 }),
        order('tail', 'sell', { placeId: 'A', baseMt: 100, limitMicros: 1_010_000 }),
      ],
    };
    const rows = compareBoursePlaces({ ...request, baseMt: big }, [higher, even('Z'), even('B')]);
    expect(rows.map((r) => r.averageMicros)).toEqual([1_000_000, 1_000_000, 1_000_000]);
    expect(rows.map((r) => [r.placeId, r.quoteMt])).toEqual([['B', big], ['Z', big], ['A', big + 1]]);
  });
});

describe('Seeded conservation', () => {
  const seeds = ['O3.2a-Ornev', 'O3.2a-Ornev-3', 'O3.2a-Ornev-18'];
  it.each(seeds)('%s reconciles all balances after each of 10,000 operations', (seed) => {
    const rng = new SeededStream(seed, 'spot-and-maturities');
    const pick = <T>(list: readonly T[]): T => list[rng.int(0, list.length - 1)]!;
    const resources = ['ore', 'water'] as const;
    const players = ['Red', 'Blue', 'Green', 'North', 'South'];
    const books = ['Ornev', 'Rysh'].flatMap((placeId, index) => [null, 1_000 * day].map((maturityMs) => {
      const key = { ...market, placeId, maturityMs };
      return {
        key, ownerId: index ? 'South' : 'North', orders: [] as BourseOrder[],
        ore: empty('ore', key), water: empty('water', key),
      };
    }));
    const total = { ore: 0, water: 0 }, claimed = { ore: 0, water: 0 }, burned = { ore: 0, water: 0 };
    const consumed = { ore: 0, water: 0 };
    const depots = ['Ornev', 'Rysh', ...players.flatMap((id) => [id + '/large', id + '/small'])];
    const stocks = depots.flatMap((bodyId) => resources.map((resource) => {
      const free = bodyId.endsWith('/small') ? 2_500 : 2_000_000;
      total[resource] += free;
      return { bodyId, resource, free, principal: 0, bond: 0, expected: 0, expectedBond: 0 };
    }));
    const stores = new Map(stocks.map((s) => [s.bodyId + '/' + s.resource, s]));
    const at = (bodyId: string, unit: ResourceId) => stores.get(bodyId + '/' + unit)!;
    const source = (o: BourseOrder) => o.depot.kind === 'world' ? o.depot.bodyId : o.placeId;
    const counts = {
      accepted: 0, refused: 0, self: 0, executions: 0, resales: 0, local: 0, netted: 0, cancellations: 0,
      splits: 0, deliveries: 0, losses: 0, writeOffs: 0, deadlines: 0, withdrawals: 0,
      restingTitles: 0, cancelledTitles: 0,
    };
    let step = 0;
    function invariant(condition: boolean, what: string) {
      if (!condition) throw new Error(seed + ' step ' + step + ' ' + what);
    }

    // Independent stock movements. No balance is reconstructed from the result ledger.
    function reserve(bodyId: string, unit: ResourceId, principal: number, bond: number) {
      const s = at(bodyId, unit);
      s.free -= principal + bond;
      s.principal += principal;
      s.bond += bond;
      invariant(s.free >= 0 && s.principal >= 0 && s.bond >= 0, bodyId + ' ' + unit + ' reservation');
    }

    function audit() {
      const census = { ore: claimed.ore + burned.ore + consumed.ore, water: claimed.water + burned.water + consumed.water };
      for (const s of stocks) s.expected = s.expectedBond = 0;
      for (const book of books) {
        for (const o of book.orders) {
          invariant(o.duration !== 'immediate', 'resting order');
          if (o.depot.kind === 'title') continue;
          const held = bourseLock(o);
          const s = at(source(o), held.resource);
          s.expected += held.principalMt;
          s.expectedBond += held.bondMt;
        }
        for (const unit of resources) {
          const ledger = book[unit];
          const key = book.key.placeId + '/' + unit + '/' + book.key.maturityMs;
          invariant(ledger.placeId === book.key.placeId && ledger.resource === unit &&
            ledger.maturityMs === book.key.maturityMs, key + ' scope');
          let sum = 0;
          for (const player of players) {
            const position = boursePosition(ledger, player);
            const debt = ledger.liens.reduce((n, l) => n + (l.playerId === player ? l.amountMt : 0), 0);
            const assets = ledger.titles.reduce((n, t) => n + (t.playerId === player ? t.amountMt : 0), 0);
            invariant(debt === Math.max(0, -position) && assets === Math.max(0, position), key + ' ' + player);
            let pledged = 0;
            for (const o of book.orders) {
              if (o.playerId !== player || o.depot.kind !== 'title' || o.duration === 'immediate' ||
                  step * EXCHANGE_HOUR_MS - o.placedAtMs >= o.duration * EXCHANGE_HOUR_MS) continue;
              const { give, giveMt } = bourseGiveGet(o);
              if (give === unit) pledged += giveMt;
            }
            invariant(pledged <= assets, key + ' double-pledged title ' + player);
            sum += position;
          }
          invariant(sum === ledger.vaultMt && ledger.vaultMt >= 0, key + ' positions != vault');
          census[unit] += ledger.vaultMt;
          for (const lien of ledger.liens) {
            const s = at(lien.depotId, unit);
            s.expected += lien.amountMt;
            s.expectedBond += lien.bondMt;
          }
        }
      }
      for (const s of stocks) {
        const key = s.bodyId + '/' + s.resource;
        invariant(Number.isSafeInteger(s.free) && s.free >= 0, key + ' negative free stock');
        invariant(s.principal === s.expected && s.bond === s.expectedBond, key + ' uncovered lock or bond');
        census[s.resource] += s.free + s.principal + s.bond;
      }
      for (const unit of resources) invariant(census[unit] === total[unit], unit + ' physical stock');
    }

    function submit(book: (typeof books)[number], now: number) {
      const playerId = pick(players);
      const side = pick(['sell', 'buy'] as const);
      const unit = side === 'sell' ? 'ore' : 'water';
      const { availableTitleMt } = bourseTitleCover(book[unit], playerId, book.orders, now);
      const depot: BourseDepot = availableTitleMt >= 100 && rng.int(0, 3) === 0 ? title
        : playerId === book.ownerId && rng.int(0, 1) === 1 ? local
        : { kind: 'world', bodyId: playerId + (rng.int(0, 4) === 0 ? '/small' : '/large') };
      const incoming = order('o' + step, side, {
        ...book.key, playerId, depot, placedAtMs: now, baseMt: rng.int(100, 1_800),
        limitMicros: rng.int(500_000, 1_500_000),
        duration: pick([24, 72, 168, 'immediate'] as const),
      });
      const held = bourseLock(incoming);
      const s = at(source(incoming), unit);
      const issue = checkBourseCover(incoming, depot.kind === 'title' ? { availableTitleMt } : {
        freeMt: { [unit]: s.free }, lockedMt: s.principal + s.bond, climate: 'temperate',
        population: { children: 0, actives: 0, seniors: 0 },
      });
      if (issue) {
        invariant('missingMt' in issue && issue.missingMt > 0, 'unexplained refusal');
        counts.refused++;
        return;
      }
      const preview = bourseExecution({ ...incoming, atMs: now }, book.orders, book.ownerId);
      const result = matchBourseOrder(incoming, book.orders, book.ownerId);
      if (!result.ok) {
        invariant(result.code === 'self_match', result.code);
        invariant(preview.blocked === result.code && !preview.baseMt, 'self-cross preview');
        counts.self++;
        return;
      }
      const filled = result.fills.reduce((sum, f) => sum + f.baseMt, 0);
      const paid = result.fills.reduce((sum, f) => sum + f.quoteMt, 0);
      const fees = result.fills.reduce((sum, f) => sum + (side === 'buy' ? f.baseFeeMt : f.quoteFeeMt), 0);
      invariant(!preview.blocked && preview.baseMt === filled && preview.quoteMt === paid &&
        preview.feeMt === fees, 'preview differs from execution');
      invariant(filled + result.incoming.cancelledMt + (result.incoming.remaining?.baseMt ?? 0) === incoming.baseMt,
        'incoming size');
      counts.accepted++;
      if (depot.kind === 'title' && result.incoming.remaining) counts.restingTitles++;
      if (depot.kind !== 'title') reserve(source(incoming), unit, held.principalMt, held.bondMt);
      for (const update of [...result.makers, result.incoming]) {
        const original = update.orderId === incoming.id ? incoming : book.orders.find((o) => o.id === update.orderId)!;
        const { principalMt, bondMt, resource } = update.released;
        if (original.depot.kind !== 'title') reserve(source(original), resource, -principalMt, -bondMt);
        book.orders = book.orders.filter((o) => o.id !== update.orderId);
        if (update.remaining) book.orders.push(update.remaining);
      }
      if (!result.fills.length) return;
      const trades = result.fills.map((fill) => ({ fill, tradeId: 'f' + ++counts.executions }));
      const posted = settleBourseFills(trades, book.ore, book.water);
      for (const resource of resources) {
        const leg = resource === 'ore' ? posted.base : posted.quote;
        for (const fill of result.fills) {
          const payment = resource === 'ore' ? fill.seller : fill.buyer;
          if (payment.depot.kind === 'place') {
            counts.local++;
            at(book.key.placeId, resource).principal -= resource === 'ore' ? fill.baseMt : fill.quoteMt;
          }
          if (payment.depot.kind === 'title') counts.resales++;
        }
        for (const r of leg.released) {
          counts.netted++;
          reserve(r.depotId, resource, -r.principalMt, -r.bondMt);
        }
        book[resource] = leg.ledger;
      }
    }

    audit();
    for (step = 1; step <= 10_000; step++) {
      const book = pick(books), now = step * EXCHANGE_HOUR_MS;
      const action = rng.int(0, 99);
      // Only spot goods can travel, default or leave the vault. The terms
      // suite separately exercises promotion across the dated ledgers.
      const spot = book.key.maturityMs === null;
      const due = spot ? resources.find((r) => book[r].liens.some((l) => l.dueAtMs <= now)) : undefined;
      const unit = due ?? pick(resources), ledger = book[unit];
      const expired = book.orders.find((o) =>
        o.duration !== 'immediate' && now - o.placedAtMs >= o.duration * EXCHANGE_HOUR_MS);
      const cancel = expired ?? (action < 8 && book.orders.length ? pick(book.orders) : undefined);
      const lien = spot && ledger.liens.length ? pick(ledger.liens) : null;
      if (due) {
        const result = closeBourseDeadlines(ledger, now);
        for (const c of result.claims) {
          at(c.depotId, unit).principal -= c.principalMt;
          at(c.depotId, unit).bond -= c.bondMt;
          claimed[unit] += c.totalMt;
        }
        book[unit] = result.ledger;
        counts.deadlines++;
      } else if (cancel) {
        const held = bourseLock(cancel);
        if (cancel.depot.kind !== 'title') reserve(source(cancel), held.resource, -held.principalMt, -held.bondMt);
        book.orders = book.orders.filter((o) => o.id !== cancel.id);
        counts.cancellations++;
      } else if (lien && action < 14) {
        const n = rng.int(1, lien.amountMt);
        const result = deliverBourse(ledger, lien.id, n);
        at(lien.depotId, unit).principal -= n;
        for (const r of result.released) reserve(r.depotId, unit, -r.principalMt, -r.bondMt);
        book[unit] = result.ledger;
        counts.deliveries++;
      } else if (lien && action < 21) {
        const s = at(lien.depotId, unit);
        // The shipping cap protects stock at signature. While cargo travels,
        // local production can still spend unpledged supplies, never the bond.
        if (s.bodyId.endsWith('/small')) {
          consumed[unit] += s.free;
          s.free = 0;
        }
        const loss = allocateBourseLoss(ledger, lien.id, s.free);
        burned[unit] += lien.amountMt;
        s.principal += loss.fromBondMt + loss.fromStockMt - lien.amountMt;
        s.bond -= loss.fromBondMt;
        s.free -= loss.fromStockMt;
        book[unit] = loss.ledger;
        counts.losses++;
        if (loss.writeOffMt) counts.writeOffs++;
      } else if (lien && lien.amountMt > 1 && action < 25) {
        book[unit] = splitBourseLien(ledger, lien.id, 'p' + step, rng.int(1, lien.amountMt - 1));
        counts.splits++;
      } else if (spot && ledger.vaultMt && action < 42) {
        const playerId = pick(ledger.titles).playerId;
        const { reservedMt } = bourseTitleCover(ledger, playerId, book.orders, now);
        const result = withdrawBourse(ledger, playerId, rng.int(1, 1_500), reservedMt);
        book[unit] = result.ledger;
        claimed[unit] += result.withdrawnMt;
        if (result.withdrawnMt) counts.withdrawals++;
      } else {
        submit(book, now);
      }
      const holders = new Set(book.orders.filter((o) => o.depot.kind === 'title').map((o) => o.playerId));
      for (const playerId of holders) for (const resource of resources) {
        const { cancelOrderIds } = bourseTitleCover(book[resource], playerId, book.orders, now);
        counts.cancelledTitles += cancelOrderIds.length;
        if (cancelOrderIds.length) book.orders = book.orders.filter((o) => !cancelOrderIds.includes(o.id));
      }
      audit();
    }
    expect(counts.accepted).toBeGreaterThan(2_000);
    expect(counts.executions).toBeGreaterThan(1_000);
    for (const [operation, count] of Object.entries(counts)) expect(count, operation).toBeGreaterThan(0);
  }, 30_000);
});
