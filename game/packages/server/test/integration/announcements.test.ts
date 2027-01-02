/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 | docs/DIPLOMACY.md §1 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 | docs/DIPLOMACY.md §1 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { ANNOUNCEMENT_LIMIT, ANNOUNCEMENT_PAGE, EXCHANGE_HOUR_MS, type AnnouncementPage } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { postAnnouncement, readAnnouncements } from '../../src/services/announcements.js';
import { exchangeTransaction } from '../../src/services/exchangeBase.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

type Pilot = { id: string; home: string; cookie: string };
let pool: pg.Pool, app: FastifyInstance, alice: Pilot, bob: Pilot, eve: Pilot;
const path = '/exchange/announcements';
const request = { kind: 'looking', good: 'fuel_cells', amount: 0.125, days: 1 } as const;
const offer = { kind: 'offering', good: 'signal_mirror_enhanced', amount: 2, days: 7 } as const;
const realDay = 24 * EXCHANGE_HOUR_MS;
const day = gameDaysToRealMs(1, config.TIME_SCALE);
const run = randomUUID().slice(0, 8);

async function register(name: string): Promise<Pilot> {
  const result = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { displayName: name, email: name + '-' + run + '@test.local', password: randomUUID(), politics: 'civic' },
  });
  expect(result.statusCode).toBe(201);
  const { playerId, starterPlanetId } = result.json();
  const header = result.headers['set-cookie'];
  return { id: playerId, home: starterPlanetId, cookie: (Array.isArray(header) ? header[0] : header)!.split(';')[0]! };
}

const get = (p: Pilot, url = path) => app.inject({ method: 'GET', url, headers: { cookie: p.cookie } });
const post = (p: Pilot, payload: object, url = path) =>
  app.inject({ method: 'POST', url, payload, headers: { cookie: p.cookie } });
const withdraw = (p: Pilot, id: string) => post(p, { id }, path + '/withdraw');
const hail = (p: Pilot, id: string) => post(p, { id, kind: 'hail', target: 'announcement' }, '/diplomacy/orders');
const reply = (p: Pilot, id: string) => post(p, {}, '/pings/' + id + '/pingback');
const read = async (p: Pilot, query = '') => {
  const res = await get(p, path + query);
  expect(res.statusCode).toBe(200);
  expect(res.headers['cache-control']).toContain('no-store');
  return res.json<AnnouncementPage>();
};

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  alice = await register('Aurora');
  bob = await register('Boreal');
  eve = await register('Eclipse');
});
beforeEach(async () => {
  await pool.query('DELETE FROM pings; DELETE FROM channels; DELETE FROM planet_permits; DELETE FROM hostilities');
  await pool.query('DELETE FROM market_announcements; DELETE FROM announcement_reach');
});
afterAll(async () => { await app.close(); await pool.end(); });

it('checks direct requests, outside a port, and never returns a position or an account identifier', async () => {
  expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
  expect((await app.inject({ method: 'POST', url: path, payload: request })).statusCode).toBe(401);
  for (const patch of [
    { good: 'fake' }, { good: 'cargo_s' }, { good: 'plan_unknown' }, { good: 'armor_l3', amount: 1.5 },
    { days: undefined }, { days: 8 }, { amount: -1 }, { expiresAt: '2099-12-01' }, { text: 'message' },
    { author: bob.id }, { bodyId: bob.home }, { x: 5, y: 3 },
  ]) expect((await post(alice, { ...request, ...patch })).statusCode).toBe(400);
  for (const suffix of ['?position=1', '?world=true', '?bearing=north', '?distance=1', '?x=2', '?author=' + bob.id,
    '?limit=100', '?good=bogus', '?before=-1', '?family=part&good=ore']) {
    expect((await get(bob, path + suffix)).statusCode).toBe(400);
  }
  expect((await post(alice, request, path + '?position=true')).statusCode).toBe(400);
  const stock = async () => (await pool.query(
    'SELECT resource,amount_t,as_of FROM planet_stock WHERE body_id=$1 ORDER BY resource', [alice.home],
  )).rows;
  const before = await stock();
  const result = await post(alice, request);
  expect(result.statusCode).toBe(200);
  const { id, expiresAt } = result.json();
  expect(Object.keys(result.json()).sort()).toEqual(['expiresAt', 'id']);
  expect((await withdraw(bob, id)).statusCode).toBe(404);
  const board = await read(bob);
  expect(board).toEqual({ serverTime: expect.any(String), open: 0, entries: [{
    id, kind: 'looking', good: 'fuel_cells', amount: 0.125, author: 'Aurora', own: false, faction: null, expiresAt,
  }] });
  expect(JSON.stringify(board)).not.toContain(alice.id);
  expect((await read(alice, '?mine=true')).entries[0]?.own).toBe(true);
  expect((await withdraw(alice, id)).statusCode).toBe(200);
  expect((await read(bob)).entries).toEqual([]);
  expect(await stock()).toEqual(before);
});

