/** @verifies docs/BACKLOG.md#O3-17 | docs/SCHEMA.md §166 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/SCHEMA.md §165 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O4-26 | docs/DAT.md §14.193 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import {
  GAME_DAY_SECONDS, MEETING_LIMIT, MIN_FLIGHT_PC, UNIVERSE_SIZE_PC,
  type MeetingPage, type MeetingReview, type MeetingStamp, type MeetingTerms,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { createPool } from '../../src/db/pool.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { lockFleets } from '../../src/services/hullLocks.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { combatReports } from '../../src/services/combatReports.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { chartContacts } from '../../src/services/combatIntel.js';
import { instruments } from '../../src/services/fleetRadar.js';
import { governanceOf } from '../../src/services/governance.js';
import { meetingOrder } from '../../src/services/meetings.js';
import { appointments, meetingDocking } from '../../src/services/meetingState.js';
import { createSession } from '../../src/services/sessions.js';
import { gameNow, withGameClock } from '../../src/sim/devClock.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

type Pilot = { id: string; home: string; command: string; cargo: string; cookie: string };
const settings = { ...config, ATG_DEV_CLOCK: true };
const day = GAME_DAY_SECONDS * 1000 / settings.TIME_SCALE;
let start: number;
class MeetingSite extends CombatSite { override readonly now = start; }
let pool: pg.Pool, app: FastifyInstance, site: MeetingSite, a: Pilot, b: Pilot, stranger: Pilot;
let channel: string, url: string, terms: MeetingTerms;
const clock = <T>(run: () => Promise<T>) => withGameClock(pool, settings, run);

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
}, 60_000);

afterAll(async () => {
  await app?.close();
  if (pool) {
    await pool.query('TRUNCATE dev_clock');
    await pool.end();
  }
});

async function captain(name: string, dx: number) {
  const id = await site.player(name);
  const home = await site.planet(id, { dx });
  const command = await site.ship(id, name + ' command', { category: 'personal', dock: home, dx });
  const cargo = await site.ship(id, name + ' cargo', { category: 'cargo', size: 's', dock: home, dx, crew: 1 });
  const { token } = await createSession(pool, id);
  return { id, home, command, cargo, cookie: 'atg_session=' + token };
}
async function connect(first: Pilot, second: Pilot) {
  return String((await site.row(`INSERT INTO channels(player_a,player_b,opened_at)
    VALUES($1,$2,$3) RETURNING id`, [...[first.id, second.id].sort(), new Date(start)]))!.id);
}
beforeEach(async () => {
  // Pin the SQL wall reading a little ahead of setup. The seed clocks,
  // the saved calendar and every subsequent action then agree to one ms.
  start = gameNow() + 120_000;
  await pool.query('TRUNCATE dev_clock, economic_observations, observation_intervals, events, npcs, ships, bodies, players CASCADE');
  await pool.query(`INSERT INTO dev_clock(revision,base,speed,wall_ms,world_ms,remainder,seen_ms)
    VALUES(1,$1,$1,$2,$2,0,$2)`, [settings.TIME_SCALE, start]);
  site = new MeetingSite(pool);
  a = await captain('Aria', 0);
  b = await captain('Bela', 12);
  stranger = await captain('Cyra', 500);
  channel = await connect(a, b);
  url = '/channels/' + channel + '/meetings';
  terms = { x: site.x + 6, y: site.y, date: start + 2 * day, limit: 2 };
});

const get = (p: Pilot, path = url) => app.inject({ method: 'GET', url: path, headers: { cookie: p.cookie } });
const post = (p: Pilot, payload: object, path = url) =>
  app.inject({ method: 'POST', url: path, payload, headers: { cookie: p.cookie } });
const fleet = (p: Pilot) => [p.command, p.cargo];
const offer = (p: Pilot, ships = fleet(p), when = terms) => ({ kind: 'propose' as const, terms: when, ships });
const move = (p: Pilot) => post(p, { x: terms.x, y: terms.y }, '/ships/' + p.command + '/move');
const ship = async (id: string) => (await site.row('SELECT * FROM ships WHERE id=$1', [id]))!;
const decision = async (p: Pilot, order: object) => {
  const r = await post(p, order);
  expect(r.statusCode, r.body).toBe(200);
  const { id, revision } = r.json<MeetingStamp>();
  return { id, revision };
};
const card = async (p: Pilot) => {
  const r = await get(p);
  expect(r.statusCode, r.body).toBe(200);
  expect(r.headers['cache-control']).toContain('no-store');
  return r.json<MeetingPage>();
};
const preview = async (p: Pilot, ships = fleet(p)) => {
  const r = await post(p, { terms, ships }, url + '/review');
  expect(r.statusCode, r.body).toBe(200);
  return r.json<MeetingReview>();
};
const agree = async (left = fleet(a), right = fleet(b)) => {
  const stamp = await decision(a, offer(a, left));
  return decision(b, { kind: 'accept', ...stamp, ships: right });
};
const depart = async (p: Pilot, stamp: MeetingStamp, ships = fleet(p)) => {
  const { review } = await preview(p, ships);
  const r = await post(p, { ...stamp, kind: 'depart', review });
  expect(r.statusCode, r.body).toBe(200);
  return r.json().passage;
};

// Move the saved clock, never a request parameter. Rebuilding the handlers
// between passes exercises the persisted queue rather than a local timer.
async function until(at: number, db = pool) {
  await db.query('UPDATE dev_clock SET seen_ms=$1 WHERE revision=1', [Math.ceil(at)]);
  await withGameClock(db, settings, async () => {
    expect(gameNow()).toBe(Math.ceil(at));
    const drain = await processDueEvents(db, baseHandlers(settings.TIME_SCALE));
    expect(drain.failed).toBe(0);
  });
}

it('authenticates, scopes the channel and forbids forged point, roster, deadline, loan and ordinary personal course', async () => {
  expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
  expect((await get(stranger)).statusCode).toBe(403);
  const stale = { cookie: a.cookie, 'x-atg-viewer': b.id };
  expect((await app.inject({ method: 'GET', url: '/meetings', headers: stale })).statusCode).toBe(403);
  expect((await app.inject({ method: 'POST', url, headers: stale, payload: offer(a) })).statusCode).toBe(403);
  expect((await get(stranger, url + '/fleet')).statusCode).toBe(403);
  expect((await post(stranger, offer(stranger))).statusCode).toBe(403);
  expect((await get(a, url + '?player=' + b.id)).statusCode).toBe(400);
  expect((await post(a, { ...offer(a), author: b.id })).statusCode).toBe(400);
  expect((await post(a, offer(a, [a.command, a.command]))).statusCode).toBe(400);
  for (const ships of [[a.cargo], [b.command], [a.command, b.cargo], [a.command, randomUUID()]])
    expect((await post(a, offer(a, ships))).statusCode).toBe(409);
  expect((await move(a)).statusCode).toBe(403);
  expect((await post(a, offer(a, fleet(a), { ...terms, x: UNIVERSE_SIZE_PC }))).statusCode).toBe(400);
  expect((await post(a, offer(a, fleet(a), { ...terms, date: start + 1 }))).statusCode).toBe(409);
  const near = { ...terms, x: site.x + 12 - MIN_FLIGHT_PC / 2 };
  const blind = { ...terms, x: site.x + 499, date: start + 50 * day };
  const close = await post(a, offer(a, fleet(a), near));
  expect(close.statusCode).toBe(409);
  const telescope = await site.building(stranger.home, 'telescope');
  await pool.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,telescope_id,kind)
    VALUES($1,$2,$3,$4,'telescope')`, [stranger.id, a.id, stranger.home, telescope]);
  const loan = await post(a, offer(a, [a.command], blind));
  expect(loan.statusCode).toBe(409);
  expect(loan.json()).toEqual(close.json());
  const probe = await site.ship(a.id, 'Private scope', { dx: 495, category: 'probe' });
  const stamp = await decision(a, offer(a, [a.command], blind));
  await pool.query('DELETE FROM ships WHERE id=$1', [probe]);
  const refused = await post(b, { ...stamp, kind: 'accept', ships: [b.command] });
  expect(refused.statusCode).toBe(409);
  expect(refused.body).not.toContain('Private scope');
  expect(refused.body).not.toContain(a.id);
  expect((await card(b)).current?.ships).toEqual([]);
});

it('checks the slowest ship on each side and a new obstacle at acceptance', async () => {
  const close = { ...terms, date: start + Math.ceil(0.24 * day) };
  expect((await post(a, offer(a, fleet(a), close))).statusCode).toBe(409);
  const swift = await decision(a, offer(a, [a.command], close));
  expect((await post(b, { kind: 'accept', ...swift, ships: fleet(b) })).statusCode).toBe(409);
  await decision(a, { ...swift, kind: 'withdraw' });
  const next = await decision(a, offer(a));
  const obstacle = await site.planet(stranger.id, { dx: 6 + MIN_FLIGHT_PC / 2 });
  const answer = await post(b, { kind: 'accept', ...next, ships: fleet(b) });
  expect(answer.statusCode).toBe(409);
  expect(answer.body).not.toContain(obstacle);
  expect(answer.body).not.toContain(a.id);
  expect((await card(a)).current?.phase).toBe('offered');
});

it('passes the role back and forth, caps a pair, rejects a signed old revision and blocks either ban or war', async () => {
  const first = await decision(a, offer(a));
  expect((await post(a, { kind: 'accept', ...first, ships: fleet(a) })).statusCode).toBe(409);
  expect((await post(b, offer(b))).statusCode).toBe(409);
  const second = await decision(b, { ...offer(b), kind: 'counter', ...first });
  expect((await post(b, { kind: 'accept', ...first, ships: fleet(b) })).statusCode).toBe(409);
  expect((await card(a)).current?.ships).toEqual([]);
  const third = await decision(a, { ...offer(a), kind: 'counter', ...second });
  for (const [host, guest] of [[a,b], [b,a]] as const) {
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES ($1,$2,true)', [host.home, guest.id]);
    expect((await post(b, { kind: 'accept', ...third, ships: fleet(b) })).statusCode).toBe(409);
    await pool.query('DELETE FROM planet_permits WHERE body_id=$1', [host.home]);
  }
  await pool.query('INSERT INTO hostilities(player_a,player_b) VALUES($1,$2)', [a.id,b.id].sort());
  expect((await post(b, { kind: 'accept', ...third, ships: fleet(b) })).statusCode).toBe(409);
  await decision(b, { kind: 'decline', ...third });
  const page = await card(b);
  expect(page.history.map(h => h.kind)).toEqual(['propose','counter','counter','decline']);
  expect(JSON.stringify(page)).not.toContain(a.command);
  expect((await get(a, '/meetings')).json().appointments).toEqual([]);
});

it('counts active pairs of either participant under the two ordered player locks', async () => {
  for (let i = 0; i < MEETING_LIMIT; i++) {
    const peer = await captain('Peer ' + i, 30 + i);
    const path = '/channels/' + await connect(peer, a) + '/meetings';
    const p = i % 2 ? a : peer;
    const r = await post(p, offer(p, [p.command]), path);
    expect(r.statusCode, r.body).toBe(200);
  }
  expect((await get(a, '/meetings')).json().appointments).toHaveLength(MEETING_LIMIT);
  expect((await post(a, offer(a))).statusCode).toBe(409);
  expect((await post(b, offer(b))).statusCode).toBe(409);
  await until(terms.date + day);
  expect((await get(a, '/meetings')).json().appointments).toEqual([]);
  terms.date += 4 * day;
  await decision(a, offer(a));
});

it('keeps one of two simultaneous orders and one debit, with no serialization by an HTTP clock', async () => {
  // Both independent transactions run inside a single reading of the calendar.
  const race = async (p: Pilot, action: Parameters<typeof meetingOrder>[3]) => {
    const run = () => meetingOrder(pool, p.id, channel, action);
    const results = await clock(() => Promise.allSettled([run(), run()]));
    expect(results.map(r => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const winner = results.find(r => r.status === 'fulfilled')!;
    if (winner.status !== 'fulfilled') throw Error('Missing order');
    return { id: winner.value.id, revision: winner.value.revision };
  };
  const m = await race(a, offer(a));
  const signed = await race(b, { kind: 'accept', ...m, ships: fleet(b) });
  expect((await post(a, { kind: 'depart', ...signed, review: '0'.repeat(64) })).statusCode).toBe(409);
  const { review } = await preview(a);
  await race(a, { kind: 'depart', ...signed, review });
  expect(await site.count("SELECT FROM events WHERE kind='ship_arrival' AND payload->>'shipId'=$1", [a.cargo])).toBe(1);
  expect((await ship(a.cargo)).fuel.cold).toBeLessThan(50);
  expect((await move(a)).statusCode).toBe(409);
});

it('charges a real wing, cuts sight and governance, admits only the agreed berths, then lands the commanders', async () => {
  const extra = await site.ship(a.id, 'Reserve', { category: 'probe', hover: a.home });
  const group = [...fleet(a), extra];
  await pool.query('UPDATE ships SET radar_warn=true WHERE id=$1', [a.command]);
  const m = await agree(group);
  const own = () => governanceOf(pool, a.home, 'm', a.id);
  expect((await own()).personalShipParked).toBe(true);
  expect(await depart(a, m, group)).toBe('away');
  expect(await own()).toMatchObject({ personalShipParked: false, meetingAway: true });
  const r = await get(b);
  expect(r.body).not.toContain(a.command);
  expect(r.body).not.toContain(a.cargo);
  expect(r.body).not.toContain('Aria command');
  expect(r.body).not.toContain('arrival');
  expect(r.body).not.toContain(a.home);
  expect((await instruments(pool, a.id, start)).some(s => s.vessel?.id === a.command)).toBe(false);
  expect((await site.count('SELECT FROM radar_tracks WHERE subject=$1 AND end_ms IS NULL', [a.command]))).toBe(0);
  expect((await get(a, '/galaxy/radar')).json()).toContainEqual(
    expect.objectContaining({ id: a.command, running: false, on: true }));
  expect((await get(a, '/fleet')).json().ships).toContainEqual(
    expect.objectContaining({ id: a.command, meetingAway: true, status: 'transit' }));
  expect((await chartContacts(pool, b.id, start)).map(s => s.id)).not.toContain(a.command);
  expect((await move(a)).statusCode).toBe(409);
  expect(await depart(b, m)).toBe('away');
  await until(start + day - 1);
  expect((await card(b)).current?.presence).toEqual([]);
  await until(start + day);
  const visible = (await card(b)).current!.presence;
  expect(visible).toHaveLength(2);
  expect(visible.find(s => !s.mine)).toEqual({
    mine: false, commander: { name: 'Aria command' }, count: 2, since: start + day, until: start + 3 * day,
  });
  const stored = (await site.row('SELECT * FROM meetings WHERE id=$1', [m.id]))!;
  const dock = await meetingDocking(pool, stored as Parameters<typeof meetingDocking>[1], start + day);
  expect(dock.find(s => s.player === a.id)?.berths.map(h => h.id)).toEqual(fleet(a));
  expect((await ship(extra)).status).toBe('idle');
  expect((await chartContacts(pool, b.id, start + day)).map(s => s.id)).toContain(extra);
  await pool.query('UPDATE ships SET owner_id=$2 WHERE id=$1', [extra, stranger.id]);
  expect((await ship(extra)).meeting_id).toBeNull();
  const gun = await site.ship(b.id, 'Visitor', { category: 'combat', size: 's', dx: 6 });
  const attack = await post(b, { action: 'attack', shipIds: [gun], targetId: a.command }, '/combat/orders');
  expect([403,404,409]).toContain(attack.statusCode);
  expect((await ship(a.command)).status).toBe('idle');
  await decision(b, { kind: 'return', ...m });
  expect((await card(a)).current?.presence).toEqual([]);
  await until(start + 2 * day);
  for (const p of [a,b]) {
    expect(await ship(p.command)).toMatchObject({ status: 'docked', docked_body_id: p.home, meeting_id: null });
    expect(await ship(p.cargo)).toMatchObject({ status: 'hovering', hover_body_id: p.home, meeting_id: null });
  }
  expect((await own()).personalShipParked).toBe(true);
  expect((await instruments(pool, a.id, start + 2 * day)).some(s => s.vessel?.id === a.command)).toBe(true);
  expect(await site.count('SELECT FROM radar_tracks WHERE subject=$1 AND end_ms IS NULL', [a.command])).toBe(1);
  expect((await move(a)).statusCode).toBe(403);
});

it('costs each escort one hit when the fleet takes off through debris, and spares the commander', async () => {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await depositJunkAt(c, site.x, site.y, 200, start);
    await c.query('COMMIT');
  } finally { c.release(); }
  const stamp = await agree();
  await depart(a, stamp);
  expect((await post(a, { ...stamp, kind: 'depart', review: 'again' })).statusCode).not.toBe(200);
  await until(start + day / 2);
  const mail = (await combatReports(pool, a.id)).filter((r) => r.kind === 'hazard');
  expect(mail.map((r) => [r.title, r.detail])).toEqual([['Debris take-off · Aria cargo', '3.0 HP lost.']]);
});

it('withdraws from an agreement without launching and refuses stale departure keys', async () => {
  const m = await agree();
  const { review } = await preview(a);
  await decision(b, { ...m, kind: 'withdraw' });
  expect((await post(a, { ...m, kind: 'depart', review })).statusCode).toBe(409);
  expect((await ship(a.command)).status).toBe('docked');
  expect((await ship(a.cargo)).fuel.cold).toBe(50);
});

it('turns at the real in-flight fix after the other captain declines, through an API and worker restart', async () => {
  const m = await agree();
  await depart(a, m);
  const old = await ship(a.command);
  const mid = Math.floor((start + +old.arrives_at) / 2);
  await until(mid);
  await decision(b, { ...m, kind: 'decline' });
  const back = await ship(a.command);
  expect(back.origin_x).toBeCloseTo(site.x + 3, 2);
  expect(back.dest_body_id).toBe(a.home);
  expect(back.flight_leg.id).not.toBe(old.flight_leg.id);
  const before = await ship(a.cargo);
  const restarted = createPool(pool.options.connectionString!);
  const other = await buildServer({ pool: restarted, config: settings });
  try {
    await until(mid, restarted);
    const turned = await ship(a.cargo);
    expect(turned.origin_x).toBeCloseTo(back.origin_x, 6);
    expect(turned.dest_body_id).toBe(a.home);
    expect(turned.flight_leg.id).not.toBe(before.flight_leg.id);
    // Two half legs cost the same as the initial full leg, to clock rounding.
    expect(turned.fuel.cold).toBeCloseTo(before.fuel.cold, 2);
    await until(start + day, restarted);
    const r = await other.inject({ method: 'GET', url, headers: { cookie: a.cookie } });
    expect(r.json().current.passage).toBe('home');
    expect((await ship(a.command)).docked_body_id).toBe(a.home);
    expect((await ship(a.cargo)).hover_body_id).toBe(a.home);
    await until(start + 4 * day, restarted);
    expect((await ship(a.command)).docked_body_id).toBe(a.home);
  } finally {
    await other.close();
    await restarted.end();
  }
});

it('goes home on expiry if the other never comes, even after losing every escort', async () => {
  // Without water the home world would die on the third day and leave no berth to return to.
  for (const good of ['water', 'food_1', 'food_2']) await site.stock(a.home, good, 500);
  const signed = await agree();
  await depart(a, signed);
  await until(start + day);
  expect((await card(b)).current?.presence).toHaveLength(1);
  await clock(() => orderTransaction(pool, async c => {
    await lockFleets(c, [a.cargo]);
    const { rows: [escort] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [a.cargo]);
    expect(await destroyShip(c, escort, terms, gameNow())).toBe(1);
  }));
  expect(await site.count('SELECT FROM ships WHERE id=$1', [a.cargo])).toBe(0);
  expect((await card(b)).current?.presence[0]?.count).toBe(1);
  await until(start + 3 * day);
  expect((await card(a)).current).toMatchObject({ phase: 'ended', passage: 'returning', presence: [] });
  await until(start + 4 * day);
  expect((await ship(a.command)).docked_body_id).toBe(a.home);
  expect((await card(b)).history.at(-1)?.kind).toBe('expire');
});

it('brings the commander home if the point loses its only scope or a ban closes contact', async () => {
  terms = { ...terms, x: site.x - 75, date: start + 8 * day };
  const outpost = await site.ship(a.id, 'Outpost', { category: 'probe', dx: -74 });
  const m = await agree([a.command], [b.command]);
  await depart(a, m, [a.command]);
  await pool.query('DELETE FROM ships WHERE id=$1', [outpost]);
  await until(start + day);
  expect(await ship(a.command)).toMatchObject({ status: 'docked', docked_body_id: a.home });
  expect((await card(b)).history.at(-1)?.kind).toBe('end');
  terms.x = site.x + 6;
  const again = await agree();
  await depart(a, again);
  await pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES ($1,$2,true)', [a.home, b.id]);
  expect((await post(b, { ...again, kind: 'depart', review: '0'.repeat(64) })).statusCode).toBe(409);
  await until(start + 2 * day);
  expect((await ship(a.command)).docked_body_id).toBe(a.home);
});

it('lands on a surviving home after capture and never reclaims a berth on the lost world', async () => {
  const newHome = await site.planet(a.id, { dx: -9 });
  const m = await agree([a.command]);
  await depart(a, m, [a.command]);
  await pool.query('UPDATE bodies SET owner_id=$1 WHERE id=$2', [stranger.id, a.home]);
  await until(start + 2 * day);
  expect(await ship(a.command)).toMatchObject({ status: 'docked', docked_body_id: newHome, meeting_id: null });
  expect((await card(a)).current).toMatchObject({ passage: 'home', phase: 'ended' });
});

it('releases the berth of an escort under a new order and leaves its new course alone', async () => {
  const m = await agree();
  await depart(a, m);
  await until(start + day);
  expect((await card(b)).current?.presence[0]?.count).toBe(2);
  const next = { x: terms.x + 2, y: terms.y };
  const course = await post(a, next, '/ships/' + a.cargo + '/move');
  expect(course.statusCode, course.body).toBe(200);
  expect((await ship(a.cargo)).meeting_id).toBeNull();
  expect((await card(b)).current?.presence[0]?.count).toBe(1);
  await decision(a, { ...m, kind: 'return' });
  await until(start + 2 * day);
  expect(await ship(a.cargo)).toMatchObject({ status: 'idle', ...next });
  expect((await ship(a.command)).docked_body_id).toBe(a.home);
});

it('returns in orbit while the home world is sealed, without changing its suspended work', async () => {
  const m = await agree([a.command]);
  await depart(a, m, [a.command]);
  await pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
    label,phase,revision,ordered_ms,due_ms,sealed_ms,unlock_ms)
    SELECT universe,$1,gen_random_uuid(),'world',$2,$2,'Home','sealed',1,$3::bigint-1,$3,$3,$3::bigint+5184000000
      FROM observation_origin`, [a.id, a.home, start]);
  await until(start + day);
  expect(await ship(a.command)).toMatchObject({ status: 'hovering', hover_body_id: a.home, meeting_id: null });
  expect((await site.row('SELECT phase FROM custody_receipts WHERE subject_id=$1', [a.home]))?.phase).toBe('sealed');
  expect((await get(a, '/meetings')).json().appointments).toEqual([]);
});

it('warns about fuel and food, accepts a short order, charges no imaginary fuel and resumes after supply', async () => {
  await pool.query(`UPDATE ships SET fuel='{"cold":0}',survival='{}' WHERE id=$1`, [a.cargo]);
  const advice = await preview(a);
  expect(advice.bills[1]).toMatchObject({ waiting: true, fuelShort: true, storesShort: true });
  const signed = await agree();
  expect(await depart(a, signed)).toBe('waiting');
  expect(await ship(a.cargo)).toMatchObject({ status: 'docked', fuel: { cold: 0 } });
  await pool.query(`UPDATE ships SET fuel='{"cold":50}',survival='{"food_2":60,"water":60}' WHERE id=$1`, [a.cargo]);
  await until(start + day / 4);
  expect((await card(a)).current?.passage).toBe('away');
  expect((await ship(a.cargo)).fuel.cold).toBeLessThan(50);
});

it('holds a new fitting for review while only a top-up may release the fleet on its own', async () => {
  await pool.query(`UPDATE ships SET fuel='{"cold":0}' WHERE id=$1`, [a.cargo]);
  const m = await agree();
  expect(await depart(a, m)).toBe('waiting');
  await pool.query(`UPDATE ships SET fuel='{"cold":50}',accessories='["signal_mirror"]' WHERE id=$1`, [a.cargo]);
  await until(start + day / 4);
  expect((await card(a)).current).toMatchObject({ passage: 'ready', reviewAgain: true });
  expect((await card(b)).current).not.toHaveProperty('reviewAgain');
  expect((await ship(a.command)).status).toBe('docked');
  expect((await ship(a.cargo)).fuel.cold).toBe(50);
  expect(await depart(a, m)).toBe('away');
  expect((await card(a)).current).not.toHaveProperty('reviewAgain');
});

const migration = (back = false, name = '161_meetings.sql') => readFile(new URL('../../migrations/' +
  (back ? 'return/' : '') + name, import.meta.url), 'utf8');
it('protects an absent commander and reverses and reapplies 161 without losing the channel', async () => {
  const signed = await agree();
  await depart(a, signed);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await expect(c.query(await migration(true))).rejects.toThrow(/commanders/);
    await c.query('ROLLBACK');
    await until(start + 4 * day);
    await c.query('BEGIN');
    // The attack and the table of exchange rest on the meetings, so they go first.
    await c.query(await migration(true, '166_meeting_attack.sql'));
    await c.query(await migration(true, '165_exchange_table.sql'));
    await c.query(await migration(true));
    expect((await c.query("SELECT to_regclass('meetings') AS name")).rows[0].name).toBeNull();
    expect((await c.query('SELECT FROM channels WHERE id=$1', [channel])).rowCount).toBe(1);
    await c.query(await migration());
    expect((await c.query('SELECT FROM meetings')).rowCount).toBe(0);
  } finally { await c.query('ROLLBACK'); c.release(); }
});

it('measures 500 calendars with 200 live meetings on the database', async () => {
  const ids = Array.from({ length: 500 }, () => randomUUID());
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(`INSERT INTO players(id,email,password_hash,display_name,politics)
      SELECT id,id::text || '@test.local','disabled-test-account','Crew ' || n,'civic'
      FROM unnest($1::uuid[]) WITH ORDINALITY AS captains(id,n)`, [ids]);
    await c.query(`WITH pairs AS (
      INSERT INTO channels(player_a,player_b)
      SELECT least(a,b),greatest(a,b) FROM unnest($1::uuid[],$2::uuid[]) AS u(a,b) RETURNING *)
      INSERT INTO meetings(channel_id,player_a,player_b,proposer,phase,x,y,berths,due_at,opens_at,closes_at,changed_at)
      SELECT id,player_a,player_b,player_a,'agreed',1000,1000,2,$3,$4,$5,$6 FROM pairs`,
    [ids.slice(0,200), ids.slice(200,400), new Date(start + day), new Date(start), new Date(start + 2 * day), new Date(start)]);
    let appointmentsRead = 0, bytes = 0;
    const began = performance.now();
    for (const id of ids) {
      const result = await appointments(c, id);
      appointmentsRead += result.appointments.length;
      bytes += Buffer.byteLength(JSON.stringify(result));
    }
    const ms = performance.now() - began;
    expect(appointmentsRead).toBe(400);
    console.info('O3.15 PostgreSQL 500 calendars / 200 meetings', JSON.stringify({ ms, bytes, appointmentsRead }));
  } finally { await c.query('ROLLBACK'); c.release(); }
}, 60_000);
