/** @verifies docs/BACKLOG.md#O5-45 | docs/SCHEMA.md §171 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/SCHEMA.md §164 */
/** @verifies docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 | docs/SCHEMA.md §164 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
/** @verifies docs/BACKLOG.md#O5-28 | docs/BACKLOG.md#O5-32 | docs/DESIGN_GUIDE.md §6.0 | docs/SCHEMA.md §139 | docs/DAT.md §14.143 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BUILD_HOURS_BY_LEVEL, BUILDINGS, DEMOLISH_HOURS, type ResourceBundle, WORK_KEPT_DAYS,
  constructionPace, PREFABRICATION, usedGrams, WORK_CREWS, type PacedWork, refusals, newWork, startShortfall } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { newReceipt } from '../../src/custody/receiptWrites.js';
import { parkWorld, wakeWorld } from '../../src/custody/planetTime.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { combatReports } from '../../src/services/combatReports.js';
import { registerPlayer } from '../../src/services/players.js';
import { transferSettlers } from '../../src/services/colonization.js';
import { losePeoples } from '../../src/sim/residents.js';
import { abandonWork, commandWork, demolishBuilding, levelUpBuilding, payCost, placeBuilding, planetDetail,
  setBuildingSettings, unlockNode } from '../../src/services/planets.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

let pool: pg.Pool;
const deployed = config.TIME_SCALE;
const setScale = (timeScale: number) => { (config as { TIME_SCALE: number }).TIME_SCALE = timeScale; };
beforeAll(async () => { pool = await createTestPool(); });
afterEach(() => setScale(deployed));
afterAll(() => pool.end());

const PRICE = BUILDINGS.depot.placementCost as Record<string, number>;
const GOOD = Object.keys(PRICE)[0] as keyof ResourceBundle;
const RAISE = BUILDINGS.depot.levelUpCost[0]! as Record<string, number>;
/** A player and a world that only holds what the test gives it. The events of
 * other tests are none of its business. */
async function colony(timeScale: number, second = false) {
  setScale(timeScale);
  await pool.query('DELETE FROM events');
  const seed = randomUUID();
  const p = await registerPlayer(pool, {
    displayName: 'Mason' + seed.slice(0, 6), politics: 'industrialist',
    email: seed + '@test.local', password: 'Test-flight-47', universeSeed: seed, luckPepper: LUCK_PEPPER,
  });
  const owner = p.playerId;
  // A starting world never sleeps: the second one can.
  const home: string = !second ? p.spawn.starterPlanetId : (await pool.query(
    `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,pop_as_of,colonized_at)
     VALUES('planet','Second',920000,920000,$1,'m','temperate','C',24,$2,400,now(),now()) RETURNING id`, [seed, owner])).rows[0].id;
  await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'depot') ON CONFLICT DO NOTHING", [home]);
  // Only the works move the goods of the test.
  await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
  const t0 = Date.now(), hour = 3_600_000 / timeScale;
  const give = async (goods: Record<string, number>, atMs: number) => {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [home]);
      for (const [r, t] of Object.entries(goods)) await c.query(
        `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,$4)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,rate_t_per_day=0,as_of=$4`, [home, r, t, new Date(atMs)]);
      await recomputePlanetRates(c, home, atMs);
      await c.query('COMMIT');
    } finally { c.release(); }
  };
  await give({ ore: 0, carbon: 0, steel_l: 0, silicon: 0 }, t0);
  const settle = async (atMs: number) => {
    const done = await processDueEvents(pool, baseHandlers(timeScale), { nowMs: Math.round(atMs), batchSize: 5000 });
    expect(done.failed).toBe(0);
  };
  const place = (tile: number, atMs = t0) =>
    placeBuilding(pool, owner, home, 'depot', tile, { nowMs: Math.round(atMs), timeScale });
  const seen = async (atMs: number) => planetDetail(pool, owner, home, Math.round(atMs));
  const site = async (id: string, atMs: number) => (await seen(atMs)).buildings.find((b) => b.id === id)!;
  const row = async (id: string) => (await pool.query('SELECT * FROM works WHERE building_id=$1', [id])).rows[0];
  const held = async (r: string, atMs: number) => {
    const { rows: [q] } = await pool.query('SELECT * FROM planet_stock WHERE body_id=$1 AND resource=$2', [home, r]);
    return Math.max(0, Number(q.amount_t) + (Number(q.rate_t_per_day) * (atMs - q.as_of.getTime()) * timeScale) / 86_400_000);
  };
  return { owner, email: seed + '@test.local', home, t0, hour, give, settle, place, seen, site, row, held };
}
const times = (b: Record<string, number>, n: number) => Object.fromEntries(Object.entries(b).map(([r, t]) => [r, t * n]));

