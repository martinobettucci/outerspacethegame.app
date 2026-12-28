/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
import { describe, expect, it } from 'vitest';
import { advanceWorks, keptForPeople, newWork, serveWorks, toGrams, usedGrams, workDone, type WorkStore } from './pacedWorks.js';
import { emptyResidents, residentNeeds } from './residents.js';
import { advanceSchool, schoolPlan, schoolRation, schoolWork } from './school.js';
import { tradeTotal } from './trades.js';

const adult = (actives: number) => ({ children: 0, actives, seniors: 0 });
const human = { ...emptyResidents(), human: adult(100) };
const mixed = { human: adult(60), forged: adult(20), vess: adult(20) };
const target = { civilian: 0, engineer: 100, medic: 0, official: 0, soldier: 0 };
const world = (stock: WorkStore['stock'], base: WorkStore['base'] = {}, kept: WorkStore['kept'] = {}): WorkStore =>
  ({ stock, base, kept });
const day = 86_400_000;

it('apportions whole pupils over the adults regardless of children and seniors', () => {
  const pupils = schoolRation({ ...mixed, human: { ...adult(60), children: 9000 }, vess: { ...adult(20), seniors: 500 } }, 8);
  expect(pupils).toEqual({ meals: { human: 0.005, vess: 0.0008 }, cells: 0.0005 });
  expect(schoolRation({ ...emptyResidents(), forged: adult(100) }, 4)).toEqual({ meals: { human: 0, vess: 0 }, cells: 0.001 });
});

it('feeds each people at the common table and never takes other goods', () => {
  const work = schoolWork(mixed, 5, day);
  const served = (stock: WorkStore['stock']) => serveWorks([work], world({ ...stock, fuel_cells: 1 }), day).works[0]!.price;
  expect(served({ food_1: 1, food_2: 1, food_3: 1 })).toEqual({ food_2: 3000, food_3: 800, fuel_cells: 250 });
  expect(served({ food_1: 1, food_3: 1 })).toEqual({ food_1: 4000, food_3: 800, fuel_cells: 250 });
  expect(served({ food_1: 1 })).toEqual({ food_1: 5067, fuel_cells: 250 });
  expect(served({ food_3: 1 })).toEqual({ food_3: 6800, fuel_cells: 250 });
  expect(served({ food_2: 1 })).toEqual({ food_2: 4600, fuel_cells: 250 });
});

it('waits for the whole class, allows no charge at enrolment and respects an older claim', () => {
  const work = schoolWork(mixed, 5, day);
  const before = world({ food_2: 2, food_3: 1 });
  expect(advanceWorks([work], before, day, day)).toMatchObject({
    stock: before.stock, works: [{ doneMs: 0, state: 'waiting', waitingFor: ['fuel_cells'] }],
  });
  const a = newWork({ fuel_cells: 24 }, day, 'older');
  const shared = world({ ...before.stock, fuel_cells: 1 });
  const start = advanceWorks([a, work], shared, 0, day);
  expect(start.stock).toEqual(shared.stock);
  expect(start.works.map(w => w.state)).toEqual(['running', 'waiting']);
});

it('gives an old class one graduation without a charge and honours a changed order at the count', () => {
  const rolls = { target, training: { engineer: 5 } };
  const old = advanceSchool(rolls, human, true, day);
  expect(tradeTotal(old.trades.active)).toBe(5);
  expect(old.work!.doneMs).toBe(0);
  const next = advanceSchool({ ...rolls, target: { ...target, engineer: 0, medic: 100 } }, human, true, day, old.work);
  expect(tradeTotal(next.trades.active)).toBe(0);
  expect(next.trades.training).toEqual({ medic: 5 });
  expect(next.continuing).toBe(false);
  const lost = advanceSchool(rolls, human, false, day, { ...old.work!, doneMs: day });
  expect(lost.work).toBeUndefined();
  expect(tradeTotal(lost.trades.active)).toBe(0);
  expect(lost.trades.target).toEqual(target);
});

