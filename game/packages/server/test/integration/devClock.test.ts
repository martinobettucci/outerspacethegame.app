/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/SCHEMA.md §157 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
import { readdir, readFile } from 'node:fs/promises';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { BUILDINGS, GAME_DAY_SECONDS, type DevClockReading } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config, loadConfig } from '../../src/config.js';
import { createPool } from '../../src/db/pool.js';
import { placeBuilding } from '../../src/services/planets.js';
import { combatCommand, roundMs } from '../../src/services/combatOrders.js';
import { CombatSite } from './combatFixtures.js';
import { moveShip } from '../../src/services/ships.js';
import { currentClock, setDevSpeed, withGameClock } from '../../src/sim/devClock.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { evalLazy } from '../../src/sim/lazy.js';
import { createTestPool, staffTestHull, stockRecord } from './helpers.js';

const base = config.TIME_SCALE;
const settings = { ...config, ATG_DEV_CLOCK: loadConfig({
  NODE_ENV: 'development', ATG_DEV_CLOCK: '1', TIME_SCALE: String(base),
}).ATG_DEV_CLOCK };
let pool: pg.Pool, peer: pg.Pool;
let api: FastifyInstance, other: FastifyInstance;
const day = GAME_DAY_SECONDS * 1000 / base;
const start = Date.now() + 7 * 86400000;
const credentials = { email: 'dial@test.local', password: 'Local-clock-705' };

beforeAll(async () => {
  pool = await createTestPool();
  const address = pool.options.connectionString;
  if (!address) throw Error('Missing fixture address');
  peer = createPool(address);
  api = await buildServer({ pool, config: settings });
  other = await buildServer({ pool: peer, config: settings });
}, 60000);

afterAll(async () => {
  await api?.close();
  await other?.close();
  await peer?.end();
  if (pool) {
    try { await pool.query('TRUNCATE dev_clock'); }
    finally { await pool.end(); }
  }
});

// Only the exclusive test database advances by hand. Put the high water mark
// ahead of the machine so even a slow test run cannot introduce a millisecond
// of drift. No public order can choose either timestamp.
async function fresh() {
  await pool.query(`TRUNCATE dev_clock, economic_observations, observation_intervals,
    events, npcs, ships, bodies, players CASCADE`);
  await pool.query(`INSERT INTO dev_clock(revision,base,speed,wall_ms,world_ms,remainder,seen_ms)
    VALUES(1,$1,$1,$2,$2,0,$2)`, [base, start]);
  const response = await api.inject({ method: 'POST', url: '/auth/register',
    payload: { ...credentials, displayName: 'Timekeeper', politics: 'industrialist' } });
  expect(response.statusCode).toBe(201);
  const { playerId: owner, starterPlanetId: body } = response.json();
  return { owner, body, cookie: token(response.headers['set-cookie']) };
}

