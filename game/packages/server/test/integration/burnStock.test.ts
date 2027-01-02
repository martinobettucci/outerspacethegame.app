/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/SCHEMA.md §171 */
/** @verifies docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 | docs/SCHEMA.md §171 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { BURN_T_PER_DAY, EFFICIENCY_MU, jobsOptimal, refusals } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { orderBurn } from '../../src/services/burns.js';
import { conquer } from '../../src/services/combatPlunder.js';
import { registerPlayer } from '../../src/services/players.js';
import { abandonWork, commandWork, demolishBuilding, planetDetail, setBuildingSettings } from '../../src/services/planets.js';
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

const PASSWORD = 'Test-flight-47';
const sql = (name: string) => readFile(new URL('../../migrations/' + name, import.meta.url), 'utf8');
const player = () => {
  const seed = randomUUID();
  return registerPlayer(pool, { displayName: 'Burner' + seed.slice(0, 6), politics: 'industrialist',
    email: seed + '@test.local', password: PASSWORD, universeSeed: seed, luckPepper: LUCK_PEPPER })
    .then((p) => ({ ...p, email: seed + '@test.local' }));
};

/** A world whose only building is a smelter at its best crew, and a store
 * that nothing else moves. */
async function foundry(timeScale: number) {
  setScale(timeScale);
  await pool.query('DELETE FROM events');
  const p = await player();
  const owner = p.playerId, home: string = p.spawn.starterPlanetId;
  await pool.query('DELETE FROM buildings WHERE body_id=$1', [home]);
  const { rows: [{ population }] } = await pool.query('SELECT population FROM bodies WHERE id=$1', [home]);
  const crew = Math.round(EFFICIENCY_MU * jobsOptimal('smelter', 1, population));
  const t0 = Date.now(), day = 86_400_000 / timeScale;
  const building = async (key: string, tile: number, workforce: number, recipe: string | null) =>
    (await pool.query(`INSERT INTO buildings(body_id,key,level,status,workforce,tile_index,recipe)
       VALUES($1,$2,1,'active',$3,$4,$5) RETURNING id`, [home, key, workforce, tile, recipe])).rows[0].id as string;
  const smelter = await building('smelter', 0, crew, 'steel_l');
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
  await give({ ore: 200, carbon: 100, steel_l: 0, fuel_cold: 50, fuel_hot: 0, fuel_gas: 0 }, t0);
  const settle = async (atMs: number) => {
    const done = await processDueEvents(pool, baseHandlers(timeScale), { nowMs: Math.round(atMs), batchSize: 5000 });
    expect(done.failed).toBe(0);
  };
  const seen = (atMs: number, who = owner) => planetDetail(pool, who, home, Math.round(atMs));
  const held = async (r: string, atMs: number) => {
    const { rows: [q] } = await pool.query('SELECT * FROM planet_stock WHERE body_id=$1 AND resource=$2', [home, r]);
    return Math.max(0, Number(q.amount_t) + (Number(q.rate_t_per_day) * (atMs - q.as_of.getTime()) * timeScale) / 86_400_000);
  };
  const open = async () => (await pool.query("SELECT * FROM works WHERE body_id=$1 AND kind='burn' AND closed_at IS NULL", [home])).rows[0];
  const burn = (over: Partial<Parameters<typeof orderBurn>[3]> = {}, atMs = t0, who = owner) =>
    orderBurn(pool, who, home, { buildingId: smelter, resource: 'ore', fuel: 'fuel_cold', tonnes: 40, ...over },
      { nowMs: Math.round(atMs) });
  return { owner, email: p.email, home, smelter, crew, t0, day, building, give, settle, seen, held, open, burn };
}