describe.each([1, 3600])('paced works at a time scale of %i', (timeScale) => {
  it('takes the price along the works, and starts with less than the price', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 0.6), s.t0);
    const { buildingId: id, completesAt } = await s.place(0);
    const span = BUILD_HOURS_BY_LEVEL[0] * s.hour;
    expect(completesAt!.getTime() - s.t0).toBeLessThanOrEqual(span + 1);
    expect(await s.held(GOOD, s.t0)).toBeCloseTo(PRICE[GOOD]! * 0.6, 6);
    const half = completesAt!.getTime() - s.t0;
    const mid = Math.round(s.t0 + half / 2);
    const reading = (await s.site(id, mid)).works!;
    expect(reading).toMatchObject({ state: 'running', prepaid: false, waitingFor: [] });
    expect(reading.taken[GOOD]).toBeCloseTo(PRICE[GOOD]! / 2, 1);
    expect(await s.held(GOOD, mid)).toBeCloseTo(PRICE[GOOD]! * 0.1, 3);
    // It says beforehand that the store runs short, and that nothing refills it.
    expect(reading.stop!.goods).toContain(GOOD);
    expect(reading.endsAt).toBeNull();
    expect((await s.seen(mid)).ledger[GOOD as 'ore']!.used).toContainEqual(
      expect.objectContaining({ source: { kind: 'works', id } }));

    await s.give(PRICE, mid);
    await s.settle(completesAt!.getTime() + 1);
    const done = (await pool.query('SELECT * FROM buildings WHERE id=$1', [id])).rows[0];
    expect(done).toMatchObject({ status: 'active', completes_at: null });
    for (const [r, t] of Object.entries(PRICE)) expect(done.config.investedPaid[r]).toBeCloseTo(t, 9);
    expect(await s.row(id)).toBeUndefined();
    expect(done.staffed_at.getTime()).toBe(completesAt!.getTime());
  });

  it('accepts an order on an empty store, waits, then starts by itself, and keeps the needs of the people out of reach', async () => {
    const s = await colony(timeScale);
    const { buildingId: id, completesAt } = await s.place(0);
    expect(completesAt).toBeNull();
    const reading = (await s.site(id, s.t0)).works!;
    expect(reading).toMatchObject({ state: 'waiting', doneMs: 0, endsAt: null });
    expect(reading.waitingFor).toContain(GOOD);
    for (const taken of Object.values(reading.taken)) expect(taken).toBe(0);
    const later = Math.round(s.t0 + 5 * s.hour);
    await s.settle(later);
    expect(Number((await s.row(id)).done_ms)).toBe(0);
    expect((await combatReports(pool, s.owner)).filter((r) => r.title.endsWith('works stopped'))).toHaveLength(0);
    // A second order, given up before anything arrives, returns nothing.
    const { buildingId: other } = await s.place(1, later);
    const receipt = await abandonWork(pool, s.owner, s.home, (await s.row(other)).id, { nowMs: later, timeScale });
    for (const tons of Object.values(receipt.returned)) expect(tons).toBe(0);
    expect(await s.held(GOOD, later)).toBe(0);
    // The cargo arrives: nobody orders again.
    await s.give(PRICE, later);
    expect(await s.row(id)).toMatchObject({ state: 'running' });
    const end = Date.parse((await s.site(id, later)).completesAt!);
    await s.settle(end + 1);
    expect((await s.site(id, end + 1)).status).toBe('active');
    const { worksStore } = await s.seen(end + 1);
    expect(worksStore.kept.water).toBeGreaterThan(0);
    expect(worksStore.kept.water).toBeCloseTo(-worksStore.base.water! * WORK_KEPT_DAYS, 0);
  });

  it('serves two orders given at the same moment, the first one first', async () => {
    const s = await colony(timeScale);
    // Three hours of one site for two.
    await s.give(times(PRICE, 0.5), s.t0);
    const [a, b] = await Promise.all([s.place(0), s.place(1)]);
    const rows = (await pool.query('SELECT * FROM works WHERE body_id=$1 ORDER BY seq', [s.home])).rows;
    expect(rows.map((r) => r.building_id).sort()).toEqual([a.buildingId, b.buildingId].sort());
    await s.settle(s.t0 + 20 * s.hour);
    const [first, second] = [await s.row(rows[0].building_id), await s.row(rows[1].building_id)];
    expect(first).toMatchObject({ state: 'waiting' });
    expect(Number(first.done_ms)).toBeGreaterThanOrEqual(Number(second.done_ms));
    const used = (Number(first.done_ms) + Number(second.done_ms)) / Number(first.total_ms);
    expect(used).toBeGreaterThan(0.47);
    expect(used * PRICE[GOOD]! + await s.held(GOOD, s.t0 + 20 * s.hour)).toBeCloseTo(PRICE[GOOD]! * 0.5, 4);
    // One hour of goods goes to the elder alone.
    await s.give(times(PRICE, 0.3), s.t0 + 21 * s.hour);
    expect((await s.row(rows[0].building_id)).state).toBe('running');
    expect((await s.row(rows[1].building_id)).state).toBe('waiting');
  });

  it('stops during an absence, says it once, and goes on by itself', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 0.5), s.t0);
    const { buildingId: id } = await s.place(0);
    const back = Math.round(s.t0 + 90 * s.hour);
    // A look before the worker passes: the countdown stops with the works, not later.
    expect(await s.site(id, s.t0 + 4 * s.hour)).toMatchObject({ completesAt: null, works: { state: 'waiting' } });
    // Nobody looks for days, and the worker does it all at once.
    await s.settle(back);
    const stopped = await s.row(id);
    expect(stopped).toMatchObject({ state: 'waiting' });
    expect(stopped.waiting_for).toContain(GOOD);
    expect(Number(stopped.done_ms) / Number(stopped.total_ms)).toBeCloseTo(0.5 - 1 / 360, 2);
    const still = await s.site(id, back);
    expect(still).toMatchObject({ status: 'constructing', completesAt: null, works: { state: 'waiting', endsAt: null } });
    const mail = (await combatReports(pool, s.owner)).filter((r) => r.title.endsWith('works stopped'));
    expect(mail).toHaveLength(1);
    expect(mail[0]!.kind).toBe('world');
    expect(mail[0]!.detail).toMatch(/waits for /);
    expect(mail[0]!.french!.title).toMatch(/travaux arrêtés$/);
    expect(mail[0]!.french!.detail).toMatch(/attend /);

    await s.give(PRICE, back);
    const left = Number(stopped.total_ms) - Number(stopped.done_ms);
    expect(Date.parse((await s.site(id, back)).completesAt!)).toBe(back + left);
    await s.settle(back + left);
    expect((await s.site(id, back + left)).status).toBe('active');
    // Conserved over the whole story, to the gram.
    expect(await s.held(GOOD, back + left)).toBeCloseTo(
      PRICE[GOOD]! * (1 - left / Number(stopped.total_ms)), 5);
  });

  it('gives the same world whether it is settled once or at each hour', async () => {
    const outcome = async (steps: number) => {
      const s = await colony(timeScale);
      await s.give(times(PRICE, 1.4), s.t0);
      const a = await s.place(0), b = await s.place(1, s.t0 + 2 * s.hour);
      const end = s.t0 + 30 * s.hour;
      for (let i = 1; i <= steps; i++) {
        const at = Math.round(s.t0 + 2 * s.hour + ((end - s.t0 - 2 * s.hour) * i) / steps);
        await s.settle(at);
        const c = await pool.connect();
        try { await c.query('BEGIN'); await recomputePlanetRates(c, s.home, at); await c.query('COMMIT'); } finally { c.release(); }
      }
      return [(await s.site(a.buildingId, end)).status, Number((await s.row(b.buildingId)).done_ms), await s.held(GOOD, end)] as const;
    };
    const once = await outcome(1), often = await outcome(57);
    expect(often[0]).toBe(once[0]);
    expect(Math.abs(often[1] - once[1])).toBeLessThanOrEqual(2);
    expect(often[2]).toBeCloseTo(once[2], 3);
  });

  it('gives up a construction once, however many times it is asked', async () => {
    const s = await colony(timeScale);
    await s.give(PRICE, s.t0);
    const { buildingId: id, completesAt } = await s.place(0);
    const at = Math.round((s.t0 + completesAt!.getTime()) / 2);
    const work = await s.row(id);
    const before = await s.held(GOOD, at);
    const order = () => abandonWork(pool, s.owner, s.home, work.id, { nowMs: at, timeScale });
    const [one, two] = await Promise.all([order(), order()]);
    expect(two).toEqual(one);
    expect(one).toMatchObject({ buildingId: id, kind: 'build' });
    expect(one.returned[GOOD as 'ore']).toBeCloseTo(PRICE[GOOD]! / 4, 1);
    expect(await s.held(GOOD, at)).toBeCloseTo(before + one.returned[GOOD as 'ore']!, 5);
    const falling = await s.site(id, at);
    expect(falling).toMatchObject({ status: 'demolishing', works: null });
    expect(falling.worksFrom).toBeCloseTo(0.5, 2);
    expect(Date.parse(one.clearedAt!) - at).toBeCloseTo(DEMOLISH_HOURS * s.hour, -1);
    await s.settle(Date.parse(one.clearedAt!) + 1);
    expect((await pool.query('SELECT 1 FROM buildings WHERE id=$1', [id])).rowCount).toBe(0);
    // The plot is free, and the same order still finds its answer.
    expect(await order()).toEqual(one);
    expect(await s.held(GOOD, at)).toBeCloseTo(before + one.returned[GOOD as 'ore']!, 5);
    expect((await s.place(0, Date.parse(one.clearedAt!) + 2)).buildingId).not.toBe(id);
  });

  it('gives a building back at its former level, at work', async () => {
    const s = await colony(timeScale);
    const { rows: [b] } = await pool.query(
      `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index,config)
       VALUES($1,'depot',1,'active',5,0,'{"investedPaid":{"ore":7}}') RETURNING id,condition_revision`, [s.home]);
    await s.give(RAISE, s.t0);
    const { completesAt } = await levelUpBuilding(pool, s.owner, s.home, b.id, { nowMs: s.t0, timeScale });
    const quarter = Math.round(s.t0 + (completesAt!.getTime() - s.t0) / 4);
    const { id } = (await s.site(b.id, quarter)).works!;
    const receipt = await abandonWork(pool, s.owner, s.home, id, { nowMs: quarter, timeScale });
    expect(receipt).toMatchObject({ kind: 'level', clearedAt: null });
    const standing = (await pool.query('SELECT * FROM buildings WHERE id=$1', [b.id])).rows[0];
    expect(standing).toMatchObject({ status: 'active', level: 1, completes_at: null, config: { investedPaid: { ore: 7 } } });
    expect(standing.config).not.toHaveProperty('upgradeTo');
    await s.settle(completesAt!.getTime() + 1);
    expect((await s.site(b.id, completesAt!.getTime() + 1))).toMatchObject({ level: 1, status: 'active' });
  });

  it('counts the catalogue price of a building older than the record of payments', async () => {
    const s = await colony(timeScale);
    await s.give(PRICE, s.t0);
    const { buildingId: id, completesAt } = await s.place(0);
    const built = completesAt!.getTime() + 1;
    await s.settle(built);
    await pool.query("UPDATE buildings SET config=config-'investedPaid' WHERE id=$1", [id]);
    await s.give(RAISE, built);
    const raise = await levelUpBuilding(pool, s.owner, s.home, id, { nowMs: built, timeScale });
    await s.settle(raise.completesAt!.getTime() + 1);
    const done = (await pool.query('SELECT level,config FROM buildings WHERE id=$1', [id])).rows[0];
    expect(done.level).toBe(2);
    for (const r of new Set([...Object.keys(PRICE), ...Object.keys(RAISE)]))
      expect(done.config.investedPaid[r]).toBeCloseTo((PRICE[r] ?? 0) + (RAISE[r] ?? 0), 6);
  });

  it('demolishes a site with the account of its works', async () => {
    const s = await colony(timeScale);
    await s.give(PRICE, s.t0);
    const { buildingId: id, completesAt } = await s.place(0);
    const at = Math.round((s.t0 + completesAt!.getTime()) / 2);
    const quoted = (await s.site(id, at)).demolition.returns;
    const { refunded } = await demolishBuilding(pool, s.owner, s.home, id, { nowMs: at, timeScale });
    expect(refunded).toEqual(quoted);
    expect(refunded[GOOD as 'ore']).toBeCloseTo(PRICE[GOOD]! / 4, 1);
    expect(await s.row(id)).toBeUndefined();
  });

  it('refuses the abandon of another player and without a session', async () => {
    const s = await colony(timeScale);
    await s.give(PRICE, s.t0);
    const { buildingId } = await s.place(0);
    const { id } = await s.row(buildingId);
    const thief = await registerPlayer(pool, {
      displayName: 'Thief' + buildingId.slice(0, 5), politics: 'civic', email: buildingId + '@test.local',
      password: 'Test-flight-47', universeSeed: buildingId, luckPepper: LUCK_PEPPER,
    });
    await expect(abandonWork(pool, thief.playerId, s.home, id)).rejects.toMatchObject({ code: 'forbidden' });
    await expect(abandonWork(pool, s.owner, s.home, randomUUID())).rejects.toMatchObject({ code: 'not_found' });
    const app = await buildServer({ pool, config });
    try {
      const url = `/planets/${s.home}/works/${id}/abandon`;
      expect((await app.inject({ method: 'POST', url })).statusCode).toBe(401);
      const login = await app.inject({ method: 'POST', url: '/auth/login', payload: { email: buildingId + '@test.local', password: 'Test-flight-47' } });
      const cookie = String(login.headers['set-cookie']).split(';')[0]!;
      expect((await app.inject({ method: 'POST', url, headers: { cookie } })).statusCode).toBe(403);
    } finally { await app.close(); }
    expect((await s.row(buildingId)).closed_at).toBeNull();
  });

  it('goes on for the conqueror, from the store of the world', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 3), s.t0);
    const { buildingId: id, completesAt } = await s.place(0);
    const at = Math.round((s.t0 + completesAt!.getTime()) / 2);
    const victor = await registerPlayer(pool, {
      displayName: 'Victor' + id.slice(0, 5), politics: 'civic', email: id + '@test.local',
      password: 'Test-flight-47', universeSeed: id, luckPepper: LUCK_PEPPER,
    });
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [s.home]);
      await conquer(c, { id: randomUUID(), body_id: s.home, owner_id: victor.playerId, defender_id: s.owner,
        actor_id: victor.spawn.cargoShipId }, 'Home', at);
      await c.query('COMMIT');
    } finally { c.release(); }
    const work = await s.row(id);
    expect(work.state).toBe('running');
    expect(Number(work.done_ms)).toBe(at - s.t0);
    await expect(abandonWork(pool, s.owner, s.home, work.id, { nowMs: at, timeScale })).rejects.toMatchObject({ code: 'forbidden' });
    await s.settle(completesAt!.getTime());
    expect((await pool.query('SELECT status FROM buildings WHERE id=$1', [id])).rows[0].status).toBe('active');
  });

  it('stands still on a world without an owner and on a sleeping world', async () => {
    const s = await colony(timeScale, true);
    await s.give(times(PRICE, 3), s.t0);
    const { buildingId: id, completesAt } = await s.place(0);
    const { buildingId: quiet } = await placeBuilding(pool, s.owner, s.home, 'depot', 1,
      { timeScale, workers: 4, nowMs: s.t0 });
    const pauseAt = s.t0 + 101;
    await commandWork(pool, s.owner, s.home, (await s.row(quiet)).id, { action: 'suspend' }, pauseAt);
    const saved = await s.row(quiet);
    const at = Math.round((s.t0 + completesAt!.getTime()) / 2);
    const c = await pool.connect();
    const checkPause = async () => {
      const row = (await c.query(`SELECT w.*, b.completes_at FROM works w JOIN buildings b
        ON b.id=w.building_id WHERE b.id=$1`, [quiet])).rows[0];
      expect(row).toMatchObject({ state: 'suspended', done_ms: saved.done_ms, progress_step: saved.progress_step,
        workers: 0, turn_at: null, completes_at: null });
    };
    try {
      await c.query('BEGIN');
      await c.query('UPDATE bodies SET owner_id=NULL WHERE id=$1', [s.home]);
      await recomputePlanetRates(c, s.home, at);
      const { rows: [w] } = await c.query('SELECT * FROM works WHERE building_id=$1', [id]);
      expect(w).toMatchObject({ state: 'held', turn_at: null });
      await checkPause();
      const { rows: [b] } = await c.query('SELECT completes_at FROM buildings WHERE id=$1', [id]);
      expect(b.completes_at).toBeNull();
      await c.query('ROLLBACK');

      await c.query('BEGIN');
      const universe = (await c.query('SELECT universe FROM observation_origin')).rows[0].universe;
      const { receipt } = await newReceipt(c, {
        universe, subjectId: s.home, hostId: s.home, kind: 'world', ownerId: s.owner, requestId: randomUUID(), label: 'Home',
        orderedMs: s.t0 - 1000, dueMs: at, maker: { state: 'unrecorded', makerId: null, shareBp: 0 },
      });
      const { rows: [seal] } = await c.query(
        "INSERT INTO events(kind,due_at,payload) VALUES('custody_seal',$1,$2) RETURNING id", [new Date(at), { receiptId: receipt.id }]);
      const sealed = await parkWorld(c, receipt, String(seal.id));
      const asleep = (await c.query('SELECT * FROM works WHERE building_id=$1', [id])).rows[0];
      expect(asleep).toMatchObject({ state: 'held' });
      await checkPause();
      expect(Number(asleep.done_ms)).toBe(at - s.t0);
      const store = (await c.query('SELECT amount_t,rate_t_per_day FROM planet_stock WHERE body_id=$1 AND resource=$2', [s.home, GOOD])).rows[0];
      expect(Number(store.rate_t_per_day)).toBe(0);
      const wake = Math.round(at + 40 * s.hour);
      await wakeWorld(c, sealed, wake);
      const awake = (await c.query('SELECT w.*,b.completes_at FROM works w JOIN buildings b ON b.id=w.building_id WHERE b.id=$1', [id])).rows[0];
      expect(awake).toMatchObject({ state: 'running' });
      await checkPause();
      expect(awake.completes_at.getTime()).toBe(wake + completesAt!.getTime() - at);
      const { rows } = await c.query(
        `SELECT due_at FROM events WHERE processed_at IS NULL AND kind='construction_complete' AND payload->>'buildingId'=$1`, [id]);
      expect(rows.map((r) => r.due_at.getTime())).toEqual([awake.completes_at.getTime()]);
      await c.query('ROLLBACK');
    } finally { c.release(); }
  });

  it('never moves a gram twice when an order comes before a late worker', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 0.5), s.t0);
    const { buildingId: id } = await s.place(0);
    const late = Math.round(s.t0 + 5 * s.hour);
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT 1 FROM bodies WHERE id=$1 FOR UPDATE', [s.home]);
      // The store ran short two hours ago and nobody has seen it.
      await payCost(c, s.home, 'temperate', { water: 1 } as ResourceBundle, late);
      await c.query('COMMIT');
    } finally { c.release(); }
    const w = await s.row(id);
    expect(w.state).toBe('waiting');
    expect((Number(w.done_ms) / Number(w.total_ms)) * PRICE[GOOD]! + await s.held(GOOD, late)).toBeCloseTo(PRICE[GOOD]! / 2, 5);
  });
});

