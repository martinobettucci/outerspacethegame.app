/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/POP_V2_PLAN.md §BD.1 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 */
import { describe, expect, it } from 'vitest';
import { crewNeeds } from './crewSupplies.js';
import { foundingSupplies, packProvisions, starterProvisions } from './founding.js';
import { settlePyramid, stableSplit, STARTER_POP } from './popv2.js';
import {
  AGE_KEYS, afterDeparture, ageResidents, apportionPeoples, bury, clockPeoples, headcount, otherPeoples, peopleCounts, residentNeeds,
  residentsOf, residentTotals, settleResidents, starterResidents, STARTER_SHARES, type Residents,
} from './residents.js';
import { SeededStream } from './rng.js';
import { PEOPLES } from './types.js';

const mix = (): Residents => ({
  human: { children: 40, actives: 120, seniors: 60 },
  forged: { children: 0, actives: 110, seniors: 0 },
  vess: { children: 40, actives: 100, seniors: 30 },
});

describe('census by people', () => {
  it('stores the Forged and the Vess, and reads the humans as the rest', () => {
    const r = mix();
    expect(residentsOf(residentTotals(r), otherPeoples(r))).toEqual(r);
    expect(peopleCounts(residentsOf({ children: 1, actives: 2, seniors: 3 }, {}))).toEqual({ human: 6, forged: 0, vess: 0 });
    expect(peopleCounts(residentsOf({ children: 1, actives: 2, seniors: 3 }, null)).human).toBe(6);
  });

  it('gives a passenger list the exact ages asked, in the shares of the world', () => {
    const passengers = apportionPeoples(mix(), { children: 32, actives: 132, seniors: 36 });
    expect(passengers).toEqual({
      human: { children: 16, actives: 48, seniors: 24 },
      forged: { children: 0, actives: 44, seniors: 0 },
      vess: { children: 16, actives: 40, seniors: 12 },
    });
    const left = afterDeparture(mix(), passengers);
    for (const people of PEOPLES) for (const age of AGE_KEYS)
      expect(left[people][age] + passengers[people][age]).toBe(mix()[people][age]);
  });

  it('boards the last whole residents of a fractional world and never goes below zero', () => {
    const world: Residents = {
      human: { children: 0.6, actives: 0.6, seniors: 0 }, forged: { children: 0, actives: 0.6, seniors: 0 },
      vess: { children: 0.6, actives: 0.6, seniors: 0.4 },
    };
    const ages = { children: 1, actives: 1, seniors: 0 };
    const passengers = apportionPeoples(world, ages), left = afterDeparture(world, passengers);
    expect(residentTotals(passengers)).toEqual(ages);
    expect(residentTotals(left).children).toBeCloseTo(0.2, 12);
    expect(residentTotals(left).actives).toBeCloseTo(0.8, 12);
    for (const people of PEOPLES) for (const age of AGE_KEYS) expect(left[people][age]).toBeGreaterThanOrEqual(0);
  });

  it('conserves every class over many departures and losses of whole people', () => {
    const rng = new SeededStream('o2-39', 'departures');
    for (let i = 0; i < 400; i++) {
      const world = residentsOf({ children: 90, actives: 260, seniors: 100 }, {
        forged: { actives: rng.uniform(0, 90) },
        vess: { children: rng.uniform(0, 80), actives: rng.uniform(0, 160), seniors: rng.uniform(0, 90) },
      });
      const ages = { children: rng.int(0, 90), actives: rng.int(0, 260), seniors: rng.int(0, 100) };
      const passengers = apportionPeoples(world, ages), left = afterDeparture(world, passengers);
      expect(residentTotals(passengers)).toEqual(ages);
      const after = residentTotals(left);
      expect(after.children).toBeCloseTo(90 - ages.children, 8);
      expect(after.actives).toBeCloseTo(260 - ages.actives, 8);
      expect(after.seniors).toBeCloseTo(100 - ages.seniors, 8);
      expect(passengers.forged.children).toBe(0);
    }
  });

  it('rounds a human census as before, and a mixed one to its own sums', () => {
    const p = { children: 12.34567, actives: 45.67891, seniors: 7.00051 };
    const settled = settleResidents(residentsOf(p, null));
    expect(settled).toMatchObject(settlePyramid(p));
    const mixed = settleResidents(bury(mix(), 17.123456, ['human', 'vess']).left);
    const sums = residentTotals(mixed.residents);
    for (const age of AGE_KEYS) expect(sums[age]).toBeCloseTo(mixed.pyramid[age], 9);
    expect(headcount(mixed.pyramid)).toBeCloseTo(mixed.population, 9);
  });

  it('buries only the peoples who lost their reserve', () => {
    const { left, lost } = bury(mix(), Infinity, ['vess']);
    expect(peopleCounts(left)).toEqual({ human: 220, forged: 110, vess: 0 });
    expect(lost).toEqual({ children: 40, actives: 100, seniors: 30 });
  });

  it('ages a Vess more slowly and never a Forged', () => {
    const { residents, deaths } = ageResidents(mix());
    expect(residents.human.children).toBe(38);
    expect(residents.vess.children).toBe(39);
    expect(residents.vess.actives).toBe(100);
    expect(residents.forged.actives).toBe(110);
    expect(deaths).toBe(3);
  });
});

