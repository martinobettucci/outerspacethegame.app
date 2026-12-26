/** @spec docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.82 */
/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §§4, 10, 20 | docs/DAT.md §14.82 */
/**
 * The derelict dome is drawn from the existing survey. Direct requests show
 * that a captain without a strategic reading learns nothing about the ruins,
 * and that the surface itself stays closed to everyone but its owner.
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { createTestPool } from './helpers.js';

const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let app: FastifyInstance;
let watcher: Captain;
let leaver: Captain;
interface Captain {
  cookie: string;
  world: string;
}

async function register(name: string): Promise<Captain> {
  const res = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: {
      email: `ruins-${name}-${run}@test.local`,
      password: 'motdepasse-solide-9',
      displayName: name,
      politics: 'industrialist',
    },
  });
  expect(res.statusCode).toBe(201);
  const set = res.headers['set-cookie'];
  return {
    cookie: (Array.isArray(set) ? set[0] : set)!.split(';')[0]!,
    world: res.json().starterPlanetId,
  };
}
const ask = (who: Captain | null, url: string) =>
  app.inject({ method: 'GET', url, headers: who ? { cookie: who.cookie } : {} });
const survey = (who: Captain | null, id: string) => ask(who, `/bodies/${id}/intel`);

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: 'ruins-' + run } });
  watcher = await register('Watcher');
  // The second captain always starts within reach of a level 1 telescope.
  leaver = await register('Leaver');
  // The world its people left: buildings and a record of departures, no owner.
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce) VALUES ($1, 'mine', 2, 0, 'active', 0)`,
    [leaver.world],
  );
  await pool.query(`UPDATE bodies SET owner_id = NULL, is_starter = false, demo_counters = $2 WHERE id = $1`, [
    leaver.world,
    JSON.stringify({
      deaths: { children: 0, actives: 0, seniors: 0 },
      exodus: { children: 90, actives: 180, seniors: 40 },
    }),
  ]);
}, 60_000);
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

it('tells nobody about ruins below the strategic reading', async () => {
  expect((await survey(null, leaver.world)).statusCode).toBe(401);
  expect((await survey(watcher, leaver.world)).statusCode).toBe(404);
  const { rows } = await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
     VALUES ($1, 'telescope', 1, 0, 'active', 0) RETURNING id`,
    [watcher.world],
  );
  for (const level of [1, 2]) {
    await pool.query('UPDATE buildings SET level = $2 WHERE id = $1', [rows[0].id, level]);
    const res = await survey(watcher, leaver.world);
    expect(res.statusCode).toBe(200);
    expect(res.json().intel.tier).toBe(level);
    expect(res.body).not.toMatch(/"buildings"|demographicHistory|exodus|ruin|dome|abandon/i);
  }
  const chart = await ask(watcher, '/galaxy');
  expect(chart.statusCode).toBe(200);
  expect(chart.body).not.toMatch(/demographicHistory|exodus|ruin|dome|abandon/i);
});

it('lists the buildings and the departures to a strategic reading, and no private figure', async () => {
  await pool.query(`UPDATE buildings SET level = 3 WHERE body_id = $1 AND key = 'telescope'`, [watcher.world]);
  const res = await survey(watcher, leaver.world);
  expect(res.statusCode).toBe(200);
  const { intel } = res.json();
  expect(intel.ownerId).toBeNull();
  expect(intel.buildings).toEqual([{ key: 'mine', level: 2, status: 'active' }]);
  expect(intel.demographicHistory.exodus).toEqual({ children: 90, actives: 180, seniors: 40 });
  expect(res.body).not.toMatch(/"stock"|"warehouse"|tileIndex|governance/);
});

it('keeps the surface closed to a captain who does not own the world, its former owner included', async () => {
  for (const who of [watcher, leaver]) expect((await ask(who, `/planets/${leaver.world}`)).statusCode).toBe(403);
  expect((await ask(leaver, `/planets/${watcher.world}`)).statusCode).toBe(403);
  expect((await ask(null, `/planets/${watcher.world}`)).statusCode).toBe(401);
});
