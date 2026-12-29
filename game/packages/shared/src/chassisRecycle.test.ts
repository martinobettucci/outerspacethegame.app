/** @spec docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
/** @verifies docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
import { describe, expect, it } from 'vitest';
import {
  CHASSIS_COST, chassisCapacity, OVERHAUL_COST, RECYCLE_SHARE, recycleForecast, recycleLimit, recycleReturns,
  recycleTake, recycleWorkersLost, serviceChassis, wearChassis, workshopDay,
} from './chassis.js';
import { emptyResidents, headcount, residentTotals, settleResidents, type Residents } from './residents.js';

const plenty = { steel_l: 1000, silicon: 1000, fuel_cells: 1000 };
const world = (actives: number, seniors: number, humans = 500): Residents => ({
  ...emptyResidents(), human: { children: 0, actives: humans, seniors: 0 }, forged: { children: 0, actives, seniors },
});
const people = (r: Residents) => headcount(residentTotals(r));
const ask = (day: Partial<Parameters<typeof workshopDay>[0]>, recycle?: { order: number; inService: number; population: number }) =>
  workshopDay({ worn: 0, order: 0, capacity: 4, stock: plenty, room: 100, ...day, ...(recycle && { recycle }) });

describe('what recycling gives back', () => {
  it('gives half the steel and silicon of the price for a Forged in service, a quarter for a worn one', () => {
    expect(RECYCLE_SHARE).toEqual({ inService: 0.5, worn: 0.25 });
    expect(recycleReturns({ worn: 0, inService: 10 })).toEqual({
      steel_l: 10 * CHASSIS_COST.steel_l * 0.5, silicon: 10 * CHASSIS_COST.silicon * 0.5,
    });
    expect(recycleReturns({ worn: 10, inService: 0 })).toEqual({
      steel_l: 10 * CHASSIS_COST.steel_l * 0.25, silicon: 10 * CHASSIS_COST.silicon * 0.25,
    });
  });

  it('never gives back a fuel cell, and nothing for nobody', () => {
    expect(recycleReturns({ worn: 7, inService: 3 })).not.toHaveProperty('fuel_cells');
    expect(recycleReturns({ worn: 0, inService: 0 })).toEqual({});
  });

  /** Conservation: never more material back than half of what was put in. */
  it('never gives back more than half of what was put in, over any mix and any number of days', () => {
    for (let seed = 1; seed <= 200; seed++) {
      let x = seed * 7919 % 9973;
      const next = () => (x = (x * 75 + 74) % 65537) / 65537;
      let r = world(Math.round(next() * 40_000) / 1000, Math.round(next() * 9_000) / 1000, Math.round(next() * 20_000) / 1000);
      let order = Math.round(next() * 60_000) / 1000;
      const capacity = Math.round(next() * 8_000) / 1000 + 0.001;
      const start = { ...r.forged };
      const back: Record<string, number> = {};
      for (let day = 0; day < 60 && order > 0; day++) {
        r = wearChassis(r, next(), next());
        const shop = workshopDay({ worn: r.forged.seniors, order: 0, capacity, stock: {}, room: 0,
          recycle: { order, inService: r.forged.actives, population: people(r) } });
        for (const [good, tons] of Object.entries(shop.recycled?.returns ?? {})) back[good] = (back[good] ?? 0) + tons!;
        r = settleResidents(serviceChassis(r, shop)).residents;
        order = shop.recycled?.left ?? 0;
      }
      const gone = start.actives + start.seniors - r.forged.actives - r.forged.seniors;
      for (const [good, tons] of Object.entries(back))
        expect(tons, `${seed} ${good}`).toBeLessThanOrEqual(gone * CHASSIS_COST[good as 'silicon'] * 0.5 + 1e-9);
    }
  });
});

describe('who is taken', () => {
  it('takes the worn ones first, then those in service', () => {
    expect(recycleTake(5, { actives: 40, seniors: 8 }, 500)).toEqual({ worn: 5, inService: 0 });
    expect(recycleTake(12, { actives: 40, seniors: 8 }, 500)).toEqual({ worn: 8, inService: 4 });
    expect(recycleTake(100, { actives: 40, seniors: 8 }, 500)).toEqual({ worn: 8, inService: 40 });
  });

  it('never takes the last inhabitant of a world', () => {
    expect(recycleLimit({ actives: 30, seniors: 10 }, 40)).toBe(39);
    expect(recycleLimit({ actives: 30, seniors: 10 }, 500)).toBe(40);
    expect(recycleLimit({ actives: 1, seniors: 0 }, 1)).toBe(0);
    expect(recycleLimit({ actives: 0.5, seniors: 0 }, 0.5)).toBe(0);
    expect(recycleTake(100, { actives: 30, seniors: 10 }, 40)).toEqual({ worn: 10, inService: 29 });
  });

  it('counts to the inhabitant', () => {
    expect(recycleTake(1.0005, { actives: 3, seniors: 0.4004 }, 500)).toEqual({ worn: 0.4, inService: 0.6 });
  });
});