it('serializes competing fifth posts, frees expired places and uses real days at any scale', async () => {
  for (const days of [1, 3, 7, 1]) expect((await post(alice, { ...request, days })).statusCode).toBe(200);
  const raced = await Promise.all([post(alice, offer), post(alice, offer)]);
  expect(raced.map(r => r.statusCode).sort()).toEqual([200, 409]);
  expect((await post(alice, request)).statusCode).toBe(409);
  expect((await read(alice)).open).toBe(ANNOUNCEMENT_LIMIT);
  const { rows } = await pool.query('SELECT id,created_at,expires_at FROM market_announcements ORDER BY seq');
  expect(rows.map(r => r.expires_at - r.created_at)).toEqual([1, 3, 7, 1, 7].map(n => n * realDay));
  const first = rows[0]!;
  const at = (ms: number) => exchangeTransaction(pool, c => readAnnouncements(c, alice.id, {}, ms), true);
  expect((await at(first.expires_at.getTime() - 1)).entries.some(r => r.id === first.id)).toBe(true);
  expect((await at(first.expires_at.getTime())).entries.some(r => r.id === first.id)).toBe(false);
  await pool.query(`UPDATE market_announcements SET created_at=now()-interval '25 hours',
    expires_at=now()-interval '1 hour' WHERE id=$1`, [first.id]);
  expect((await hail(bob, first.id)).statusCode).toBe(404);
  expect((await withdraw(alice, first.id)).statusCode).toBe(404);
  expect((await post(alice, offer)).statusCode).toBe(200);
});

it('combines the public filters, tracks faction and pages past a withdrawn cursor', async () => {
  await pool.query(`WITH brand AS (
    INSERT INTO factions(owner_id,name,tag,crest,charter,minted_at) VALUES($1,'Morning Watch','MW','orbit','',now()) RETURNING id
  ) INSERT INTO faction_members(faction_id,player_id,role) SELECT id,$1,'owner' FROM brand`, [bob.id]);
  const site = new CombatSite(pool);
  const authors = [alice.id, bob.id, eve.id, await site.player(), await site.player()];
  for (const id of authors) {
    await postAnnouncement(pool, id, request);
    for (let i = 1; i < ANNOUNCEMENT_LIMIT; i++) await postAnnouncement(pool, id, offer);
  }
  const both = await read(bob, '?mine=true&kind=looking&family=resource&good=fuel_cells');
  expect(both.entries).toHaveLength(1);
  expect(both.entries[0]!.faction).toEqual({ name: 'Morning Watch', tag: 'MW' });
  expect((await read(eve, '?kind=offering&family=accessory')).entries).toHaveLength(20);
  expect((await read(eve, '?kind=looking&good=signal_mirror_enhanced')).entries).toEqual([]);
  const first = await read(bob);
  expect(first.entries).toHaveLength(ANNOUNCEMENT_PAGE);
  expect(first.before).toBeTruthy();
  expect((await withdraw(bob, first.entries.at(-1)!.id)).statusCode).toBe(200);
  const tail = await read(bob, '?before=' + first.before);
  expect(tail.before).toBeUndefined();
  expect(tail.entries.map(r => r.author)).toEqual(Array(5).fill('Aurora'));
});

