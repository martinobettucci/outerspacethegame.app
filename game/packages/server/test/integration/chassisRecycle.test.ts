/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 | docs/SCHEMA.md §167 */
/** @verifies docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/SCHEMA.md §167 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { CHASSIS_COST, headcount, RECYCLE_SHARE, residentsOf, type OtherPeoples, type Pyramid, type Residents } from '@atg/shared';
import { config } from '../../src/config.js';
import { buildServer } from '../../src/api/server.js';
import { registerPlayer } from '../../src/services/players.js';
import { createSession } from '../../src/services/sessions.js';
import { orderChassis, orderRecycle } from '../../src/services/mixedColony.js';
import { planetDetail } from '../../src/services/planets.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

const DAY = 86_400_000 / config.TIME_SCALE;
const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let n = 0;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function player() {
  const name = `recycle-${run}-${n++}`;
  const { playerId, spawn } = await registerPlayer(pool, { email: `${name}@test.local`, password: 'motdepasse-solide-1',
    displayName: 'Recycle ' + n, politics: 'industrialist', universeSeed: name, luckPepper: LUCK_PEPPER });
  return { playerId, home: spawn.starterPlanetId };
}
async function census(bodyId: string): Promise<Residents> {
  const { rows: [b] } = await pool.query('SELECT population,pop_children,pop_seniors,peoples FROM bodies WHERE id=$1', [bodyId]);
  return residentsOf({ children: b.pop_children, seniors: b.pop_seniors, actives: b.population - b.pop_children - b.pop_seniors }, b.peoples);
}
/** A world with its plots empty, its census and its store set by hand. */
async function settle(bodyId: string, totals: Pyramid, peoples: OtherPeoples, stock: Record<string, number> = plenty) {
  await pool.query('DELETE FROM buildings WHERE body_id=$1', [bodyId]);
  await pool.query(`UPDATE bodies SET population=$2,pop_children=$3,pop_seniors=$4,peoples=$5,climate='temperate',illness=0,
    clock_deadlines='{}',demo_counters='{}' WHERE id=$1`,
  [bodyId, headcount(totals), totals.children, totals.seniors, peoples]);
  await pool.query('DELETE FROM planet_stock WHERE body_id=$1', [bodyId]);
  for (const [resource, tons] of Object.entries(stock))
    await pool.query('INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,$3,now())', [bodyId, resource, tons]);
}
const building = async (body: string, key: string, tile: number, workforce: number, level = 1) => (await pool.query(
  `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config) VALUES($1,$2,$5,$3,'active',$4,'{}') RETURNING id`,
  [body, key, tile, workforce, level])).rows[0].id as string;
async function inTransaction<T>(work: (c: pg.PoolClient) => Promise<T>) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const value = await work(c); await c.query('COMMIT'); return value; }
  catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
const rebase = (id: string, at: number) => inTransaction((c) => recomputePlanetRates(c, id, at));
/** One daily count at its own game time, without the rest of the queue. */
const count = (bodyId: string, at: number) => inTransaction((c) =>
  baseHandlers().pop_daily!(c, { id: '0', kind: 'pop_daily', payload: { bodyId }, dueAt: new Date(at) } as never));
const orders = async (body: string) =>
  (await pool.query('SELECT chassis_order::float8 AS build, chassis_recycle::float8 AS recycle FROM bodies WHERE id=$1', [body])).rows[0] as
    { build: number; recycle: number };
