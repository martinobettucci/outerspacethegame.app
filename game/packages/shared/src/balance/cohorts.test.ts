/** @verifies docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
import { describe, expect, it } from 'vitest';
import { AGES, MAX_DAYS, PEOPLES, employees, settle, total, transfer } from './cohorts.js';
import type { Census } from './cohorts.js';

type Row = readonly [child: number, active: number, senior: number];
const NONE: Row = [0, 0, 0];
const NO_BIRTHS = Object.freeze({ human: 0, forged: 0, vess: 0 });
const MAX = Number.MAX_SAFE_INTEGER;

/** Frozen, so any attempt by the module to mutate its input throws. */
function census(human: Row, robots = 0, vess: Row = NONE): Census {
  const row = ([child, active, senior]: Row) => Object.freeze({ child, active, senior });
  return Object.freeze({ human: row(human), forged: row([0, robots, 0]), vess: row(vess) });
}
const EMPTY = census(NONE);

describe('transfer', () => {
  it('weights by demography, then by largest remainder, then by canonical order', () => {
    expect(transfer(census([10, 60, 30]), EMPTY, 10).manifest).toEqual(census([1, 6, 3]));
    // Quotas: 2.0 humans, 1.2 robots, 0.8 Vess.
    const mixed = transfer(census([0, 5, 0], 3, [0, 2, 0]), EMPTY, 4);
    expect(mixed.manifest).toEqual(census([0, 2, 0], 1, [0, 1, 0]));
    const tied = transfer(census([1, 1, 1], 1, [1, 1, 1]), EMPTY, 4);
    expect(tied.manifest).toEqual(census([1, 1, 1], 1));
  });

  it('conserves every cell and respects quota for every possible party size', () => {
    // Binary fractions keep these sums exact, so equality is strict.
    const from = census([3.5, 7.25, 2.75], 4.5, [1.5, 5, 0.75]);
    const to = census([0.5, 1.25, 0], 2, [8, 0.25, 3]);
    const seats = 22;
    for (let n = 0; n <= seats; n += 1) {
      const { origin, arrival, manifest } = transfer(from, to, n);
      expect(total(manifest)).toBe(n);
      for (const people of PEOPLES) {
        for (const age of AGES) {
          const moved = manifest[people][age];
          const whole = Math.floor(from[people][age]);
          expect(Number.isInteger(moved) && moved <= whole).toBe(true);
          expect(Math.abs(moved - (n * whole) / seats)).toBeLessThan(1);
          expect(origin[people][age] + moved).toBe(from[people][age]);
          expect(arrival[people][age] - moved).toBe(to[people][age]);
        }
      }
    }
    expect(() => transfer(from, to, seats + 1)).toThrow(/only 22 whole people/);
  });

  it('strands fractions and never assembles a passenger from them', () => {
    let origin = census([2.5, 3.25, 0.75], 1.5, [0, 2, 0]);
    let arrival = EMPTY;
    for (let trip = 0; trip < 8; trip += 1) ({ origin, arrival } = transfer(origin, arrival, 1));
    expect(origin).toEqual(census([0.5, 0.25, 0.75], 0.5));
    expect(arrival).toEqual(census([2, 3, 0], 1, [0, 2, 0]));
    expect(total(origin)).toBe(2);
    expect(() => transfer(origin, arrival, 1)).toThrow(/only 0 whole people/);
  });

  it('is an identity for zero passengers, without sharing any row', () => {
    const from = census([1.1, 2.2, 3.3], 4.4, [5.5, 6.6, 7.7]);
    const to = census([1, 0, 0]);
    const { origin, arrival, manifest } = transfer(from, to, 0);
    expect({ origin, arrival, manifest }).toEqual({ origin: from, arrival: to, manifest: EMPTY });
    for (const people of PEOPLES) {
      expect(origin[people]).not.toBe(from[people]);
      expect(arrival[people]).not.toBe(to[people]);
    }
  });

  it('apportions exactly at the limit of safe integers', () => {
    const from = census([0, MAX, 0], 0, [0, MAX, 0]);
    const { manifest } = transfer(from, EMPTY, MAX);
    expect(manifest).toEqual(census([0, 2 ** 52, 0], 0, [0, 2 ** 52 - 1, 0]));
    expect(() => transfer(census([0, 1, 0]), from, 1)).toThrow(/arrival\.human\.active/);
  });

  it.each([-1, 1.5, NaN, Infinity, MAX + 1])('rejects a party of %s', (n) => {
    expect(() => transfer(census([5, 5, 5]), EMPTY, n)).toThrow(RangeError);
  });
});

