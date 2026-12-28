/** @spec docs/BACKLOG.md#O5-38 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 | docs/MANUAL_PLAN.md §10.152 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/DAT.md §14.145 */
/** @verifies docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** The owner reads the inputs of the rule; after Apply, the server serves the
 * figure that the forecast announced. Nobody else reads them. */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { draftShift, settleShift, type ShiftInput } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { createTestPool } from './helpers.js';

const run = randomUUID().slice(0, 8);
const config = { ...loadConfig(process.env), UNIVERSE_SEED: `forecast-${run}`, TIME_SCALE: 1 };
let pool: pg.Pool;
let app: FastifyInstance;
const owner = { cookie: '', world: '' };
const other = { cookie: '', world: '' };
const ids: Record<'mine' | 'smelter', string> = { mine: '', smelter: '' };

async function register(into: typeof owner, name: string) {
  const res = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    email: `${name}-${run}@test.local`, password: 'Forecast-bridge-47', displayName: name, politics: 'industrialist' } });
  expect(res.statusCode).toBe(201);
  const cookie = res.headers['set-cookie'];
  into.cookie = (Array.isArray(cookie) ? cookie[0] : cookie)!.split(';')[0]!;
  into.world = res.json().starterPlanetId;
}
const read = (cookie: string) => app.inject({ method: 'GET', url: `/planets/${owner.world}`, headers: { cookie } });
const view = async () => (await read(owner.cookie)).json();
const apply = async (id: string, order: { workforce?: number; runPct?: number }) => {
  const res = await app.inject({ method: 'PATCH', url: `/planets/${owner.world}/buildings/${id}`,
    headers: { cookie: owner.cookie }, payload: order });
  expect(res.statusCode).toBe(200);
};

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
  await register(owner, 'forecaster');
  await register(other, 'onlooker');
  await pool.query('DELETE FROM buildings WHERE body_id=$1', [owner.world]);
  for (const resource of ['ore', 'carbon']) {
    await pool.query(
      `INSERT INTO planet_stock (body_id,resource,amount_t,rate_t_per_day,as_of) VALUES ($1,$2,500,0,now())
       ON CONFLICT (body_id,resource) DO UPDATE SET amount_t=500, rate_t_per_day=0, as_of=now()`, [owner.world, resource]);
  }
  await pool.query(
    `INSERT INTO deposits (body_id,resource,initial_t,amount_t,rate_t_per_day,as_of) VALUES ($1,'ore',90000,90000,0,now())
     ON CONFLICT (body_id,resource) DO UPDATE SET initial_t=90000, amount_t=90000, as_of=now()`, [owner.world]);
  for (const [tile, [key, recipe]] of ([['mine', 'extract:ore'], ['smelter', 'steel_l']] as const).entries()) {
    const { rows } = await pool.query(
      `INSERT INTO buildings (body_id,key,level,tile_index,status,workforce,run_pct,recipe,staffed_at)
       VALUES ($1,$2,1,$3,'active',20,100,$4,now() - interval '400 days') RETURNING id`,
      [owner.world, key, tile, recipe]);
    ids[key] = rows[0].id;
  }
  await apply(ids.mine, { runPct: 95 });
});
afterAll(async () => { await app.close(); await pool.end(); });

describe('The forecast of a team (§14.140)', () => {
  it.each([
    ['mine', { workforce: 60, runPct: 100 }],
    ['smelter', { workforce: 45, runPct: 80 }],
    ['smelter', { workforce: 45, runPct: 0 }],
    ['mine', { workforce: 0, runPct: 100 }],
  ] as const)('announces what Apply serves (%s %o)', async (key, order) => {
    const before = await view();
    const draft = { buildingId: ids[key], ...order };
    const announced = settleShift(draftShift(before.shift as ShiftInput, draft, before.idle[0])).rates;
    const line = announced.industries.find((i) => i.buildingId === ids[key])!;
    await apply(ids[key], order);
    const after = await view();
    const served = after.buildings.find((b: { id: string }) => b.id === ids[key]);
    expect(served.effBatchesPerDay).toBeCloseTo(line.effBatchesPerDay, 1);
    expect(served.limiting).toBe(line.limiting);
    if (order.workforce === 0) {
      expect(served).toMatchObject({ limiting: 'no_team', workforceU: 0, effBatchesPerDay: 0 });
      const holdings = async (cookie: string) =>
        (await app.inject({ method: 'GET', url: '/me', headers: { cookie } })).json().planets;
      expect(await holdings(owner.cookie)).toContainEqual(expect.objectContaining({
        id: owner.world, uncrewedIndustries: ['mine'],
      }));
      expect(await holdings(other.cookie)).not.toContainEqual(expect.objectContaining({ id: owner.world }));
    }
    const now = settleShift(after.shift as ShiftInput).rates;
    for (const [resource, rate] of Object.entries(announced.stockRates)) {
      expect(now.stockRates[resource as keyof typeof now.stockRates]).toBeCloseTo(rate!, 6);
    }
  });

  it('serves the same figures as the rule it hands over', async () => {
    const seen = await view();
    for (const line of settleShift(seen.shift as ShiftInput).rates.industries) {
      const served = seen.buildings.find((b: { id: string }) => b.id === line.buildingId);
      expect(served.effBatchesPerDay).toBe(Math.round(line.effBatchesPerDay * 100) / 100);
    }
  });

  it('serves an industry under works at the level it is raised to', async () => {
    await pool.query(
      `UPDATE buildings SET status='constructing', completes_at=now()+interval '1 day',
         config=coalesce(config,'{}'::jsonb)||'{"upgradeTo":2}' WHERE id=$1`, [ids.smelter]);
    const seen = await view();
    expect(seen.shift.posts.map((p: { buildingId: string }) => p.buildingId)).not.toContain(ids.smelter);
    expect(seen.idle).toEqual([expect.objectContaining({ buildingId: ids.smelter, level: 2, recipe: 'steel_l' })]);
  });

  it('refuses another Sovereign and a visitor who is not signed in', async () => {
    const refused = await read(other.cookie);
    expect(refused.statusCode).toBe(403);
    expect(refused.body).not.toContain('"shift"');
    expect((await read('')).statusCode).toBe(401);
  });
});
