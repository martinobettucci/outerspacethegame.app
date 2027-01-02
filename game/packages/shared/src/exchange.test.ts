/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§5 | docs/DESIGN_GUIDE.md §6, §11, §18
 * @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3–§5, §7 | docs/DESIGN_GUIDE.md §11.1–§11.5 */
import { describe, expect, it } from 'vitest';
import {
  AUCTION_HOURS, AUCTION_RELIST_HOURS, EXCHANGE_MAX_T, EXCHANGE_MIN_T,
  bestExchangeRoute, censusExchangePrice, censusValue, clearSealedSale,
  exchangeDailyMultiplier, exchangeDeadline, exchangeForOutput, exchangeHouseFeeBp,
  liquidityDeposit, liquidityWithdrawal, listingBond, poolDepth, quoteExchangeLeg, remainingInputs,
  validExchangeQuantity, type ExchangePair, type ExchangePath,
} from './exchange.js';
import { AMM_FEE_HOUSE_BP, ammQuote, ammLpFeeBp } from './amm.js';
import { podPrices } from './pods.js';
import type { ResourceId } from './resources.js';

const bid = (playerId: string, maxT: number, placedAtMs = 0) => ({ playerId, maxT, placedAtMs });

describe('Listing charges, clocks and sealed clearing', () => {
  it('uses the quoted replacement basket and rounds the nonrefundable charge upward', () => {
    const supply = { ore: 500, fuel_cells: 200, gold: 1 };
    const prices = podPrices(supply);
    expect(censusValue({ ore: 4, fuel_cells: 10, unmatched: 3 }, supply))
      .toBeCloseTo(4 * prices.fuel_cells / prices.ore + 13, 10);
    expect(censusExchangePrice(prices, 'fuel_cells', 'gold')).toBe(prices.fuel_cells / prices.gold);
    expect(listingBond(100)).toBe(1);
    expect(listingBond(100.00003)).toBeCloseTo(1.000001, 12);
    expect(listingBond(0)).toBe(EXCHANGE_MIN_T);
    expect(() => censusValue({ ore: -1 }, {})).toThrow(RangeError);
    expect(() => listingBond(NaN)).toThrow(RangeError);
  });

  it('scales game clocks and refuses an invalid clock', () => {
    for (const hours of [...AUCTION_HOURS, AUCTION_RELIST_HOURS]) {
      expect(exchangeDeadline(5, hours, 3600)).toBe(5 + hours * 1000);
    }
    expect(() => exchangeDeadline(0, 24, 0)).toThrow(RangeError);
  });

  it('allows only positive finite cargo orders within the shared precision and ceiling', () => {
    expect(validExchangeQuantity(EXCHANGE_MIN_T)).toBe(true);
    expect(validExchangeQuantity(EXCHANGE_MAX_T)).toBe(true);
    for (const n of [0, -1, EXCHANGE_MIN_T / 2, NaN, Infinity, EXCHANGE_MAX_T + 1]) {
      expect(validExchangeQuantity(n)).toBe(false);
    }
  });

  it('returns all custody on no sale and charges a sole bidder only the reserve', () => {
    expect(clearSealedSale(5, [])).toEqual({ winnerId: null, priceT: 0, refunds: [] });
    expect(clearSealedSale(6, [bid('a', 2)])).toEqual({
      winnerId: null, priceT: 0, refunds: [{ playerId: 'a', tons: 2 }],
    });
    expect(clearSealedSale(3, [bid('a', 10)])).toEqual({
      winnerId: 'a', priceT: 3, refunds: [{ playerId: 'a', tons: 7 }],
    });
  });

  it('charges the runner-up premium within the winning maximum, using time and stable IDs to break ties', () => {
    expect(clearSealedSale(1, [bid('b', 9), bid('a', 4)]).priceT).toBeCloseTo(4.2, 10);
    expect(clearSealedSale(1, [bid('a', 4), bid('b', 4.01)]).priceT).toBe(4.01);
    expect(clearSealedSale(1, [bid('b', 3, 10), bid('a', 3, 11)]).winnerId).toBe('b');
    expect(clearSealedSale(1, [bid('b', 3, 10), bid('a', 3, 10)]).winnerId).toBe('a');
    expect(() => clearSealedSale(1, [bid('a', 1), bid('a', 2)])).toThrow(RangeError);
    expect(() => clearSealedSale(1, [bid('a', Infinity)])).toThrow(RangeError);
  });

  it('conserves escrow for every relative ordering, including sub-reserve bids and fractional prices', () => {
    for (let a = 1; a < 12; a++) for (let b = 1; b < 12; b++) {
      const maxima = [bid('b', b / 7), bid('a', a / 7), bid('c', 0.41)];
      const { winnerId, priceT, refunds } = clearSealedSale(0.7, maxima);
      const deposits = maxima.reduce((sum, entry) => sum + entry.maxT, 0);
      expect(refunds.reduce((sum, entry) => sum + entry.tons, priceT)).toBeCloseTo(deposits, 11);
      expect(priceT).toBeLessThanOrEqual(maxima.find((m) => m.playerId === winnerId)?.maxT ?? 0);
    }
  });
});

