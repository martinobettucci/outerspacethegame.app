/** @spec docs/BACKLOG.md#O5-22 | docs/GAME_BOOK.md §11 | docs/DESIGN_GUIDE.md §4.1 | docs/BALANCE_LOG.md Round 41 */
/** @verifies docs/BACKLOG.md#O5-22 | docs/DESIGN_GUIDE.md §3.3/§4.1 | docs/BALANCE_LOG.md Round 41 */
/**
 * Balance Round 41: the start of a second medium world, on the production
 * engine of the server. The fewest settlers the colonizer lands, a temperate
 * sky, no governor and no ship: an ore mine and the water chain.
 */
import { describe, expect, it } from 'vitest';
import {
  BASE_STORAGE_ALLOWANCE_T,
  BUILDINGS,
  COLONY_MIN_SETTLERS,
  COLONY_SEED_STOCK,
  governanceMultiplier,
  POP_NEEDS_PER_1000_PER_DAY,
} from '@atg/shared';
import { computeRates, type IndustryState } from '../../src/sim/production.js';

const mine = (resource: 'ore' | 'hydrogen' | 'oxygen', workforce: number): IndustryState => ({
  buildingId: 'mine-' + resource,
  key: 'mine',
  level: 1,
  recipe: 'extract:' + resource,
  baseBatchesPerDay: BUILDINGS.mine!.batchesPerDayByLevel![0],
  workforce,
  runPct: 100,
});
/** Staffed at the sweet spot of a level-1 site: 35 of 50 jobs. */
const CREW = 35;
const opening: IndustryState[] = [
  mine('ore', CREW),
  mine('hydrogen', CREW),
  mine('oxygen', 17),
  { buildingId: 'water', key: 'waterworks', level: 1, recipe: 'water',
    baseBatchesPerDay: BUILDINGS.waterworks!.batchesPerDayByLevel![0], workforce: CREW, runPct: 100 },
];
const start = (g: number) => computeRates({
  planetMultiplier: g,
  population: COLONY_MIN_SETTLERS,
  storageCapT: BASE_STORAGE_ALLOWANCE_T.m,
  stocks: { ...COLONY_SEED_STOCK },
  deposits: { ore: 10_000, hydrogen: 10_000, oxygen: 10_000 },
  industries: opening,
});
const rate = (size: 's' | 'm' | 'l') =>
  governanceMultiplier({ size, installedTiers: [], personalShipParked: false }).g;
/** Game days one ore mine needs to pay an order. */
const days = (ore: number, g: number) => ore / start(g).stockRates.ore!;
const levelUps = BUILDINGS.mine!.levelUpCost.map((cost) => cost.ore!);

describe('Round 41 · the start of a second medium world with no governor', () => {
  it('a medium world keeps three quarters, a large one half, a small one everything', () => {
    expect([rate('s'), rate('m'), rate('l')]).toEqual([1, 0.75, 0.5]);
  });

  it('mines three quarters of the governed ore, where it mined half', () => {
    const whole = start(1).stockRates.ore!;
    expect(whole).toBeCloseTo(10, 6);
    expect(start(rate('m')).stockRates.ore).toBeCloseTo(7.5, 6);
    expect(start(0.5).stockRates.ore).toBeCloseTo(5, 6);
  });

  it('pays the two upgrades of its mine two thirds sooner than at half', () => {
    expect(levelUps).toEqual([24, 48]);
    expect(levelUps.map((ore) => days(ore, rate('m')))).toEqual([3.2, 6.4]);
    expect(levelUps.map((ore) => days(ore, 0.5))).toEqual([4.8, 9.6]);
    expect(levelUps.map((ore) => days(ore, 1))).toEqual([2.4, 4.8]);
  });

  it('never ran short of water, at either rate: the rate decides pace, not survival', () => {
    const need = (COLONY_MIN_SETTLERS / 1000) * POP_NEEDS_PER_1000_PER_DAY.water;
    for (const g of [0.5, rate('m'), 1]) {
      const world = start(g);
      expect(world.popConsumption.water).toBeCloseTo(need, 6);
      expect(world.stockRates.water!).toBeGreaterThan(10 * need);
    }
  });
});