it('keeps silence, checks both blocks again on reply, then quotes the original terms in one channel', async () => {
  const { id, expiresAt } = await postAnnouncement(pool, alice.id, request);
  const target = { kind: 'hail', target: 'announcement', id };
  expect((await hail(alice, id)).statusCode).toBe(409);
  expect((await post(bob, { ...target, author: eve.id }, '/diplomacy/orders')).statusCode).toBe(400);
  expect((await post(bob, { ...target, announcement: offer }, '/diplomacy/orders')).statusCode).toBe(400);
  expect((await post(bob, target, '/diplomacy/orders?position=true')).statusCode).toBe(400);
  const block = async (host: Pilot, guest: Pilot) => {
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES ($1,$2,true)', [host.home, guest.id]);
  };
  for (const [host, guest] of [[alice, bob], [bob, alice]] as const) {
    await block(host, guest);
    expect((await hail(bob, id)).statusCode).toBe(403);
    await pool.query('DELETE FROM planet_permits');
  }
  await pool.query('INSERT INTO hostilities(player_a,player_b) VALUES ($1,$2)', [alice.id, bob.id].sort());
  expect((await hail(bob, id)).statusCode).toBe(403);
  await pool.query('DELETE FROM hostilities');

  const sent = await hail(bob, id);
  expect(sent.statusCode).toBe(200);
  expect(Object.keys(sent.json()).sort()).toEqual(['id', 'ok']);
  const ping = sent.json().id;
  expect((await hail(bob, id)).statusCode).toBe(409);
  expect((await reply(eve, ping)).statusCode).toBe(403);
  const quote = { author: 'Aurora', kind: 'looking', good: 'fuel_cells', amount: 0.125, expiresAt };
  expect((await get(alice, '/comms')).json().incoming[0].announcement).toEqual(quote);
  expect((await get(bob, '/comms')).json().outgoing[0].announcement).toEqual(quote);
  expect((await get(bob, '/comms')).json().allowance.pings).toBe(1);
  expect((await withdraw(alice, id)).statusCode).toBe(200);
  expect((await hail(eve, id)).statusCode).toBe(404);
  await block(alice, bob);
  expect((await reply(alice, ping)).statusCode).toBe(403);
  expect((await get(bob, '/comms')).json().channels).toEqual([]);
  await pool.query('DELETE FROM planet_permits');

  const opened = await reply(alice, ping);
  expect(opened.statusCode).toBe(200);
  const channel = opened.json().channelId;
  expect((await reply(alice, ping)).statusCode).toBe(409);
  const transcript = '/channels/' + channel + '/messages';
  expect((await get(eve, transcript)).statusCode).toBe(403);
  const messages = (await get(bob, transcript)).json().messages;
  expect(messages).toHaveLength(1);
  expect(messages[0]).toMatchObject({ announcement: quote, mine: true });
  const again = await postAnnouncement(pool, alice.id, offer);
  const next = await hail(bob, again.id);
  expect((await reply(alice, next.json().id)).json().channelId).toBe(channel);
  expect((await get(alice, transcript)).json().messages).toHaveLength(2);
  const quiet = await hail(eve, again.id);
  expect((await post(alice, { kind: 'dismiss', id: quiet.json().id }, '/diplomacy/orders')).statusCode).toBe(200);
  expect((await get(eve, '/comms')).json().channels).toEqual([]);
});

it('uses present sight for worlds and moving hulls, excluding personal vessels', async () => {
  const site = new CombatSite(pool), viewer = await site.player(), owner = await site.player();
  await postAnnouncement(pool, owner, offer);
  const clock = Date.now();
  const known = (at = clock) => exchangeTransaction(pool, c => readAnnouncements(c, viewer, { known: true }, at), true);
  await site.ship(viewer, 'Eye', { category: 'probe' });
  await site.ship(owner, 'Private', { category: 'personal', dx: 4 });
  expect((await known()).entries).toEqual([]);
  const ship = await site.ship(owner, 'Movable', { category: 'probe', dx: 110 });
  await pool.query(`UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x-100,dest_y=y,
      departed_at=$2,arrives_at=$3 WHERE id=$1`, [ship, new Date(clock), new Date(clock + day)]);
  expect((await known()).entries).toEqual([]);
  expect((await known(clock + 0.75 * day)).entries).toHaveLength(1);
  await site.planet(owner, { dx: 55 });
  expect((await known()).entries).toHaveLength(1);
  expect((await known()).entries[0]).not.toHaveProperty('known');
  expect((await pool.query('SELECT FROM announcement_reach')).rowCount).toBe(0);
});

