/** @spec docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @verifies docs/BACKLOG.md#O2-58 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/GAME_BOOK.md §14 */
/**
 * The ledger of a Crusader against its simulation: the two real handlers, the
 * daily service and the workshop clock, run over one game day on the same
 * stores, and what they removed is what the ledger announced.
 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { ageResidents, BUILD_FUEL_FRACTION, CLOCK_DAYS, HULLS, headcount, residentsOf, toGrams, tradeSeats, tradeTotal, type ResourceLedger } from '@atg/shared';
import { config } from '../../src/config.js';
import { readCrusaderLedger } from '../../src/services/crusaderLedger.js';
import { settleShipWorks } from '../../src/services/shipWorks.js';
import { crusaderDaily, workStep } from '../../src/sim/handlers.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';

const DAY = gameDaysToRealMs(1, config.TIME_SCALE);
const NOW = Date.UTC(2300, 0, 1);
type Row = Record<string, any>;

const pop = { children: 60, actives: 200, seniors: 40,
  peoples: { forged: { actives: 80, seniors: 2 }, vess: { children: 20, actives: 70, seniors: 10 } } };
const plenty = { ore: 300, silicon: 300, steel_l: 300, steel_h: 100, gold: 100, water: 200, oxygen: 200,
  food_1: 200, food_3: 100, fuel_cells: 100, fuel_cold: 100 };

const hull = (stock: Row, patch: Row = {}): Row => ({ id: 'ark', owner_id: 'owner', hull_category: 'combat', hull_size: 'l',
  status: 'idle', x: 0, y: 0, engine_type: 'cold', crusader_infra: { residential: 3 }, crusader_pop: structuredClone(pop),
  crusader_stock: { ...stock }, ...patch });
const guest = (status: 'docked' | 'hovering', patch: Row = {}): Row => ({ id: status, owner_id: 'owner', hull_category: 'cargo',
  hull_size: 's', status, follow_ship_id: 'ark', engine_type: 'cold', accessories: [], fuel: { cold: 50 },
  fuel_as_of: new Date(NOW), fuel_rate_u_per_day: 0, survival: {}, survival_as_of: new Date(NOW), survival_watch: null, ...patch });
const order = (id: string, cost: Row, patch: Row = {}): Row => ({
  id, ship_id: 'ark', body_id: null, line_id: 'ark', cargo: false, waiting_for: [],
  kind: 'item', payload: { itemKey: 'cargo_netting' }, price: toGrams(cost),
  done_ms: 0, total_ms: Math.ceil(DAY * 20 / 24), state: 'running', as_of: new Date(NOW),
  started_at: new Date(NOW), turn_at: null, told_at: null, due_at: null, ...patch,
});

/** Enough of the database for the two handlers and for the reading. */
function sea(host: Row, guests: Row[] = [], orders: Row[] = [], events: Row[] = []) {
  const crews = guests.map((g) => ({ id: g.id, crew: ['human', 'vess', 'forged'] }));
  const db = { async query(sql: string, args: any[] = []) {
    const rows = (found: any[]) => ({ rows: found, rowCount: found.length });
    if (/^\s*INSERT INTO events/.test(sql)) {
      events.push({ id: String(events.length), due_at: args[0], kind: args[1], payload: JSON.parse(args[2]) });
      return rows([{ id: String(events.length) }]);
    }
    if (/FROM events/.test(sql)) return rows(events.filter((e) => !e.done));
    if (/FROM npcs/.test(sql)) return rows(crews.filter((c) => (args[0] as string[]).includes(c.id)));
    if (/follow_ship_id/.test(sql)) return rows(guests);
    if (/FROM bodies/.test(sql)) return rows([]);
    if (/UPDATE works SET done_ms/.test(sql)) {
      Object.assign(orders.find(o => o.id === args[0])!, {
        done_ms: args[1], as_of: args[2], state: args[3], waiting_for: args[4], turn_at: args[5],
      });
      return rows([]);
    }
    if (/UPDATE works SET due_at/.test(sql)) {
      orders.find(o => o.id === args[0])!.due_at = args[1];
      return rows([]);
    }
    if (/FROM works/.test(sql)) return rows(orders);
    if (/SELECT crusader_stock FROM ships/.test(sql)) return rows([host]);
    if (/SELECT \* FROM ships/.test(sql)) return rows([host]);
    if (/UPDATE ships SET crusader_pop/.test(sql)) {
      host.crusader_pop = structuredClone(args[1]);
      host.crusader_stock = { ...args[2] };
      return rows([]);
    }
    if (/UPDATE ships SET crusader_stock/.test(sql)) {
      host.crusader_stock = typeof args[1] === 'string' ? JSON.parse(args[1]) : { ...args[1] };
      return rows([]);
    }
    return rows([]);
  } };
  return { db: db as unknown as pg.PoolClient, events };
}
const daily = (due: number) => ({ id: 'd', kind: 'crusader_daily', due_at: new Date(due), payload: { shipId: 'ark' } });