describe('Liquidity receipts', () => {
  it('creates proportional shares and allocates accumulated fees by current ownership', () => {
    const deposit = liquidityDeposit(90, 45, 1, 30);
    expect(deposit.units).toBeCloseTo(1 / 3, 12);
    expect(deposit.y).toBe(15);
    const quote = ammQuote(120, 60, 7, ammLpFeeBp(2), AMM_FEE_HOUSE_BP);
    const withdrawal = liquidityWithdrawal(quote.newRIn, quote.newROut, 1 + deposit.units, deposit.units, 100);
    expect(withdrawal.x).toBeCloseTo(quote.newRIn / 4, 12);
    expect(withdrawal.y).toBeCloseTo(quote.newROut / 4, 12);
    expect(withdrawal.closes).toBe(false);
    const final = liquidityWithdrawal(quote.newRIn - withdrawal.x, quote.newROut - withdrawal.y, 1, 1, 100);
    expect(final.closes).toBe(true);
    expect(final.x + withdrawal.x).toBeCloseTo(quote.newRIn, 12);
    expect(final.y + withdrawal.y).toBeCloseTo(quote.newROut, 12);
  });

  it('never burns another provider’s share or mints units below reserve precision', () => {
    for (const percentage of [-1, 0, 101, Infinity, NaN]) {
      expect(() => liquidityWithdrawal(10, 5, 1, 0.2, percentage)).toThrow(RangeError);
    }
    expect(() => liquidityWithdrawal(10, 5, 1, 1.1, 100)).toThrow(RangeError);
    expect(() => liquidityDeposit(1e30, 50, 1, 1)).toThrow(RangeError);
    expect(() => liquidityDeposit(0, 0, 0, 1)).toThrow(RangeError);
  });
});

const common = {
  index: 0, available: true, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [],
  dailyT: 0, lifetimeT: 0,
};
const fixed: ExchangePair = {
  ...common, mode: 'fixed', give: 'ore', get: 'water', rate: 2, stockT: 10,
  nextPriceAt: new Date(0).toISOString(),
};
function pool(marketId: string, x: ResourceId, y: ResourceId, rx: number, ry: number): ExchangePath {
  return { marketId, pair: {
    ...common, mode: 'amm', x, y, rx, ry,
    lpBp: ammLpFeeBp(2), houseBp: exchangeHouseFeeBp(0), acceptsVisitors: false,
  } };
}

