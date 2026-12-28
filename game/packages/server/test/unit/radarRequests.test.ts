/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { chartContacts } from '../../src/services/combatIntel.js';

const viewer = '780ee1b3-a5a2-46c9-a66f-f705765f67f1';
const ship = 'acc7ef9c-9a50-4a81-bd99-fba7844d265f';
const time = Date.now();
const visitor = {
  id: ship, name: 'Swan', display_name: 'Ada', owner_id: 'other', status: 'transit', hull_category: 'cargo',
  hull_size: 's', x: -40, y: 0, origin_x: -40, origin_y: 0, dest_x: 40.2, dest_y: 0,
  departed_at: new Date(time - 100_000), arrives_at: new Date(time + 100_000),
  cargo: { ore: 57 }, accessories: ['signal_mirror'], upgrades: {}, engine_type: 'cold',
  members: ['Private'], fuel: { cold: 22 }, radar_warn: true, flight_leg: { id: 'secret' },
};

// Only in-process handlers. Model the SQL result before the public whitelist,
// including fields that must never appear in the response.
function reader(level: number, visitors = [visitor]) {
  const calls: string[] = [];
  const c = {
    connect: async () => c, on() {}, removeListener() {}, release() {},
    async query(sql: string) {
      calls.push(sql);
      if (sql.includes('FROM sessions s')) return { rows: [{ id: viewer }] };
      if (sql.includes('FROM combat_reports') && sql.includes('radar IS NOT NULL'))
        return { rows: [{ incident_id: ship, radar: { name: 'Swan' } }] };
      if (sql.includes('coalesce(max(t.level),0)::int AS level') && !sql.includes('radar_warn'))
        return { rows: [{ x: 0, y: 0, level, rate: 1 }] };
      if (sql.includes('s.*,p.display_name') && sql.includes('s.owner_id<>$1')) {
        expect(sql).toContain("s.hull_category <> 'personal'");
        expect(sql).toContain('t.bounds && box');
        return { rows: visitors };
      }
      return { rows: [] };
    },
  };
  return { db: c as unknown as pg.Pool, calls };
}

let app: Awaited<ReturnType<typeof buildServer>>;
let level = 0;
beforeAll(async () => {
  const pool = {
    query: (sql: string) => reader(level).db.query(sql),
    connect: () => reader(level).db.connect(),
  } as unknown as pg.Pool;
  app = await buildServer({ pool, config: loadConfig({}) });
});
afterAll(() => app.close());
const headers = { cookie: 'atg_session=fixture', 'x-atg-viewer': viewer };

it.each([0, 1, 2, 3])('returns only tier %i fields on the chart, even with a forged level', async tier => {
  level = tier;
  const response = await app.inject({ method: 'GET', url: '/galaxy?level=3&manifest=true', headers });
  expect(response.statusCode).toBe(200);
  expect(response.headers['cache-control']).toContain('no-store');
  const [fix] = response.json().contacts;
  expect(fix).toMatchObject({ id: ship, name: 'Swan', ownerName: 'Ada', tier });
  expect(Object.keys(fix).sort()).toEqual([
    'id', 'category', 'size', 'name', 'ownerName', 'x', 'y', 'tier', 'status', 'protected',
    ...(tier >= 1 ? ['heading'] : []), ...(tier >= 2 ? ['destination'] : []), ...(tier >= 3 ? ['manifest'] : []),
  ].sort());
  if (tier >= 1) expect(fix.heading).toEqual({ x: 1, y: 0 });
  if (tier >= 2) expect(fix.destination).toEqual({ x: 40, y: 0 });
  if (tier >= 3) expect(fix.manifest).toMatchObject({ cargo: { ore: 57 }, accessories: ['signal_mirror'] });
  expect(JSON.stringify(fix)).not.toMatch(/secret|Private|fuel|radar_warn|kinetic|arrives_at/);
});