function token(raw: string | string[] | undefined) {
  return (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!;
}
async function read(app: FastifyInstance, cookie: string, url = '/me') {
  const request = await app.inject({ method: 'GET', url, headers: { cookie } });
  expect(request.statusCode).toBe(200);
  return request.json();
}
const turn = (app: FastifyInstance, cookie: string, revision: number, speed: number) =>
  app.inject({ method: 'POST', url: '/dev-clock', payload: { revision, speed }, headers: { cookie } });
async function elapse(ms: number) {
  expect(Number.isSafeInteger(ms) && ms >= 0).toBe(true);
  await pool.query(`UPDATE dev_clock SET seen_ms = seen_ms + $1
    WHERE revision = (SELECT max(revision) FROM dev_clock)`, [ms]);
}

it('creates one origin, remembers the greatest wall reading and refuses another base', async () => {
  await pool.query('TRUNCATE dev_clock');
  const sample = (db: pg.Pool) => withGameClock(db, settings, async () => currentClock()!);
  const [a, b] = await Promise.all([sample(pool), sample(peer)]);
  for (const point of [a, b]) {
    expect(point).toEqual({ revision: 1, speed: base, base, nowMs: point.wallMs, wallMs: point.wallMs, remainder: 0 });
  }
  expect((await pool.query('SELECT 1 FROM dev_clock')).rowCount).toBe(1);
  // A machine coming back with a clock behind the last recorded reading.
  await pool.query('UPDATE dev_clock SET seen_ms=$1', [start]);
  const stopped = await withGameClock(peer, settings, () => setDevSpeed(0, 1));
  expect(stopped).toMatchObject({ wallMs: start, nowMs: start, speed: 0, revision: 2 });
  await elapse(3_600_000);
  expect(await sample(pool)).toMatchObject({ wallMs: start + 3_600_000, nowMs: start, speed: 0 });
  await expect(withGameClock(pool, { ...settings, TIME_SCALE: base + 1 }, async () => {}))
    .rejects.toThrow(/TIME_SCALE/);
  expect(await sample(peer)).toMatchObject({ revision: 2, speed: 0 });
});

it('keeps the first decision of two sessions across a new API and a new connection pool', async () => {
  const { cookie } = await fresh();
  const login = await other.inject({ method: 'POST', url: '/auth/login', payload: credentials });
  expect(login.statusCode).toBe(200);
  const second = token(login.headers['set-cookie']);
  expect(second).not.toBe(cookie);
  const replies = await Promise.all([turn(api, cookie, 1, 0), turn(other, second, 1, 240)]);
  expect(replies.map(r => r.statusCode).sort()).toEqual([200, 409]);
  const chosen: DevClockReading = replies.find(r => r.statusCode === 200)!.json();
  expect(replies.find(r => r.statusCode === 409)!.json().devClock).toEqual(chosen);
  expect((await read(api, cookie)).devClock).toEqual(chosen);
  expect((await read(other, second)).devClock).toEqual(chosen);

  await other.close();
  const address = peer.options.connectionString!;
  await peer.end();
  await elapse(3600000);
  peer = createPool(address);
  other = await buildServer({ pool: peer, config: settings });
  const expected = { ...chosen, wallMs: start + 3600000, nowMs: start + 3600000 * chosen.speed / base };
  expect((await read(other, second)).devClock).toEqual(expected);
  expect((await turn(other, second, 1, 1200)).statusCode).toBe(409);
  expect((await read(api, cookie)).devClock).toEqual(expected);
});

it('refuses a direct order even with a valid cookie and a deployed switch', async () => {
  const { cookie } = await fresh();
  for (const NODE_ENV of ['staging', 'production']) {
    // Exercise only the policy in this local test instance. No deployment.
    const { ATG_DEV_CLOCK } = loadConfig({
      NODE_ENV, ATG_DEV_CLOCK: '1', SESSION_SECRET: 'test-development-switch-no-credentials-4567',
      UNIVERSE_SEED: 'unit-test-never-opened', LUCK_PEPPER: 'unit-test-never-opened',
    });
    const guarded = await buildServer({ pool, config: { ...settings, ATG_DEV_CLOCK } });
    try {
      expect((await turn(guarded, cookie, 1, 3600)).statusCode).toBe(403);
      expect(await read(guarded, cookie)).not.toHaveProperty('devClock');
    } finally { await guarded.close(); }
  }
  expect((await read(api, cookie)).devClock).toMatchObject({ speed: base, revision: 1 });
});

// A screen opened under the dial reads its page like any other screen. Every
// reading of the API is found in the source, so a new one is covered at once.
it('answers every reading of the API under the dial', async () => {
  const { owner, body, cookie } = await fresh();
  const { rows: [ship] } = await pool.query('SELECT id FROM ships WHERE owner_id=$1 LIMIT 1', [owner]);
  const folder = new URL('../../src/api/', import.meta.url);
  const sources = await Promise.all((await readdir(folder)).filter(f => f.endsWith('.ts'))
    .map(f => readFile(new URL(f, folder), 'utf8')));
  const paths = [...new Set(sources.flatMap(s =>
    [...s.matchAll(/app\s*\.get(?:<[^(]*>)?\(\s*['"`]([^'"`]+)/g)].map(m => m[1]!)))].sort();
  expect(paths).toEqual(expect.arrayContaining(['/combat', '/combat/ground', '/fleets', '/galaxy']));
  const broken: string[] = [];
  for (const path of paths) {
    const url = path.replace(/:(\w+)/g, (_, name: string) => /ship/i.test(name) ? ship!.id : body);
    const reply = await api.inject({ method: 'GET', url, headers: { cookie } });
    if (reply.statusCode >= 500) broken.push(`${path} ${reply.statusCode} ${reply.body.slice(0, 80)}`);
  }
  expect(broken).toEqual([]);
}, 120_000);

async function play(changing: boolean) {
  const { owner, body, cookie } = await fresh();
  const price = BUILDINGS.depot.placementCost;
  await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'depot') ON CONFLICT DO NOTHING", [body]);
  for (const [resource, tons] of Object.entries(price)) {
    await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,$4)
      ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,rate_t_per_day=0,as_of=$4`,
    [body, resource, Number(tons) * 2, new Date(start)]);
  }
  const { rows: [ship] } = await pool.query(`INSERT INTO ships
    (owner_id,hull_category,hull_size,name,x,y,status,fuel,survival,flee_armed,
     created_at,fuel_as_of,survival_as_of,hull_as_of)
    VALUES($1,'cargo','s','Noon',100,4000,'idle','{"cold":60}','{"food_2":4,"water":4,"oxygen":2}',false,$2,$2,$2,$2)
    RETURNING id`, [owner, new Date(start)]);
  await staffTestHull(pool, ship.id);

  const full = await withGameClock(pool, settings, async () => {
    const work = await placeBuilding(pool, owner, body, 'depot', 0, { timeScale: base });
    const trip = await moveShip(pool, owner, ship.id, { x: 124, y: 4000 }, { timeScale: base });
    return { id: work.buildingId, finished: +work.completesAt!, arrival: +trip.arrivesAt };
  });
  expect(full.arrival).toBe(start + day);
  expect(full.finished).toBeGreaterThan(start + day / 24);
  expect(full.finished).toBeLessThan(full.arrival);
  const row = async (sql: string, id: string) => (await pool.query(sql, [id])).rows[0];
  const hull = () => row('SELECT status, x, arrives_at, fuel, survival FROM ships WHERE id=$1', ship.id);
  const people = () => row('SELECT population,pop_children,pop_seniors,pop_as_of,peoples FROM bodies WHERE id=$1', body);
  const site = () => row('SELECT status,completes_at,staffed_at,config FROM buildings WHERE id=$1', full.id);
  const queue = () => pool.query('SELECT id,kind,due_at,payload,processed_at FROM events ORDER BY id').then(r => r.rows);
  const pending = await queue();
  const before = await people();
  const resource = Object.keys(price)[0]!;
  const stock = await stockRecord(pool, body, resource);
  const run = () => withGameClock(peer, settings, () => processDueEvents(peer, baseHandlers(base)));
  const stop = async (revision: number, speed: number) => {
    const result = await turn(api, cookie, revision, speed);
    expect(result.statusCode).toBe(200);
    return result.json() as DevClockReading;
  };

  let elapsed = 0, revision = 1;
  for (const speed of [base === 60 ? 1200 : 60, 4, 1, 0, 240, 600, 1200, 3600, base === 4 ? 1 : 4, base]) {
    const span = speed ? 180000 : 0;
    if (changing) {
      const confirmed = await stop(revision, speed);
      expect(confirmed.nowMs).toBe(start + elapsed / base);
      revision = confirmed.revision;
      await elapse(speed ? span / speed : 3600000);
    } else await elapse(span / base);
    elapsed += span;
    const me = await read(other, cookie);
    expect(me.timeScale).toBe(base);
    expect(me.devClock.nowMs).toBe(start + elapsed / base);
    expect((await hull()).arrives_at.getTime()).toBe(full.arrival);
    expect(+(await site()).completes_at).toBe(full.finished);
    expect(await stockRecord(pool, body, resource)).toEqual(stock);
    expect(await people()).toEqual(before);
    expect(await queue()).toEqual(pending);
  }
  if (changing) expect(revision).toBe(11);
  const middle = Math.floor((full.finished - start) / 2);
  await elapse(middle - elapsed / base);
  const current = await read(api, cookie, '/planets/' + body);
  const works = current.buildings.find((b: { id: string }) => b.id === full.id).works;
  expect(works.state).toBe('running');
  expect(works.taken[resource]).toBeCloseTo(Number(price[resource as keyof typeof price]) / 2, 1);
  const water = await stockRecord(pool, body, 'water');
  const midway = evalLazy(water, start + middle, base, { min: 0 });
  const sky = await read(api, cookie, '/galaxy/sky?bodyId=' + body);
  expect(sky.atMs).toBe(start + middle);
  expect(sky.skies[body]).toBeDefined();

  await elapse(full.finished - start - middle - 1);
  expect((await run()).failed).toBe(0);
  expect((await site()).status).toBe('constructing');
  await elapse(1);
  expect((await run()).failed).toBe(0);
  const built = await site();
  expect(built.status).toBe('active');
  expect(+built.staffed_at).toBe(full.finished);
  for (const [key, tons] of Object.entries(price)) expect(built.config.investedPaid[key]).toBeCloseTo(Number(tons), 8);
  expect((await pool.query('SELECT id FROM works WHERE building_id=$1', [full.id])).rowCount).toBe(0);

  await elapse(full.arrival - full.finished - 1);
  expect((await run()).failed).toBe(0);
  expect((await hull()).status).toBe('transit');
  expect((await people()).pop_as_of).toEqual(before.pop_as_of);
  await elapse(1);
  expect((await run()).failed).toBe(0);
  const arrived = await hull(), colony = await people();
  expect(arrived.status).toBe('idle');
  expect(Number(arrived.x)).toBeCloseTo(124, 7);
  expect(+colony.pop_as_of).toBe(start + day);
  const events = (await queue()).filter(e =>
    (e.kind === 'ship_arrival' && e.payload.shipId === ship.id) ||
    (e.kind === 'pop_daily' && e.payload.bodyId === body));
  expect(events.filter(e => e.processed_at).map(e => e.kind).sort()).toEqual(['pop_daily', 'ship_arrival']);
  expect(events.filter(e => !e.processed_at).map(e => +e.due_at)).toEqual([start + 2 * day]);
  expect(await run()).toEqual({ processed: 0, failed: 0 });
  return { midway, taken: works.taken, sky: sky.skies[body], arrived, colony,
    final: await stockRecord(pool, body, resource), water: await stockRecord(pool, body, 'water') };
}

it('preserves one world after ten turns and one drain at each exact boundary', async () => {
  const fixed = await play(false);
  expect(await play(true)).toEqual(fixed);
}, 60000);

it('holds a volley one calendar millisecond before its deadline and resolves it only once', async () => {
  const { cookie } = await fresh();
  const site = new CombatSite(pool);
  const a = await site.player('East'), b = await site.player('West');
  const ships = [await site.ship(a, 'A', { hp: 30 }), await site.ship(b, 'B', { hp: 30 })];
  await pool.query(`UPDATE ships SET created_at=$1, hull_as_of=$1, fuel_as_of=$1, survival_as_of=$1
    WHERE id=ANY($2::uuid[])`, [new Date(start), ships]);
  const step = () => withGameClock(peer, settings, () => processDueEvents(peer, baseHandlers(base)));
  const hulls = () => site.count('SELECT id FROM ships WHERE id=ANY($1::uuid[])', [ships]);
  const reports = () => site.count(`SELECT id FROM combat_reports
    WHERE player_id=ANY($1::uuid[]) AND round_no=1 AND event_at=$2 AND kind='lost'`,
    [[a, b], new Date(start + roundMs())]);
  await withGameClock(pool, settings, () => combatCommand(pool, a,
    { action: 'attack', shipIds: [ships[0]!], targetId: ships[1]! }));
  const round = await site.edge('combat_round', { round: 1 }, false);
  expect(+round.dueAt).toBe(start + roundMs());
  const slow = await turn(api, cookie, 1, 1);
  expect(slow.statusCode).toBe(200);
  await elapse((roundMs() - 1) * base);
  const stop = await turn(other, cookie, slow.json().revision, 0);
  expect(stop.statusCode).toBe(200);
  await elapse(5 * 3600000);
  expect((await step()).failed).toBe(0);
  expect(await hulls()).toBe(2);
  expect(await reports()).toBe(0);
  expect(await site.edge('combat_round', { round: 1 }, false)).toEqual(round);
  expect((await turn(api, cookie, stop.json().revision, base)).statusCode).toBe(200);
  await elapse(1);
  expect((await step()).failed).toBe(0);
  expect(await hulls()).toBe(0);
  expect(await reports()).toBe(2);
  expect(await step()).toEqual({ processed: 0, failed: 0 });
  expect(await reports()).toBe(2);
}, 60000);