describe('the day of a workshop with a recycling order', () => {
  it('recycles first, then overhauls, then builds, with one work a day', () => {
    const day = ask({ worn: 3, order: 10, capacity: 4 }, { order: 2, inService: 40, population: 500 });
    // Two worn leave before the overhauls can repair them. One is overhauled, one built.
    expect(day).toMatchObject({ overhauled: 1, built: 1 });
    expect(day.recycled).toMatchObject({ worn: 2, inService: 0, left: 0 });
    expect(day.recycled!.returns).toEqual(recycleReturns({ worn: 2, inService: 0 }));
    expect(day.bill.steel_l).toBeCloseTo(OVERHAUL_COST.steel_l + CHASSIS_COST.steel_l, 12);
  });

  it('leaves nothing for the others when the recycling fills the day', () => {
    const day = ask({ worn: 3, order: 10, capacity: 4 }, { order: 30, inService: 40, population: 500 });
    expect(day).toMatchObject({ overhauled: 0, built: 0, bill: {}, hold: null });
    expect(day.recycled).toMatchObject({ worn: 3, inService: 1, left: 26 });
  });

  it('needs no material: an empty store does not stop it', () => {
    const day = ask({ stock: {}, capacity: 4 }, { order: 6, inService: 40, population: 500 });
    expect(day.recycled).toMatchObject({ inService: 4, left: 2 });
    expect(day.hold).toBeNull();
  });

  it('waits for a crew and keeps the order', () => {
    const day = ask({ capacity: 0 }, { order: 6, inService: 40, population: 500 });
    expect(day).toMatchObject({ hold: 'workshop' });
    expect(day.recycled).toMatchObject({ worn: 0, inService: 0, left: 6, returns: {} });
  });

  it('ends the order when nothing more can be taken', () => {
    expect(ask({}, { order: 6, inService: 2, population: 500 }).recycled).toMatchObject({ inService: 2, left: 0 });
    // One inhabitant stays. A world never loses it by this order.
    expect(ask({}, { order: 6, inService: 3, population: 3 }).recycled).toMatchObject({ inService: 2, left: 0 });
    expect(ask({}, { order: 6, inService: 0, population: 500 }).recycled).toMatchObject({ inService: 0, left: 0 });
  });

  it('says nothing of recycling without an order, as before', () => {
    expect(ask({ worn: 1 })).not.toHaveProperty('recycled');
    expect(ask({ worn: 1 }, { order: 0, inService: 4, population: 40 })).not.toHaveProperty('recycled');
  });

  it('frees a place that the building order can take the same day', () => {
    const day = ask({ order: 4, room: 0, capacity: 4 }, { order: 1, inService: 40, population: 500 });
    expect(day).toMatchObject({ built: 1 });
  });

  it('keeps what is done when the order is stopped, and the rest lives on', () => {
    let r = world(40, 0);
    const first = ask({ capacity: 4 }, { order: 10, inService: 40, population: people(r) });
    r = serviceChassis(r, first);
    expect(r.forged.actives).toBe(36);
    // Order 0: the next day takes nobody.
    r = serviceChassis(r, ask({ capacity: 4 }, { order: 0, inService: 36, population: people(r) }));
    expect(r.forged).toEqual({ children: 0, actives: 36, seniors: 0 });
  });

  it('follows the capacity of the workshops of the world', () => {
    const capacity = chassisCapacity([{ level: 2, workforce: 700 }], 1000);
    const day = ask({ capacity }, { order: 100, inService: 100, population: 500 });
    expect(day.recycled!.inService).toBeCloseTo(capacity, 9);
  });
});

describe('the review before the order', () => {
  const base = { forged: { actives: 40, seniors: 8 }, population: 500, capacity: 4, awake: 1, maintained: 1 };

  it('says who leaves, what comes back and how many days', () => {
    const plan = recycleForecast({ ...base, count: 6 });
    expect(plan).toMatchObject({ take: 6, days: 2 });
    // Wear goes on during the order: the second day finds new worn ones.
    expect(plan.worn).toBe(6);
    expect(plan.inService).toBe(0);
    expect(plan.returns).toEqual(recycleReturns({ worn: plan.worn, inService: plan.inService }));
  });

  it('counts the wear of each day of the order, as the daily count does', () => {
    const plan = recycleForecast({ ...base, forged: { actives: 40, seniors: 0 }, count: 12 });
    let r = world(40, 0), order = 12, worn = 0, days = 0;
    while (order > 0) {
      r = wearChassis(r, 1, 1);
      const shop = ask({ capacity: 4, worn: r.forged.seniors }, { order, inService: r.forged.actives, population: people(r) });
      r = settleResidents(serviceChassis(r, { ...shop, overhauled: 0, built: 0 })).residents;
      worn += shop.recycled!.worn; order = shop.recycled!.left; days++;
    }
    expect(plan.days).toBe(days);
    expect(plan.worn).toBeCloseTo(worn, 2);
  });

  it('takes only what can be taken and gives no time without a crew', () => {
    expect(recycleForecast({ ...base, population: 48, count: 1000 })).toMatchObject({ take: 47 });
    expect(recycleForecast({ ...base, capacity: 0, count: 10 })).toMatchObject({ take: 10, worn: 8, inService: 2, days: null });
  });

  it('counts the posts left empty once the free adults are gone', () => {
    // 100 adults, 90 posts: ten can leave without emptying one.
    expect(recycleWorkersLost({ adults: 100, posts: 90, inService: 4 })).toBe(0);
    expect(recycleWorkersLost({ adults: 100, posts: 90, inService: 10 })).toBe(0);
    expect(recycleWorkersLost({ adults: 100, posts: 90, inService: 25 })).toBe(15);
    expect(recycleWorkersLost({ adults: 100.6, posts: 90, inService: 25 })).toBe(15);
    // Posts already beyond the adults are not the doing of this order.
    expect(recycleWorkersLost({ adults: 80, posts: 90, inService: 5 })).toBe(5);
  });
});