describe.each([1, 3600])('a day at ×%i', (speed) => {
  const ms = day / speed;
  it('lets the pupils farm until the harvest can feed a lesson without them', () => {
    const kept = keptForPeople(residentNeeds(human, false, 0));
    const work = schoolWork(human, 5, ms);
    // At full strength the farm makes ten spare kilos a day, less than
    // the residents eat if five farmers leave for the lesson.
    const store = { ...world({ food_2: kept.food_2, carbon: 1 }, { food_2: 0.01, carbon: -0.02 }, kept),
      study: { food_2: -0.015, carbon: 0.004 } };
    const first = serveWorks([work], store, ms);
    expect(first.works[0]!.state).toBe('waiting');
    expect(first.nextMs).toBe(ms / 24);
    const whole = advanceWorks([work], store, 3 * ms, ms);
    expect(whole.works[0]!.doneMs).toBe(ms);
    expect(whole.stock.food_2).toBeCloseTo(kept.food_2! + 0.01, 10);
    expect(whole.stock.carbon).toBeCloseTo(0.944, 10);
    expect(usedGrams(whole.works[0]!)).toEqual({ food_2: 5000 });
    let stock = store.stock, queue = [work];
    for (let minute = 1; minute <= 4320; minute++) {
      const step = Math.round(ms * minute / 1440) - Math.round(ms * (minute - 1) / 1440);
      const part = advanceWorks(queue, { ...store, stock }, step, ms);
      stock = part.stock;
      queue = part.works;
      expect(stock.food_2!).toBeGreaterThanOrEqual(kept.food_2! - 1e-12);
    }
    expect(toGrams(stock)).toEqual(toGrams(whole.stock));
    expect(queue).toEqual(whole.works);
  });

  it('settles every older work at the harvest of the shift actually on duty', () => {
    const kept = keptForPeople(residentNeeds(human, false, 0));
    const older = { ...newWork({ food_2: 0.001 }, ms, 'site'), state: 'running' as const };
    const store = { ...world({ food_1: 1, food_2: kept.food_2 }, { food_2: 0.002 }, kept),
      study: { food_2: -0.002 } };
    const queue = [older, schoolWork(human, 5, ms)];
    const first = serveWorks(queue, store, ms);
    // The farm stops for a day. The class can use staples while the
    // site waits for the next harvest. The reserve must stay intact.
    expect(first.nextMs).toBe(ms);
    expect(first.works.map(w => w.state)).toEqual(['waiting', 'running']);
    const after = advanceWorks(queue, store, 2 * ms, ms);
    expect(after.works.every(workDone)).toBe(true);
    expect(after.stock.food_2!).toBeCloseTo(kept.food_2! + 0.001, 10);
  });

  it('dates the next lesson as soon as the full shift restarts an older site', () => {
    const older = { ...newWork({ food_1: 0.002, food_2: 0.0015 }, ms, 'site'), doneMs: ms * 96 / 100 };
    const store = { stock: { food_1: 0.40025, food_2: 0.300021 }, kept: { food_1: 0.4, food_2: 0.3 },
      base: { food_1: 0.003, food_2: 0.001 }, study: { food_1: -0.002, food_2: -0.002 } };
    const queue = [older, schoolWork(human, 5, ms)];
    const first = serveWorks(queue, store, ms);
    expect(first.works.map(w => w.state)).toEqual(['running', 'waiting']);
    // At 21 g to spare the site can start. Its next boundary comes
    // before delivery and opens a lesson on staple rations.
    expect(first.nextMs! / ms).toBeCloseTo(0.03853, 4);
    const end = advanceWorks(queue, store, first.nextMs!, ms);
    expect(end.works.map(w => w.state)).toEqual(['waiting', 'running']);
    const part = advanceWorks(queue, store, ms / 50, ms);
    const split = advanceWorks(part.works, { ...store, stock: part.stock }, first.nextMs! - ms / 50, ms);
    expect(split.works).toEqual(end.works);
    expect(toGrams(split.stock)).toEqual(toGrams(end.stock));
  });

  it('charges only elapsed teaching, pauses short of the reserve, and finishes exactly once', () => {
    const kept = keptForPeople(residentNeeds(human, false, 0));
    const store = world({ food_2: kept.food_2! + 0.0025 }, {}, kept);
    const work = schoolWork(human, 5, ms);
    const part = advanceWorks([work], store, ms / 4, ms);
    expect(part.stock.food_2).toBeCloseTo(store.stock.food_2! - 0.00125, 10);
    const pause = advanceWorks([work], store, ms * 3, ms);
    const paused = pause.works[0]!;
    expect(paused.state).toBe('waiting');
    expect(paused.doneMs / ms).toBeCloseTo(0.5, 2);
    expect(pause.stock.food_2!).toBeGreaterThanOrEqual(kept.food_2!);
    expect(advanceWorks([paused], { ...store, stock: pause.stock }, 17 * ms, ms).works[0]).toEqual(paused);
    const back = advanceWorks([paused], world({ food_2: pause.stock.food_2! + 1 }, {}, kept), 2 * ms, ms);
    expect(workDone(back.works[0]!)).toBe(true);
    expect(back.stock.food_2).toBeCloseTo(store.stock.food_2! + 1 - 0.005, 10);
  });

  it('one absence and minute readings spend identical grams through food changes and cell outages', () => {
    const stock = { food_1: 1, food_2: 0.0008, food_3: 0.0002, fuel_cells: 0.00006 };
    const store = world(stock, { fuel_cells: 0.00013, food_2: 0.0005 });
    const course = schoolWork(mixed, 5, ms);
    const end = advanceWorks([course], store, 3 * ms, ms);
    let slice = { works: [course], stock: store.stock };
    for (let i = 0; i < 4320; i++) {
      const dt = Math.round(ms * (i + 1) / 1440) - Math.round(ms * i / 1440);
      slice = advanceWorks(slice.works, { ...store, stock: slice.stock }, dt, ms);
    }
    expect(end.turns.some(t => t.turn === 'stopped')).toBe(true);
    expect(end.turns.some(t => t.turn === 'finished')).toBe(true);
    expect(toGrams(slice.stock)).toEqual(toGrams(end.stock));
    expect(slice.works).toEqual(end.works);
    const paid = usedGrams(end.works[0]!);
    for (const good of Object.keys(stock) as (keyof typeof stock)[])
      expect(Math.round((stock[good] + 3 * (store.base[good] ?? 0) - end.stock[good]!) * 1e6)).toBe(paid[good]);
    expect(paid.fuel_cells).toBe(250);
  });

  it('reserves the restart hour as soon as an older job stops on a shared store', () => {
    const first = newWork({ food_1: 0.0015, food_2: 0.001, fuel_cells: 0.00025 }, ms * 7 / 10, 'older');
    const course = schoolWork(mixed, 5, ms);
    const kept = { food_1: 0.1, food_2: 0.2, food_3: 0.15, fuel_cells: 0.08 };
    const store = world({ food_1: 0.100011, food_2: 0.200816, food_3: 0.153649, fuel_cells: 0.080297 },
      { food_1: 0.005437, food_2: -0.001698, food_3: 0.000577, fuel_cells: -0.000171 }, kept);
    const end = advanceWorks([first, course], store, 2 * ms, ms);
    expect(end.works.every(w => w.state === 'waiting')).toBe(true);
    let slice = { works: [first, course], stock: store.stock };
    for (let i = 0; i < 2880; i++) {
      const dt = Math.round(ms * (i + 1) / 1440) - Math.round(ms * i / 1440);
      slice = advanceWorks(slice.works, { ...store, stock: slice.stock }, dt, ms);
    }
    expect(slice.works).toEqual(end.works);
    expect(toGrams(slice.stock)).toEqual(toGrams(end.stock));
  });

  it('wakes on a different food and never debits the protected ration', () => {
    const school = schoolWork(human, 5, ms);
    const kept = keptForPeople(residentNeeds(human, false, 0));
    const before = world({ food_2: kept.food_2 }, { food_1: 1 }, kept);
    const done = advanceWorks([school], before, ms * 2, ms);
    expect(usedGrams(done.works[0]!)).toMatchObject({ food_1: 6667 });
    expect(done.stock.food_2).toBe(kept.food_2);
    expect(done.stock.food_1).toBeCloseTo(2 - 0.006667, 9);
  });

  it('previews the daily menu, the finite bill, cover and first stop including the next count', () => {
    const kept = keptForPeople(residentNeeds(human, false, 0));
    const store = { ...world({ food_2: kept.food_2! + 0.0125 }, {}, kept), queue: [], dayMs: ms };
    const view = schoolPlan({ target }, target, human, store, ms / 2);
    expect(view).toMatchObject({ trained: 0, goal: 100, people: 100, daily: { food_2: 0.005 } });
    expect(view.total.food_2).toBeCloseTo(0.1, 10);
    expect(view.coverDays).toBeCloseTo(2.5);
    expect(view.stop!.atMs / ms).toBeCloseTo(3, 2);
    expect(view.charged.food_2!).toBeLessThanOrEqual(0.0125);
  });

  it('bills the old class only up to the count that replaces it, reduces it or withdraws its school', () => {
    const enrolled = { target, training: { engineer: 5 } };
    const course = { ...schoolWork(human, 5, ms), state: 'running' as const, doneMs: ms / 4 };
    const store = { ...world({ food_2: 1 }), queue: [course], dayMs: ms };
    const medics = { ...target, civilian: 95, engineer: 0, medic: 5 };
    const change = schoolPlan(enrolled, medics, human, store, ms / 4);
    expect(change.days).toBe(1.25);
    expect(change.total.food_2).toBeCloseTo(0.00625, 10);
    expect(change.charged).toEqual(change.total);
    const fewer = schoolPlan(enrolled, { ...target, civilian: 98, engineer: 2 }, human, store, ms / 4);
    expect(fewer.days).toBe(0.75);
    expect(fewer.total.food_2).toBeCloseTo(0.00225, 10);
    expect(fewer.charged).toEqual(fewer.total);
    const lost = schoolPlan(enrolled, target, human, store, ms / 4, { housed: false });
    expect(lost.days).toBe(0.25);
    expect(lost.total.food_2).toBeCloseTo(0.00125, 10);
    expect(lost.charged).toEqual(lost.total);
  });
});
