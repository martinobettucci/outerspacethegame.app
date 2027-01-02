/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, type BuildingKey } from './buildings.js';
import { popCap } from './formulas.js';
import { RESCUE, rescueParty, rescueStores, rescueWarnings } from './rescue.js';
import { headcount, peopleCounts, residentNeeds, residentTotals } from './residents.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import { settleShift, type ShiftInput } from './shiftRule.js';
import { supplyCensus, type SupplyCalendar } from './supplyCensus.js';
import { supplyOutlook } from './supplyOutlook.js';

function site(key: BuildingKey, recipe: string, workforce = 1, runPct = 100): ShiftInput['posts'][number] {
  return { buildingId: recipe, key, recipe, level: 1, workforce, runPct,
    baseBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel![0]! };
}

function surface(n: number, stocks: ResourceBundle, posts: ShiftInput['posts'] = [],
  deposits: ResourceBundle = {}, homes = 0, forged = 54): ShiftInput {
  const residents = rescueParty(n);
  residents.forged.actives = forged;
  const pyramid = residentTotals(residents);
  return {
    world: { population: headcount(pyramid), residents, stocks, deposits,
      planetMultiplier: 1, breathesOxygen: forged > 0 },
    posts, services: homes ? [{ id: 'home', key: 'residential', level: 1, workforce: homes }] : [],
    repairs: [], assigned: homes + posts.reduce((a, b) => a + b.workforce, 0), actives: pyramid.actives,
    attending: 0, storageBaseT: 800, depotBonusT: 0,
  };
}

function calendar(timeScale: number): SupplyCalendar {
  return { illness: 0, unempOverDays: 0, colonizedAtMs: null, chassisOrder: 0, chassisRecycle: 0,
    clockDeadlines: {}, asOfMs: 0, nextCountMs: 86_400_000 / timeScale, timeScale, illnessDecay: 0,
    cap: popCap('s', 'B'), credit: 0, otherPosts: [], workCrews: [] };
}

describe('Round 93 • passengers and their own cargo', () => {
  it('lands a working group, including Vess, and no new chassis', () => {
    expect(peopleCounts(rescueParty(4))).toEqual({ human: 3, vess: 1, forged: 0 });
    expect(residentTotals(rescueParty(4))).toEqual({ children: 0, actives: 4, seniors: 0 });
    expect(peopleCounts(rescueParty(200))).toEqual({ human: 150, vess: 50, forged: 0 });
    expect(residentTotals(rescueParty(200))).toEqual({ children: 24, actives: 160, seniors: 16 });
    expect(rescueStores(200)).toEqual({ food_2: 0.69, food_3: 0.184, water: 0.874, oxygen: 0.483 });
    for (const n of [0, 3, 5.1, 201, NaN, Infinity]) expect(() => rescueParty(n)).toThrow(RangeError);
  });
  it('counts exact ages and five days of both plates, water and air at every price', () => {
    for (let n = RESCUE.min; n <= RESCUE.max; n++) {
      const people = rescueParty(n), totals = residentTotals(people);
      expect(headcount(totals)).toBe(n);
      expect(totals.actives).toBeGreaterThan(n / 2);
      expect(peopleCounts(people).vess).toBe(Math.round(n / 4));
      const needs = residentNeeds(people, true, 0), stores = rescueStores(n);
      expect(stores.food_2).toBeCloseTo(5 * needs.meals.human, 6);
      expect(stores.food_3).toBeCloseTo(5 * needs.meals.vess, 6);
      expect(stores.water).toBeCloseTo(5 * needs.water, 6);
      expect(stores.oxygen).toBeCloseTo(5 * needs.oxygen, 6);
    }
  });
  it('does not warn about chassis parts or coolant after the last breath', () => {
    expect(rescueWarnings({ short: { water: { days: 2 }, oxygen: { days: 0 },
      cells: { days: 0 }, parts: { days: 1 } }, empty: {} })).toEqual({ oxygen: { days: 0 } });
  });
});

describe.each([1, 3600])('Round 93 • ×%i', timeScale => {
  const read = (shift: ShiftInput) => rescueWarnings(supplyOutlook({ shift, calendar: calendar(timeScale) }));
  it.each([[4, 0.95, 5.13], [200, 4.67, 5.11]])(
    '%i arrive beside 54 Forged using coolant, then land without local air', (n, water, oxygen) => {
      const stock = { ...rescueStores(n), fuel_cells: 3 };
      expect(read(surface(n, stock)).water?.days).toBeCloseTo(water!, 2);
      const full = { ...stock, water: 20, food_2: 15, food_3: 15 };
      expect(read(surface(n, full)).oxygen?.days).toBeCloseTo(oxygen!, 2);
      const temperate = surface(n, full);
      temperate.world.breathesOxygen = false;
      expect(read(temperate).oxygen).toBeUndefined();
    });
  it('a small group can restore production on a poor hot world', () => {
    const poor = (n: number) => surface(n, { ...rescueStores(n), carbon: 1, phosphor: 1 }, [
      site('mine', 'extract:hydrogen'), site('mine', 'extract:oxygen'),
      site('waterworks', 'water', n === 4 ? 1 : 2, n === 4 ? 60 : 10), site('farm', 'food_1', 1, 5),
    ], { hydrogen: 100, oxygen: 100 });
    const first = Object.values(read(poor(4))).map(end => end.days);
    expect(Math.min(...first)).toBeCloseTo(10.07, 2);
    expect(read(poor(6))).toEqual({});
  });
  it('compares with eight ordinary daily counts of the same living group, with and without homes', () => {
    for (const homes of [10, 0]) {
      const shift = surface(200, { food_1: 10, water: 10, med_2: 10, carbon: 30, phosphor: 30,
        hydrogen: 60, oxygen: 30 }, [site('farm', 'food_1', 35, 10), site('waterworks', 'water', 35, 20),
        site('mine', 'extract:ore', 35, 5), site('mine', 'extract:hydrogen', 35, 5)],
      { ore: 200, hydrogen: 200 }, homes, 0);
      const walk = supplyCensus(shift, calendar(timeScale));
      for (let d = 0; d < 8; d++) {
        const live = settleShift(shift);
        walk.observe(d, live);
        const stock = shift.world.stocks;
        for (const [id, delta] of Object.entries(live.rates.stockRates) as [ResourceId, number][])
          stock[id] = Math.max(0, (stock[id] ?? 0) + delta);
        walk.advance(d + 1, live);
        if (d === 6 && homes) expect(shift.world.population).toBeCloseTo(374.771, 3);
      }
      expect(shift.world.population).toBeCloseTo(homes ? 401.017 : 192.984, 3);
      if (homes) expect(shift.actives).toBeCloseTo(175.484, 3);
    }
  });
});
