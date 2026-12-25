/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §6/§12 | docs/BALANCE_LOG.md Round 35 */
import { describe, expect, it } from 'vitest';
import {
  activeCrew, commandDays, crewNeeds, crewOutlook, daysUntil, hostMenus, PEOPLE_NEEDS, scaleWatch, starterStores, storesAfter,
  supplyRoom, supplySlot, VESS_EMERGENCY, watchOf, type Watch,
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
    expect(PEOPLE_NEEDS.forged).toMatchObject({ food: 0, cultured: 0, oxygen: 0, silicon: 0 });
    expect(PEOPLE_NEEDS.human.cells + PEOPLE_NEEDS.vess.cells).toBe(0);
  });
  it('adds the needs of a mixed crew', () => {
    const sum = crewNeeds(mixed);
    expect(sum.water).toBeCloseTo(0.0021, 12);
    expect(sum).toMatchObject({ food: 0.001, cultured: 0.0008, cells: 0.00025, silicon: 0 });
    expect(watchOf(['vess', 'human', 'forged', 'vess'])).toEqual({ human: 1, forged: 1, vess: 2 });
  });
});

describe.each([['human', human, 'crew', 'food'], ['vess', vess, 'crew', 'cultured'],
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
    expect(commandDays({ food: 0, water: 0, oxygen: 0 }, forged, true)).toEqual({ days: 0, key: 'cells' });
  });
});

describe('Vess meals', () => {
  it('falls back on ordinary food and silicon, and says so', () => {
    const stores = { food: 1, water: 1, oxygen: 1, silicon: 5 * VESS_EMERGENCY.silicon };
    const view = crewOutlook(stores, vess);
    expect(view).toMatchObject({ emergency: true, lossKey: 'cultured' });
    expect(view.lossDays).toBeCloseTo(5, 9);
    expect(storesAfter(stores, vess, 5).food).toBeCloseTo(1 - 5 * VESS_EMERGENCY.food, 12);
  });
  it('starves beside ordinary food without silicon', () => {
    expect(crewOutlook({ food: 2, water: 2, oxygen: 2 }, vess)).toMatchObject({ lossDays: 0, lossKey: 'cultured' });
  });
  it('keeps the cultured meals for the Vess while the human has ordinary food', () => {
    const stores = { food: 0.002, cultured: 0.008, water: 1, oxygen: 1 };
    const crew = { human: 1, forged: 0, vess: 1 };
    const later = storesAfter(stores, crew, 2);
    expect(later.food).toBe(0);
    expect(later.cultured).toBeCloseTo(0.008 - 2 * 0.0008, 12);
    // Then both eat from what is left: (0.0064) / (0.001 + 0.0008).
    expect(crewOutlook(stores, crew).lossDays).toBeCloseTo(2 + 0.0064 / 0.0018, 9);
  });
});

describe('reading a reserve late', () => {
  const stores = { food: 0.004, cultured: 0.003, water: 0.05, oxygen: 0.05, cells: 0.001, silicon: 0.0002 };
  it('gives the same tonnes in one pass or in many', () => {
    for (const watch of [mixed, scaleWatch(mixed, 0.5), { human: 2, forged: 3, vess: 1 }]) {
      const once = storesAfter(stores, watch, 5);
      let step = { ...stores, oxygen: stores.oxygen };
      for (let i = 0; i < 50; i++) step = storesAfter(step, watch, 0.1);
      for (const key of ['food', 'cultured', 'water', 'oxygen', 'cells', 'silicon'] as const)
        expect(step[key]).toBeCloseTo(once[key], 10);
    }
  });
  it('does not let a hull older than its air reserve suffocate', () => {
    expect(crewOutlook({ food: 1, water: 2, oxygen: null }, human)).toMatchObject({ lossKey: 'food' });
    expect(crewOutlook({ food: 1, water: 2, oxygen: 0 }, human)).toMatchObject({ lossKey: 'oxygen', lossDays: 0 });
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
    expect(supplySlot('food_3', human)).toBe('food');
    expect(supplySlot('food_3', mixed)).toBe('cultured');
    expect(supplySlot('silicon', mixed)).toBe('silicon');
    expect(supplySlot('silicon', human)).toBeNull();
    expect(supplySlot('food_1', forged)).toBeNull();
    expect(supplySlot('oxygen', forged)).toBeNull();
    expect(supplyRoom(vess, 14)).toMatchObject({ food: 0.014, cells: 0 });
  });
  it('keeps the cells of the crew apart from the drive tank', () => {
    const ship = { hullCategory: 'cargo', hullSize: 's', accessories: [], fuelType: 'cold', fuel: { cold: 10 },
      tankU: 60, crewPeople: forged, survival: { food: 0, water: 0, oxygen: 0, cells: 0.001 } };
    expect(reserveGauge(ship, 'fuel_cells')).toMatchObject({ slot: 'cells', amount: 0.001 });
    expect(reserveGauge(ship, 'fuel_cells')!.capacity).toBeCloseTo(14 * PEOPLE_NEEDS.forged.cells, 12);
    expect(reserveGauge(ship, 'fuel_cold')).toMatchObject({ slot: 'fuel', room: 50 });
    expect(reserveGauge(ship, 'fuel_hot')).toBeNull();
    expect(reserveGauge(ship, 'food_1')).toBeNull();
  });
});