describe('works paid before the migration', () => {
  it.each([1, 3600])('finish without a second payment at a time scale of %i', async (timeScale) => {
    const s = await colony(timeScale);
    const total = 6 * s.hour, half = Date.now();
    const sql = await readFile(new URL('../../migrations/139_works.sql', import.meta.url), 'utf8');
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('DROP TRIGGER works_lost ON buildings; DROP FUNCTION works_lost(); DROP TABLE works');
      await c.query(`ALTER TABLE work_orders DROP CONSTRAINT work_orders_kind_check;
        ALTER TABLE work_orders ADD CONSTRAINT work_orders_kind_check CHECK (kind IN ('ship','item','building','unit'))`);
      const build = async (tile: number, level: number, config: object, end: number | null) => (await c.query(
        `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index,config,completes_at)
         VALUES($1,'depot',$2,'constructing',0,$3,$4,$5) RETURNING id`,
        [s.home, level, tile, config, end === null ? null : new Date(end)])).rows[0].id as string;
      const whole = await build(0, 1, { worksMs: total, investedPaid: PRICE }, half + total / 2);
      const sum = Object.fromEntries([...new Set([...Object.keys(PRICE), ...Object.keys(RAISE)])]
        .map((r) => [r, (PRICE[r] ?? 0) + (RAISE[r] ?? 0)]));
      const raised = await build(1, 1, { worksMs: 4 * total, investedPaid: sum, upgradeTo: 2 }, half + total);
      const steps = await build(2, 1, { worksMs: total, investedPaid: times(PRICE, 5 / 20) }, half + total);
      const { rows: [o] } = await c.query(
        `INSERT INTO work_orders(body_id,kind,payload,cost,steps_done,steps_total) VALUES($1,'building',$2,$3,5,20) RETURNING id`,
        [s.home, { buildingId: steps }, PRICE]);
      await c.query("INSERT INTO events(due_at,kind,payload) VALUES($1,'work_step',$2)", [new Date(half + 1), { orderId: o.id, stepMs: total / 20 }]);
      for (const [id, end] of [[whole, half + total / 2], [raised, half + total]] as const)
        await c.query("INSERT INTO events(due_at,kind,payload) VALUES($1,'construction_complete',$2)", [new Date(end), { buildingId: id }]);
      await c.query(sql);
      // The table is made anew: the next files need what a later migration adds.
      await c.query(`ALTER TABLE works DROP CONSTRAINT works_kind_check;
        ALTER TABLE works ADD CONSTRAINT works_kind_check CHECK (kind IN ('build','level','generic'))`);
      await c.query(await readFile(new URL('../../migrations/149_construction_pace.sql', import.meta.url), 'utf8'));
      await c.query(await readFile(new URL('../../migrations/154_other_works.sql', import.meta.url), 'utf8'));
      // The trigger of 164 lives on the worlds and is still there: only its rule on this table is remade.
      const suspended = await readFile(new URL('../../migrations/164_suspended_crew.sql', import.meta.url), 'utf8');
      await c.query(suspended.slice(0, suspended.indexOf('-- A new owner')));
      // Retools and conversions take a crew from 170 on.
      await c.query(await readFile(new URL('../../migrations/170_retool_crew.sql', import.meta.url), 'utf8'));
      // A burning is a kind of work from 171 on.
      await c.query(await readFile(new URL('../../migrations/171_burn_stock.sql', import.meta.url), 'utf8'));
      await c.query('COMMIT');

      const work = async (id: string) => (await pool.query('SELECT * FROM works WHERE building_id=$1', [id])).rows[0];
      const paid = async (id: string) => (await pool.query('SELECT config FROM buildings WHERE id=$1', [id])).rows[0].config.investedPaid;
      expect(await work(whole)).toMatchObject({ kind: 'build', prepaid: true, state: 'running' });
      expect(Number((await work(whole)).done_ms) / total).toBeCloseTo(0.5, timeScale === 1 ? 3 : 0);
      expect(await paid(whole)).toEqual({});
      expect(await work(raised)).toMatchObject({ kind: 'level', prepaid: true });
      expect(await paid(raised)).toEqual(PRICE);
      expect(await work(steps)).toMatchObject({ prepaid: false, state: 'waiting' });
      expect(Number((await work(steps)).done_ms)).toBe(total / 4);
      expect(await paid(steps)).toEqual({});
      expect((await pool.query("SELECT 1 FROM work_orders WHERE body_id=$1", [s.home])).rowCount).toBe(0);
      expect((await pool.query("SELECT 1 FROM events WHERE kind='work_step'")).rowCount).toBe(0);

      const read = Math.round(half + total / 20);
      const quoted = (await s.site(whole, read)).works!;
      for (const [r, t] of Object.entries(PRICE)) {
        const share = quoted.doneMs / quoted.totalMs;
        expect(quoted.returns[r as 'ore']).toBeCloseTo(t * (1 - share / 2), 1);
      }
      // Nothing is left in the store: the paid ones end, the other waits.
      await s.settle(half + 30 * s.hour);
      expect((await s.site(whole, half + 30 * s.hour))).toMatchObject({ status: 'active', level: 1 });
      expect((await s.site(raised, half + 30 * s.hour))).toMatchObject({ status: 'active', level: 2 });
      expect(await s.held(GOOD, half + 30 * s.hour)).toBe(0);
      for (const [r, t] of Object.entries(sum)) expect((await paid(raised))[r]).toBeCloseTo(t, 6);
      const later = Math.round(half + 31 * s.hour);
      await s.give(times(PRICE, 0.75), later);
      await s.settle(later + total);
      expect((await s.site(steps, later + total)).status).toBe('active');
      expect((await paid(steps))[GOOD]).toBeCloseTo(PRICE[GOOD]!, 6);
      expect(await s.held(GOOD, later + total)).toBeCloseTo(0, 5);
    } finally { await c.query('ROLLBACK'); c.release(); }
  });
});

