/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/SCHEMA.md §114 | docs/DAT.md §14.85 */
/** @verifies docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DESIGN_GUIDE.md §9.2 | docs/SCHEMA.md §114 | docs/DAT.md §14.85 */
/** A deep scan is a dated picture. Every rule is proven by a direct request. */
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { estimatePopulation, type PlanetIntel } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { setConversion } from '../../src/services/conversions.js';
import { portBrief } from '../../src/services/diplomacyPorts.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool, readyTestHull } from './helpers.js';

// The keeper of this tag draws two starter planets, as one captain in ninety does.
// Only one of them goes to the meeting point: two there are at the same distance,
// and a pulse then scans either.
const run = 'twin153';
const luckPepper = 'scan-picture-luck-pepper';
const scale = Number(process.env.TIME_SCALE ?? 1);
let pool: pg.Pool;
let app: FastifyInstance;
const players: { cookie: string; id: string }[] = [];
let world = { id: '', x: 0, y: 0 };
let scanner = '';

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool,
    config: { ...loadConfig(process.env), UNIVERSE_SEED: `scan-${run}`, LUCK_PEPPER: luckPepper } });
  for (const name of ['observer', 'keeper', 'stranger']) {
    const email = `${name}-${run}@test.local`;
    const res = await app.inject({
      method: 'POST', url: '/auth/register',
      payload: { email, password: 'motdepasse-solide-9', displayName: name, politics: 'militarist' },
    });
    expect(res.statusCode).toBe(201);
    const set = res.headers['set-cookie'];
    const { rows } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
    players.push({ cookie: (Array.isArray(set) ? set[0] : set)!.split(';')[0]!, id: rows[0].id });
  }
  // One world of the keeper, carried far from every sight of the two others.
  const { rows: owned } = await pool.query(
    `SELECT id FROM bodies WHERE owner_id = $1 AND body_type = 'planet'`, [players[1]!.id],
  );
  expect(owned).toHaveLength(2);
  const { rows: [home] } = await pool.query(
    'UPDATE bodies SET x = 30000, y = 9000 WHERE id = $1 RETURNING id, x, y', [owned[0].id],
  );
  world = { id: home.id, x: Number(home.x), y: Number(home.y) };
  // The later change writes a population no world holds. The daily tick would rightly
  // empty it, and a slow run reaches that tick: a game day lasts 24 s at speed 3600.
  const held = await pool.query(
    `UPDATE events SET due_at = now() + interval '1 day'
     WHERE processed_at IS NULL AND kind = 'pop_daily' AND payload->>'bodyId' = $1`, [world.id],
  );
  expect(held.rowCount).toBe(1);
  await pool.query(
    `INSERT INTO buildings (body_id, key, level, tile_index, status, workforce)
     VALUES ($1, 'warehouse', 1, 0, 'active', 0)`,
    [world.id],
  );
  const { rows: [hull] } = await pool.query(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status, fuel,
        engine_type, accessories, cargo)
     VALUES ($1, 'cargo', 'l', 'Sounder', $2, $3, 'idle', '{"cold":200}', 'cold',
        '["deep_scan_pulse"]', '{}') RETURNING id`,
    [players[0]!.id, world.x + 3, world.y],
  );
  scanner = hull.id;
  await readyTestHull(pool, scanner);
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

const read = (who = 0, bodyId = world.id) => app.inject({
  method: 'GET', url: `/bodies/${bodyId}/intel`, headers: { cookie: players[who]!.cookie },
});
const intel = async (who = 0) => {
  const res = await read(who);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().intel as PlanetIntel;
};

/** Runs one pulse to its term. */
async function pulse() {
  await setConversion(pool, players[0]!.id, scanner,
    { itemKey: 'deep_scan_pulse', runPct: 100 }, { timeScale: scale });
  await pool.query(
    `UPDATE ships SET conversions = jsonb_set(conversions,
       '{deep_scan_pulse,processEndsAtMs}', to_jsonb($2::bigint)) WHERE id = $1`,
    [scanner, Date.now() - 1000],
  );
  await pool.query(
    `UPDATE events SET due_at = now() - interval '1 second'
     WHERE processed_at IS NULL AND kind = 'conversion_edge' AND payload->>'shipId' = $1`,
    [scanner],
  );
  await processDueEvents(pool, baseHandlers(scale));
}

const moveScanner = (x: number) =>
  pool.query('UPDATE ships SET x = $2 WHERE id = $1', [scanner, x]);
/** The keeper changes their world after the pulse. */
const change = () => pool.query(
  `WITH renamed AS (
     UPDATE bodies SET name = 'Changed harbour', population = 987000 WHERE id = $1)
   UPDATE buildings SET level = CASE level WHEN 1 THEN 2 ELSE 1 END WHERE body_id = $1`,
  [world.id],
);

let first: PlanetIntel;

it('keeps what the pulse saw, and dates it beside live sight', async () => {
  expect((await intel()).scan).toBeUndefined();
  const before = Date.now();
  await pulse();
  first = await intel();
  expect(first).toMatchObject({ tier: 3, scan: { from: 2 } });
  expect(Date.parse(first.scan!.takenAt)).toBeGreaterThanOrEqual(before - 1000);
  expect(first.buildings!.length).toBeGreaterThan(0);
  // Never the fourth step.
  expect(first).not.toHaveProperty('quality');
  expect(first).not.toHaveProperty('deposits');
  expect(first).not.toHaveProperty('techDna');
});

it('never shows a later change outside live sight', async () => {
  await change();
  const near = await intel();
  // Live sight reaches the first step: the name is today's.
  expect(near.name).toBe('Changed harbour');
  expect(near.buildings).toEqual(first.buildings);
  expect(near.populationEstimate).toBe(first.populationEstimate);
  expect(near.scan).toEqual(first.scan);
  // Out of every sight, the whole reading is the picture, identity included.
  await moveScanner(world.x + 5000);
  const away = await intel();
  expect(away).toMatchObject({ tier: 3, name: first.name, scan: { takenAt: first.scan!.takenAt, from: 1 } });
  expect(away.buildings).toEqual(first.buildings);
  expect(away.populationEstimate).not.toBe(estimatePopulation(987000));
});

it('answers nobody else, and no visitor without a session', async () => {
  expect((await read(2)).statusCode).toBe(404);
  const anonymous = await app.inject({ method: 'GET', url: `/bodies/${world.id}/intel` });
  expect(anonymous.statusCode).toBe(401);
});

it('gives way to live sight that reaches as far', async () => {
  const { rows: [probe] } = await pool.query(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y, status, fuel, engine_type, cargo)
     VALUES ($1, 'probe', 's', 'Eye', $2, $3, 'hovering', '{"cold":1}', 'cold', '{}') RETURNING id`,
    [players[0]!.id, world.x, world.y],
  );
  const live = await intel();
  await pool.query('DELETE FROM ships WHERE id = $1', [probe.id]);
  expect(live.tier).toBe(4);
  expect(live.scan).toBeUndefined();
  expect(live.populationEstimate).toBe(estimatePopulation(987000));
  expect(live.buildings).not.toEqual(first.buildings);
});

