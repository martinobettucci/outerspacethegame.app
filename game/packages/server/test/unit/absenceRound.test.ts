/** @spec docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§3.2 | docs/BALANCE_LOG.md Round 42 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1/§3.2/§3.3 | docs/BALANCE_LOG.md Round 42 */
/**
 * Balance Round 42: what an absent player loses in a night of eight real hours,
 * at the production clock and, for comparison, at speed 1. Stocks, needs,
 * clocks and delays come from the shared rules and the founding grant.
 */
import { describe, expect, it } from 'vitest';
import {
  CLAIM_HOURS,
  CLOCK_DAYS,
  clockDeaths,
  COLONY_GRACE_DAYS,
  COMBAT,
  EMERGENCY_HOURS,
  GAME_DAY_SECONDS,
  POD_MIN_ACCOUNT_AGE_DAYS,
  POP_NEEDS_PER_1000_PER_DAY,
  PRODUCTION_TIME_SCALE,
  STARTER_POP,
  STRUCTURE_FIRE_HOURS,
  UNEMP_GRACE_DAYS,
} from '@atg/shared';
import { STARTER_STOCK } from '../../src/gen/spawn.js';

const NIGHT_REAL_H = 8;
/** Game time that passes during the night. */
const nightGameH = (scale: number) => NIGHT_REAL_H * scale;
const nightDays = (scale: number) => (nightGameH(scale) * 3600) / GAME_DAY_SECONDS;

/**
 * Share of a people lost when the reserve runs out as the night starts. The
 * server reads a population once a game day; `firstReading` is how far into
 * the night, in game days, the first of those readings falls.
 */
function lostShare(family: 'water' | 'food', scale: number, firstReading: number): number {
  const dayMs = (GAME_DAY_SECONDS * 1000) / scale;
  const deadline = CLOCK_DAYS[family] * dayMs;
  let pop = STARTER_POP;
  for (let day = firstReading; day <= nightDays(scale) + 1e-9; day++) {
    pop -= clockDeaths(pop, day * dayMs, deadline, CLOCK_DAYS[family], scale);
  }
  return 1 - pop / STARTER_POP;
}
/** The reading that leaves the most of the night counted. */
const WORST_READING = 1 / 3;

describe('Balance Round 42: a night of eight real hours away', () => {
  it('lasts 32 game hours at the production clock, against 8 at speed 1', () => {
    expect(nightGameH(PRODUCTION_TIME_SCALE)).toBe(32);
    expect(nightDays(PRODUCTION_TIME_SCALE)).toBeCloseTo(4 / 3, 9);
    expect(nightGameH(1)).toBe(8);
  });

  it('takes nothing vital from a stocked founding world: its grant covers more than sixty nights', () => {
    for (const [family, stock] of [['water', STARTER_STOCK.water!], ['food', STARTER_STOCK.food_1!]] as const) {
      const aNight = (STARTER_POP / 1000) * POP_NEEDS_PER_1000_PER_DAY[family] * nightDays(PRODUCTION_TIME_SCALE);
      expect(aNight).toBeCloseTo(0.467, 3);
      expect(stock / aNight).toBeGreaterThan(60);
    }
  });

  it('costs a world that runs dry as the night starts up to 4/9 of its people to thirst', () => {
    const at = PRODUCTION_TIME_SCALE;
    expect(lostShare('water', at, WORST_READING)).toBeCloseTo(4 / 9, 6);
    expect(lostShare('food', at, WORST_READING)).toBeCloseTo(2 / 15, 6);
    // With the least favourable reading to the clock, a single one falls early.
    expect(lostShare('water', at, WORST_READING + 1e-6)).toBeCloseTo(1 / 9, 3);
    // At speed 1 the same night held at most a third of one game day.
    expect(lostShare('water', 1, WORST_READING)).toBeCloseTo(1 / 9, 6);
    expect(lostShare('food', 1, WORST_READING)).toBeCloseTo(1 / 30, 6);
  });

  it('is long enough for the short game delays to run out', () => {
    for (const hours of [CLAIM_HOURS, EMERGENCY_HOURS, COMBAT.boardingHours, STRUCTURE_FIRE_HOURS,
      COMBAT.occupationHours]) {
      expect(hours).toBeLessThan(nightGameH(PRODUCTION_TIME_SCALE));
    }
    // Six real hours of occupation: an assault can now end before the owner is back.
    expect(COMBAT.occupationHours / PRODUCTION_TIME_SCALE).toBe(6);
    expect(COMBAT.occupationHours).toBeGreaterThan(nightGameH(1));
  });

  it('is too short for the long ones', () => {
    for (const hours of [COMBAT.impoundHours, UNEMP_GRACE_DAYS * 24, COLONY_GRACE_DAYS * 24,
      CLOCK_DAYS.water * 24, CLOCK_DAYS.food * 24]) {
      expect(hours).toBeGreaterThan(nightGameH(PRODUCTION_TIME_SCALE));
    }
  });

  it('keeps a new account shielded past its first recruitment', () => {
    const recruitRealDays = POD_MIN_ACCOUNT_AGE_DAYS / PRODUCTION_TIME_SCALE;
    expect(recruitRealDays).toBe(11.25);
    expect(COMBAT.shieldDays).toBeGreaterThan(recruitRealDays);
  });
});