describe.each([1, 3600])('a smelter burning surplus at a time scale of %i', (timeScale) => {
  it('burns the goods and a tenth in fuel while nothing is smelted, then smelts again', async () => {
    const s = await foundry(timeScale);
    await s.burn();
    const start = await s.seen(s.t0);
    const smelter = start.buildings.find((b) => b.id === s.smelter)!;
    expect(smelter).toMatchObject({ limiting: 'burning', effBatchesPerDay: null });
    expect(smelter.burn!.pace).toBeGreaterThan(0);
    expect(start.orders).toContainEqual(expect.objectContaining({ kind: 'burn', state: 'running',
      subject: expect.objectContaining({ name: 'ore', hostId: s.smelter }) }));
    const order = start.orders.find((o) => o.kind === 'burn')!;
    expect(order.price).toMatchObject({ ore: 40, fuel_cold: 4 });
    const end = Date.parse(order.endsAt!);
    // At best crew, a level one smelter burns its 40 T in a day or so.
    expect(end - s.t0).toBeGreaterThanOrEqual((40 / BURN_T_PER_DAY[0]) * s.day - 2);
    const mid = Math.round((s.t0 + end) / 2);
    expect((await s.seen(mid)).ledger.ore!.used).toContainEqual(
      expect.objectContaining({ source: { kind: 'works', id: order.id } }));
    expect(await s.held('steel_l', mid)).toBeCloseTo(0, 6);
    expect(await s.held('carbon', mid)).toBeCloseTo(100, 6);
    await s.settle(end + 1);
    expect(await s.open()).toBeUndefined();
    expect(await s.held('ore', end)).toBeCloseTo(160, 2);
    expect(await s.held('fuel_cold', end)).toBeCloseTo(46, 3);
    const after = (await s.seen(end + s.day / 24)).buildings.find((b) => b.id === s.smelter)!;
    expect(after.burn).toBeNull();
    expect(after.effBatchesPerDay).toBeGreaterThan(0);
  });

  it('takes not a gram twice when nobody looks for ten days', async () => {
    const s = await foundry(timeScale);
    await s.give({ carbon: 0 }, s.t0);
    await s.burn();
    const late = Math.round(s.t0 + 10 * s.day);
    await s.seen(Math.round(s.t0 + 5 * s.day));
    await s.settle(late);
    await s.seen(late);
    expect(await s.open()).toBeUndefined();
    expect(await s.held('ore', late)).toBeCloseTo(160, 2);
    expect(await s.held('fuel_cold', late)).toBeCloseTo(46, 3);
  });

  it('accepts an order without fuel, waits, and starts again by itself', async () => {
    const s = await foundry(timeScale);
    await s.give({ fuel_cold: 0 }, s.t0);
    await s.burn();
    const later = Math.round(s.t0 + s.day);
    await s.settle(later);
    const waiting = (await s.seen(later)).orders.find((o) => o.kind === 'burn')!;
    expect(waiting).toMatchObject({ state: 'waiting', waitingFor: ['fuel_cold'], doneMs: 0 });
    expect(await s.held('ore', later)).toBeCloseTo(200, 6);
    expect(await s.held('steel_l', later)).toBeCloseTo(0, 6);
    await s.give({ fuel_cold: 50 }, later);
    expect(await s.open()).toMatchObject({ state: 'running' });
  });

  it('waits while nobody works at the smelter and burns with a crew', async () => {
    const s = await foundry(timeScale);
    await pool.query('UPDATE buildings SET workforce=0 WHERE id=$1', [s.smelter]);
    await s.burn();
    const later = Math.round(s.t0 + s.day);
    await s.settle(later);
    expect((await s.seen(later)).orders.find((o) => o.kind === 'burn'))
      .toMatchObject({ state: 'waiting', waitingFor: [], doneMs: 0 });
    expect(await s.held('ore', later)).toBeCloseTo(200, 6);
    await setBuildingSettings(pool, s.owner, s.home, s.smelter, { workforce: s.crew }, later);
    expect(await s.open()).toMatchObject({ state: 'running' });
  });

  it('stops at any time: what burned is lost, the rest stays, nothing comes back', async () => {
    const s = await foundry(timeScale);
    await s.give({ carbon: 0 }, s.t0);
    await s.burn();
    const end = Date.parse((await s.seen(s.t0)).orders.find((o) => o.kind === 'burn')!.endsAt!);
    const mid = Math.round((s.t0 + end) / 2);
    const receipt = await abandonWork(pool, s.owner, s.home, (await s.open()).id, { nowMs: mid, timeScale });
    expect(receipt.returned).toEqual({});
    expect(await s.open()).toBeUndefined();
    expect(await s.held('ore', mid + s.day)).toBeCloseTo(180, 1);
    expect(await s.held('fuel_cold', mid + s.day)).toBeCloseTo(48, 2);
  });

  it('ends with the demolition of the smelter and follows the world to a victor', async () => {
    const s = await foundry(timeScale);
    await s.burn();
    const victor = await player();
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      await c.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [s.home]);
      await conquer(c, { id: randomUUID(), body_id: s.home, owner_id: victor.playerId, defender_id: s.owner,
        actor_id: victor.spawn.cargoShipId }, 'Home', Math.round(s.t0 + 1000));
      await c.query('COMMIT');
    } finally { c.release(); }
    expect(await s.open()).toBeDefined();
    const at = Math.round(s.t0 + s.day / 4);
    await expect(abandonWork(pool, s.owner, s.home, (await s.open()).id, { nowMs: at, timeScale }))
      .rejects.toMatchObject({ code: 'forbidden' });
    await demolishBuilding(pool, victor.playerId, s.home, s.smelter, { nowMs: at, timeScale });
    expect(await s.open()).toBeUndefined();
  });

  it('refuses an order that cannot be given, and anyone but the owner', async () => {
    const s = await foundry(timeScale);
    const thief = await player();
    await expect(s.burn({}, s.t0, thief.playerId)).rejects.toMatchObject({ code: 'forbidden' });
    const depot = await s.building('depot', 1, 0, null);
    await expect(s.burn({ buildingId: depot })).rejects.toMatchObject({ refusal: refusals.notices.burnSmelterAtWork });
    await expect(s.burn({ buildingId: randomUUID() })).rejects.toMatchObject({ refusal: refusals.notices.burnSmelterAtWork });
    await expect(s.burn({ resource: 'fuel_cold' })).rejects.toMatchObject({ refusal: refusals.notices.burnOtherFuel });
    await expect(s.burn({ tonnes: 201 })).rejects.toMatchObject({ code: 'insufficient_resources' });
    await expect(s.burn({ resource: 'gold' })).rejects.toMatchObject({ code: 'insufficient_resources' });
    expect(await s.open()).toBeUndefined();

    const app = await buildServer({ pool, config });
    try {
      const login = async (email: string) => String((await app.inject({ method: 'POST', url: '/auth/login',
        payload: { email, password: PASSWORD } })).headers['set-cookie']).split(';')[0]!;
      const ours = await login(s.email), theirs = await login(thief.email);
      const url = `/planets/${s.home}/burns`;
      const body = { buildingId: s.smelter, resource: 'ore', fuel: 'fuel_cold', tonnes: 40 };
      const post = (payload: object, cookie?: string) =>
        app.inject({ method: 'POST', url, payload, ...(cookie && { headers: { cookie } }) });
      expect((await post(body)).statusCode).toBe(401);
      expect((await post(body, theirs)).statusCode).toBe(403);
      for (const bad of [{ tonnes: 0.5 }, { tonnes: -1 }, { resource: 'nothing' }, { fuel: 'ore' }, { extra: 1 }])
        expect((await post({ ...body, ...bad }, ours)).statusCode).toBe(400);
      expect(await s.open()).toBeUndefined();
      expect((await post(body, ours)).statusCode).toBe(200);
      const work = await s.open();
      // One order a smelter, and nothing but a stop on it.
      await expect(s.burn({}, Date.now())).rejects.toMatchObject({ refusal: refusals.notices.burnSmelterBusy });
      for (const action of ['suspend', 'resume'] as const)
        await expect(commandWork(pool, s.owner, s.home, work.id, { action }))
          .rejects.toMatchObject({ refusal: refusals.notices.burnStopOnly });
      await expect(commandWork(pool, s.owner, s.home, work.id, { action: 'workers', workers: 1 }))
        .rejects.toMatchObject({ code: 'not_available' });
      expect((await app.inject({ method: 'POST', url: `/planets/${s.home}/works/${work.id}/abandon`,
        headers: { cookie: theirs } })).statusCode).toBe(403);
      await expect(pool.query(`INSERT INTO works(body_id,host_id,kind,payload,price,total_ms,as_of,started_at)
        VALUES($1,$2,'burn','{}','{"ore":1}',1,now(),now())`, [s.home, s.smelter])).rejects.toMatchObject({ code: '23505' });
    } finally { await app.close(); }
  });
});

it('returns migration 171 once no burning is open', async () => {
  const s = await foundry(deployed);
  await s.burn({}, Date.now());
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SAVEPOINT open');
    await expect(c.query(await sql('return/171_burn_stock.sql'))).rejects.toThrow(/burning is still open/);
    await c.query('ROLLBACK TO SAVEPOINT open');
    // The worlds of the other cases keep their orders: close them here.
    await c.query("DELETE FROM works WHERE kind='burn' AND closed_at IS NULL");
    await c.query(await sql('return/171_burn_stock.sql'));
    await c.query('SAVEPOINT former');
    await expect(c.query(`INSERT INTO works(body_id,host_id,kind,payload,price,total_ms,as_of,started_at)
      VALUES($1,$2,'burn','{}','{"ore":1}',1,now(),now())`, [s.home, s.smelter])).rejects.toMatchObject({ code: '23514' });
    await c.query('ROLLBACK TO SAVEPOINT former');
    await c.query(await sql('171_burn_stock.sql'));
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
});
