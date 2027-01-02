/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DAT.md §14.154 */
import { afterEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import {
  advanceWorks, emptyResidents, keptForPeople, residentNeeds, schoolWork, toGrams, tradeFactor, usedGrams,
  worldTable, type ResourceBundle, type ResourceFlow,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { frenchReport, schoolStop } from '../../src/messages/combatMail.js';
import { resourceLedger } from '../../src/services/resourceLedger.js';
import { bringWorks, dayMs, schoolClock, serveSites, type SchoolClock } from '../../src/services/works.js';
import { populationDay } from '../../src/sim/ageForecast.js';
import { foodDates, populationIndicators, survivalForecasts } from '../../src/sim/population.js';
import { loadProductionSnapshot } from '../../src/sim/rebase.js';
import { isRelieved, isStarving } from '../../src/sim/survival.js';

const speed = config.TIME_SCALE;
afterEach(() => { config.TIME_SCALE = speed; });
const human = { ...emptyResidents(), human: { children: 0, actives: 100, seniors: 0 } };
const kept = keptForPeople(residentNeeds(human, false, 0));
const epoch = new Date(0);
const enrolled = { target: { engineer: 5, civilian: 95, medic: 0, official: 0, soldier: 0 }, training: { engineer: 5 } };

/** Read the real production, health and forecast functions over fixed rows.
 * The current count, the next count and the stock all use the same origin. */
async function world(stock: ResourceBundle, school?: SchoolClock, now = 0, housed = true, post = 95, sites: object[] = []) {
  const rows = (sql: string) => {
    if (sql.includes('FROM bodies')) return [{ id: 'W', owner_id: 'P', size: 's', quality: 'B', climate: 'temperate',
      population: 100, pop_children: 0, pop_seniors: 0, pop_as_of: epoch, awaiting_founders: false,
      config: { school }, trades: school ? enrolled : {} }];
    if (sql.includes('FROM planet_stock')) return Object.entries(stock).map(([resource, amount_t]) => ({
      resource, amount_t, rate_t_per_day: 0, as_of: epoch,
    }));
    if (sql.includes('FROM buildings')) return housed ? [{ id: 'home', key: 'residential', level: 1, status: 'active',
      run_pct: 100, workforce: post, config: {}, staffed_at: epoch }] : [];
    if (sql.includes('FROM works')) return sites;
    if (/FROM (deposits|works|sleeping_worlds|ships|npcs|port_receipts)/.test(sql)) return [];
    throw Error('Unexpected query ' + sql);
  };
  const reader = { query: async (sql: string) => ({ rows: rows(sql) }) } as unknown as pg.PoolClient;
  return (await loadProductionSnapshot(reader, 'W', now))!;
}

describe.each([1, 3600])('school on the rates of a world at ×%i', (scale) => {
  it('shows a finite extra line while leaving the ration, employment and clock rules alone', async () => {
    config.TIME_SCALE = scale;
    const day = dayMs();
    const stock = { food_2: 1, water: 10, steel_l: 4 };
    const bare = await world(stock);
    const snap = await world(stock, schoolClock(schoolWork(human, 5, day), 0));
    expect(snap.stocks).toMatchObject(stock);
    expect(snap.works.school).toMatchObject({ state: 'running', doneMs: 0 });
    expect(snap.works.nextMs).toBe(day);
    expect(snap.hands).toBeLessThan(bare.hands);
    expect(snap.rates.popConsumption).toEqual(bare.rates.popConsumption);
    expect(snap.rates.stockRates.food_2).toBeCloseTo(-0.105, 10);
    expect(snap.rates.stockRates.steel_l ?? 0).toBe(0);
    expect(resourceLedger(snap, 1000, 0).food_2!.used).toContainEqual({ source: { kind: 'training' }, tPerDay: 0.005 });
    expect(worldTable(snap.rates).arrivals.food_2).toBeCloseTo(0, 10);
    expect(isStarving(snap, 'food')).toBe(false);
    expect(isRelieved(snap, 'food')).toBe(true);
    expect(populationIndicators(snap).unemploymentRate).toBeCloseTo(populationIndicators(bare).unemploymentRate, 10);
    const daily = populationDay({ ...snap, unempOverDays: 4 }, day, scale, 0);
    expect(daily.newIllness).toBe(0);
    expect(daily.unempOverDays).toBe(0);
    expect(daily.counters.deaths.actives).toBe(0);
    // The class reserves a single payment. Read the same shift with those
    // meals already paid, then follow the changing number of diners.
    const paid = structuredClone(snap);
    paid.trades = {};
    delete paid.works.school;
    paid.shift!.world.stocks.food_2 = paid.stocks.food_2 = 1 - 0.005;
    const days = foodDates(paid).ration!;
    expect(days).toBeGreaterThan(9);
    expect(days).toBeLessThan(9.95);
    expect(foodDates(snap).ration).toBeCloseTo(days, 8);
    const alarm = survivalForecasts(snap, 0, scale).food!;
    expect(Date.parse(alarm.dryAt!)).toBeCloseTo(days * day, -1);
    expect(tradeFactor('extract:ore', snap.trades.active, 100)).toBe(1);
  });

  it('leaves hands and reserves alone while waiting, including relief of an existing clock', async () => {
    config.TIME_SCALE = scale;
    for (const food_2 of [0, 0.02, 0.1, 0.3]) {
      const stocks = { food_2, water: 10, steel_l: 100 };
      const bare = await world(stocks);
      const snap = await world(stocks, schoolClock(schoolWork(human, 5, dayMs()), 0));
      expect(snap.works.school?.state).toBe('waiting');
      expect(snap.hands).toBe(bare.hands);
      expect(snap.rates.flows).toEqual(bare.rates.flows);
      expect(isStarving(snap, 'food')).toBe(isStarving(bare, 'food'));
      expect(isRelieved(snap, 'food')).toBe(isRelieved(bare, 'food'));
      expect(foodDates(snap)).toEqual(foodDates(bare));
    }
  });

  it('gives a site the same crew whether the class is taught or waits for food', async () => {
    config.TIME_SCALE = scale;
    const day = dayMs();
    const site = (state: string) => ({ id: 'site', building_id: 'depot', kind: 'build', price: { ore: 1e6 }, prepaid: false,
      total_ms: day, done_ms: 0, state, waiting_for: [], as_of: epoch, turn_at: null, started_at: epoch, told_at: null,
      completes_at: null, target: 1, learned: [], progress_step: null, workers: state === 'suspended' ? 0 : 97,
      requested_workers: state === 'suspended' ? 0 : 97,
      terms: { level: 1, dayMs: day, industry: 1, engineer: 0, agreed: true } });
    const store = { water: 10, ore: 4 };
    const at = (food: number, state = 'running') => world({ ...store, food_2: food },
      schoolClock(schoolWork(human, 5, day), 0), 0, true, 2, [site(state)]);
    const taught = await at(1), hungry = await at(0.3);
    expect(taught.works.school!.state).toBe('running');
    expect(hungry.works.school!.state).toBe('waiting');
    for (const snap of [taught, hungry])
      expect(snap.works.works[0]).toMatchObject({ state: 'running', workers: 95, requestedWorkers: 97 });
    // The order of the player outlives everything the school does.
    expect((await at(1, 'suspended')).works.works[0]).toMatchObject({ state: 'suspended', workers: 0, doneMs: 0 });
  });

  it('uses the right number of hands on either side of a late school edge', () => {
    config.TIME_SCALE = scale;
    const day = dayMs();
    const rates = (food: number, ore: number) => ({
      stockRates: { food_2: food, ore }, depositRates: { ore: -ore }, flows: [] as ResourceFlow[],
    });
    for (const extra of [0, 0.02]) {
      const stock = { food_2: kept.food_2! + extra, ore: 0 };
      const normal = rates(0.01, 0.2), lesson = rates(-0.005, 0.15);
      const row = schoolClock(schoolWork(human, 5, day), 0);
      const ready = serveSites([row], stock, kept, normal, true, lesson);
      expect(ready.school!.state).toBe(extra ? 'running' : 'waiting');
      expect(ready.nextMs).toBe(extra ? day : day / 24);
      const current = extra ? lesson : normal;
      const line = (amount: number, ratePerDay: number) => ({ amount, ratePerDay, asOfMs: 0 });
      const lines = { food_2: line(stock.food_2, current.stockRates.food_2), ore: line(0, current.stockRates.ore) };
      const deposits = { amounts: { ore: 0 }, lines: { ore: line(4, current.depositRates.ore) } };
      const [end] = bringWorks([{ ...ready.school!, turnAtMs: ready.nextMs }], lines, stock, kept, 3 * day, deposits);
      expect(end!.doneMs).toBe(day);
      expect(usedGrams(end!)).toEqual({ food_2: 5000 });
      expect(stock.food_2).toBeCloseTo(kept.food_2! + extra + 0.01, 10);
      expect(stock.ore).toBeCloseTo(0.55, 10);
      expect(deposits.amounts.ore + stock.ore).toBeCloseTo(4, 10);
    }
  });

  it('settles every gram and the last edge across a change of menu and a late worker', () => {
    config.TIME_SCALE = scale;
    const day = dayMs();
    const start = { food_1: kept.food_1! + 0.002, food_2: kept.food_2! + 0.002 };
    const base = { food_1: 0.002, food_2: -0.003 };
    const first = schoolClock(schoolWork(human, 5, day), 0);
    const oracle = advanceWorks([first], { stock: start, base, kept }, 2 * day, day);
    function run(pieces: number) {
      let stock: ResourceBundle = { ...start }, school = first;
      for (let i = 0; i < pieces; i++) {
        const at = school.asOfMs;
        const rates = { stockRates: { ...base }, flows: [] as ResourceFlow[] };
        const served = serveSites([school], stock, kept, rates, true);
        school = { ...served.school!, turnAtMs: served.nextMs == null ? null : at + served.nextMs };
        const lines = Object.fromEntries(Object.entries(stock).map(([id, amount]) =>
          [id, { amount, ratePerDay: rates.stockRates[id as keyof typeof base] ?? 0, asOfMs: at }]));
        const until = Math.round((i + 1) * 2 * day / pieces);
        stock = Object.fromEntries(Object.entries(lines).map(([id, line]) => [id, line.amount + line.ratePerDay * (until - at) / day]));
        school = bringWorks([school], lines, stock, kept, until)[0]!;
      }
      return { stock: toGrams(stock), done: school.doneMs, paid: usedGrams(school) };
    }
    const expected = { stock: toGrams(oracle.stock), done: oracle.works[0]!.doneMs, paid: usedGrams(oracle.works[0]!) };
    expect(run(1)).toEqual(expected);
    expect(run(2880)).toEqual(expected);
  });
});

it.each([['food_1'], ['fuel_cells'], ['food_2', 'fuel_cells']] as const)('translates a school stop (%s)', (...goods) => {
  const message = schoolStop('Orme', [...goods]);
  const fr = frenchReport({ ...message, hits: [] });
  expect(fr?.title).toBe('Orme · travaux arrêtés');
  expect(fr?.detail.includes('vivres')).toBe(goods.some(k => k.startsWith('food')));
  expect(fr?.detail.includes('piles à combustible')).toBe(goods.some(k => k === 'fuel_cells'));
});