describe('Station and orbital price agreement', () => {
  it('uses Mercantile and district multipliers only on daily caps and the casino on the house leg', () => {
    expect(exchangeHouseFeeBp(2)).toBeCloseTo(AMM_FEE_HOUSE_BP * 1.1, 10);
    const dailyMultiplier = exchangeDailyMultiplier(1.5, 2);
    expect(dailyMultiplier).toBe(3);
    const pair = { ...fixed, dailyLimitT: 3, dailyT: 4, absoluteLimitT: 8, lifetimeT: 7 };
    expect(remainingInputs(pair, dailyMultiplier)).toEqual({ daily: 5, lifetime: 1, left: 1 });
    expect(quoteExchangeLeg({ marketId: 'a', pair }, 'ore', 1, dailyMultiplier)?.gotT).toBe(2);
    expect(quoteExchangeLeg({ marketId: 'a', pair }, 'ore', 2, dailyMultiplier)).toBeNull();
  });

  it('prices a fixed order in the published direction and stops at the available physical stock', () => {
    const path = { marketId: 'a', pair: fixed };
    expect(exchangeForOutput(path, 'water', 8, 1)).toMatchObject({ give: 'ore', gaveT: 4, gotT: 8 });
    expect(exchangeForOutput(path, 'water', 20, 1)?.gotT).toBe(10);
    expect(exchangeForOutput(path, 'ore', 1, 1)).toBeNull();
    expect(quoteExchangeLeg(path, 'water', 1, 1)).toBeNull();
    expect(quoteExchangeLeg(path, 'ore', 6, 1)).toBeNull();
  });

  it('solves a pool order for target output in either direction, including both fees', () => {
    const path = pool('a', 'ore', 'water', 40, 100);
    for (const wanted of ['ore', 'water'] as const) {
      const leg = exchangeForOutput(path, wanted, 2, 1)!;
      expect(leg.gotT).toBeCloseTo(2, 10);
      expect(leg.get).toBe(wanted);
      expect(leg.houseFeeT).toBeGreaterThan(0);
      expect(leg.lpFeeT).toBeGreaterThan(0);
      expect(leg.pool!.newRIn * leg.pool!.newROut).toBeGreaterThan(4000);
    }
    expect(exchangeForOutput(path, 'ore', 40, 1)).toBeNull();
  });

  it('plots net output against the initial marginal price for both directions and both fee legs', () => {
    const paths = [pool('fuel', 'ore', 'fuel_cells', 70, 140), pool('water', 'water', 'fuel_cells', 10, 40)];
    const afterFee = 1 - (AMM_FEE_HOUSE_BP + ammLpFeeBp(2)) / 10_000;
    for (const [give, get, ratio] of [
      ['ore', 'fuel_cells', 2], ['fuel_cells', 'ore', 0.5], ['ore', 'water', 0.5], ['water', 'ore', 2],
    ] as const) {
      const legs = bestExchangeRoute(paths, give, get, 3, 1);
      const chart = poolDepth(legs, 1)!;
      expect(chart.estimateT).toBeCloseTo(3 * ratio * afterFee ** legs.length, 12);
      expect(chart.impact).toBeCloseTo(1 - legs.at(-1)!.gotT / chart.estimateT, 12);
      expect(chart.samples[0]).toEqual({ paidT: 0, receivedT: 0 });
      expect(chart.samples.at(-1)?.paidT).toBe(3);
      let previous = 0;
      for (const point of chart.samples.slice(1)) {
        const path = bestExchangeRoute(paths, give, get, point.paidT, 1);
        expect(point.receivedT).toBe(path.at(-1)?.gotT);
        expect(point.receivedT).toBeGreaterThan(previous);
        expect(point.receivedT).toBeLessThan(chart.estimateT * point.paidT / 3);
        previous = point.receivedT;
      }
    }
    expect(poolDepth([], 1)).toBeNull();
    const [leg] = bestExchangeRoute(paths, 'ore', 'water', 3, 1);
    expect(poolDepth([{ ...leg!, gaveT: 0 }], 1)).toBeNull();
    expect(poolDepth([{ ...leg!, gotT: 7 }], 1)).toBeNull();
    expect(poolDepth([leg!, leg!], 1)).toBeNull();
  });

  it('takes the better two-leg route until its second leg hits the cap or loses permission', () => {
    const paths = [
      pool('direct', 'ore', 'water', 10, 1),
      pool('first', 'ore', 'fuel_cells', 100, 200),
      pool('second', 'water', 'fuel_cells', 100, 100),
    ];
    const best = () => bestExchangeRoute(paths, 'ore', 'water', 1, 1);
    const legs = best();
    expect(legs.map((l) => l.marketId)).toEqual(['first', 'second']);
    expect(legs[1]!.gaveT).toBe(legs[0]!.gotT);
    paths[2]!.pair.dailyLimitT = 1;
    expect(best().map((l) => l.marketId)).toEqual(['direct']);
    paths[2]!.pair.dailyLimitT = 0;
    paths[2]!.pair.available = false;
    expect(best().map((l) => l.marketId)).toEqual(['direct']);
    paths[0]!.pair.available = false;
    expect(best()).toEqual([]);
  });
});
