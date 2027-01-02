/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O1-64 | docs/GAME_BOOK.md §4 | docs/FLIGHT.md §8/21 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { organizeFleet } from '../../src/services/formations.js';
import { reviewFlight } from '../../src/services/fleetTravel.js';
import { sendExpedition } from '../../src/services/expeditions.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

/** A course to an empty point must answer the same whether or not something
 * undiscovered is there. Two sites share one layout; only one holds bodies. */
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterEach(() => vi.useRealTimers());
afterAll(async () => { await app.close(); await pool.end(); });

const GEAR = ['ram_scoop', 'gravity_sling'];
const RUNNING = { ram_scoop: { runPct: 100 }, gravity_sling: { runPct: 100 } };

async function captain() {
  const reply = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    email: `${randomUUID()}@test.local`, password: 'motdepasse-solide-9', displayName: 'Pilot', politics: 'industrialist',
  } });
  expect(reply.statusCode).toBe(201);
  const raw = reply.headers['set-cookie'];
  const headers = { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! };
  return {
    id: reply.json().playerId as string,
    read: async (url: string) => (await app.inject({ url, headers })).json(),
    review: (ship: string, goal: Record<string, unknown>) =>
      app.inject({ method: 'POST', url: '/fleets/orders', headers,
        payload: { action: 'review', draft: { wing: { solo: ship }, goal } } }),
    move: (ship: string, payload: Record<string, unknown>) =>
      app.inject({ method: 'POST', url: `/ships/${ship}/move`, headers, payload }),
  };
}

/** Same route on both sites: 60 pc east, past the 20 pc the ship can see. */
async function pair(field = 14) {
  const pilot = await captain();
  const site = async (secret: boolean) => {
    const s = new CombatSite(pool);
    if (secret) {
      await pool.query(
        `INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,r_nova,star_fuel_initial,star_fuel_stock)
           VALUES ('star','Hidden Sun',$1,$2,$3,'s','cold',$4,1000,1000)`, [s.x + 40, s.y, randomUUID(), field]);
      await pool.query(
        `INSERT INTO bodies(body_type,name,x,y,seed) VALUES ('black_hole','Hidden Well',$1,$2,$3)`,
        [s.x + 60, s.y + 6, randomUUID()]);
      await pool.query(
        `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
           VALUES ('planet','Hidden World',$1,$2,$3,'m','temperate','A',12)`, [s.x + 60, s.y, randomUUID()]);
    }
    const ship = async (opts: Parameters<CombatSite['ship']>[2] = {}) => {
      const id = await s.ship(pilot.id, 'Twin', { category: 'cargo', size: 's', crew: 1, fuel: 40, ...opts });
      if (opts.category !== 'personal' && opts.category !== 'probe')
        await pool.query('UPDATE ships SET accessories=$2,conversions=$3 WHERE id=$1',
          [id, JSON.stringify(GEAR), JSON.stringify(RUNNING)]);
      return id;
    };
    return { s, ship, at: (dx: number, dy = 0) => ({ x: s.x + dx, y: s.y + dy }) };
  };
  return { pilot, full: await site(true), empty: await site(false) };
}

/** The chart places a hull in flight with the database's own `now()`, which
 * fake timers do not move. For one reading, hand the database the instant of
 * the test: a deployment has a single clock for both. */
async function chartNow(pilot: Awaited<ReturnType<typeof captain>>) {
  const query = pg.Client.prototype.query as unknown as (this: pg.Client, ...args: unknown[]) => unknown;
  const at = `to_timestamp(${Date.now()}::double precision / 1000)`;
  const clock = vi.spyOn(pg.Client.prototype, 'query').mockImplementation(
    function (this: pg.Client, ...[text, ...rest]: unknown[]) {
      return query.call(this, typeof text === 'string' ? text.replaceAll('now()', at) : text, ...rest);
    } as never);
  try { return await pilot.read('/galaxy'); } finally { clock.mockRestore(); }
}