it('keeps the first answer through 1,000 moves, a second notice and simultaneous opposite reads', async () => {
  const site = new CombatSite(pool), a = await site.player(), b = await site.player();
  const probe = await site.ship(a, 'Rover', { category: 'probe', fuel: 5 });
  await site.ship(b, 'Still', { category: 'probe', dx: 70, fuel: 5 });
  await postAnnouncement(pool, a, offer);
  await postAnnouncement(pool, b, { ...request, days: 7 });
  // Pin the instant of the service, never a request parameter. A fast run
  // can cross a real game-day boundary while executing the 1,000 queries.
  const start = Math.ceil(Date.now() / day) * day;
  const at = (reader: string, ms: number) =>
    exchangeTransaction(pool, c => readAnnouncements(c, reader, { reachable: true }, ms));
  const results = await Promise.all([at(a, start), at(b, start), at(a, start)]);
  expect(results.map(r => r.entries.length)).toEqual([1, 1, 1]);
  await postAnnouncement(pool, b, offer);
  const answers = new Set<boolean>();
  // Exercise the real cache and update the actual position between reads.
  await exchangeTransaction(pool, async c => {
    for (let n = 0; n < 1000; n++) {
      await c.query('UPDATE ships SET x=$2 WHERE id=$1', [probe, site.x + 2000 + n]);
      const page = await readAnnouncements(c, a, { reachable: true }, start + Math.floor(day * n / 1000));
      answers.add(page.entries.length === 2);
    }
  });
  expect([...answers]).toEqual([true]);
  expect((await at(b, start + day - 1)).entries).toHaveLength(1);
  expect((await at(b, start + day)).entries).toEqual([]);
  expect((await pool.query('SELECT reachable FROM announcement_reach')).rows).toEqual([{ reachable: false }]);
  await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [probe, site.x]);
  expect((await at(a, start + day + 1)).entries).toEqual([]);
  expect((await at(a, start + 2 * day)).entries).toHaveLength(2);
}, 60_000);

it('keeps named wings together, with food and fuel aboard each member', async () => {
  const site = new CombatSite(pool), a = await site.player(), b = await site.player();
  await site.ship(a, 'Dry', { category: 'probe', fuel: 0 });
  const fast = await site.ship(a, 'Fast', { category: 'probe' });
  const slow = await site.ship(a, 'Cargo', { category: 'cargo', size: 's', crew: 1, fuel: 0 });
  await site.ship(b, 'Scout', { category: 'probe', dx: 4 });
  await postAnnouncement(pool, b, { ...request, days: 7 });
  const { rows: [wing] } = await pool.query("INSERT INTO fleet_formations(owner_id,name) VALUES($1,'Wing') RETURNING id", [a]);
  await pool.query('INSERT INTO fleet_members(formation_id,ship_id,priority) VALUES ($1,$2,1),($1,$3,2)', [wing.id, fast, slow]);
  const start = Math.ceil(Date.now() / day) * day;
  const check = (d: number) => exchangeTransaction(pool, c =>
    readAnnouncements(c, a, { reachable: true, known: true }, start + d * day));
  expect((await check(0)).entries).toHaveLength(0);
  await pool.query(`UPDATE ships SET fuel='{"cold":50}',survival='{}' WHERE id=$1`, [slow]);
  expect((await check(1)).entries).toHaveLength(0);
  await pool.query(`UPDATE ships SET survival='{"food_2":4,"water":4,"oxygen":0.24}' WHERE id=$1`, [slow]);
  expect((await check(2)).entries).toHaveLength(1);
});