describe('settle', () => {
  it('is an identity over zero days, whatever the scheduled births', () => {
    const colony = census([1.5, 2.5, 3.5], 8, [4, 5, 6]);
    const result = settle(colony, 0, { human: 9, forged: 9, vess: 9 }, 0.75);
    const free = { retired: NO_BIRTHS, metal: 0, silicon: 0, power: 0 };
    expect(result).toEqual({ population: colony, idle: 2, ...free });
    for (const people of PEOPLES) expect(result.population[people]).not.toBe(colony[people]);
  });

  it('lets cohorts flow out before births and promotions arrive', () => {
    const births = { human: 5, forged: 0, vess: 0 };
    expect(settle(EMPTY, 1, births, 1).population).toEqual(census([5, 0, 0]));
    expect(settle(EMPTY, 2, births, 1).population).toEqual(census([9.75, 0.25, 0]));
  });

  it('ages for 300 days: steady state with births, geometric decay without', () => {
    const steady = census([20, 60, 30], 0, [40, 100, 30]);
    const { population, retired } = settle(steady, 300, { human: 1, forged: 0, vess: 1 }, 1);
    expect(population).toEqual(steady);
    expect(retired).toEqual({ human: 300, forged: 0, vess: 300 });
    const decay = settle(census([1000, 0, 0], 0, [0, 0, 1000]), 300, NO_BIRTHS, 1);
    expect(decay.population.human.child).toBeCloseTo(1000 * 0.95 ** 300, 9);
    expect(decay.retired.vess).toBeCloseTo(1000 * (1 - (29 / 30) ** 300), 9);
  });

  it('accounts for every person and composes over split periods', () => {
    const colony = census([12.3, 45.6, 7.8], 10, [3.2, 80.1, 0.4]);
    const births = { human: 0.7, forged: 2, vess: 0.3 };
    const whole = settle(colony, 300, births, 0.5);
    const gone = whole.retired.human + whole.retired.vess;
    expect(total(whole.population) + gone).toBeCloseTo(total(colony) + 3 * 300, 8);
    const early = settle(colony, 120, births, 0.5);
    const late = settle(early.population, 180, births, 0.5);
    expect(late.population).toEqual(whole.population);
    expect(early.retired.human + late.retired.human).toBeCloseTo(whole.retired.human, 9);
  });

  it('charges commissioning only, and keeps idle robots recoverable', () => {
    const births = { human: 0, forged: 2, vess: 0 };
    const built = settle(census(NONE, 100), 10, births, 0.75);
    const cost = { metal: 240, silicon: 80, power: 100 };
    expect(built).toEqual({ population: census(NONE, 120), retired: NO_BIRTHS, idle: 30, ...cost });
    const stopped = settle(built.population, 300, NO_BIRTHS, 0);
    expect(stopped).toMatchObject({ idle: 120, metal: 0, silicon: 0, power: 0 });
    const restored = settle(stopped.population, 1, NO_BIRTHS, 1);
    expect(restored).toMatchObject({ idle: 0, population: census(NONE, 120) });
  });

  it('stays non-negative and conservative for very large populations', () => {
    const colony = census([1e15, 1e15, 1e15], 1e15, [1e15, 1e15, 1e15]);
    const { population, retired } = settle(colony, 300, NO_BIRTHS, 1);
    // `total` itself rejects any negative cell.
    const accounted = total(population) + retired.human + retired.vess;
    expect(Math.abs(accounted / total(colony) - 1)).toBeLessThan(1e-12);
    const flood = { human: 0, forged: MAX, vess: 0 };
    expect(() => settle(EMPTY, 2, flood, 1)).toThrow(/population\.forged\.active/);
  });

  it.each([-1, 0.5, NaN, Infinity, MAX_DAYS + 1])('rejects a duration of %s days', (days) => {
    expect(() => settle(EMPTY, days, NO_BIRTHS, 1)).toThrow(RangeError);
  });

  it.each([-0.01, 1.01, NaN, Infinity])('rejects a serviced fraction of %s', (serviced) => {
    expect(() => settle(EMPTY, 1, NO_BIRTHS, serviced)).toThrow(RangeError);
    expect(() => employees(EMPTY, serviced)).toThrow(RangeError);
  });
});

describe('census', () => {
  it('separates equal headcount, equal employees and long-run ageing', () => {
    const humans = census([60, 60, 0]);
    const robots = census(NONE, 120);
    const vess = census(NONE, 0, [0, 60, 60]);
    for (const colony of [humans, robots, vess]) {
      expect(total(colony)).toBe(120);
      expect(employees(colony, 0.5)).toBe(60);
    }
    expect(employees(robots, 1)).toBe(120);
    expect(employees(humans, 1)).toBe(60);
    const later = (colony: Census) => total(settle(colony, 300, NO_BIRTHS, 0.5).population);
    expect(later(humans)).toBeLessThan(later(vess));
    expect(later(vess)).toBeLessThan(later(robots));
  });

  it.each([-1, NaN, Infinity, MAX + 1])('rejects %s as a count', (bad) => {
    const invalid = census([0, bad, 0]);
    expect(() => total(invalid)).toThrow(RangeError);
    expect(() => transfer(invalid, EMPTY, 0)).toThrow(RangeError);
    expect(() => transfer(EMPTY, invalid, 0)).toThrow(RangeError);
    expect(() => settle(invalid, 0, NO_BIRTHS, 1)).toThrow(RangeError);
    expect(() => settle(EMPTY, 0, { ...NO_BIRTHS, vess: bad }, 1)).toThrow(RangeError);
  });

  it.each(['child', 'senior'] as const)('rejects a forged %s', (age) => {
    const invalid = { ...EMPTY, forged: { child: 0, active: 1, senior: 0, [age]: 1 } };
    expect(() => total(invalid)).toThrow(/only hold active robots/);
  });
});