/** Everything the player receives about a ship, with each site's own identity removed. */
async function readout(pilot: Awaited<ReturnType<typeof captain>>, id: string, s: CombatSite) {
  const { ships } = await pilot.read('/fleet');
  const ship = ships.find((v: { id: string }) => v.id === id);
  expect(ship).toBeTruthy();
  const flat = (value: unknown, key = ''): unknown => {
    if (typeof value === 'number' && /^(x|fromX|toX|originX|destX)$/.test(key)) return Math.round((value - s.x) * 1e6) / 1e6;
    if (typeof value === 'string') return value.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id');
    if (Array.isArray(value)) return value.map(v => flat(v, key));
    if (value && typeof value === 'object')
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, flat(v, k)]));
    return value;
  };
  return flat(ship);
}

it('answers a course into the unknown alike over hidden bodies and over nothing', async () => {
  const { pilot, full, empty } = await pair();
  const ids = [await full.ship(), await empty.ship()] as const;
  vi.useFakeTimers({ toFake: ['Date'], now: full.s.now + 1000 });
  const chart = await pilot.read('/galaxy');
  expect(JSON.stringify(chart)).not.toContain('Hidden');

  const work = vi.spyOn(pg.Client.prototype, 'query');
  const sent = async (id: string, to: Record<string, unknown>) => {
    work.mockClear();
    const reply = await pilot.move(id, to);
    const statements = work.mock.calls.map(([q]) => typeof q === 'string' ? q : (q as unknown as { text: string }).text);
    return { status: reply.statusCode, body: reply.json(), statements };
  };
  const a = await sent(ids[0], full.at(60)), b = await sent(ids[1], empty.at(60));
  work.mockRestore();
  expect(a.status).toBe(200);
  expect(a.body).toEqual(b.body);
  // Same questions put to the database: the time taken cannot tell either.
  expect(a.statements).toEqual(b.statements);
  expect(await readout(pilot, ids[0], full.s)).toEqual(await readout(pilot, ids[1], empty.s));
  expect((await pilot.read('/galaxy')).bodies).toEqual(chart.bodies);
});

