/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §6/§12 | docs/BALANCE_LOG.md Round 35 */
import { describe, expect, it } from 'vitest';
import {
  activeCrew, commandDays, crewNeeds, crewOutlook, daysUntil, hostMenus, PEOPLE_NEEDS, scaleWatch, starterStores, storesAfter,
  SUPPLY_KEYS,  supplyRoom, supplySlot, watchOf, type Watch,
} from './crewSupplies.js';
import { POP_NEEDS_PER_1000_PER_DAY } from './formulas.js';
import { OXYGEN_PER_1000_PER_DAY } from './popv2.js';
import { reserveFill, reserveGauge } from './reserves.js';

const human: Watch = { human: 1, forged: 0, vess: 0 };
const forged: Watch = { human: 0, forged: 1, vess: 0 };
const vess: Watch = { human: 0, forged: 0, vess: 1 };
const mixed: Watch = { human: 1, forged: 1, vess: 1 };

describe('one table for a person aboard and on a world', () => {
  it('gives a human aboard the ration of a resident', () => {
    expect(PEOPLE_NEEDS.human.food * 1000).toBeCloseTo(POP_NEEDS_PER_1000_PER_DAY.food, 12);
    expect(PEOPLE_NEEDS.human.water * 1000).toBeCloseTo(POP_NEEDS_PER_1000_PER_DAY.water, 12);
    expect(PEOPLE_NEEDS.human.oxygen * 1000).toBeCloseTo(OXYGEN_PER_1000_PER_DAY, 12);
  });
  it('never feeds or airs a Forged, and never charges another people', () => {
    expect(PEOPLE_NEEDS.forged).toMatchObject({ food: 0, oxygen: 0 });
    expect(PEOPLE_NEEDS.human.cells + PEOPLE_NEEDS.vess.cells).toBe(0);
  });
  it('adds the needs of a mixed crew', () => {
    const sum = crewNeeds(mixed);
    expect(sum.water).toBeCloseTo(0.0021, 12);
    expect(sum).toMatchObject({ food: expect.closeTo(0.0018, 12), cells: 0.00025 });
    expect(watchOf(['vess', 'human', 'forged', 'vess'])).toEqual({ human: 1, forged: 1, vess: 2 });
  });
});

describe.each([['human', human, 'crew', 'food'], ['vess', vess, 'crew', 'food'],
  ['forged', forged, 'standby', 'cells']] as const)('%s alone', (_, watch, kind, key) => {
  it('lives as many days as the allowance packs, then loses one named function', () => {
    const view = crewOutlook(starterStores(watch, 200), watch);
    expect(view.next).toMatchObject({ kind, key });
    expect(view.next!.days).toBeCloseTo(200, 8);
  });
});

describe('the Forged on standby', () => {
  const pack = starterStores(forged, 10);
  it('stops without cells, draws nothing more and never dies', () => {
    const late = storesAfter({ ...pack, water: 1 }, forged, 500);
    expect(late.cells).toBe(0);
    expect(late.water).toBeCloseTo(1 - 10 * PEOPLE_NEEDS.forged.water, 12);
    expect(crewOutlook(late, forged)).toMatchObject({ standby: true, lossDays: null, next: null });
    expect(activeCrew(late, forged)).toBe(0);
  });
  it('stops without coolant too, and wakes on a delivery', () => {
    expect(crewOutlook({ ...pack, water: 0 }, forged).standby).toBe(true);
    expect(activeCrew({ ...pack, cells: 0.001 }, forged)).toBe(1);
  });
  it('leaves the living crew at work', () => {
    const stores = { ...starterStores(mixed, 9), cells: 3 * PEOPLE_NEEDS.forged.cells };
    const view = crewOutlook(stores, mixed);
    expect(view.next).toMatchObject({ kind: 'standby', key: 'cells' });
    expect(view.standbyDays).toBeCloseTo(3, 9);
    // The coolant saved after day three no longer binds: food still ends on day nine.
    expect(view.lossDays).toBeCloseTo(9, 8);
    expect(activeCrew({ ...stores, cells: 0 }, mixed)).toBe(2);
  });
  it('limits a flight only when the hull needs their hands', () => {
    const stores = { ...starterStores(mixed, 9), cells: 3 * PEOPLE_NEEDS.forged.cells };
    expect(commandDays(stores, mixed, true)).toMatchObject({ key: 'cells' });
    expect(commandDays(stores, mixed, false)!.days).toBeCloseTo(9, 8);
    expect(commandDays({ water: 0, oxygen: 0 }, forged, true)).toEqual({ days: 0, key: 'cells' });
  });
});