/** Run every event of the coming day, oldest first. */
async function liveOneDay(world: ReturnType<typeof sea>) {
  const handlers = { crusader_daily: crusaderDaily, work_step: workStep } as const;
  for (;;) {
    const next = world.events.filter((e) => !e.done && e.kind in handlers && +e.due_at <= NOW + DAY)
      .sort((a, b) => +a.due_at - +b.due_at)[0];
    if (!next) return;
    next.done = true;
    await handlers[next.kind as keyof typeof handlers](world.db,
      { id: next.id, kind: next.kind, payload: next.payload, dueAt: next.due_at } as never);
  }
}
const net = (ledger: ResourceLedger, resource: string) => {
  const entry = ledger[resource as 'water'];
  return (entry?.made ?? []).reduce((n, l) => n + l.tPerDay, 0) - (entry?.used ?? []).reduce((n, l) => n + l.tPerDay, 0);
};
async function agrees(host: Row, guests: Row[] = [], orders: Row[] = [], events: Row[] = [daily(NOW + DAY / 2)]) {
  const world = sea(host, guests, orders, events);
  const before = { ...host.crusader_stock } as Record<string, number>;
  const ledger = await readCrusaderLedger(world.db, structuredClone(host) as never, NOW);
  expect(host.crusader_stock).toEqual(before);
  await settleShipWorks(world.db, host.id, NOW);
  await liveOneDay(world);
  await settleShipWorks(world.db, host.id, NOW + Math.ceil(DAY));
  const after = host.crusader_stock as Record<string, number>;
  for (const resource of new Set([...Object.keys(before), ...Object.keys(ledger)]))
    expect(net(ledger, resource), resource).toBeCloseTo((after[resource] ?? 0) - (before[resource] ?? 0), 6);
  return ledger;
}
const sources = (ledger: ResourceLedger) => [...new Set(Object.values(ledger).flatMap((e) => e!.used.map((l) =>
  'people' in l.source ? `${l.source.kind}:${l.source.people}` : l.source.kind)))].sort();

// The daily event itself, through wear, ageing, births, losses and the saved roll.
describe.each([1, 3600])('a Crusader at ×%i', scale => {
  it.each(['water', 'food'] as const)('loses the youngest and oldest first without %s', async family => {
    const savedScale = config.TIME_SCALE;
    config.TIME_SCALE = scale;
    try {
      const dayMs = gameDaysToRealMs(1, scale);
      const host = hull({ ...plenty, ...(family === 'water' ? { water: 0 } : { food_1: 0, food_3: 0 }) }, {
        crusader_pop: { children: 20, actives: 80, seniors: 30, peoples: { forged: { actives: 20 } },
          trades: { active: { engineer: 60 }, senior: { soldier: 30 } } },
      });
      const { db, events } = sea(host);
      const deadline = NOW + CLOCK_DAYS[family] * dayMs;
      let firstAdult = 0, priorDeaths = 0;
      for (let day = 1; day <= CLOCK_DAYS[family]; day++) {
        const due = NOW + day * dayMs;
        // Aboard, the charge is fixed from the opening census, before births.
        const prior = residentsOf(host.crusader_pop, host.crusader_pop.peoples);
        const charge = headcount(prior.human) / (CLOCK_DAYS[family] - day + 1);
        await crusaderDaily(db, { id: 'day', dueAt: new Date(due), kind: 'crusader_daily', payload: { shipId: host.id } });
        const p = host.crusader_pop, people = residentsOf(p, p.peoples), deaths = p.demo_counters.deaths;
        expect(p.clock_deadlines[family]).toBe(deadline);
        expect(headcount(deaths) - priorDeaths - ageResidents(prior).deaths).toBeCloseTo(charge, 8);
        priorDeaths = headcount(deaths);
        expect(+events.at(-1)!.due_at).toBe(due + dayMs);
        expect(headcount(people.forged)).toBeCloseTo(20, 3);
        expect(tradeTotal(p.trades.active)).toBeLessThanOrEqual(tradeSeats(p.actives));
        expect(tradeTotal(p.trades.senior)).toBeLessThanOrEqual(tradeSeats(p.seniors));
        if (day === 1) {
          expect(deaths.actives).toBe(0);
          expect(people.human.actives).toBeCloseTo(60, 3);
          expect(deaths.children + deaths.seniors - 1).toBeCloseTo(110 / CLOCK_DAYS[family], 8);
        }
        if (!firstAdult && deaths.actives > 0) {
          firstAdult = day;
          expect(people.human.children + people.human.seniors).toBeCloseTo(0, 3);
        }
      }
      expect(firstAdult).toBeGreaterThan(1);
    } finally { config.TIME_SCALE = savedScale; }
  });
});

