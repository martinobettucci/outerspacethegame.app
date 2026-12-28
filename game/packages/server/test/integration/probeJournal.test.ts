/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @verifies docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  evalJunkAmount, hullRadar, junkCellOf, PROBE, PROBE_SCAN_PC, type ProbeJournal,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { readProbeJournal } from '../../src/services/probeJournal.js';
import { moveShip } from '../../src/services/ships.js';
import { chartInstant, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { rebaseShipDrain } from '../../src/sim/shipDrain.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
const timeScale = config.TIME_SCALE;
const day = gameDaysToRealMs(1, timeScale);
const reach = PROBE_SCAN_PC;
const start = Date.now() - 10 * day;

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
});
afterAll(async () => { await app.close(); await pool.end(); });

async function drain(nowMs: number) {
  const result = await processDueEvents(pool, baseHandlers(timeScale), { nowMs, batchSize: 2 });
  expect(result.failed).toBe(0);
}

function at<T>(time: number, run: (c: pg.PoolClient) => Promise<T>) {
  return combatTransaction(pool, async c => {
    await chartInstant(c, time);
    return run(c);
  });
}

async function probe(s: CombatSite, owner: string, dx: number, level = 1, time = start, fuel: number = PROBE.tankU) {
  const id = randomUUID();
  await at(time, c => c.query(`INSERT INTO ships(id,owner_id,hull_category,name,x,y,status,probe_level,
      fuel,hull_hp,fuel_as_of,created_at)
    VALUES($1,$2,'probe','Hermes',$3,$4,'idle',$5,$6,$7,$8,$8)`,
    [id, owner, s.x + dx, s.y, level, { cold: fuel }, PROBE.maxHp, new Date(time)]));
  return id;
}

async function planet(s: CombatSite, owner: string, dx = 0, time = start) {
  const id = randomUUID();
  await at(time, c => c.query(`INSERT INTO bodies(id,body_type,name,x,y,seed,size,climate,quality,tiles,
     owner_id,population,pop_as_of) VALUES($1,'planet','Summer',$2,$3,$4,'m','temperate','B',12,$5,5000,$6)`,
    [id, s.x + dx, s.y, randomUUID(), owner, new Date(time)]));
  return id;
}

async function record(owner: string, id: string, subject: string, now: number) {
  const book = await readProbeJournal(pool, owner, id, now);
  expect(book?.probeId).toBe(id);
  const hits = book!.entries.filter(e => e.id === subject);
  expect(hits).toHaveLength(1);
  return hits[0]!;
}