/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/SCHEMA.md §149 */
describe.each([1, 3600])('crews and manual suspension at ×%i', timeScale => {
  const full = WORK_CREWS[0];
  const raise = WORK_CREWS[1];
  type World = Awaited<ReturnType<typeof colony>>;
  const start = (s: World, workers = full as number, tile = 0, clock = s.t0) =>
    placeBuilding(pool, s.owner, s.home, 'depot', tile, { timeScale, workers, nowMs: clock });
  const control = (s: World, id: string, at: number, order: number | 'suspend' | 'resume') =>
    commandWork(pool, s.owner, s.home, id,
      typeof order === 'number' ? { action: 'workers', workers: order } : { action: order }, at);
  const due = async (building: string) => (await pool.query(
    `SELECT due_at FROM events WHERE processed_at IS NULL AND kind='construction_complete'
      AND payload->>'buildingId'=$1`, [building])).rows.map(r => r.due_at.getTime());
  const paid = (w: PacedWork) => usedGrams(w).ore!;

  it('rejects broken fractions, incomplete terms and workers on a suspended site', async () => {
    const s = await colony(timeScale);
    const { buildingId } = await start(s, 1);
    const { id } = await s.row(buildingId);
    for (const bad of [[null, '1'], ['1', null], ['0', '1'], ['1', '0'], [1, '1'], ['1']]) {
      await expect(pool.query('UPDATE works SET progress_step=$2 WHERE id=$1', [id, JSON.stringify(bad)]))
        .rejects.toMatchObject({ code: '23514', constraint: 'works_step' });
    }
    for (const bad of [{}, { dayMs: null }, { level: 4 }, { engineer: -1 }, { industry: 0 }]) {
      const field = Object.keys(bad).length ? 'terms || $2::jsonb' : '$2::jsonb';
      await expect(pool.query(`UPDATE works SET terms=${field} WHERE id=$1`, [id, JSON.stringify(bad)]))
        .rejects.toMatchObject({ code: '23514', constraint: 'works_terms' });
    }
    await expect(pool.query("UPDATE works SET state='suspended', turn_at=NULL, waiting_for='{}' WHERE id=$1", [id]))
      .rejects.toMatchObject({ code: '23514', constraint: 'works_crew' });
  });

  it('keeps the paid share through successive orders and releases the crew on the last gram', async () => {
    const s = await colony(timeScale);
    await s.give(PRICE, s.t0);
    const original = await s.seen(s.t0);
    const { buildingId: b, completesAt } = await start(s, 0);
    const { id } = await s.row(b);
    const quote = (n: number) => constructionPace(1, original.tech.construction, n, s.hour * 24);
    expect(completesAt!.getTime()).toBe(s.t0 + quote(0).totalMs);
    let at = s.t0;
    for (const workers of [full, 4, 17, 0, 9, full]) {
      at += 113;
      const before = (await s.seen(at)).worksStore.queue[0]!;
      await control(s, id, at, workers);
      const view = await s.seen(at);
      const after = view.worksStore.queue[0]!;
      expect(paid(after)).toBe(paid(before));
      expect(after.totalMs).toBe(quote(workers).totalMs);
      expect(view.buildings.find(site => site.id === b)!.startedAt).toBe(new Date(s.t0).toISOString());
      expect(view.demographics).toMatchObject({ onWorks: workers, waitingOnWorks: 0, employedActives: workers });
      expect((await s.held('ore', at)) + paid(after) / 1e6).toBeCloseTo(PRICE.ore!, 8);
      expect(await due(b)).toEqual([at + after.totalMs - after.doneMs]);
    }
    const finish = (await due(b))[0]!;
    await s.settle(finish + 1);
    expect(await s.row(b)).toBeUndefined();
    expect((await s.site(b, finish + 1)).status).toBe('active');
    expect((await s.seen(finish + 1)).demographics.onWorks).toBe(0);
    expect(await s.held('ore', finish + 1)).toBeCloseTo(0, 8);
    for (const order of [0, 'suspend', 'resume'] as const)
      await expect(control(s, id, finish + 1, order)).rejects.toMatchObject(
        { code: 'not_available', refusal: refusals.notices.worksAlreadyFinished });
  });

  it('settles a late completion without charging a second site twice after a new order', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 3), s.t0);
    const a = await start(s);
    const b = await start(s, 0, 1);
    const { id } = await s.row(b.buildingId);
    const at = a.completesAt!.getTime() + 57;
    await control(s, id, at, 4);
    const receipt = async () => {
      const row = await s.row(b.buildingId);
      return { clock: row.as_of, progress: row.done_ms, due: await due(b.buildingId),
        ore: await s.held('ore', at) };
    };
    const before = await receipt();
    await s.settle(at);
    expect(await s.row(a.buildingId)).toBeUndefined();
    expect(await receipt()).toEqual(before);
    const end = before.due[0]!;
    await s.settle(end + 1);
    expect(await s.row(b.buildingId)).toBeUndefined();
    for (const [r, t] of Object.entries(PRICE)) expect(await s.held(r, end + 1)).toBeCloseTo(t, 7);
  });

  it('keeps a waiting crew out of other shifts, allows recall and does not promise a job twice', async () => {
    const s = await colony(timeScale);
    const { buildingId: b } = await start(s);
    const { id } = await s.row(b);
    const view = await s.seen(s.t0);
    expect(view.demographics).toMatchObject({ onWorks: full, waitingOnWorks: full, employedActives: 0 });
    const limit = view.workforceAssignable - full;
    await expect(setBuildingSettings(pool, s.owner, s.home, b, { workforce: limit + 1 }, s.t0))
      .rejects.toMatchObject({ code: 'workforce_invalid' });
    await setBuildingSettings(pool, s.owner, s.home, b, { workforce: limit }, s.t0);
    expect((await s.seen(s.t0)).worksStore.freeWorkers).toBe(0);
    await expect(start(s, 1, 1)).rejects.toMatchObject({ code: 'workforce_invalid' });
    expect(await control(s, id, s.t0, 0)).toEqual({ state: 'waiting', workers: 0 });
    expect((await s.seen(s.t0)).worksStore.freeWorkers).toBe(full);
    await start(s, full, 1);
    await expect(control(s, id, s.t0, 1)).rejects.toMatchObject({ code: 'workforce_invalid' });
    expect((await s.seen(s.t0)).demographics.onWorks).toBe(full);
  });

  it('lets the next site use a delivery while a suspended level stays out of service', async () => {
    const s = await colony(timeScale);
    const b = (await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
      VALUES($1,'depot',1,'active',5,0) RETURNING id`, [s.home])).rows[0].id;
    await s.give(RAISE, s.t0);
    const level = (workers: number) => levelUpBuilding(pool, s.owner, s.home, b, { workers, timeScale, nowMs: s.t0 });
    await expect(level(raise + 1)).rejects.toMatchObject({ code: 'workforce_invalid' });
    const { completesAt } = await level(raise);
    const { id } = await s.row(b);
    const at = s.t0 + 701;
    await control(s, id, at, 13);
    const before = (await s.site(b, at)).works!;
    for (const when of [at, at + 10]) {
      expect(await control(s, id, when, 'suspend')).toEqual({ state: 'suspended', workers: 0 });
      expect(await due(b)).toEqual([]);
      expect(await s.row(b)).toMatchObject({ turn_at: null, waiting_for: [], workers: 0, requested_workers: 13 });
    }
    expect((await s.seen(at + 10)).demographics.onWorks).toBe(0);
    await expect(control(s, id, at + 10, 1)).rejects.toMatchObject({ refusal: refusals.notices.worksSuspended });
    await s.give({ ore: 0, steel_l: 0 }, at + 11);
    const next = await start(s, 0, 1, at + 12);
    expect(next.completesAt).toBeNull();
    await s.give(PRICE, at + 14);
    await s.settle(completesAt!.getTime() + 1);
    const later = completesAt!.getTime() + 2;
    expect((await s.site(next.buildingId, later)).status).toBe('active');
    const still = await s.site(b, later);
    expect(still).toMatchObject({ status: 'constructing', level: 1, startedAt: new Date(s.t0).toISOString(), completesAt: null, works: {
      state: 'suspended', workers: 0, taken: before.taken, perDay: {}, endsAt: null, stop: null,
    } });
    expect(still.works!.doneMs / still.works!.totalMs).toBeCloseTo(before.doneMs / before.totalMs, 12);
    expect(await control(s, id, later, 'resume')).toEqual({ state: 'waiting', workers: 13 });
    expect(await control(s, id, later, 11)).toEqual({ state: 'waiting', workers: 11 });
    expect(await control(s, id, later, 'resume')).toEqual({ state: 'waiting', workers: 11 });
    await s.give(RAISE, later + 1);
    const resumed = (await s.site(b, later + 1)).works!;
    expect(resumed).toMatchObject({ state: 'running', workers: 11, taken: before.taken });
    await s.settle(Date.parse(resumed.endsAt!) + 1);
    expect((await s.site(b, Date.parse(resumed.endsAt!) + 1)).level).toBe(2);
  });

  it('abandons during a suspension once and clears the paid part at its kept height', async () => {
    const s = await colony(timeScale);
    await s.give(PRICE, s.t0);
    const { buildingId, completesAt } = await start(s);
    const { id } = await s.row(buildingId);
    const at = Math.round((s.t0 + completesAt!.getTime()) / 2);
    await control(s, id, at, 'suspend');
    const held = await s.held('ore', at), quoted = (await s.site(buildingId, at)).works!;
    const later = at + s.hour;
    expect(await s.held('ore', later)).toBe(held);
    const giveUp = () => abandonWork(pool, s.owner, s.home, id, { nowMs: later, timeScale });
    const receipt = await giveUp();
    expect(await giveUp()).toEqual(receipt);
    expect(receipt.returned).toEqual(quoted.returns);
    expect(await s.held('ore', later)).toBeCloseTo(held + receipt.returned.ore!, 8);
    expect((await s.site(buildingId, later)).worksFrom).toBeCloseTo(0.5, 3);
    await expect(control(s, id, later, 'resume')).rejects.toMatchObject({ code: 'not_available' });
  });

  it('applies each paid rank to the unfinished share only, with the local trade', async () => {
    const s = await colony(timeScale);
    await pool.query(`UPDATE bodies SET trades='{"active":{"engineer":60}}' WHERE id=$1`, [s.home]);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'smelter') ON CONFLICT DO NOTHING", [s.home]);
    await s.give({ ore: 500, steel_l: 150, silicon: 100 }, s.t0);
    const { buildingId } = await start(s);
    await expect(unlockNode(pool, s.owner, s.home, PREFABRICATION[1], s.t0))
      .rejects.toMatchObject({ code: 'prereq_missing' });
    let at = s.t0;
    for (const [i, key] of PREFABRICATION.entries()) {
      at += 127;
      const before = (await s.seen(at)).worksStore.queue[0]!;
      await unlockNode(pool, s.owner, s.home, key, at);
      const after = await s.seen(at);
      expect(after.tech.construction.rank).toBe(i + 1);
      expect(after.tech.construction.trade).toBeGreaterThan(0);
      const work = after.worksStore.queue[0]!;
      expect(paid(work)).toBe(paid(before));
      expect(work.totalMs).toBe(constructionPace(1, after.tech.construction, full, s.hour * 24).totalMs);
      expect(work.totalMs).toBeLessThan(before.totalMs);
    }
    await control(s, (await s.row(buildingId)).id, at, 'suspend');
    const before = (await s.seen(at)).worksStore.queue[0]!;
    await pool.query("UPDATE bodies SET trades='{}' WHERE id=$1", [s.home]);
    await s.give({ ore: 100 }, at + s.hour);
    const paused = (await s.seen(at + s.hour)).worksStore.queue[0]!;
    expect(paid(paused)).toBe(paid(before));
    expect(paused.state).toBe('suspended');
  });

  it.each(['death', 'departure'] as const)('slows a short crew after a %s without stopping it', async loss => {
    const s = await colony(timeScale);
    await pool.query(`UPDATE bodies SET population=200,pop_children=0,pop_seniors=0,
      peoples='{"vess":{"children":0,"actives":100,"seniors":0}}',trades='{}' WHERE id=$1`, [s.home]);
    await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
      VALUES($1,'spaceport',1,'active',50,1)`, [s.home]);
    await s.give(times(PRICE, 2), s.t0);
    const { buildingId: b, completesAt } = await start(s);
    const at = s.t0 + 181;
    const before = (await s.seen(at)).worksStore.queue[0]!;
    if (loss === 'death') {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const snap = await recomputePlanetRates(c, s.home, at);
        await losePeoples(c, snap!, ['vess'], at);
        await c.query('COMMIT');
      } finally { await c.query('ROLLBACK'); c.release(); }
    } else {
      const { rows: [ship] } = await pool.query(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,
        docked_body_id,docked_at,fuel,cargo)
        SELECT $1,'civil','m','Transit',x,y,'docked',id,now()-interval '10 days','{"cold":100}','{}'
        FROM bodies WHERE id=$2 RETURNING id`, [s.owner, s.home]);
      await transferSettlers(pool, s.owner, ship.id, {
        direction: 'embark', children: 0, actives: 100, seniors: 0,
      }, { nowMs: at });
    }
    const next = await s.seen(at);
    const w = next.buildings.find(site => site.id === b)!.works!;
    expect(w).toMatchObject({ state: 'running', workers: full / 2, requestedWorkers: full });
    expect(paid(next.worksStore.queue[0]!)).toBe(paid(before));
    expect(Date.parse(w.endsAt!)).toBeGreaterThan(completesAt!.getTime());
    expect(next.demographics.onWorks).toBe(full / 2);
    await control(s, w.id, at, 0);
    expect((await s.site(b, at)).works).toMatchObject({ state: 'running', workers: 0, requestedWorkers: 0 });
  });

  it.each(['gift', 'conquest'] as const)('keeps teams and manual pauses through a %s', async transfer => {
    const s = await colony(timeScale, true);
    await s.give(times(PRICE, 6), s.t0);
    const { buildingId: a } = await start(s);
    const { buildingId: b } = await start(s, 7, 1);
    const frozen = (await s.row(a)).id, live = (await s.row(b)).id;
    const at = s.t0 + 237;
    await control(s, frozen, at, 'suspend');
    const saved = await s.row(a);
    const next = await registerPlayer(pool, {
      displayName: 'Heir' + a.slice(0, 5), politics: 'civic', email: a + '@test.local',
      password: 'Test-flight-47', universeSeed: a, luckPepper: LUCK_PEPPER,
    });
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [s.home]);
      if (transfer === 'conquest') {
        await conquer(c, { id: randomUUID(), body_id: s.home, owner_id: next.playerId,
          defender_id: s.owner, actor_id: next.spawn.cargoShipId }, 'Second', at + 10);
      } else {
        // The title change itself. No exchange payment accompanies a gift.
        await c.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [s.home, next.playerId]);
        await recomputePlanetRates(c, s.home, at + 10);
      }
      await c.query('COMMIT');
    } finally { await c.query('ROLLBACK'); c.release(); }
    const later = at + 100;
    expect(await s.row(a)).toMatchObject({ state: 'suspended', done_ms: saved.done_ms, workers: 0, requested_workers: 0 });
    expect(await s.row(b)).toMatchObject({ workers: 7, requested_workers: 7 });
    for (const order of [0, 'suspend', 'resume'] as const)
      await expect(control(s, frozen, later, order)).rejects.toMatchObject({ code: 'forbidden' });
    await commandWork(pool, next.playerId, s.home, live, { action: 'workers', workers: 3 }, later);
    expect(await s.row(a)).toMatchObject({ state: 'suspended', done_ms: saved.done_ms });
    await commandWork(pool, next.playerId, s.home, frozen, { action: 'resume' }, later);
    expect((await s.row(a)).state).not.toBe('suspended');
    expect(await s.row(a)).toMatchObject({ workers: 0, requested_workers: 0 });
  });

  /** @verifies docs/BACKLOG.md#O5-42 | docs/DAT.md §14.190 */
  /** The level 1 spaceport seen in play, between its hour without a crew and its crewed hour. */
  const spaceport = async () => {
    const s = await colony(timeScale);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'spaceport') ON CONFLICT DO NOTHING", [s.home]);
    const price = BUILDINGS.spaceport.placementCost as { ore: number; steel_l: number };
    const terms = (await s.seen(s.t0)).tech.construction;
    const pace = (workers: number) => constructionPace(1, terms, workers, s.hour * 24).totalMs;
    const hourOfOre = (workers: number) => price.ore * s.hour / pace(workers);
    const quoted = { ...newWork(price, pace(full), 'review'), noCrewMs: pace(0) };
    const order = async (ore: number) => {
      await s.give({ ore, steel_l: price.steel_l }, s.t0);
      const review = startShortfall(quoted, (await s.seen(s.t0)).worksStore, s.hour * 24);
      const { buildingId } = await placeBuilding(pool, s.owner, s.home, 'spaceport', 0,
        { timeScale, workers: full, nowMs: s.t0 });
      return { review, buildingId, id: (await s.row(buildingId)).id as string };
    };
    return { s, price, hourOfOre, order };
  };

  it('starts a crewed spaceport on its hour without a crew, as the review said', async () => {
    const { s, hourOfOre, order } = await spaceport();
    expect(hourOfOre(full)).toBeGreaterThan(hourOfOre(0));
    const { review, buildingId } = await order((hourOfOre(0) + hourOfOre(full)) / 2);
    expect(review).toEqual([]);
    expect(await s.row(buildingId)).toMatchObject({ state: 'running', workers: full, waiting_for: [] });
    const reading = (await s.site(buildingId, s.t0)).works!;
    expect(reading).toMatchObject({ state: 'running', workers: full });
    expect(reading.toStart).toBeUndefined();
  });

  it('says how much starts a waiting spaceport, the same as the review, then starts', async () => {
    const { s, hourOfOre, order } = await spaceport();
    const { review, buildingId } = await order(hourOfOre(0) * 0.9);
    expect(review.map(line => line.good)).toEqual(['ore']);
    expect(review[0]!.need).toBeCloseTo(hourOfOre(0), 8);
    const waiting = (await s.site(buildingId, s.t0)).works!;
    expect(waiting).toMatchObject({ state: 'waiting', waitingFor: ['ore'], workers: full });
    expect(waiting.toStart!.ore).toBeCloseTo(review[0]!.need, 8);
    await s.give({ ore: hourOfOre(0) + 0.001 }, s.t0 + 1);
    expect(await s.row(buildingId)).toMatchObject({ state: 'running', workers: full });
  });

  it('sends the crew back on resume, or those who are free, after one or two suspensions', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 6), s.t0);
    const { buildingId: a } = await start(s);
    const { id } = await s.row(a);
    const posts = (await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
      VALUES($1,'depot',1,'active',0,5) RETURNING id`, [s.home])).rows[0].id;
    const at = s.t0 + 307;
    for (const order of ['suspend', 'suspend'] as const) {
      expect(await control(s, id, at, order)).toEqual({ state: 'suspended', workers: 0 });
      expect(await s.row(a)).toMatchObject({ workers: 0, requested_workers: full });
    }
    expect((await s.seen(at)).demographics.onWorks).toBe(0);
    const suspended = (await s.site(a, at)).works!;
    expect(suspended).toMatchObject({ state: 'suspended', workers: 0, requestedWorkers: full });
    expect(await control(s, id, at, 'resume')).toEqual({ state: 'running', workers: full });
    await control(s, id, at, 'suspend');
    // Only seven adults stay free: the works resume with them and say so.
    const free = (await s.seen(at)).worksStore.freeWorkers;
    await setBuildingSettings(pool, s.owner, s.home, posts, { workforce: free - 7 }, at);
    expect(await control(s, id, at + 1, 'resume')).toEqual({ state: 'running', workers: 7 });
    expect((await s.site(a, at + 1)).works).toMatchObject({ workers: 7, requestedWorkers: full });
    // A resume of works under way changes nothing.
    expect(await control(s, id, at + 1, 'resume')).toEqual({ state: 'running', workers: 7 });
    await control(s, id, at + 2, 'suspend');
    await setBuildingSettings(pool, s.owner, s.home, posts, { workforce: 0 }, at + 2);
    expect(await control(s, id, at + 3, 'resume')).toEqual({ state: 'running', workers: full });
    // Nobody free: nobody is sent, and the order is still remembered.
    await control(s, id, at + 4, 'suspend');
    await setBuildingSettings(pool, s.owner, s.home, posts,
      { workforce: (await s.seen(at + 4)).worksStore.freeWorkers }, at + 4);
    expect(await control(s, id, at + 5, 'resume')).toEqual({ state: 'running', workers: 0 });
    expect(await s.row(a)).toMatchObject({ workers: 0, requested_workers: full });
  });

  it('resumes without a crew when there was none', async () => {
    const s = await colony(timeScale);
    await s.give(times(PRICE, 2), s.t0);
    const { buildingId } = await start(s, 0);
    const { id } = await s.row(buildingId);
    await control(s, id, s.t0 + 11, 'suspend');
    expect(await control(s, id, s.t0 + 12, 'resume')).toEqual({ state: 'running', workers: 0 });
    expect(await s.row(buildingId)).toMatchObject({ workers: 0, requested_workers: 0 });
  });

  it('keeps the crew of a suspended site while another level ends elsewhere', async () => {
    const s = await colony(timeScale);
    const other = (await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
      VALUES($1,'depot',1,'active',0,5) RETURNING id`, [s.home])).rows[0].id;
    await s.give(times(RAISE, 2), s.t0);
    const { buildingId } = await start(s, 9);
    const { id } = await s.row(buildingId);
    await control(s, id, s.t0 + 13, 'suspend');
    const { completesAt } = await levelUpBuilding(pool, s.owner, s.home, other,
      { workers: full, timeScale, nowMs: s.t0 + 14 });
    await s.settle(completesAt!.getTime() + 1);
    const later = completesAt!.getTime() + 2;
    expect((await s.site(other, later)).level).toBe(2);
    expect(await s.row(buildingId)).toMatchObject({ state: 'suspended', workers: 0, requested_workers: 9 });
    await s.give(PRICE, later);
    expect(await control(s, id, later, 'resume')).toEqual({ state: 'running', workers: 9 });
  });

  it('authenticates, checks the exact work and names refusals in both languages over HTTP', async () => {
    const s = await colony(timeScale);
    const thief = await registerPlayer(pool, {
      displayName: 'Other' + s.home.slice(0, 5), politics: 'civic', email: s.home + '@test.local',
      password: 'Test-flight-47', universeSeed: s.home, luckPepper: LUCK_PEPPER,
    });
    expect(thief.playerId).not.toBe(s.owner);
    const app = await buildServer({ pool, config });
    try {
      const login = async (email: string) => {
        const response = await app.inject({ method: 'POST', url: '/auth/login', payload: { email, password: 'Test-flight-47' } });
        expect(response.statusCode).toBe(200);
        return String(response.headers['set-cookie']).split(';')[0]!;
      };
      const ours = await login(s.email), theirs = await login(s.home + '@test.local');
      const path = '/planets/' + s.home;
      const build = { building: 'depot', tileIndex: 0 };
      const place = (workers: number) => app.inject({ method: 'POST', url: path + '/build',
        headers: { cookie: ours }, payload: { ...build, workers } });
      for (const n of [-1, 0.5, full + 1]) expect((await place(n)).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url: path + '/build',
        headers: { cookie: theirs }, payload: { ...build, workers: 4 } })).statusCode).toBe(403);
      expect((await app.inject({ method: 'POST', url: path + '/build',
        headers: { cookie: ours }, payload: { ...build, workers: 4, ownerId: thief.playerId } })).statusCode).toBe(400);
      const opened = await place(4);
      expect(opened.statusCode).toBe(200);
      const b = opened.json().buildingId;
      const { id } = await s.row(b);
      expect(await s.row(b)).toMatchObject({ workers: 4, state: 'waiting' });
      const url = (key: string, action: string) => path + '/works/' + key + '/' + action;
      for (const lang of ['en', 'fr'] as const) {
        const post = (who: string, key: string, action: string, payload: object = {}) =>
          app.inject({ method: 'POST', url: url(key, action), payload, headers: { cookie: who, 'x-atg-language': lang } });
        for (const action of ['workers', 'suspend', 'resume'] as const) {
          const data = action === 'workers' ? { workers: 1 } : {};
          expect((await app.inject({ method: 'POST', url: url(id, action) })).statusCode).toBe(401);
          const denied = await post(theirs, id, action, data);
          expect(denied.statusCode).toBe(403);
          expect(denied.json().message).toBe(refusals.notices.planetNotYours[lang]);
          const missing = await post(ours, randomUUID(), action, data);
          expect(missing.statusCode).toBe(404);
          expect(missing.json().message).toBe(refusals.notices.worksNotFound[lang]);
        }
        const tooMany = await post(ours, id, 'workers', { workers: full + 1 });
        expect(tooMany.statusCode).toBe(400);
        expect(tooMany.json().message).toBe(refusals.notices.worksCrewAvailable(full)[lang]);
        expect((await post(ours, id, 'workers', { workers: full, ownerId: s.owner })).statusCode).toBe(400);
        expect((await post(ours, id, 'suspend', { workers: 1 })).statusCode).toBe(400);
        expect((await post(ours, id, 'suspend')).json().state).toBe('suspended');
        expect((await post(ours, id, 'resume')).json().state).toBe('waiting');
        expect((await post(ours, id, 'workers', { workers: full })).json().workers).toBe(full);
      }
      const levelSite = (await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
        VALUES ($1,'depot',1,'active',3,1) RETURNING id`, [s.home])).rows[0].id;
      const upgrade = (cookie: string, workers: number, lang: string) => app.inject({ method: 'POST',
        url: path + '/buildings/' + levelSite + '/levelup', headers: { cookie, 'x-atg-language': lang },
        payload: { workers } });
      for (const lang of ['en', 'fr'] as const) {
        expect((await upgrade(theirs, 1, lang)).json().message).toBe(refusals.notices.planetNotYours[lang]);
        const over = await upgrade(ours, raise + 1, lang);
        expect(over.statusCode).toBe(400);
        expect(over.json().message).toBe(refusals.notices.worksCrewAvailable(raise)[lang]);
      }
      expect((await upgrade(ours, raise, 'en')).json()).toEqual({ newLevel: 2, completesAt: null });
      const level = await s.row(levelSite);
      expect(level).toMatchObject({ kind: 'level', state: 'waiting', workers: raise });
      for (const action of ['suspend', 'suspend', 'resume', 'resume', 'suspend']) {
        const response = await app.inject({ method: 'POST', url: url(level.id, action), headers: { cookie: ours } });
        expect(response.json()).toMatchObject(action === 'suspend'
          ? { state: 'suspended', workers: 0 } : { state: 'waiting', workers: raise });
      }
      const at = Date.now();
      await s.give(PRICE, at);
      const end = (await due(b))[0]!;
      await s.settle(end + 1);
      expect(await s.row(levelSite)).toMatchObject({ state: 'suspended', done_ms: level.done_ms });
      for (const lang of ['fr', 'en'] as const) for (const action of ['workers', 'suspend', 'resume']) {
        const done = await app.inject({ method: 'POST', url: url(id, action),
          headers: { cookie: ours, 'x-atg-language': lang }, payload: action === 'workers' ? { workers: 1 } : {} });
        expect(done.statusCode).toBe(409);
        expect(done.json().message).toBe(refusals.notices.worksAlreadyFinished[lang]);
      }
    } finally { await app.close(); }
  });
});
