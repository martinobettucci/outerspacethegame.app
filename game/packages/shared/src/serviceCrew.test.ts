/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 */
import { describe, expect, it } from 'vitest';
import { ALL_BUILDING_KEYS, BUILDINGS } from './buildings.js';
import { BASE_STORAGE_ALLOWANCE_T, efficiency } from './formulas.js';
import { runsAlone } from './artificialLand.js';
import { jobsOptimal } from './popv2.js';
import { dailyCapT, remainingInputs, type ExchangePair } from './exchange.js';
import { SHIP_RETRIEVE_HOURS } from './docks.js';
import { telescopeRangePc } from './radar.js';
import {
  crewMatters,
  crewDayLimitT, crewNeeded, isService, openingCrews, probeStartsPerDay, quayWaitHours, SERVICE_EFFECTS, SERVICE_FLOOR, serviceRate,
  serviceRates, standbyShare, type ServicePost,
} from './serviceCrew.js';

const post = (key: ServicePost['key'], workforce: number, level: 1 | 2 | 3 = 1): ServicePost => ({ key, level, workforce });
const settled = { hands: 1, maintained: 1, mix: { forged: 0, vess: 0 }, population: 1500 };

describe('a service follows its staff', () => {
  it('names an effect for each staffed building without a recipe, and for no other', () => {
    const services = ALL_BUILDING_KEYS.filter((key) => !runsAlone(key) && !BUILDINGS[key].batchesPerDayByLevel);
    expect(services).toHaveLength(21);
    expect(Object.keys(SERVICE_EFFECTS).sort()).toEqual([...services].sort());
    expect(ALL_BUILDING_KEYS.filter(isService).sort()).toEqual([...services].sort());
  });

  it('names the two buildings whose crew changes nothing', () => {
    expect(ALL_BUILDING_KEYS.filter((key) => !crewMatters(key)).sort()).toEqual(['casino', 'faction_hq']);
  });

  it('gives the full service from the recommended crew, at any level and population, and never more', () => {
    for (const key of Object.keys(SERVICE_EFFECTS) as ServicePost['key'][]) {
      for (const level of [1, 2, 3] as const) {
        for (const population of [200, 1500, 9000]) {
          const placed = Math.round(0.7 * jobsOptimal(key, level, population));
          expect(placed).toBeGreaterThanOrEqual(crewNeeded(key, level, population));
          expect(serviceRate(placed, crewNeeded(key, level, population))).toBe(1);
          expect(serviceRate(placed * 5, crewNeeded(key, level, population))).toBe(1);
        }
      }
    }
  });

  it('falls with each missing worker and stops at the bottom of the curve', () => {
    let last = 1;
    for (let crew = 20; crew >= 0; crew -= 1) {
      const rate = serviceRate(crew, 21);
      expect(rate).toBeLessThan(last);
      last = rate;
    }
    expect(last).toBe(SERVICE_FLOOR);
    expect(SERVICE_FLOOR).toBe(efficiency(0));
    expect(SERVICE_FLOOR).toBeCloseTo(0.1353, 4);
  });

  it('adds the crews of one kind, and reads standby, peoples and the first day as the industries do', () => {
    expect(serviceRates([post('spaceport', 21), post('market', 21)], settled)).toEqual({});
    // Two ports, one empty: 21 people for 42 posts.
    expect(serviceRates([post('spaceport', 21), post('spaceport', 0)], settled).spaceport).toBeCloseTo(efficiency(0.35), 9);
    expect(serviceRates([post('spaceport', 21)], { ...settled, hands: 0.5 }).spaceport).toBeCloseTo(efficiency(0.35), 9);
    const mix = { forged: 0.3, vess: 0.2 };
    const fresh = serviceRates([{ ...post('spaceport', 21), staffedDays: 0.2 }], { ...settled, mix });
    expect(fresh.spaceport).toBeCloseTo(efficiency(0.7 * 0.95), 9);
    expect(fresh.spaceport).toBeGreaterThan(0.99);
    expect(serviceRates([{ ...post('spaceport', 21), staffedDays: 1 }], { ...settled, mix })).toEqual({});
    // An industry is not a service, and the two military lines keep their own clock.
    expect(serviceRates([post('mine', 0), post('military_district', 0), post('weapon_foundry', 0)], settled)).toEqual({});
  });

  it('gives the share of each post left empty by the Forged on standby', () => {
    // Nobody is able: every post is empty. Idle hands cover the standby: none is.
    expect(standbyShare(7, 4530, 0)).toBe(1);
    expect(standbyShare(100, 1000, 1)).toBe(0);
    expect(standbyShare(1000, 1000, 0.8)).toBeCloseTo(0.2, 9);
    // Posts beyond the actives are not the doing of the standby.
    expect(standbyShare(2000, 1000, 0.4)).toBeCloseTo(0.1, 9);
    expect(standbyShare(0, 1000, 1)).toBe(0);
  });

  it('opens a quay at once with a full crew and before the water clock with nobody', () => {
    for (const size of ['s', 'm', 'l'] as const) expect(quayWaitHours(size, 1)).toBe(0);
    expect(quayWaitHours('s', SERVICE_FLOOR)).toBeCloseTo(SHIP_RETRIEVE_HOURS.s * (1 / SERVICE_FLOOR - 1), 9);
    expect(quayWaitHours('l', SERVICE_FLOOR)).toBeCloseTo(38.3, 1);
    expect(quayWaitHours('l', SERVICE_FLOOR)).toBeLessThan(72);
    // A probe or a personal ship has no size: the smallest wait.
    expect(quayWaitHours(null, SERVICE_FLOOR)).toBe(quayWaitHours('s', SERVICE_FLOOR));
  });

  it('limits a pair without a limit only while the crew is short, with room for food', () => {
    expect(crewDayLimitT(BASE_STORAGE_ALLOWANCE_T.s, 1)).toBeUndefined();
    expect(crewDayLimitT(BASE_STORAGE_ALLOWANCE_T.s, SERVICE_FLOOR)).toBeCloseTo(125.2, 1);
    expect(crewDayLimitT(BASE_STORAGE_ALLOWANCE_T.s, 0.999)!).toBeGreaterThan(700_000);
    const pair = { mode: 'fixed', index: 0, available: true, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [],
      dailyT: 100, lifetimeT: 100, give: 'ore', get: 'food', rate: 1, stockT: 10, nextPriceAt: '' } as unknown as ExchangePair;
    expect(remainingInputs(pair, 1).left).toBe(Infinity);
    expect(remainingInputs({ ...pair, crewLimitT: 125 }, 1).left).toBe(25);
    expect(remainingInputs({ ...pair, crewLimitT: 125, dailyLimitT: 1_000_000 }, SERVICE_FLOOR).left).toBe(25);
    expect(remainingInputs({ ...pair, crewLimitT: 125, dailyLimitT: 800 }, SERVICE_FLOOR).left).toBeCloseTo(800 * SERVICE_FLOOR - 100, 6);
  });

  it('gives as the limit of a day the one that applies, the smaller of the owner and the crew', () => {
    expect(dailyCapT({ dailyLimitT: 0 }, 1)).toBe(Infinity);
    expect(dailyCapT({ dailyLimitT: 0, crewLimitT: 125 }, 2)).toBe(125);
    expect(dailyCapT({ dailyLimitT: 800, crewLimitT: 125 }, 1)).toBe(125);
    expect(dailyCapT({ dailyLimitT: 800, crewLimitT: 125 }, 0.1)).toBeCloseTo(80, 9);
  });

  /** @verifies docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1 */
  it('gives the one pad of a world 5, 10 or 15 starts a day by its level, times the crew, at least one', () => {
    expect(BUILDINGS.probe_pad.maxInstances).toBe(1);
    expect(([1, 2, 3] as const).map((level) => probeStartsPerDay(level, 1))).toEqual([5, 10, 15]);
    expect(([1, 2, 3] as const).map((level) => probeStartsPerDay(level, 0.5))).toEqual([3, 5, 8]);
    expect(([1, 2, 3] as const).map((level) => probeStartsPerDay(level, SERVICE_FLOOR))).toEqual(
      [5, 10, 15].map((n) => Math.max(1, Math.round(n * SERVICE_FLOOR))));
    expect(probeStartsPerDay(3, 0.01)).toBe(1);
  });

  it('keeps one probe start and the naked eye with nobody', () => {
    expect(probeStartsPerDay(1, SERVICE_FLOOR)).toBe(1);
    expect(probeStartsPerDay(0, 1)).toBe(0);
    expect(telescopeRangePc(1)).toBe(260);
    expect(telescopeRangePc(1, 1)).toBe(260);
    expect(telescopeRangePc(1, SERVICE_FLOOR)).toBeCloseTo(87.07, 1);
  });

  it('opens a new world staffed, the port first, as far as adults are free', () => {
    expect(openingCrews(['spaceport', 'depot'], 200, 120)).toEqual([21, 7]);
    expect(openingCrews(['spaceport', 'depot'], 200, 25)).toEqual([21, 4]);
    expect(openingCrews(['warehouse', 'spaceport'], 200, -3)).toEqual([0, 0]);
    // A building taken over asks for the crew of its level.
    expect(openingCrews(['spaceport', 'depot'], 200, 200, [3, 1]))
      .toEqual([Math.round(0.7 * jobsOptimal('spaceport', 3, 200)), 7]);
  });
});