describe('the simulation keeps the watch without a reader', () => {
  it('crosses between wakes, freezes the old world and replaces only this probe’s visit on the return', async () => {
    const s = new CombatSite(pool), owner = await s.player(), host = await s.player('Summer');
    const world = await planet(s, host);
    await at(start, c => c.query(`INSERT INTO deposits(body_id,resource,initial_t,amount_t,rate_t_per_day,as_of)
      VALUES ($1,'ore',1000,1000,-10,$2)`, [world, new Date(start)]));
    const flyer = await probe(s, owner, -2 * reach), guard = await probe(s, owner, 0);
    const trip = await moveShip(pool, owner, flyer, { x: s.x + 2 * reach, y: s.y }, { nowMs: start, timeScale });
    // The guard sees the world before launch. The ship still sees it
    // through the compulsory day in orbit. Only the flight crosses the rim.
    const finish = trip.arrivesAt.getTime(), duration = finish - start - day;
    expect(duration).toBe(2 * day);
    const enter = start + duration / 4, leave = finish - duration / 4;
    // The change is already committed by the time the worker wakes. No
    // service on behalf of the absent captain has opened a chart or book.
    await at(leave + 1, async c => {
      await c.query("UPDATE bodies SET name='Winter',quality='A' WHERE id=$1", [world]);
      await c.query('DELETE FROM deposits WHERE body_id=$1', [world]);
      await c.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
        VALUES($1,'warehouse',1,'active',50,1)`, [world]);
    });
    await drain(finish);
    const saved = await s.row('SELECT * FROM probe_journal WHERE probe_id=$1 AND subject=$2', [flyer, world]);
    expect(saved).toMatchObject({ first_ms: enter, last_ms: leave, picture: {
      kind: 'planet', name: 'Summer', x: s.x, y: s.y, intel: {
        tier: 4, quality: 'B', buildings: [], deposits: [{ resource: 'ore', remainingT: 975 }],
      },
    } });
    expect(saved!.picture.intel).not.toHaveProperty('seed');
    expect(saved!.picture.intel).not.toHaveProperty('config');
    expect(await record(owner, flyer, world, finish)).toMatchObject({
      firstSeenMs: enter, lastSeenMs: leave, name: 'Summer', inSight: true,
    });
    expect(await record(owner, guard, world, finish)).toMatchObject({
      firstSeenMs: start, lastSeenMs: finish, name: 'Winter', inSight: true, intel: { quality: 'A', deposits: [] },
    });
    // The other instrument suppressed the mark, but never refreshed it.
    await at(finish + 1, c => c.query('DELETE FROM ships WHERE id=$1', [guard]));
    await drain(finish + 1);
    expect(await readProbeJournal(pool, owner, guard)).toBeNull();
    expect(await record(owner, flyer, world, finish + 1)).toMatchObject({
      lastSeenMs: leave, name: 'Summer', inSight: false,
    });
    const back = finish + 2;
    const home = await moveShip(pool, owner, flyer, { x: s.x - 2 * reach, y: s.y }, { nowMs: back, timeScale });
    // After losing the guard the port is only a memory. Its compulsory
    // day is absent from the estimate and appears at the next radar entry.
    expect(home.arrivesAt.getTime() - back).toBe(duration);
    const returned = home.arrivesAt.getTime() + day;
    await drain(returned);
    expect(await record(owner, flyer, world, returned)).toMatchObject({
      firstSeenMs: enter, lastSeenMs: returned - duration / 4, name: 'Winter',
      intel: { quality: 'A', buildings: [{ key: 'warehouse', level: 1 }], deposits: [] },
    });
    expect(await s.count('SELECT FROM probe_journal WHERE probe_id=$1 AND subject=$2', [flyer, world])).toBe(1);
  });

  it('keeps every sighting across batches, whether the lane or the observer comes first', async () => {
    const s = new CombatSite(pool), owner = await s.player();
    // Two groups each exceed a single fetch. Stagger the groups so the
    // worker must find pairs from both sides of the spatial index.
    const lane = (first: number, last: number, when: number) => at(when, c => c.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status)
       SELECT NULL,'civil','s','Drift '||n,$1::float8+(n%27)-13,$2::float8+(n/27)-9,'derelict'
       FROM generate_series($3::int,$4::int) n`, [s.x, s.y, first, last]));
    await lane(0, 256, start);
    await drain(start);
    const scout = await probe(s, owner, -2 * reach);
    const course = await moveShip(pool, owner, scout, { x: s.x + 2 * reach, y: s.y }, { nowMs: start, timeScale });
    await drain(start);
    await lane(257, 513, start + 1);
    const finish = course.arrivesAt.getTime();
    await drain(finish);
    const entries = (await readProbeJournal(pool, owner, scout, finish))!.entries;
    expect(new Set(entries.map(e => e.name))).toEqual(new Set(Array.from({ length: 514 }, (_, n) => 'Drift ' + n)));
    expect(entries).toHaveLength(514);
    expect(entries.every((e, i) => e.kind === 'wreck' && !e.inSight &&
      start < e.firstSeenMs && e.firstSeenMs < e.lastSeenMs && e.lastSeenMs < finish &&
      (!i || entries[i - 1]!.lastSeenMs >= e.lastSeenMs))).toBe(true);
    await drain(finish + 1);
    expect((await readProbeJournal(pool, owner, scout, finish + 1))!.entries).toEqual(entries);
    expect(await s.count(`SELECT FROM probe_passages w JOIN probe_tracks p ON p.seq=w.observer
      WHERE p.subject=$1`, [scout])).toBe(0);
  });

  it('reads the moving hull on the opposite course at relative exit, without its private load', async () => {
    const s = new CombatSite(pool), owner = await s.player(), visitor = await s.player('West');
    const east = await probe(s, owner, -2 * reach), west = await probe(s, visitor, 2 * reach);
    const a = await moveShip(pool, owner, east, { x: s.x + 2 * reach, y: s.y }, { nowMs: start, timeScale });
    const b = await moveShip(pool, visitor, west, { x: s.x - 2 * reach, y: s.y }, { nowMs: start, timeScale });
    const finish = a.arrivesAt.getTime(), duration = finish - start;
    expect(b.arrivesAt.getTime()).toBe(finish);
    await drain(start + duration / 4);
    expect((await readProbeJournal(pool, owner, east, start + duration / 4))?.entries).toEqual([]);
    await drain(finish);
    const reading = await record(owner, east, west, finish);
    expect(reading).toMatchObject({ kind: 'hull', ownerName: 'West', status: 'transit', tier: 0,
      firstSeenMs: start + duration * 3 / 8, lastSeenMs: start + duration * 5 / 8,
      x: s.x - reach / 2, y: s.y, inSight: false });
    for (const hidden of ['probeLevel', 'cargo', 'manifest', 'heading', 'destination', 'owner_id', 'facts', 'path'])
      expect(reading).not.toHaveProperty(hidden);
    expect(await record(visitor, west, east, finish)).toMatchObject({ x: s.x + reach / 2, y: s.y });
  });

  it.each([1, 2, 3])('keeps the stopped level %i radius, including the outer edge only', async level => {
    const s = new CombatSite(pool), owner = await s.player(), host = await s.player();
    const radius = hullRadar({ hullCategory: 'probe', probeLevel: level }).radiusPc;
    const edge = await planet(s, host, radius), beyond = await planet(s, host, radius + 1);
    const id = await probe(s, owner, 0, level);
    await drain(start + 1);
    const book = await readProbeJournal(pool, owner, id, start + 1);
    expect(book?.entries.map(e => e.id)).toEqual([edge]);
    expect(book?.entries.map(e => e.id)).not.toContain(beyond);
    const reading = await record(owner, id, edge, start + 1);
    expect(reading).toMatchObject({ inSight: true, intel: { tier: level === 1 ? 4 : 1 } });
    if (level > 1 && reading.kind === 'planet') expect(reading.intel).not.toHaveProperty('quality');
  });

  it('keeps one gate, stars, holes, wrecks and diminishing debris, excluding hidden or friendly hulls', async () => {
    const s = new CombatSite(pool), owner = await s.player(), host = await s.player();
    const left = await planet(s, host, -10), right = await planet(s, host, 10);
    const id = await probe(s, owner, 0);
    await probe(s, owner, 1);
    await at(start, async c => {
      await c.query("INSERT INTO stargates(a_body_id,b_body_id,owner_id,status) VALUES($1,$2,$3,'active')", [left, right, host]);
      await c.query(`INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,star_fuel_stock,star_fuel_initial,star_fuel_as_of,r_nova)
        VALUES('star','Dawn',$1,$2,$3,'s','cold',1000,1000,$4,40)`, [s.x, s.y + 40, randomUUID(), new Date(start)]);
      await c.query(`INSERT INTO bodies(body_type,name,x,y,seed) VALUES('black_hole','Dusk',$1,$2,$3)`,
        [s.x, s.y - 20, randomUUID()]);
      await c.query(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status)
        VALUES(NULL,'civil','s','Grey',$1,$2,'derelict'),($3,'civil','s','Shelved',$1,$2,'warehoused'),
              ($3,'personal',NULL,'Private',$1,$2,'idle')`, [s.x + 7, s.y, host]);
      const x = s.x + 2, y = s.y - 7;
      await c.query('INSERT INTO junk_fields(cell_x,cell_y,x,y,amount_t,as_of) VALUES($1,$2,$3,$4,10,$5)',
        [junkCellOf(x), junkCellOf(y), x, y, new Date(start)]);
    });
    await drain(start + day);
    const book = await readProbeJournal(pool, owner, id, start + day);
    expect(book?.entries.map(e => e.kind).sort()).toEqual(['black_hole','debris','gate','planet','planet','star','wreck']);
    expect(book?.entries.find(e => e.kind === 'debris')).toMatchObject({
      amountT: Math.round(evalJunkAmount(10, start, start + day, timeScale) * 10) / 10,
    });
    expect(book?.entries.find(e => e.kind === 'debris')).not.toHaveProperty('dumpers');
    expect(book?.entries.find(e => e.kind === 'gate')).not.toHaveProperty('ends');
  });
});

async function join(displayName: string) {
  const email = randomUUID() + '@test.local';
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName, email, password: 'testing-new-account-321', politics: 'industrialist' } });
  expect(reply.statusCode, reply.body).toBe(201);
  const header = reply.headers['set-cookie'];
  const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
  const { rows: [player] } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
  return { id: String(player.id), cookie };
}

describe('only the bearer, only for the life of the probe', () => {
  it('refuses an exhausted probe even before its loss event, then erases every reading', async () => {
    const s = new CombatSite(pool), owner = await s.player(), host = await s.player();
    const site = await planet(s, host);
    const id = await probe(s, owner, 0, 1, start, PROBE.hoverUPerDay / 2);
    await at(start, async c => {
      const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [id]);
      await rebaseShipDrain(c, ship, start, 'tank');
    });
    const loss = (await s.edge('ship_fuel_out', { shipId: id }, false)).dueAt.getTime();
    // At ×1 a tank counts as empty up to two milliseconds early (spentProbe).
    await drain(loss - 1000);
    expect(await record(owner, id, site, loss - 1000)).toMatchObject({ name: 'Summer' });
    expect(await readProbeJournal(pool, owner, id, loss)).toBeNull();
    await drain(loss);
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [id])).toBeUndefined();
    for (const table of ['probe_books','probe_journal'])
      expect(await s.count('SELECT FROM ' + table + ' WHERE probe_id=$1', [id])).toBe(0);
  });

  it('guards the direct route, never borrows a different session and loses the book on destruction', async () => {
    const s = new CombatSite(pool), captain = await join('Arcturus'), other = await join('Borealis');
    const read = (id: string, cookie?: string, viewer?: string) => app.inject({
      method: 'GET', url: '/probes/' + id + '/journal',
      headers: { ...(cookie && { cookie }), ...(viewer && { 'x-atg-viewer': viewer }) },
    });
    const time = Date.now() - 1000;
    const scout = await probe(s, captain.id, 0, 1, time);
    await drain(time);
    expect((await read(scout, captain.cookie)).json()).toEqual({ probeId: scout, entries: [] });
    const world = await planet(s, other.id, 0, time + 1);
    await drain(time + 1);
    expect((await read(scout)).statusCode).toBe(401);
    expect((await read(scout, captain.cookie, other.id)).statusCode).toBe(403);
    const denied = await read(scout, other.cookie);
    expect(denied.statusCode).toBe(404);
    expect(denied.body).toEqual((await read(randomUUID(), other.cookie)).body);
    expect(denied.body).toEqual((await read('invalid', other.cookie)).body);
    const reply = await read(scout, captain.cookie, captain.id);
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['cache-control']).toBe('private, no-store');
    const book: ProbeJournal = reply.json();
    expect(book.entries.find(e => e.id === world)).toMatchObject({ kind: 'planet', name: 'Summer' });
    const hull = await s.row('SELECT * FROM ships WHERE id=$1', [scout]);
    await combatTransaction(pool, c => destroyShip(c, hull!, { x: s.x, y: s.y }, Date.now()));
    expect((await read(scout, captain.cookie)).statusCode).toBe(404);
    await drain(Date.now());
    expect(await s.count('SELECT FROM probe_books WHERE probe_id=$1', [scout])).toBe(0);
    expect(await s.count('SELECT FROM probe_journal WHERE probe_id=$1', [scout])).toBe(0);
  });
});