it('keeps an open ship sale out of the available fleet until the next reading after release', async () => {
  const site = new CombatSite(pool), a = await site.player(), b = await site.player();
  const home = await site.planet(a);
  const scout = await site.ship(a, 'For sale', { category: 'probe', dock: home });
  await site.ship(b, 'Peer', { category: 'probe', dx: 4 });
  await postAnnouncement(pool, b, offer);
  await pool.query(`INSERT INTO exchange_listings(body_id,slot_index,seller_id,asset_kind,asset_id,
    lot,resource,reserve_t,bond_cells,created_at) VALUES($1,0,$2,'ship',$3,'{}','ore',1,1,now())`, [home, a, scout]);
  const start = Math.ceil(Date.now() / day) * day;
  const check = (d: number) => exchangeTransaction(pool, c =>
    readAnnouncements(c, a, { reachable: true }, start + d * day));
  expect((await check(0)).entries).toEqual([]);
  await pool.query("UPDATE exchange_listings SET status='withdrawn',closed_at=now() WHERE asset_id=$1", [scout]);
  expect((await check(0)).entries).toEqual([]);
  expect((await check(1)).entries).toHaveLength(1);
});

it('reverses and reapplies 160 without losing old channels or the plain reading', async () => {
  const { id } = await postAnnouncement(pool, alice.id, request);
  const channel = (await reply(alice, (await hail(bob, id)).json().id)).json().channelId;
  const file = '160_announcements.sql';
  const sql = (name: string) => readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8');
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query("INSERT INTO pings(from_player,to_player,body_id) VALUES ($1,$2,$3)", [eve.id, alice.id, alice.home]);
    await c.query(await sql('return/' + file));
    expect((await c.query("SELECT to_regclass('market_announcements') AS name")).rows[0].name).toBeNull();
    expect((await c.query('SELECT target_kind FROM pings')).rows).toEqual([{ target_kind: 'planet' }]);
    expect((await c.query('SELECT body FROM messages WHERE channel_id=$1', [channel])).rows[0].body).toContain('Aurora');
    await c.query(await sql(file));
    expect((await c.query('SELECT FROM announcement_reach')).rowCount).toBe(0);
    expect((await c.query('SELECT announcement FROM messages WHERE channel_id=$1', [channel])).rows).toEqual([{ announcement: null }]);
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
});

it('bounds queries at 2,000 announcements by 500 captains with 3,000 ships', async () => {
  const ids = Array.from({ length: 500 }, () => randomUUID());
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(`INSERT INTO players(id,email,password_hash,display_name,politics)
      SELECT id,id::text || '@test.local','disabled-test-account','Crew ' || n,'civic'
      FROM unnest($1::uuid[]) WITH ORDINALITY AS captains(id,n)`, [ids]);
    await c.query(`INSERT INTO ships(owner_id,hull_category,name,x,y,status,probe_level,fuel,hull_hp)
      SELECT id,'probe','Scout',600000+n%30,500000+i,'idle',1,'{"cold":70}',50
      FROM unnest($1::uuid[]) WITH ORDINALITY AS captains(id,n) CROSS JOIN generate_series(1,6) AS craft(i)`, [ids]);
    await c.query(`INSERT INTO market_announcements(author_id,kind,family,good,amount,created_at,expires_at)
      SELECT id,'offering','resource','water',i,now(),now()+interval '168 hours'
      FROM unnest($1::uuid[]) WITH ORDINALITY AS captains(id,n) CROSS JOIN generate_series(1,4) AS ads(i)
      ORDER BY i,n`, [ids]);
    let queries = 0;
    const counted = { query: (sql: string, values: unknown[]) => {
      queries++;
      return c.query(sql, values);
    } } as unknown as pg.PoolClient;
    const at = Date.now();
    const start = performance.now();
    const page = await readAnnouncements(counted, ids[0]!, { reachable: true }, at);
    const first = performance.now() - start;
    expect(page.entries).toHaveLength(ANNOUNCEMENT_PAGE);
    expect((await c.query('SELECT FROM announcement_reach')).rowCount).toBe(ANNOUNCEMENT_PAGE);
    const max = queries;
    expect(max).toBeLessThanOrEqual(10);
    const repeat = performance.now();
    const next = await readAnnouncements(counted, ids[0]!, { reachable: true }, at);
    const warm = performance.now() - repeat;
    expect(next).toEqual(page);
    expect(queries - max).toBeLessThanOrEqual(4);
    console.info('Announcement page, database', { first, warm, coldQueries: max, warmQueries: queries - max });
    expect(first).toBeLessThan(4000);
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
}, 60_000);
