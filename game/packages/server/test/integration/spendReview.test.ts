/** @verifies docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 | docs/DESIGN_GUIDE.md §6 */
/**
 * Direct requests against the real database: a level up opens one work even
 * when asked twice, only the owner reads what a demolition gives back, and the
 * goods announced are the goods credited.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { BUILDINGS, disassemblyRefund, GEAR, resolveCost, type Climate } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config as clock, loadConfig } from '../../src/config.js';
import { demolishBuilding } from '../../src/services/planets.js';
import { disassembleGear } from '../../src/services/gear.js';
import { createTestPool } from './helpers.js';

const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let app: FastifyInstance;
const config = { ...loadConfig(process.env), UNIVERSE_SEED: `spend-${run}`, TIME_SCALE: 1 };
let owner = '', stranger = '', ownerId = '', world = '';
let climate: Climate;

async function register(email: string) {
  const res = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { email, password: 'motdepasse-solide-9', displayName: 'Spender', politics: 'industrialist' } });
  expect(res.statusCode).toBe(201);
  const set = res.headers['set-cookie'];
  return { cookie: (Array.isArray(set) ? set[0] : set)!.split(';')[0]!,
    world: res.json().starterPlanetId as string, player: res.json().playerId as string | undefined };
}

const read = (cookie: string) => app.inject({ method: 'GET', url: '/planets/' + world, headers: { cookie } });

/** A working building put straight in place: the orders under test come after. */
async function building(key: string, level: number, investedPaid: object | null, tile: number | null) {
  const { rows: [row] } = await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce, config, staffed_at)
     VALUES ($1, $2, $3, $4, 'active', 0, $5::jsonb, now()) RETURNING id`,
    [world, key, level, tile, JSON.stringify(investedPaid ? { investedPaid } : {})]);
  return String(row.id);
}

async function stock(nowMs = Date.now()) {
  const { rows } = await pool.query('SELECT resource, amount_t, rate_t_per_day, as_of FROM planet_stock WHERE body_id=$1', [world]);
  return Object.fromEntries(rows.map((r) => [r.resource as string,
    Math.max(0, Number(r.amount_t) + Number(r.rate_t_per_day) * ((nowMs - new Date(r.as_of).getTime()) * clock.TIME_SCALE) / 86_400_000)]));
}

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
  const a = await register(`spend-a-${run}@test.local`);
  const b = await register(`spend-b-${run}@test.local`);
  owner = a.cookie; stranger = b.cookie; world = a.world;
  const { rows: [body] } = await pool.query('SELECT owner_id, climate FROM bodies WHERE id=$1', [world]);
  ownerId = String(body.owner_id); climate = body.climate as Climate;
  for (const resource of ['ore', 'carbon', 'steel_l', 'steel_h']) {
    await pool.query(`INSERT INTO planet_stock (body_id, resource, amount_t, as_of) VALUES ($1,$2,500,now())
      ON CONFLICT (body_id, resource) DO UPDATE SET amount_t=500, as_of=now()`, [world, resource]);
  }
});

afterAll(async () => {
  await app?.close();
  await pool?.end();
});

describe('a level up asked twice', () => {
  it('is accepted once, and one work takes the price', async () => {
    const id = await building('depot', 1, {}, 90);
    const price = resolveCost(BUILDINGS.depot.levelUpCost[0]!, climate) as Record<string, number>;
    const ask = () => app.inject({ method: 'POST', url: `/planets/${world}/buildings/${id}/levelup`,
      headers: { cookie: owner } });
    const answers = await Promise.all([ask(), ask()]);
    expect(answers.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(answers.find((r) => r.statusCode === 409)!.json().error).toBe('not_available');
    const { rows } = await pool.query('SELECT price FROM works WHERE building_id=$1', [id]);
    expect(rows).toHaveLength(1);
    for (const [good, tons] of Object.entries(price)) expect(rows[0].price[good], good).toBe(Math.round(tons * 1e6));
    // Nothing is taken beforehand.
    const { works } = (await read(owner)).json().buildings.find((b: { id: string }) => b.id === id);
    for (const [good, tons] of Object.entries(price)) expect(works.taken[good] ?? 0, good).toBeLessThan(tons / 100);
    // Another player cannot order it at all.
    const other = await app.inject({ method: 'POST', url: `/planets/${world}/buildings/${id}/levelup`,
      headers: { cookie: stranger } });
    expect(other.statusCode).toBe(403);
  });
});

describe('what a demolition gives back', () => {
  it('is read by the owner only, and is what gets credited', async () => {
    const paid = { ore: 40.5, carbon: 7 };
    const id = await building('clinic', 1, paid, 91);
    const refused = await read(stranger);
    expect(refused.statusCode).toBe(403);
    expect(refused.body).not.toContain('demolition');
    expect((await read('')).statusCode).toBe(401);

    const view = await read(owner);
    expect(view.statusCode).toBe(200);
    const announced = view.json().buildings.find((b: { id: string }) => b.id === id).demolition;
    expect(announced).toEqual({ paid, returns: { ore: 20.25, carbon: 3.5 } });

    const nowMs = Date.now();
    const before = await stock(nowMs);
    const done = await demolishBuilding(pool, ownerId, world, id, { nowMs });
    expect(done.refunded).toEqual(announced.returns);
    const after = await stock(nowMs);
    for (const [good, tons] of Object.entries(announced.returns as Record<string, number>)) {
      // The level under way beside it takes its goods by whole grams.
      expect(after[good]! - before[good]!, good).toBeCloseTo(tons, 5);
    }
  });

  it('is nothing for a building nobody paid for', async () => {
    const id = await building('faction_hq', 1, {}, 92);
    const view = await read(owner);
    expect(view.json().buildings.find((b: { id: string }) => b.id === id).demolition)
      .toEqual({ paid: {}, returns: {} });
    expect((await demolishBuilding(pool, ownerId, world, id)).refunded).toEqual({});
  });
});

describe('what recycling an accessory gives back', () => {
  it('is half of its fabrication cost, good by good', async () => {
    await pool.query('INSERT INTO planet_items (body_id, item_key) VALUES ($1, $2)', [world, 'cargo_netting']);
    const nowMs = Date.now();
    const before = await stock(nowMs);
    const { refunded } = await disassembleGear(pool, ownerId, world, 'cargo_netting', { nowMs });
    expect(refunded).toEqual(disassemblyRefund(GEAR.cargo_netting!));
    const after = await stock(nowMs);
    for (const [good, tons] of Object.entries(refunded)) {
      expect(after[good]! - (before[good] ?? 0), good).toBeCloseTo(tons, 5);
    }
  });
});