it('keeps an unseen stop out of every direct reply and date until the radar touches it', async () => {
  const { pilot, full, empty } = await pair(1);
  const host = await full.s.player();
  const id = await full.s.planet(host, { dx: 36 });
  await pool.query(`UPDATE bodies SET name='Invisible Port', line_toll='{"resource":"ore","tons":20}' WHERE id=$1`, [id]);
  const ids = [await full.ship(), await empty.ship()] as const;
  const start = full.s.now + 1000;
  vi.useFakeTimers({ toFake: ['Date'], now: start });
  const outlook = async (ship: string, site: typeof full) => {
    const reply = await pilot.review(ship, { kind: 'point', ...site.at(60) });
    expect(reply.statusCode, reply.body).toBe(200);
    const plan = reply.json();
    expect(plan).toMatchObject({ label: site.at(60).x + ' · ' + site.s.y, stops: [], stopMs: 0 });
    expect(plan.charges).toHaveLength(1);
    expect(plan.charges[0].id).toBe(ship);
    return { ...plan, label: '', from: { ...plan.from, x: plan.from.x - site.s.x },
      to: { ...plan.to, x: plan.to.x - site.s.x }, signature: '', charges: [{ ...plan.charges[0], id: '' }] };
  };
  expect(await outlook(ids[0], full)).toEqual(await outlook(ids[1], empty));
  const port = await pilot.review(ids[0], { kind: 'orbit', bodyId: id });
  const missed = await pilot.review(ids[1], { kind: 'orbit', bodyId: randomUUID() });
  expect(port.statusCode).toBe(404);
  expect([port.statusCode, port.json()]).toEqual([missed.statusCode, missed.json()]);
  const aGuess = await pilot.move(ids[0], { bodyId: id }), wrong = await pilot.move(ids[1], { bodyId: randomUUID() });
  expect(aGuess.statusCode).toBe(404);
  expect([aGuess.statusCode, aGuess.json()]).toEqual([wrong.statusCode, wrong.json()]);
  const work = vi.spyOn(pg.Client.prototype, 'query');
  const sent = async (ship: string, destination: Record<string, unknown>) => {
    work.mockClear();
    const res = await pilot.move(ship, destination);
    return { status: res.statusCode, body: res.json(),
      statements: work.mock.calls.map(([q]) => typeof q === 'string' ? q : (q as unknown as { text: string }).text) };
  };
  const fullResult = await sent(ids[0], full.at(60)), emptyResult = await sent(ids[1], empty.at(60));
  work.mockRestore();
  expect(fullResult.status).toBe(200);
  expect(fullResult).toEqual(emptyResult);
  const trip = async (ship: string) => (await pilot.read('/fleet')).ships.find((row: { id: string }) => row.id === ship);
  const wave = (await trip(ids[0])).mission.payment.id;
  const voidWave = (await trip(ids[1])).mission.payment.id;
  // Survey both sites. The empty one has no next event, which the reader must not see.
  await full.s.edge('line_watch', { wave });
  await empty.s.edge('line_watch', { wave: voidWave });
  const sight = await full.s.edge('line_watch', { wave }, false);
  vi.setSystemTime(sight.dueAt.getTime() - 1);
  expect(await readout(pilot, ids[0], full.s)).toEqual(await readout(pilot, ids[1], empty.s));
  expect(JSON.stringify(await chartNow(pilot))).not.toContain('Invisible Port');
  expect(JSON.stringify(await pilot.read('/combat/reports'))).not.toContain('Invisible Port');
  vi.setSystemTime(sight.dueAt);
  await full.s.apply(sight);
  expect(JSON.stringify(await chartNow(pilot))).toContain('Invisible Port');
  const before = Date.parse(emptyResult.body.arrivesAt);
  const known = await trip(ids[0]);
  expect(known.line.stops).toMatchObject([{ id, toll: { resource: 'ore', tons: 20 } }]);
  expect(known.mission.flightEndsAt).toBe(emptyResult.body.arrivesAt);
  expect(Date.parse(known.mission.arrivesAt)).toBe(before + gameDaysToRealMs(1, config.TIME_SCALE));
  expect((await trip(ids[1])).mission.arrivesAt).toBe(emptyResult.body.arrivesAt);
  expect(JSON.stringify(await pilot.read('/combat/reports'))).toContain('Invisible Port');
  expect(known.x - full.s.x).toBeCloseTo((await trip(ids[1])).x - empty.s.x, 6);
});

it('turns in flight beside a hidden star without the star answering', async () => {
  // Its field stops short of the turn: a hull worn by a field it crossed is
  // honest news, a launch pushed by an unseen star is not.
  const { pilot, full, empty } = await pair(3);
  const ids = [await full.ship(), await empty.ship()] as const;
  const start = full.s.now + 1000;
  vi.useFakeTimers({ toFake: ['Date'], now: start });
  for (const [id, site] of [[ids[0], full], [ids[1], empty]] as const)
    expect((await pilot.move(id, site.at(60, 1))).statusCode).toBe(200);
  // Turn 15 pc out. The sun is still beyond the flying freighter’s 20 pc radar.
  const { ships } = await pilot.read('/fleet');
  const trip = ships.find((v: { id: string }) => v.id === ids[0]);
  const legs = await Promise.all(ids.map(async id =>
    (await pilot.read('/fleet')).ships.find((v: { id: string }) => v.id === id).mission.payment.id as string));
  vi.setSystemTime(start + (Date.parse(trip.mission.arrivesAt) - start) * 0.25);
  expect(JSON.stringify((await pilot.read('/galaxy')).bodies)).not.toContain('Hidden');
  const a = await pilot.move(ids[0], { ...full.at(15, 30), legId: legs[0] });
  const b = await pilot.move(ids[1], { ...empty.at(15, 30), legId: legs[1] });
  expect(a.statusCode, a.body).toBe(200);
  const plain = (r: typeof a, s: CombatSite) => {
    const { turn, ...leg } = r.json();
    return { ...leg, turn: { ...turn, id: null, x: Math.round((turn.x - s.x) * 1e6) / 1e6 } };
  };
  expect(plain(a, full.s)).toEqual(plain(b, empty.s));
  expect(await readout(pilot, ids[0], full.s)).toEqual(await readout(pilot, ids[1], empty.s));
});

