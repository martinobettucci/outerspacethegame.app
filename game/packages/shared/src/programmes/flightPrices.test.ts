/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–8.1 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/SCHEMA.md §078/078.1 */
import { describe, it, expect } from 'vitest';
import { programmeSale, programmePurchase } from './flightPrices.js';
import type { ExchangePath } from '../exchange.js';
import type { ResourceId } from '../resources.js';
const common = {
  whitelist: [],
  dailyLimitT: 0,
  absoluteLimitT: 0,
  lifetimeT: 0,
  dailyT: 0,
  index: 0,
  available: true,
};
const fixed = (id: string, rate: number, limit = 0, stock = 50): ExchangePath => ({
  marketId: id,
  pair: {
    ...common,
    mode: 'fixed',
    give: 'fuel_cells',
    get: 'water',
    rate,
    dailyLimitT: limit,
    stockT: stock,
    nextPriceAt: '',
  },
});
const pool = (x: ResourceId, y: ResourceId, rx = 100, ry = 120): ExchangePath => ({
  marketId: x + y,
  pair: {
    ...common,
    mode: 'amm',
    x,
    y,
    rx,
    ry,
    lpBp: 30,
    houseBp: 100,
    acceptsVisitors: true,
  },
});
const book = (...paths: ExchangePath[]) => ({ paths, dailyMultiplier: 1 });

describe('flight exchange tickets', () => {
  it('quotes the cheap path below its individual cutoff even when a bigger order would give less', () => {
    const books = book(fixed('A', 20, 1), fixed('B', 0.2));
    expect(programmePurchase(books, 'fuel_cells', 'water', 20)).toMatchObject({
      marketId: 'A',
      giveT: 1,
      getT: 20,
    });
    expect(programmeSale(books, 'fuel_cells', 'water', 1.001)?.getT).toBeLessThan(1);
    expect(programmePurchase(books, 'fuel_cells', 'water', 21)).toMatchObject({
      marketId: 'B',
      giveT: 105,
    });
  });
  it('respects direction, access, capacity, daily multipliers and ties', () => {
    const unavailable = fixed('private', 30);
    unavailable.pair.available = false;
    const listed = book(unavailable, fixed('under', 10, 0, 0.9), fixed('Z', 2, 1), fixed('B', 2, 1));
    expect(programmePurchase(listed, 'fuel_cells', 'water', 1)?.marketId).toBe('B');
    expect(programmePurchase(listed, 'fuel_cells', 'water', 3)).toBeNull();
    expect(programmePurchase({ ...listed, dailyMultiplier: 2 }, 'fuel_cells', 'water', 3)?.marketId).toBe(
      'B',
    );
    expect(programmePurchase(listed, 'water', 'fuel_cells', 1)).toBeNull();
    expect(programmeSale(listed, 'fuel_cells', 'fuel_cells', 1)).toBeNull();
  });
  for (const [name, paths] of [
    ['one pool', [pool('water', 'fuel_cells')]],
    ['two pools', [pool('ore', 'fuel_cells'), pool('water', 'ore')]],
    [
      'best of two',
      [pool('water', 'fuel_cells', 50, 150), pool('fuel_cells', 'ore'), pool('ore', 'water')],
    ],
  ] as const) {
    it('replays net cost through ' + name + ' for several quantities', () => {
      const b = book(...paths);
      for (const size of [0.001, 0.061, 0.9, 1, 7, 15, 28]) {
        const ticket = programmePurchase(b, 'fuel_cells', 'water', size);
        expect(ticket?.action).toBe('route');
        const next = programmeSale(b, 'fuel_cells', 'water', ticket!.giveT);
        expect(next?.getT).toBeGreaterThanOrEqual(size);
        expect(next?.getT).toBeCloseTo(size, 6);
        expect(programmeSale(b, 'fuel_cells', 'water', ticket!.giveT * 0.99999)?.getT).toBeLessThan(size);
      }
    });
  }
  it('guards dust and incomplete lots rather than charging the hold for a partial fill', () => {
    const b = book(fixed('A', 0.033, 0, 0.1), pool('water', 'fuel_cells', 0.1));
    for (const n of [1, 0, 1e-10, NaN, Infinity, -2])
      expect(programmePurchase(b, 'fuel_cells', 'water', n)).toBeNull();
  });
});