describe('one table aboard and on a world', () => {
  it('gives an adult the ration of a crew member', () => {
    for (const people of PEOPLES) {
      const alone = residentsOf({ children: 0, actives: 1, seniors: 0 }, people === 'human' ? {} : { [people]: { actives: 1 } });
      const aboard = crewNeeds({ human: 0, forged: 0, vess: 0, [people]: 1 });
      const here = residentNeeds(alone, true, 0);
      expect(here.food).toBe(aboard.food);
      expect(here.meals.human + here.meals.vess).toBe(aboard.food);
      expect(here.water + here.coolant).toBe(aboard.water);
      expect(here.oxygen).toBe(aboard.oxygen);
      expect(here.cells).toBe(aboard.cells);
    }
  });
});

describe('whom the food clock takes', () => {
  const needs = { meals: { human: 1, vess: 0.8 } };
  it('takes the peoples whose ration is not whole, and thirst takes everyone', () => {
    expect(clockPeoples('food', needs, { meals: { human: 1, vess: 0.3 } })).toEqual(['vess']);
    expect(clockPeoples('food', needs, { meals: { human: 0.9, vess: 0.7 } })).toEqual(['human', 'vess']);
    expect(clockPeoples('food', needs, needs)).toEqual([]);
    expect(clockPeoples('water', needs, needs)).toEqual(['human', 'vess']);
  });
});

describe('stores fitted to the peoples', () => {
  const group = residentsOf({ children: 0, actives: 200, seniors: 0 }, { forged: { actives: 50 }, vess: { actives: 50 } });
  it('keeps the stores of a human group', () => {
    expect(foundingSupplies({ food_2: 12, water: 12, oxygen: 8 }).draw).toEqual({ food_2: 12, water: 12, oxygen: 8 });
  });
  it('packs meals and cells for the same number of days', () => {
    const { draw } = foundingSupplies({ food_2: 99, food_3: 99, water: 99, oxygen: 99, fuel_cells: 99 }, [group]);
    const day = residentNeeds(group, true, 0);
    expect(draw!.food_2! / day.meals.human).toBeCloseTo(60, 6);
    expect(draw!.food_3! / day.meals.vess).toBeCloseTo(60, 6);
    expect(draw!.fuel_cells! / day.cells).toBeCloseTo(60, 6);
    expect(draw!.water! / (day.water + day.coolant)).toBeCloseTo(60, 6);
  });
  it('replaces the fine foods by staple rations, which weigh more', () => {
    const { lines, draw } = foundingSupplies({ food_1: 99, water: 99, oxygen: 99 }, [group]);
    expect(lines.filter((line) => line.missing && !line.optional)).toEqual([]);
    expect(draw!.food_1).toBeCloseTo((6 + 2.4) / 0.75, 9);
    expect(draw!.fuel_cells).toBeUndefined();
    expect(foundingSupplies({ food_1: 11, water: 99, oxygen: 99 }, [group]).draw).toBeNull();
  });
  it('adds the lists of several groups', () => {
    const { lines } = packProvisions({}, [group, residentsOf({ children: 0, actives: 200, seniors: 0 }, null)],
      { food: 30, water: 30, oxygen: 20 });
    expect(lines.find((line) => line.key === 'cells')!.tons).toBeCloseTo(1.875, 9);
  });
});

describe('a starting world', () => {
  const ages = { children: 64, actives: 191, seniors: 95 };
  it('draws three peoples within their bounds, the same twice, without moving an age class', () => {
    for (let i = 0; i < 300; i++) {
      const draw = () => { const s = new SeededStream('universe', `mix:${i}`); return starterResidents(ages, (a, b) => s.uniform(a, b)); };
      const r = draw(), counts = peopleCounts(r);
      expect(draw()).toEqual(r);
      expect(residentTotals(r)).toEqual(ages);
      expect(counts.forged / STARTER_POP).toBeGreaterThanOrEqual(STARTER_SHARES.forged[0] - 0.002);
      expect(counts.forged / STARTER_POP).toBeLessThanOrEqual(STARTER_SHARES.forged[1] + 0.002);
      expect(counts.vess / STARTER_POP).toBeLessThanOrEqual(STARTER_SHARES.vess[1] + 0.002);
      expect(counts.human).toBeGreaterThan(counts.vess);
      expect(Object.values(r.human).every((n) => n > 0)).toBe(true);
    }
  });
  it('opens with the same tonnes as before the value of the foods', () => {
    const r = starterResidents(ages, (a, b) => (a + b) / 2), day = residentNeeds(r, false, 0);
    const pack = starterProvisions(r, { food: 32, water: 32, oxygen: 20 });
    const days = pack.food_1! / day.meals.human;
    expect(days).toBeGreaterThan(100);
    expect(pack.food_3! / day.meals.vess).toBeCloseTo(days, 0);
    expect(Math.abs(pack.fuel_cells! / day.cells - days)).toBeLessThan(1);
    expect(pack.water! / (day.water + day.coolant)).toBeGreaterThan(days);
    expect(starterProvisions(residentsOf(stableSplit(350), null), { food: 32, water: 32, oxygen: 20 }))
      .toEqual({ food_1: 32, water: 32, oxygen: 20 });
  });
});