const tons = async (body: string, resource: string) => Number((await pool.query(
  'SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [body, resource])).rows[0]?.amount_t ?? 0);
const posts = async (body: string) => Number((await pool.query(
  'SELECT coalesce(sum(workforce),0) AS n FROM buildings WHERE body_id=$1', [body])).rows[0].n);

/** Only the Forged live here, so that nobody is born, ages or dies. */
const forgedOnly = (actives: number, seniors = 0) => ({
  totals: { children: 0, actives, seniors }, peoples: { forged: { actives, seniors } },
});
const plenty = { fuel_cells: 500, silicon: 500, water: 500 };
const floor = (value: number) => Math.floor(value * 1000 + 1e-6) / 1000;

describe('recycling the Forged', () => {
  it('takes the worn ones first, lowers the population and gives half or a quarter back, a day at a time', async () => {
    const { home, playerId } = await player();
    const world = forgedOnly(100, 10);
    await settle(home, world.totals, world.peoples);
    await building(home, 'workshop', 0, 28);
    const at = Date.now();
    await rebase(home, at);
    await orderRecycle(pool, playerId, home, 30, at);
    expect(await orders(home)).toEqual({ build: 0, recycle: 30 });
    const view = await planetDetail(pool, playerId, home, at);
    expect(view.peoples.workshop.capacity).toBeGreaterThan(1);
    expect(view.peoples.workshop.capacity).toBeLessThan(6);
    expect(view.peoples.workshop.recycle.order).toBe(30);
    // The daily wear happens before the workshop opens.
    let worn = 10, service = 100, order = 30, steel = 0;
    for (let day = 1; day <= 2; day++) {
      // The wear of the day thins the teams, so the capacity is read each day.
      const { capacity } = (await planetDetail(pool, playerId, home, at + (day - 1) * DAY)).peoples.workshop;
      const wear = service * 0.01;
      service -= wear;
      worn += wear;
      const take = floor(Math.min(order, capacity));
      const w = Math.min(take, floor(worn));
      const s = floor(take - w);
      worn -= w; service -= s; order = floor(order - take);
      steel += CHASSIS_COST.steel_l * (w * RECYCLE_SHARE.worn + s * RECYCLE_SHARE.inService);
      await count(home, at + day * DAY);
      const now = await census(home);
      expect(now.forged.seniors).toBeCloseTo(worn, 2);
      expect(now.forged.actives).toBeCloseTo(service, 2);
      expect((await orders(home)).recycle).toBeCloseTo(order, 3);
      expect(await tons(home, 'steel_l')).toBeCloseTo(steel, 3);
      const { rows: [b] } = await pool.query('SELECT population FROM bodies WHERE id=$1', [home]);
      expect(b.population).toBeCloseTo(worn + service, 2);
    }
    // The fuel cells of a chassis never come back.
    expect(await tons(home, 'fuel_cells')).toBeLessThan(plenty.fuel_cells);
    // Stopped: what is done stays done, the rest lives on.
    await orderRecycle(pool, playerId, home, 0, at + 2 * DAY);
    const stopped = headcount((await census(home)).forged);
    await count(home, at + 3 * DAY);
    expect(headcount((await census(home)).forged)).toBeCloseTo(stopped, 3);
    expect((await orders(home)).recycle).toBe(0);
  });

  it('keeps the whole yield when the store is already over its room', async () => {
    const { home, playerId } = await player();
    const world = forgedOnly(100);
    await settle(home, world.totals, world.peoples, { ...plenty, steel_l: 100_000 });
    await building(home, 'workshop', 0, 28);
    const at = Date.now();
    await rebase(home, at);
    await orderRecycle(pool, playerId, home, 2, at);
    await count(home, at + DAY);
    const gone = 100 - headcount((await census(home)).forged);
    expect(gone).toBeGreaterThan(0);
    const after = await tons(home, 'steel_l');
    expect(after).toBeGreaterThan(100_000);
    expect(after - 100_000).toBeLessThanOrEqual(gone * CHASSIS_COST.steel_l * 0.5 + 1e-6);
    await rebase(home, at + 2 * DAY);
    expect(await tons(home, 'steel_l')).toBeCloseTo(after, 6);
  });

  it('never takes the last inhabitant, and ends the order by itself', async () => {
    const { home, playerId } = await player();
    const world = forgedOnly(5);
    await settle(home, world.totals, world.peoples);
    await building(home, 'workshop', 0, 1);
    const at = Date.now();
    await rebase(home, at);
    await orderRecycle(pool, playerId, home, 100, at);
    expect((await orders(home)).recycle).toBe(4);
    for (let day = 1; day <= 30 && (await orders(home)).recycle > 0; day++) {
      // The one worker of so small a world is put back on each day.
      await pool.query('UPDATE buildings SET workforce=1 WHERE body_id=$1', [home]);
      await count(home, at + day * DAY);
    }
    expect((await orders(home)).recycle).toBe(0);
    const { rows: [b] } = await pool.query('SELECT population, owner_id FROM bodies WHERE id=$1', [home]);
    expect(b.population).toBeGreaterThanOrEqual(1);
    expect(b.owner_id).toBe(playerId);
    await expect(orderRecycle(pool, playerId, home, 3, at + 31 * DAY)).rejects.toThrow(/last inhabitant/);
  });

  it('shares the work of the day with building and overhauling', async () => {
    const { home, playerId } = await player();
    const world = forgedOnly(100, 10);
    await settle(home, world.totals, world.peoples, { ...plenty, steel_l: 50 });
    await building(home, 'workshop', 0, 28);
    const at = Date.now();
    await rebase(home, at);
    await orderChassis(pool, playerId, home, 50, at);
    await orderRecycle(pool, playerId, home, 1, at);
    const capacity = (await planetDetail(pool, playerId, home, at)).peoples.workshop.capacity;
    const before = await census(home);
    await count(home, at + DAY);
    const built = 50 - (await orders(home)).build;
    const after = await census(home);
    const overhauled = before.forged.seniors + before.forged.actives * 0.01 - 1 - after.forged.seniors;
    expect((await orders(home)).recycle).toBe(0);
    expect(1 + overhauled + built).toBeCloseTo(capacity, 2);
  });

  it('empties a post only when no free adult is left', async () => {
    const quiet = await player(), full = await player();
    const at = Date.now();
    for (const [who, workshop, depot] of [[quiet, 40, 0], [full, 60, 40]] as const) {
      const world = forgedOnly(100);
      await settle(who.home, world.totals, world.peoples);
      await building(who.home, 'workshop', 0, workshop, 3);
      await building(who.home, 'depot', 1, depot);
      await rebase(who.home, at);
      await orderRecycle(pool, who.playerId, who.home, 30, at);
      await count(who.home, at + DAY);
    }
    const census1 = await census(full.home);
    // More left than the wear of one day: some were in service.
    expect(headcount(census1.forged)).toBeLessThan(98);
    // Free adults enough: only the wear thins the teams, as without any order.
    expect(await posts(quiet.home)).toBeGreaterThanOrEqual(38);
    // Every adult held a post: the posts left are those of the adults left.
    expect(await posts(full.home)).toBeLessThanOrEqual(Math.floor(census1.forged.actives));
    expect(await posts(full.home)).toBeGreaterThanOrEqual(Math.floor(census1.forged.actives) - 2);
  });

  it('is the order of the owner alone, over HTTP too, and dies with a change of owner', async () => {
    const owner = await player(), other = await player();
    const world = forgedOnly(100);
    await settle(owner.home, world.totals, world.peoples);
    const at = Date.now();
    await rebase(owner.home, at);
    await expect(orderRecycle(pool, owner.playerId, owner.home, 3, at)).rejects.toThrow(/workshop/);
    await building(owner.home, 'workshop', 0, 28);
    const app = await buildServer({ pool, config });
    try {
      const cookie = async (id: string) => ({ cookie: 'atg_session=' + (await createSession(pool, id)).token });
      const url = `/planets/${owner.home}/chassis-recycle`;
      const refused = await app.inject({ method: 'POST', url, headers: await cookie(other.playerId), payload: { count: 3 } });
      expect(refused.statusCode).toBe(403);
      expect((await app.inject({ method: 'POST', url, payload: { count: 3 } })).statusCode).toBe(401);
      for (const payload of [{ count: 1.5 }, { count: '3' }, { count: 3, extra: true }, {}])
        expect((await app.inject({ method: 'POST', url, headers: await cookie(owner.playerId), payload })).statusCode).toBe(400);
      expect((await app.inject({ method: 'POST', url, headers: await cookie(owner.playerId), payload: { count: -1 } })).statusCode).toBe(400);
      expect((await orders(owner.home)).recycle).toBe(0);
      const done = await app.inject({ method: 'POST', url, headers: await cookie(owner.playerId), payload: { count: 3 } });
      expect(done.statusCode).toBe(200);
    } finally {
      await app.close();
    }
    expect((await orders(owner.home)).recycle).toBe(3);
    await pool.query('UPDATE bodies SET chassis_recycle=7, owner_id=owner_id WHERE id=$1', [owner.home]);
    expect((await orders(owner.home)).recycle).toBe(7);
    await pool.query('UPDATE bodies SET owner_id=$2, is_starter=false WHERE id=$1', [owner.home, other.playerId]);
    expect((await orders(owner.home)).recycle).toBe(0);
  });

  it('shows the returns of the day in the ledger of the store', async () => {
    const { home, playerId } = await player();
    const world = forgedOnly(100);
    await settle(home, world.totals, world.peoples);
    await building(home, 'workshop', 0, 28);
    const at = Date.now();
    await rebase(home, at);
    await orderRecycle(pool, playerId, home, 20, at);
    const view = await planetDetail(pool, playerId, home, at);
    expect(view.ledger?.steel_l?.returned).toBeGreaterThan(0);
    expect(view.ageForecast!.points[1]!.forgedTotal).toBeLessThan(100);
  });
});
