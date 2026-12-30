/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @verifies docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 */
import {
  ageResidents, censusTrades, CLOCK_DAYS, emptyResidents, headcount, otherPeoples, residentTotals,
  schoolWork, tradeSeats, tradeTotal, type Residents, type ResourceBundle, type Trades,
} from '@atg/shared';
import type pg from 'pg';
import { afterEach, describe, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { colonyPeoples, orderTrades } from '../../src/services/mixedColony.js';
import { dayMs, schoolClock, type SchoolClock } from '../../src/services/works.js';
import { ageForecast, populationDay } from '../../src/sim/ageForecast.js';
import { schoolReading, survivalForecasts } from '../../src/sim/population.js';
import { loadProductionSnapshot } from '../../src/sim/rebase.js';
import { survivingShifts } from '../../src/sim/staffing.js';
import { isBreathless, isStarving, settleDeathClocks } from '../../src/sim/survival.js';

const speed = config.TIME_SCALE;
afterEach(() => { config.TIME_SCALE = speed; });
const origin = new Date(Date.UTC(2032, 1, 1));
const now = origin.getTime();
const iso = (day: number) => new Date(now + day * dayMs()).toISOString();
const full = { water: 30, oxygen: 30, food_2: 30, fuel_cells: 10, silicon: 10 };
const target = { civilian: 40, engineer: 60, medic: 0, official: 0, soldier: 0 };
const chassis = (): Residents => ({ ...emptyResidents(), forged: { children: 0, actives: 100, seniors: 0 } });

/** The same snapshot, prices and rates as the owner gets, with rows supplied in memory. */
function worldRows(r: Residents, stock: ResourceBundle, trades: Trades = {}, school?: SchoolClock, housed = false) {
  const p = residentTotals(r);
  return (sql: string) => {
    if (sql.includes('FROM bodies')) return [{ id: 'W', owner_id: 'P', size: 's', quality: 'B', climate: 'hot',
      population: headcount(p), pop_children: p.children, pop_seniors: p.seniors, pop_as_of: origin,
      colonized_at: origin, peoples: otherPeoples(r), awaiting_founders: false, config: { school }, trades }];
    if (sql.includes('FROM planet_stock')) return Object.entries(stock).map(([resource, amount_t]) => ({
      resource, amount_t, rate_t_per_day: 0, as_of: origin,
    }));
    if (sql.includes('FROM buildings')) return housed ? [{ id: 'home', key: 'residential', level: 1, status: 'active',
      run_pct: 100, workforce: 95, config: {}, staffed_at: origin }] : [];
    if (/FROM (deposits|works|sleeping_worlds|ships|npcs|port_receipts)/.test(sql)) return [];
    throw Error('Unexpected query ' + sql);
  };
}

async function world(...args: Parameters<typeof worldRows>) {
  const rows = worldRows(...args);
  const reader = { query: async (sql: string) => ({ rows: rows(sql) }) } as unknown as pg.PoolClient;
  return (await loadProductionSnapshot(reader, 'W', now))!;
}

describe.each([1, 3600])('A world at ×%i', scale => {
  it.each(['food', 'water'] as const)('spares the adults, then thins trades and crews at the same %s deadline', async family => {
    config.TIME_SCALE = scale;
    const r = emptyResidents();
    // Exactly one child enters work, one adult retires and one senior dies on the first day.
    r.human = { children: 20, actives: 60, seniors: 30 };
    const worldDay = async (residents: Residents, day: number) => {
      const snap = await world(residents, { ...full, [family === 'food' ? 'food_2' : 'water']: 0 });
      snap.clockDeadlines[family] = iso(CLOCK_DAYS[family]);
      expect(isStarving(snap, family)).toBe(true);
      return populationDay(snap, now + day * dayMs(), scale, 0);
    };
    let residents = r;
    let rolls: Trades = { active: { engineer: 60 }, senior: { soldier: 30 } };
    let posts = [{ id: 'site', workforce: 15 }, { id: 'plant', workforce: 45 }], credit = 0;
    for (let day = 1; day <= CLOCK_DAYS[family]; day++) {
      const before = residentTotals(residents);
      const { census, counters, retired } = await worldDay(residents, day);
      const aged = ageResidents(residents);
      const charged = headcount(aged.residents.human) / (CLOCK_DAYS[family] - day + 1);
      expect(headcount(counters.deaths) - aged.deaths).toBeCloseTo(charged, 9);
      rolls = censusTrades(rolls, before, census.pyramid, retired);
      const cut = survivingShifts(posts, before.actives, census.pyramid.actives, credit);
      if (cut) { posts = cut.retained; credit = cut.credit; }
      const staff = posts.reduce((n, p) => n + p.workforce, 0);
      expect(staff).toBeLessThanOrEqual(census.pyramid.actives);
      expect(tradeTotal(rolls.active)).toBeLessThanOrEqual(tradeSeats(census.pyramid.actives));
      expect(tradeTotal(rolls.senior)).toBeLessThanOrEqual(tradeSeats(census.pyramid.seniors));
      if (day === 1) {
        expect(counters.deaths.actives).toBe(0);
        expect(staff).toBe(60);
        expect(rolls.active?.engineer).toBe(59);
      }
      if (counters.deaths.actives > 0) {
        expect(census.pyramid.children + census.pyramid.seniors).toBe(0);
        expect(staff).toBeLessThan(60);
      }
      expect(census.population === 0).toBe(day === CLOCK_DAYS[family]);
      residents = census.residents;
    }
    expect(tradeTotal(rolls.active) + tradeTotal(rolls.senior)).toBe(0);
  });

  it('takes only a quarter day and spares the people fed in full in the count and forecast', async () => {
    config.TIME_SCALE = scale;
    const r = chassis();
    r.human = { children: 20, actives: 60, seniors: 30 };
    r.vess = { children: 40, actives: 100, seniors: 30 };
    const snap = await world(r, { ...full, food_2: 0 });
    snap.rates.popConsumption.meals.vess = snap.rates.popNeeds.meals.vess;
    snap.rates.popConsumption.food = snap.rates.popNeeds.meals.vess;
    snap.clockDeadlines.food = iso(10.75);
    const first = populationDay(snap, now + dayMs(), scale, 0);
    expect(first.census.residents.human.actives).toBe(60);
    expect(first.census.residents.vess).toEqual({ children: 39, actives: 100, seniors: 30 });
    expect(headcount(first.counters.deaths)).toBeCloseTo(2 + 109 / 40, 10);
    const future = ageForecast(snap, now, scale, 0);
    expect(headcount(future.points[1]!.residents.human)).toBe(0);
    expect(headcount(future.points[1]!.residents.vess)).toBeGreaterThan(0);
    expect(future.points[1]!.forgedTotal).toBe(100);
  });

  it('writes the active roll and removes the old class before the order returns, even on dry stores', async () => {
    config.TIME_SCALE = scale;
    const former = chassis();
    former.human.children = 1;
    const course = schoolClock(schoolWork(former, 5, dayMs()), now);
    const trades: Trades = { training: { engineer: 5 } };
    const read = worldRows(chassis(), {}, trades, course);
    const actions: string[] = [];
    let applied: Trades | undefined;
    const connection = { on() {}, removeListener() {}, release() {}, async query(sql: string, values: unknown[] = []) {
      const empty = { rows: [] };
      if (sql === 'BEGIN' || sql === 'COMMIT') { actions.push(sql); return empty; }
      if (sql.includes('FROM custody_receipts') || sql.includes('SELECT 1 FROM events')) return empty;
      if (!actions.includes('lock') && sql.includes('FROM bodies') && sql.includes('FOR UPDATE')) actions.push('lock');
      if (sql.includes('SET trades=jsonb_set')) { trades.target = values[1] as typeof target; actions.push('order'); return empty; }
      if (sql.includes('SET trades=$2')) { applied = values[1] as Trades; actions.push('posts'); return empty; }
      if (sql.includes("config=config-'school'")) { actions.push('close'); return empty; }
      if (/^\s*(UPDATE bodies SET service_rates|DELETE FROM events|INSERT INTO (planet_stock|observation_intervals))/.test(sql)) return empty;
      if (/^\s*INSERT INTO events/.test(sql)) return { rows: [{ id: 'edge' }] };
      return { rows: read(sql) };
    } };
    await orderTrades({ connect: async () => connection } as unknown as pg.Pool, 'P', 'W', target, now);
    expect(actions).toEqual(['BEGIN', 'lock', 'order', 'posts', 'close', 'COMMIT']);
    expect(applied).toEqual({ target, active: { engineer: 60 } });
  });

  it('ends a class immediately, even in active housing, and reserves neither hands nor cells', async () => {
    config.TIME_SCALE = scale;
    const earlier = chassis();
    earlier.human.children = 1;
    const course = schoolClock(schoolWork(earlier, 5, dayMs()), now);
    const roll = { target, training: { engineer: 5 } };
    const snap = await world(chassis(), full, roll, course, true);
    expect(snap.trades.active?.engineer).toBe(60);
    expect(tradeTotal(snap.trades.training)).toBe(0);
    expect(snap.works.school).toBeUndefined();
    expect(snap.rates.flows.some(f => f.source.kind === 'training')).toBe(false);
    expect(snap.rates.stockRates.fuel_cells).toBeCloseTo(-snap.rates.popNeeds.cells, 10);
    expect(schoolReading(snap, now).plan).toBeUndefined();
    expect((await world(chassis(), full, { target })).trades.active?.engineer).toBe(60);
  });

  it('keeps the pooled class and its bill with a Vess child, and its air loss spares the Forged', async () => {
    config.TIME_SCALE = scale;
    const r = chassis();
    r.vess.children = 1;
    const course = schoolClock(schoolWork(r, 5, dayMs()), now);
    const roll = { target, training: { engineer: 5 } };
    const snap = await world(r, full, roll, course, true);
    expect(snap.trades).toEqual(roll);
    expect(snap.works.school).toMatchObject({ state: 'running', totalMs: dayMs() });
    expect(snap.rates.flows.some(f => f.source.kind === 'training')).toBe(true);
    expect(schoolReading(snap, now).plan?.people).toBe(60);
    const airless = await world(r, { ...full, oxygen: 0 });
    expect(isBreathless(airless)).toBe(true);
    const { census } = populationDay(airless, now + dayMs(), scale, 0);
    expect(census.population).toBe(100);
    expect(census.residents.vess).toEqual(emptyResidents().vess);
  });

  it('clears stale clocks even as the last coolant drains, with no resident food or air alarm', async () => {
    config.TIME_SCALE = scale;
    const snap = await world(chassis(), { water: 0.003, fuel_cells: 1, silicon: 20 });
    snap.clockDeadlines = { water: iso(2), food: iso(9) };
    const alarms = survivalForecasts(snap, now, scale);
    expect(alarms).toMatchObject({ oxygen: null, food: null, water: { deathAt: null, state: 'projected' } });
    expect(Date.parse(alarms.water!.dryAt!)).toBeCloseTo(now + dayMs() / 10, -1);
    const deleted: string[] = [];
    await settleDeathClocks({ query: async (sql: string, values: string[]) => {
      if (sql.includes('DELETE FROM events')) deleted.push(values[1]!);
    } } as unknown as pg.PoolClient, snap, now);
    expect(snap.clockDeadlines).toEqual({});
    expect(deleted.sort()).toEqual(['food', 'water']);
  });

  it('keeps nearer warnings when the last active chassis has supplies beyond the calendar', async () => {
    config.TIME_SCALE = scale;
    const r = chassis();
    r.forged.actives = 0.001;
    r.forged.seniors = 100;
    const read = async (stock: ResourceBundle) => {
      const snap = await world(r, stock);
      const alarms = survivalForecasts(snap, now, scale);
      const { forged, next } = colonyPeoples(snap, alarms, 1000, now);
      const dates = forged.shortages!;
      expect(dates.every(s => Number.isFinite(Date.parse(s.at)))).toBe(true);
      expect(next).toEqual(dates[0] ?? null);
      return dates.map(s => s.supply);
    };
    // The same game-day window at either speed, without constructing
    // a calendar date millions of days away.
    expect(await read({ water: 1, fuel_cells: 1, silicon: 80 })).toEqual([]);
    expect(await read({ water: 0.00000015, fuel_cells: 40, silicon: 1 })).toEqual(['water']);
    expect(await read({ water: 100, fuel_cells: 1, silicon: 0 })).toEqual(['parts']);
  });

  it('identifies coolant alone even at a flat empty store, and the actual shortage of cells or parts', async () => {
    config.TIME_SCALE = scale;
    const read = async (stock: ResourceBundle) => {
      const snap = await world(chassis(), stock);
      const forecasts = survivalForecasts(snap, now, scale);
      const people = colonyPeoples(snap, forecasts, 1000, now);
      expect(isStarving(snap, 'water') || isStarving(snap, 'food') || isBreathless(snap)).toBe(false);
      return { forecasts, people };
    };
    const dry = await read({ ...full, water: 0 });
    expect(dry.forecasts.water).toMatchObject({ state: 'projected', dryAt: iso(0), deathAt: null });
    expect(dry.people.next).toEqual({ supply: 'water', now: true, at: iso(0) });
    expect(dry.people.forged.standby).toBe(100);
    expect(dry.people.forged.shortages).toEqual([dry.people.next]);
    const both = await read({ ...full, water: 0, fuel_cells: 0 });
    expect(both.people.forged.shortages).toEqual([
      { supply: 'water', at: iso(0), now: true }, { supply: 'cells', at: iso(0), now: true },
    ]);
    const cells = await read({ ...full, fuel_cells: 0 });
    expect(cells.people.next?.supply).toBe('cells');
    expect(cells.people.forged.standby).toBe(100);
    const parts = await read({ ...full, silicon: 0 });
    expect(parts.people.next?.supply).toBe('parts');
    expect(parts.people.forged.standby).toBe(0);
    const falling = await read({ water: 3, fuel_cells: 0.05, silicon: 0.04 });
    const warnings = falling.people.forged.shortages!;
    expect(warnings.map(w => w.supply)).toEqual(['parts', 'cells']);
    expect(warnings[0]).toEqual({ supply: 'parts', at: iso(1), now: false });
    // Worn chassis stop using cells and those on standby need no coolant.
    expect(Date.parse(warnings[1]!.at)).toBeGreaterThan(Date.parse(iso(2)));
    expect(Date.parse(warnings[1]!.at)).toBeLessThan(Date.parse(iso(3)));
    expect(falling.forecasts.water?.dryAt).toBeNull();
  });
});