describe('the ledger of a Crusader against its simulation', () => {
  it('lists what the three peoples take in one day', async () => {
    const ledger = await agrees(hull(plenty));
    expect(sources(ledger)).toEqual(['people:forged', 'people:human', 'people:vess']);
    expect(ledger.water!.used).toHaveLength(3);
    expect(Object.values(ledger).every((e) => e!.made.length === 0 && e!.daily.length === 0)).toBe(true);
  });

  it('adds the crews and the escort fuel of the ships with it', async () => {
    const ledger = await agrees(hull(plenty), [guest('docked'), guest('hovering')]);
    expect(sources(ledger)).toEqual(expect.arrayContaining(['hoverCrew:human', 'hoverCrew:vess', 'hoverFuel']));
  });

  it('pays the first order then the next one on the same line', async () => {
    // Twenty hours for the first order leave four for the second.
    const ledger = await agrees(hull(plenty), [], [order('a', { ore: 40 }), order('b', { gold: 20 })],
      [daily(NOW + DAY / 2)]);
    expect(ledger.ore!.used).toEqual([{ source: { kind: 'order', id: 'a' }, tPerDay: expect.closeTo(40, 6) }]);
    expect(ledger.gold!.used[0]!.tPerDay).toBeGreaterThan(0);
  });

  it('counts the fuel of a hull that leaves the slip during the day', async () => {
    const ship = order('a', { ore: 20 }, { kind: 'ship', done_ms: 19 * Math.ceil(DAY / 24), total_ms: 20 * Math.ceil(DAY / 24), payload: { category: 'cargo', size: 's', engine: 'cold' } });
    const world = sea(hull(plenty), [], [ship], []);
    const ledger = await readCrusaderLedger(world.db, hull(plenty) as never, NOW);
    expect(net(ledger, 'fuel_cold')).toBeCloseTo(-HULLS.cargo_s.tankU * BUILD_FUEL_FRACTION, 6);
    expect(net(ledger, 'ore')).toBeCloseTo(-1, 6);
  });

  it('still agrees when stores run short, and names a waiting order without taking', async () => {
    for (const gone of Object.keys(plenty)) {
      await agrees(hull({ ...plenty, [gone]: 0 }), [guest('docked'), guest('hovering')], [order('a', { ore: 40 })],
        [daily(NOW + DAY / 2)]);
    }
    await agrees(hull({ water: 0.01, food_1: 0.01, silicon: 0.01 }));
    const ledger = await agrees(hull({ water: 100 }), [], [order('a', { ore: 40 })],
      [daily(NOW + DAY / 2)]);
    expect(ledger.ore!.used).toEqual([{ source: { kind: 'order', id: 'a' }, tPerDay: 0 }]);
    expect(ledger.food_1).toBeUndefined();
  });

  it('announces no daily service when none is scheduled', async () => {
    expect(await agrees(hull(plenty), [], [], [])).toEqual({});
  });

  it('gives nothing to a hull without a record of its people', async () => {
    const world = sea(hull(plenty, { crusader_pop: null }));
    expect(await readCrusaderLedger(world.db, hull(plenty, { crusader_pop: null }) as never, NOW)).toEqual({});
  });
});