it('still credits the stars this captain can see', async () => {
  const { pilot, full, empty } = await pair();
  const lookout = await full.ship({ category: 'personal', dx: 45 });
  expect(lookout).toBeTruthy();
  const ids = [await full.ship(), await empty.ship()] as const;
  vi.useFakeTimers({ toFake: ['Date'], now: full.s.now + 1000 });
  expect(JSON.stringify((await pilot.read('/galaxy')).bodies)).toContain('Hidden Sun');
  await pilot.move(ids[0], full.at(60));
  await pilot.move(ids[1], empty.at(60));
  const scoop = async (id: string) => (await pilot.read('/fleet')).ships
    .find((v: { id: string }) => v.id === id).mission.payment.scoop;
  expect(Object.values(await scoop(ids[0]) as Record<string, number>).some(v => v > 0)).toBe(true);
  expect(await scoop(ids[1])).not.toEqual(await scoop(ids[0]));
});

it('refuses with the same words on a hidden body and on nothing', async () => {
  const { pilot, full, empty } = await pair();
  vi.useFakeTimers({ toFake: ['Date'], now: full.s.now + 1000 });
  const cases: [string, Parameters<CombatSite['ship']>[2], (ship: string) => Promise<unknown>][] = [
    ['personal', { category: 'personal' }, async () => {}],
    ['settlers', {}, ship => pool.query('UPDATE ships SET settlers=5,settlers_actives=5 WHERE id=$1', [ship])],
    ['dry tank', { fuel: 0 }, async () => {}],
  ];
  for (const [name, opts, prepare] of cases) {
    const replies = [];
    for (const site of [full, empty]) {
      const id = await site.ship(opts);
      await prepare(id);
      const r = await pilot.move(id, site.at(60));
      replies.push({ status: r.statusCode, body: r.json() });
    }
    expect(replies[0]!.status, name).toBeGreaterThanOrEqual(400);
    expect(replies[0], name).toEqual(replies[1]);
  }
});

it('credits every hull of a fleet from the chart at launch, whatever the order of the hulls', async () => {
  const { pilot, full } = await pair();
  // One hull alone sees the star, 40 pc away. It must not take it off the
  // chart of the others by leaving first: each hull has its turn as lookout.
  for (const eyes of [0, 1]) {
    const s = full.s;
    const ids = [await full.ship(), await full.ship()].sort() as [string, string];
    const lookout = ids[eyes]!, collector = ids[1 - eyes]!;
    await pool.query(`UPDATE ships SET accessories='["signal_mirror"]',conversions='{}' WHERE id=$1`, [lookout]);
    const now = s.now + 1000;
    vi.useFakeTimers({ toFake: ['Date'], now });
    const group = await organizeFleet(pool, pilot.id, { name: 'Wing ' + eyes, members: ids });
    const draft = { wing: { group: { id: group.id, revision: group.revision } }, goal: { kind: 'point' as const, ...full.at(60) } };
    const review = await reviewFlight(pool, pilot.id, draft, now);
    await sendExpedition(pool, pilot.id, draft, review.signature, now);
    const scoop = (await pool.query('SELECT flight_leg FROM ships WHERE id=$1', [collector])).rows[0].flight_leg.scoop;
    expect(scoop?.credited, `lookout ${eyes ? 'leaves last' : 'leaves first'}`).toBeGreaterThan(0);
    vi.useRealTimers();
  }
});
