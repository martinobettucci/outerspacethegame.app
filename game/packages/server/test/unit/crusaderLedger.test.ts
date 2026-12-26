/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.132 | docs/GAME_BOOK.md §14 */
/**
 * The ledger of a Crusader against its simulation: the two real handlers, the
 * daily service and the order instalments, run over one game day on the same
 * stores, and what they removed is what the ledger announced.
 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { BUILD_FUEL_FRACTION, HULLS, type ResourceLedger } from '@atg/shared';
import { config } from '../../src/config.js';
import { readCrusaderLedger } from '../../src/services/crusaderLedger.js';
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
const order = (id: string, cost: Row, patch: Row = {}): Row => ({ id, ship_id: 'ark', body_id: null, factory_building_id: null,
  kind: 'item', payload: { itemKey: 'cargo_netting' }, cost, steps_done: 0, steps_total: 20, status: 'running', ...patch });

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
    if (/DELETE FROM work_orders/.test(sql)) { orders.splice(orders.findIndex((o) => o.id === args[0]), 1); return rows([]); }
    if (/UPDATE work_orders/.test(sql)) {
      const found = orders.find((o) => o.id === args[0])!;
      if (/steps_done = \$2/.test(sql)) found.steps_done = args[1];
      return rows([]);
    }
    if (/SELECT \* FROM work_orders WHERE id/.test(sql)) return rows(orders.filter((o) => o.id === args[0]));
    if (/SELECT 1 FROM work_orders/.test(sql)) {
      const at = orders.findIndex((o) => o.id === args[1]);
      return rows(at > 0 ? [{}] : []);
    }
    if (/FROM work_orders/.test(sql)) return rows(orders);
    if (/SELECT crusader_stock FROM ships/.test(sql)) return rows([host]);
    if (/SELECT \* FROM ships/.test(sql)) return rows([host]);
    if (/UPDATE ships SET crusader_pop/.test(sql)) { host.crusader_stock = { ...args[2] }; return rows([]); }
    if (/UPDATE ships SET crusader_stock/.test(sql)) {
      host.crusader_stock = typeof args[1] === 'string' ? JSON.parse(args[1]) : { ...args[1] };
      return rows([]);
    }
    return rows([]);
  } };
  return { db: db as unknown as pg.PoolClient, events };
}
const daily = (due: number) => ({ id: 'd', kind: 'crusader_daily', due_at: new Date(due), payload: { shipId: 'ark' } });
const step = (orderId: string, due: number, stepMs: number) =>
  ({ id: orderId, kind: 'work_step', due_at: new Date(due), payload: { orderId, stepMs, afterStep: 0 } });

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
  await liveOneDay(world);
  const after = host.crusader_stock as Record<string, number>;
  for (const resource of new Set([...Object.keys(before), ...Object.keys(ledger)]))
    expect(net(ledger, resource), resource).toBeCloseTo((after[resource] ?? 0) - (before[resource] ?? 0), 6);
  return ledger;
}
const sources = (ledger: ResourceLedger) => [...new Set(Object.values(ledger).flatMap((e) => e!.used.map((l) =>
  'people' in l.source ? `${l.source.kind}:${l.source.people}` : l.source.kind)))].sort();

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

  it('adds the instalments of the order that pays, then those of the next one', async () => {
    // Forty instalments of one game hour: the first order ends, the second starts.
    const hour = DAY / 24;
    const ledger = await agrees(hull(plenty), [], [order('a', { ore: 40 }), order('b', { gold: 20 })],
      [daily(NOW + DAY / 2), step('a', NOW + hour / 2, hour), step('b', NOW + hour * 0.75, hour)]);
    expect(ledger.ore!.used).toEqual([{ source: { kind: 'order', id: 'a' }, tPerDay: expect.closeTo(40, 6) }]);
    expect(ledger.gold!.used[0]!.tPerDay).toBeGreaterThan(0);
  });

  it('counts the fuel of a hull that leaves the slip during the day', async () => {
    const hour = DAY / 24;
    const ship = order('a', { ore: 20 }, { kind: 'ship', steps_done: 19, payload: { category: 'cargo', size: 's', engine: 'cold' } });
    const world = sea(hull(plenty), [], [ship], [step('a', NOW + hour, hour)]);
    const ledger = await readCrusaderLedger(world.db, hull(plenty) as never, NOW);
    expect(net(ledger, 'fuel_cold')).toBeCloseTo(-HULLS.cargo_s.tankU * BUILD_FUEL_FRACTION, 6);
    expect(net(ledger, 'ore')).toBeCloseTo(-1, 6);
  });

  it('still agrees when stores run short, and names a waiting order without taking', async () => {
    const hour = DAY / 24;
    for (const gone of Object.keys(plenty)) {
      await agrees(hull({ ...plenty, [gone]: 0 }), [guest('docked'), guest('hovering')], [order('a', { ore: 40 })],
        [daily(NOW + DAY / 2), step('a', NOW + hour, hour)]);
    }
    await agrees(hull({ water: 0.01, food_1: 0.01, silicon: 0.01 }));
    const ledger = await agrees(hull({ water: 100 }), [], [order('a', { ore: 40 })],
      [daily(NOW + DAY / 2), step('a', NOW + hour, hour)]);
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
