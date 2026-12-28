/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
import { kedgeFuel } from './conversions.js';
import { builtMs } from './works.js';
import { describe, expect, it } from 'vitest';
import { advanceWorks, newWork, steelChoices, usedGrams, abandonReturns, outlook, serveWorks, type PacedWork } from './pacedWorks.js';

describe.each([1, 3600])('steel of a visitor at ×%i', scale => {
  const hour = 3600000 / scale, day = 24 * hour;
  const job = () => ({ ...newWork({ steel_l: 1 }, 10 * hour, 'visitor'), ...steelChoices(10, { steel_l: 1 }) });
  const stock = (steel_l: number, steel_h: number) => ({ stock: { steel_l, steel_h }, kept: {}, base: {} });
  it('switches metal on the same clock, without starting a lesson or taking a gram from the private floor', () => {
    const launch = advanceWorks([job()], stock(1.3, 0.1), 8 * hour, day);
    const w = launch.works[0]!, paid = usedGrams(w);
    expect(launch.studyMs).toBe(0);
    expect(w.state).toBe('waiting');
    expect(w.doneMs).toBeGreaterThan(4 * hour);
    expect(w.doneMs).toBeLessThan(5 * hour);
    expect(paid.steel_l).toBeGreaterThan(290000);
    expect(paid.steel_h).toBeGreaterThan(95000);
    expect(launch.stock.steel_l).toBeGreaterThanOrEqual(1);
    expect(Math.round(launch.stock.steel_l! * 1e6) + paid.steel_l!).toBe(1300000);
    expect(Math.round(launch.stock.steel_h! * 1e6) + paid.steel_h!).toBe(100000);
    expect(abandonReturns(w)).toEqual({ steel_l: Math.floor(paid.steel_l! / 2) / 1e6,
      steel_h: Math.floor(paid.steel_h! / 2) / 1e6 });
    const resume = advanceWorks([w], stock(launch.stock.steel_l!, 0.5), 10 * hour, day);
    expect(resume.works[0]!.doneMs).toBe(w.totalMs);
    // The light steel left above the floor can cover the very last fraction.
    const final = usedGrams(resume.works[0]!);
    expect(final.steel_l).toBeLessThanOrEqual(300000);
    expect(Math.round(resume.stock.steel_l! * 1e6) + final.steel_l!).toBe(1300000);
    expect(Math.round(resume.stock.steel_h! * 1e6) + final.steel_h! - paid.steel_h!).toBe(500000);
    expect(final.steel_l! + 2 * final.steel_h!).toBeGreaterThanOrEqual(999998);
  });
  it('leaves the port floor available to its owner and resumes on heavy steel alone', () => {
    const local = newWork({ steel_l: 1 }, 2 * hour, 'local');
    const jobs = advanceWorks([job(), local], stock(1, 0), 2 * hour, day);
    expect(jobs.works.map(w => w.doneMs)).toEqual([0, 2 * hour]);
    expect(jobs.stock.steel_l).toBeCloseTo(0, 9);
    const again = advanceWorks(jobs.works, stock(0, 1), 2 * hour, day);
    expect(usedGrams(again.works[0]!)).toEqual({ steel_h: 100000 });
    expect(again.studyMs).toBe(0);
  });
});

describe.each([1, 3600])('one works clock at ×%i', scale => {
  const hour = 3600000 / scale, day = 24 * hour;
  const make = (id: string, extra: Partial<PacedWork> = {}) =>
    ({ ...newWork({ ore: 1 }, hour, id), line: 'deck', ...extra });
  const store = { stock: { ore: 4 }, base: {}, kept: {} };
  it('serves one job per line and uses the rest of the same time for the next', () => {
    const step = advanceWorks([make('old'), make('young'), make('other', { line: 'other' })], store, 1.5 * hour, day);
    expect(step.works.map(w => w.doneMs)).toEqual([hour, hour / 2, hour]);
    expect(step.stock.ore).toBeCloseTo(1.5, 6);
    expect(step.turns.filter(t => t.id === 'young' && t.turn === 'started')[0]?.atMs).toBe(hour);
  });
  it('holds a line for its missing input, releases it only on suspension', () => {
    const old = make('old', { price: { water: 1000000 } });
    expect(serveWorks([old, make('young')], store, day).works.map(w => w.state)).toEqual(['waiting', 'waiting']);
    const step = advanceWorks([{ ...old, state: 'suspended' }, make('young')], store, hour, day);
    expect(step.works.map(w => w.doneMs)).toEqual([0, hour]);
    expect(step.stock.ore).toBe(3);
  });
  it('stops at a physical handover until the next point is checked', () => {
    const step = advanceWorks([make('course', { limitMs: hour / 2 })], store, 3 * day, day);
    expect(step.works[0]).toMatchObject({ doneMs: hour / 2, state: 'waiting' });
    expect(step.stock.ore).toBe(3.5);
    expect(step.turns.some(t => t.turn === 'finished')).toBe(false);
  });
  it('forecasts across future check points but never shows progress through an unchecked one', () => {
    const job = make('course', { limitMs: hour / 2 });
    expect(outlook([job], store, day).get(job.id)?.endMs).toBe(hour);
    const reading = { ...job, state: 'running' as const, asOf: new Date(0).toISOString(), stop: null };
    expect(builtMs(reading, hour)).toBe(hour / 2);
    const blocked = { ...job, doneMs: hour / 2 };
    expect(outlook([blocked], store, day).get(job.id)?.endMs).toBeNull();
    const younger = make('other', { line: 'other', price: { ore: 500000 } });
    const low = { ...store, stock: { ore: 1.2 } };
    expect(outlook([job, younger], low, day).get(younger.id)?.endMs).toBeNull();
  });
  it('returns half of whole used grams, including a bill below one kilogram', () => {
    const work = make('repair', { price: { ore: 15 }, doneMs: hour / 2 });
    expect(usedGrams(work)).toEqual({ ore: 7 });
    expect(abandonReturns(work)).toEqual({ ore: 0.000003 });
  });
});

it('quotes only the last fraction of a winch tank in whole grams, including an empty rescue', () => {
  expect(kedgeFuel('cold', 1)).toBeNull();
  expect(kedgeFuel('hot', 0)).toEqual({ fuel_hot: 0 });
  expect(kedgeFuel('gas', 0.9999997)).toEqual({ fuel_gas: 0.999999 });
  expect(kedgeFuel('cold', 0.5)).toEqual({ fuel_cold: 0.5 });
});