describe('what a host lays out', () => {
  it('serves each people its own diet, and a Vess the emergency one second', () => {
    expect(hostMenus('forged', 2, true)).toEqual([[
      { kind: 'water', family: ['water'], tonnes: 2 * PEOPLE_NEEDS.forged.water },
      { kind: 'cells', family: ['fuel_cells'], tonnes: 2 * PEOPLE_NEEDS.forged.cells },
    ]]);
    const [normal, emergency] = hostMenus('vess', 1, false);
    expect(normal!.map((c) => c.kind)).toEqual(['food', 'water']);
    expect(normal![0]!.family).toEqual(['food_3']);
    expect(emergency!.map((c) => c.kind)).toEqual(['food', 'water', 'silicon']);
    expect(emergency![0]!.family).not.toContain('food_3');
    expect(hostMenus('human', 1, true)[0]![0]!.family).toContain('food_3');
  });
});

describe('the day on which one reserve reaches a level', () => {
  it('starts to fall when the reserve before it runs out', () => {
    const stores = { food: 0.01, cultured: 0.0008 * 5, water: 1, oxygen: 1, silicon: 1 };
    expect(daysUntil(stores, vess, 'cultured', 0)).toBeCloseTo(5, 9);
    expect(daysUntil(stores, vess, 'food', 0.004)).toBeCloseTo(5 + 6, 9);
    expect(daysUntil(stores, vess, 'cells', 0)).toBe(0);
  });
  it('never comes for a reserve that nobody draws on', () => {
    expect(daysUntil({ food: 1, water: 1, oxygen: 1, cells: 1 }, human, 'cells', 0)).toBeNull();
    expect(daysUntil({ food: 0, water: 1, oxygen: 0, cells: 0 }, forged, 'water', 0)).toBeNull();
  });
});

describe('the gauges of a flight programme', () => {
  const hull = { hullCategory: 'cargo', hullSize: 's', accessories: [] };
  it('counts meals of either diet and never waits for a reserve nobody uses', () => {
    const survival = { food: 0, cultured: 7 * 0.0008, water: 0, oxygen: null };
    expect(reserveFill({ ...hull, crewPeople: vess, survival }, 'food')).toBeCloseTo(0.5, 9);
    expect(reserveFill({ ...hull, crewPeople: vess, survival }, 'oxygen')).toBeNull();
    expect(reserveFill({ ...hull, crewPeople: forged, survival }, 'food')).toBe(1);
    expect(reserveFill({ ...hull, crewPeople: forged, survival }, 'water')).toBe(0);
    expect(reserveFill({ ...hull, crewPeople: { human: 0, forged: 0, vess: 0 }, survival }, 'food')).toBeNull();
  });
});

describe('a reserve that outlasts the crew', () => {
  it('keeps its own date after another one ran out', () => {
    const stores = { food: 0.041, water: 0.01, oxygen: 0.0042 };
    const watch = { human: 1, forged: 0, vess: 0 };
    expect(crewOutlook(stores, watch).lossDays).toBeCloseTo(7, 9);
    expect(daysUntil(stores, watch, 'food', 0)).toBeCloseTo(41, 9);
    expect(daysUntil(stores, watch, 'water', 0)).toBeCloseTo(10, 9);
    expect(storesAfter(stores, watch, 20)).toMatchObject({ water: 0, oxygen: 0 });
    expect(storesAfter(stores, watch, 20).food).toBeCloseTo(0.021, 9);
  });
});