describe('the meals aboard', () => {
  it('feeds a Vess from staple rations, then from preserved food, by their value', () => {
    const stores = { food_1: 0.0032, food_2: 0.0016, water: 1, oxygen: 1 };
    const view = crewOutlook(stores, vess);
    // Three days of staple rations, one of preserved food.
    expect(view).toMatchObject({ lossKey: 'food', eaten: { vess: { food_1: expect.closeTo(0.0008 / 0.75, 12) } } });
    expect(view.lossDays).toBeCloseTo(3 + 1, 9);
    expect(storesAfter(stores, vess, 3)).toMatchObject({ food_1: 0, food_2: expect.closeTo(0.0016, 12) });
  });
  it('needs no silicon', () => {
    expect(crewNeeds(vess)).not.toHaveProperty('silicon');
    expect(starterStores(vess, 1)).not.toHaveProperty('silicon');
  });
  it('keeps the fine food of each people while the other has its own', () => {
    const stores = { food_2: 0.002, food_3: 0.008, water: 1, oxygen: 1 };
    const crew = { human: 1, forged: 0, vess: 1 };
    const later = storesAfter(stores, crew, 2);
    expect(later.food_2).toBe(0);
    expect(later.food_3).toBeCloseTo(0.008 - 2 * 0.0008, 12);
    // Then both eat cultured meals: the human needs twice its ration.
    expect(crewOutlook(stores, crew).lossDays).toBeCloseTo(2 + 0.0064 / 0.0028, 9);
  });
  it('packs the fine food of each people', () => {
    expect(starterStores(mixed, 10)).toMatchObject({ food_1: 0, food_2: expect.closeTo(0.01, 12), food_3: expect.closeTo(0.008, 12) });
  });
});

describe('reading a reserve late', () => {
  const stores = { food_1: 0.002, food_2: 0.004, food_3: 0.003, water: 0.05, oxygen: 0.05, cells: 0.001 };
  it('gives the same tonnes in one pass or in many', () => {
    for (const watch of [mixed, scaleWatch(mixed, 0.5), { human: 2, forged: 3, vess: 1 }]) {
      const once = storesAfter(stores, watch, 5);
      let step = { ...stores, oxygen: stores.oxygen };
      for (let i = 0; i < 50; i++) step = storesAfter(step, watch, 0.1);
      for (const key of SUPPLY_KEYS)
        expect(step[key]).toBeCloseTo(once[key], 10);
    }
  });
  it('does not let a hull older than its air reserve suffocate', () => {
    expect(crewOutlook({ food_2: 1, water: 2, oxygen: null }, human)).toMatchObject({ lossKey: 'food' });
    expect(crewOutlook({ food_2: 1, water: 2, oxygen: 0 }, human)).toMatchObject({ lossKey: 'oxygen', lossDays: 0 });
  });
  it('draws nothing with nobody aboard', () => {
    const empty = { human: 0, forged: 0, vess: 0 };
    expect(crewOutlook(stores, empty).next).toBeNull();
    expect(storesAfter(stores, empty, 99)).toMatchObject(stores);
  });
});

describe('reserves and goods', () => {
  it('opens a reserve only for the people who live on it', () => {
    expect(supplySlot('fuel_cells', forged)).toBe('cells');
    expect(supplySlot('fuel_cells', vess)).toBeNull();
    expect(supplySlot('food_3', human)).toBe('food_3');
    expect(supplySlot('food_1', mixed)).toBe('food_1');
    expect(supplySlot('silicon', mixed)).toBeNull();
    expect(supplySlot('food_1', forged)).toBeNull();
    expect(supplySlot('oxygen', forged)).toBeNull();
    expect(supplyRoom({}, vess, 14, 'cells')).toBe(0);
    expect(supplyRoom({ water: 0.0008 }, vess, 14, 'water')).toBeCloseTo(13 * 0.0008, 12);
    // One room for the three foods, in days of real meals.
    expect(supplyRoom({ food_3: 7 * 0.0008 }, vess, 14, 'food_1')).toBeCloseTo((7 * 0.0008) / 0.75, 9);
  });
  it('keeps the cells of the crew apart from the drive tank', () => {
    const ship = { hullCategory: 'cargo', hullSize: 's', accessories: [], fuelType: 'cold', fuel: { cold: 10 },
      tankU: 60, crewPeople: forged, survival: { water: 0, oxygen: 0, cells: 0.001 } };
    expect(reserveGauge(ship, 'fuel_cells')).toMatchObject({ slot: 'cells', amount: 0.001 });
    expect(reserveGauge(ship, 'fuel_cells')!.capacity).toBeCloseTo(14 * PEOPLE_NEEDS.forged.cells, 12);
    expect(reserveGauge(ship, 'fuel_cold')).toMatchObject({ slot: 'fuel', room: 50 });
    expect(reserveGauge(ship, 'fuel_hot')).toBeNull();
    expect(reserveGauge(ship, 'food_1')).toBeNull();
  });
});