it('refuses another session and ambiguous or non-boolean changes before a write', async () => {
  const url = '/galaxy/radar';
  for (const path of ['/galaxy', url]) {
    expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
    expect((await app.inject({ method: 'GET', url: path,
      headers: { ...headers, 'x-atg-viewer': ship } })).statusCode).toBe(403);
  }
  for (const payload of [{ id: ship, kind: 'ship', all: 'world', on: true }, { all: 'probe', on: 'true' },
    { all: 'all', on: false }, { id: ship, kind: 'probe', owner: viewer, on: false }]) {
    expect((await app.inject({ method: 'POST', headers, url, payload })).statusCode).toBe(400);
  }
  expect((await app.inject({ method: 'GET', url: url + '?kind=ship&id=' + ship, headers })).statusCode).toBe(404);
  expect((await app.inject({ method: 'POST', url, headers, payload: { kind: 'ship', id: ship, on: true } })).statusCode).toBe(404);
});

it('reads even a crowded dock in a bounded number of queries and drops a box outside the circle', async () => {
  const ships = Array.from({ length: 3000 }, (_, i) => ({
    ...visitor, id: String(i), status: 'docked', docked_body_id: 'dock', x: i === 0 ? 61 : 0,
  }));
  const db = reader(0, ships);
  expect(await chartContacts(db.db, viewer, time)).toHaveLength(2999);
  expect(db.calls.filter(s => s.includes('diplomatic_district'))).toHaveLength(1);
  expect(db.calls.length).toBeLessThan(9);
});

it('reads back only the signed-in holder’s confirmed individual and group choices', async () => {
  const watch = {
    kind: 'ship', id: viewer, name: 'Hawk', category: 'cargo', gear: ['signal_mirror_enhanced'],
    status: 'idle', radar_warn: false, captain: 'private', other: ship,
  };
  const writes: unknown[][] = [];
  const c = {
    connect: async () => c, on() {}, removeListener() {}, release() {},
    async query(sql: string, values: unknown[] = []) {
      if (sql.includes('FROM sessions s')) return { rows: [{ id: viewer }] };
      if (sql.includes("SELECT 'world' AS kind")) {
        expect(values[0]).toBe(viewer);
        expect(sql).toContain('WHERE s.owner_id=$1');
        expect(sql).not.toContain('planet_shares');
        return { rows: !values[1] || values[1] === watch.id ? [watch] : [] };
      }
      if (sql.startsWith('SELECT id FROM ships')) {
        expect(sql).toContain('owner_id=$1');
        expect(sql).toContain('FOR UPDATE');
        return { rows: values[0] === viewer && (!values[1] || values[1] === watch.id) ? [{ id: watch.id }] : [] };
      }
      if (sql.startsWith('UPDATE ships SET radar_warn')) {
        writes.push(values);
        expect(sql).toContain('owner_id=$3');
        watch.radar_warn = Boolean(values[0]);
        return { rowCount: 1 };
      }
      return { rows: [] };
    },
  };
  const api = await buildServer({ pool: c as unknown as pg.Pool, config: loadConfig({}) });
  const url = '/galaxy/radar';
  const save = (payload: object) => api.inject({ method: 'POST', url, headers, payload });
  try {
    expect((await api.inject({ method: 'GET', headers, url })).json()).toEqual([{
      id: watch.id, kind: 'ship', name: 'Hawk', on: false, running: true, radiusPc: 100,
    }]);
    expect((await save({ kind: 'ship', id: ship, on: true })).statusCode).toBe(404);
    expect(writes).toEqual([]);
    expect((await save({ kind: 'ship', id: watch.id, on: true })).json()).toMatchObject([{ on: true }]);
    expect((await save({ all: 'ship', on: false })).json()).toMatchObject([{ on: false }]);
    expect(writes).toEqual([[true, [watch.id], viewer], [false, [watch.id], viewer]]);
    const key = url + '?kind=ship&id=' + watch.id;
    expect((await api.inject({ method: 'GET', headers, url: key })).json()).toMatchObject([{ on: false }]);
    expect((await api.inject({ method: 'GET', headers, url: key + '&owner=' + ship })).statusCode).toBe(400);
  } finally { await api.close(); }
});

it('signals a recent radar incident on the account without a name, point or live target', async () => {
  const account = await app.inject({ method: 'GET', url: '/me', headers });
  expect(account.statusCode).toBe(200);
  expect(account.json().radarBell).toBe(ship);
  expect(account.body).not.toContain('Swan');
  expect(account.headers['cache-control']).toContain('no-store');
});
