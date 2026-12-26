/** @spec docs/BACKLOG.md#O2-39 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/DAT.md §14.98 */
import { describe, expect, it } from 'vitest';
import { CHASSIS_COST, chassisCapacity, OVERHAUL_COST, serviceChassis, wearChassis, workshopCrew, workshopDay } from './chassis.js';
import { emptyResidents, settleResidents, type Residents } from './residents.js';

const plenty = { steel_l: 1000, silicon: 1000, fuel_cells: 1000 };
/** A level 1 workshop of a small world has 40 posts and does its best at 28. */
const workshop = (workforce: number) => [{ level: 1, workforce }];
const capacity = (workforce: number) => chassisCapacity(workshop(workforce), 500);
const ask = (day: Partial<Parameters<typeof workshopDay>[0]>) =>
  workshopDay({ worn: 0, order: 0, capacity: capacity(28), stock: plenty, room: 100, ...day });
const forged = (actives: number, seniors = 0): Residents => ({ ...emptyResidents(), forged: { children: 0, actives, seniors } });

/** Days of wear, workshop and census, as the daily tick chains them. */
function live(world: Residents, crew: number, days: number) {
  let r = world, overhauled = 0, worst = 0;
  for (let day = 0; day < days; day++) {
    r = wearChassis(r, 1, 1);
    const shop = ask({ worn: r.forged.seniors, capacity: capacity(crew) });
    overhauled += shop.overhauled;
    r = settleResidents(serviceChassis(r, shop)).residents;
    worst = Math.max(worst, r.forged.seniors);
  }
  return { r, overhauled, worst };
}

describe('the work of a workshop', () => {
  it('works with every crew, best at 70 % of its posts, and is not rounded to a thousand', () => {
    expect(capacity(28)).toBe(4);
    expect(capacity(40)).toBe(0.541);
    for (let crew = 1; crew <= 120; crew++) expect(capacity(crew)).toBeGreaterThanOrEqual(0.48);
    expect(capacity(0)).toBe(0);
    expect(chassisCapacity([], 500)).toBe(0);
  });

  it('overhauls one worn Forged part by part and charges exactly each part', () => {
    const first = ask({ worn: 1, capacity: capacity(40) });
    expect(first).toMatchObject({ overhauled: 0.541, built: 0, hold: null });
    expect(first.bill.steel_l).toBeCloseTo(0.541 * OVERHAUL_COST.steel_l, 12);
    expect(first.bill.silicon).toBeCloseTo(0.541 * OVERHAUL_COST.silicon, 12);
    const second = ask({ worn: 1 - first.overhauled, capacity: capacity(40) });
    expect(second.overhauled).toBe(0.459);
    expect(live(forged(0, 1), 40, 2).r.forged.seniors).toBe(0);
    expect(live(forged(1), 40, 1000).worst).toBeLessThanOrEqual(0.001);
  });

  it('keeps 50 Forged in service over 1,000 days, at all its posts and at 70 % of them', () => {
    for (const crew of [40, 28]) {
      const { r, overhauled, worst } = live(forged(50), crew, 1000);
      expect(worst).toBeLessThanOrEqual(0.002);
      expect(r.forged.actives + r.forged.seniors).toBeCloseTo(50, 6);
      // 1 % of 50 each day.
      expect(overhauled).toBeGreaterThan(499);
      expect(overhauled).toBeLessThanOrEqual(500.001);
    }
  });

  it('does the part that the stock covers and names the material', () => {
    const half = ask({ worn: 1, stock: { ...plenty, steel_l: OVERHAUL_COST.steel_l / 2 } });
    expect(half).toMatchObject({ overhauled: 0.5, hold: 'steel_l' });
    expect(half.bill.steel_l).toBeCloseTo(0.02, 12);
    const built = ask({ order: 5, stock: { ...plenty, fuel_cells: 2.2 * CHASSIS_COST.fuel_cells } });
    expect(built).toMatchObject({ built: 2.2, hold: 'fuel_cells' });
    expect(built.bill.steel_l).toBeCloseTo(2.2 * CHASSIS_COST.steel_l, 12);
  });

  it('never takes more than the stock, nor the silicon kept for the Vess', () => {
    for (const silicon of [0, 0.0000001, 0.013, 0.1, 0.1999, 0.5]) for (const steel of [0, 0.00007, 0.05, 0.3333]) {
      const stock = { ...plenty, silicon, steel_l: steel };
      const day = ask({ worn: 2.7, order: 9, stock, reserve: 0.1 });
      expect(day.bill.steel_l ?? 0).toBeLessThanOrEqual(steel);
      expect(day.bill.silicon ?? 0).toBeLessThanOrEqual(Math.max(0, silicon - 0.1));
    }
  });

  it('ends a standing order on a fraction and pays the order in full, once', () => {
    let order = 1, built = 0, steel = 0;
    for (let day = 0; day < 4; day++) {
      const shop = ask({ order, capacity: capacity(40) });
      order = Math.round((order - shop.built) * 1000) / 1000;
      built += shop.built;
      steel += shop.bill.steel_l ?? 0;
    }
    expect(order).toBe(0);
    expect(built).toBeCloseTo(1, 12);
    expect(steel).toBeCloseTo(CHASSIS_COST.steel_l, 12);
  });

  it('settles what is under one inhabitant: nothing is paid and nothing is named', () => {
    expect(ask({ worn: 0.0007, stock: {} })).toEqual({ overhauled: 0, built: 0, bill: {}, hold: null });
    expect(ask({ worn: 1, stock: { steel_l: 0.00001, silicon: 1 } })).toEqual({ overhauled: 0, built: 0, bill: {}, hold: 'steel_l' });
    expect(ask({ order: 0.3, room: 0.0004 })).toMatchObject({ built: 0, hold: 'room' });
  });
});

describe('the crew of a workshop', () => {
  const state = (workforce: number, population = 500, hands = 1) => workshopCrew(workshop(workforce), population, hands);
  it('tells apart no workshop, no crew, a crew too small and a crew too large', () => {
    expect(workshopCrew([], 500)).toEqual({ state: 'none', crew: 0, best: 0 });
    expect(state(0)).toEqual({ state: 'empty', crew: 0, best: 28 });
    expect(state(4)).toEqual({ state: 'small', crew: 4, best: 28 });
    expect(state(27)).toEqual({ state: 'small', crew: 27, best: 28 });
    expect(state(28)).toEqual({ state: 'best', crew: 28, best: 28 });
    expect(state(40)).toEqual({ state: 'large', crew: 40, best: 28 });
  });
  it('takes both whole neighbours of 70 % as the best, and counts the posts really held', () => {
    // 40 posts grown by the population: 56.57 posts, 70 % is 39.6.
    expect([38, 39, 40, 41].map((crew) => state(crew, 4000).state)).toEqual(['small', 'best', 'best', 'large']);
    expect(state(40, 4000).best).toBe(40);
    expect(state(28, 500, 0.5)).toEqual({ state: 'small', crew: 28, best: 56 });
  });
  it('speaks of the workshop that does the least', () => {
    expect(workshopCrew([...workshop(28), ...workshop(40)], 500)).toEqual({ state: 'large', crew: 40, best: 28 });
    expect(workshopCrew([...workshop(40), ...workshop(0)], 500)).toEqual({ state: 'empty', crew: 0, best: 28 });
  });
});