it('tells nothing of the dock from an old scan', async () => {
  await moveScanner(world.x + 3);
  expect((await intel()).tier).toBe(3);
  const brief = await portBrief(pool, players[0]!.id, world.id);
  expect(brief).toMatchObject({ policies: [], free: null });
});

it('replaces the picture and its date at the next pulse', async () => {
  await pulse();
  const second = await intel();
  expect(Date.parse(second.scan!.takenAt)).toBeGreaterThan(Date.parse(first.scan!.takenAt));
  expect(second.populationEstimate).toBe(estimatePopulation(987000));
});

it('keeps the date of an older scan and fills it at the next pulse', async () => {
  await pool.query(
    `UPDATE player_body_intel SET picture = NULL, granted_at = '2026-07-30T12:00:00Z'
     WHERE player_id = $1 AND body_id = $2`,
    [players[0]!.id, world.id],
  );
  const legacy = await intel();
  expect(legacy).toMatchObject({ tier: 1, scan: { takenAt: '2026-07-30T12:00:00.000Z', from: null } });
  expect(legacy).not.toHaveProperty('buildings');
  await moveScanner(world.x + 5000);
  expect((await read()).statusCode).toBe(404);
  await moveScanner(world.x + 3);
  await pulse();
  expect(await intel()).toMatchObject({ tier: 3, scan: { from: 2 } });
});