describe('what a host lays out', () => {
  it('serves each people its own needs, and the fine food of the other one last', () => {
    expect(hostMenus('forged', 2, true)).toEqual([{ foods: [], courses: [
      { kind: 'water', tonnes: 2 * PEOPLE_NEEDS.forged.water },
      { kind: 'cells', tonnes: 2 * PEOPLE_NEEDS.forged.cells },
    ] }]);
    const [first, second] = hostMenus('vess', 1, false);
    expect(first!.courses.map((c) => c.kind)).toEqual(['food', 'water']);
    expect(first!.foods).toEqual(['food_3', 'food_1']);
    expect(second!.foods).toEqual(['food_3', 'food_1', 'food_2']);
    expect(hostMenus('human', 1, true)[0]!.foods).toEqual(['food_2', 'food_1']);
  });
});

describe('the day on which one reserve reaches a level', () => {
  it('starts to fall when the reserve before it runs out', () => {
    const stores = { food_1: 0.0128, food_3: 0.0008 * 5, water: 1, oxygen: 1 };
    expect(daysUntil(stores, vess, 'food_3', 0)).toBeCloseTo(5, 9);
    expect(daysUntil(stores, vess, 'food_1', 0.0064)).toBeCloseTo(5 + 6, 9);
    expect(daysUntil(stores, vess, 'cells', 0)).toBe(0);
  });
  it('never comes for a reserve that nobody draws on', () => {
    expect(daysUntil({ food_2: 1, water: 1, oxygen: 1, cells: 1 }, human, 'cells', 0)).toBeNull();
    expect(daysUntil({ water: 1, oxygen: 0, cells: 0 }, forged, 'water', 0)).toBeNull();
  });
});

describe('the gauges of a flight programme', () => {
  const hull = { hullCategory: 'cargo', hullSize: 's', accessories: [] };
  it('counts the three foods in real meals and never waits for a reserve nobody uses', () => {
    const survival = { food_1: 3.5 * 0.0008 / 0.75, food_3: 3.5 * 0.0008, water: 0, oxygen: null };
    expect(reserveFill({ ...hull, crewPeople: vess, survival }, 'food')).toBeCloseTo(0.5, 9);
    expect(reserveFill({ ...hull, crewPeople: vess, survival }, 'oxygen')).toBeNull();
    expect(reserveFill({ ...hull, crewPeople: forged, survival }, 'food')).toBe(1);
    expect(reserveFill({ ...hull, crewPeople: forged, survival }, 'water')).toBe(0);
    expect(reserveFill({ ...hull, crewPeople: { human: 0, forged: 0, vess: 0 }, survival }, 'food')).toBeNull();
  });
});

describe('a reserve that outlasts the crew', () => {
  it('keeps its own date after another one ran out', () => {
    const stores = { food_2: 0.041, water: 0.01, oxygen: 0.0042 };
    const watch = { human: 1, forged: 0, vess: 0 };
    expect(crewOutlook(stores, watch).lossDays).toBeCloseTo(7, 9);
    expect(daysUntil(stores, watch, 'food_2', 0)).toBeCloseTo(41, 9);
    expect(daysUntil(stores, watch, 'water', 0)).toBeCloseTo(10, 9);
    expect(storesAfter(stores, watch, 20)).toMatchObject({ water: 0, oxygen: 0 });
    expect(storesAfter(stores, watch, 20).food_2).toBeCloseTo(0.021, 9);
  });
});
