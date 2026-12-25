/** @spec docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §§4, 22 | docs/DAT.md §14.83 */
/** @verifies docs/BACKLOG.md#O1-67 | docs/GAME_BOOK.md §§4, 22 | docs/DAT.md §14.83 */
/** A direct request to the chart: a field outside every sensor is not in the answer. */
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { junkCellOf } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { BASE_SKY_PC, SHIP_SCAN_PC } from '../../src/services/world.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool, app: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function captain(name: string) {
  const reply = await app.inject({
    method: 'POST',
    url: '/auth/register',
    payload: { email: `${name}-${Date.now()}@test.local`, password: 'Debris-sight-67', displayName: name, politics: 'civic' },
  });
  expect(reply.statusCode).toBeLessThan(300);
  const cookie = [reply.headers['set-cookie']].flat()[0]!.split(';')[0]!;
  const sky = async () => {
    const answer = await app.inject({ method: 'GET', url: '/galaxy', headers: { cookie } });
    expect(answer.statusCode).toBe(200);
    return { body: answer.body, data: answer.json() as {
      bodies: { id: string; x: number; y: number; owned: boolean }[];
      junkFields: { id: string; x: number; y: number; amountT: number }[];
    } };
  };
  return { cookie, sky };
}

/** Writes a field the way a lost cargo does. It stands at the centre of its cell. */
async function field(x: number, y: number, tonnes = 40) {
  await combatTransaction(pool, (db) => depositJunkAt(db, x, y, tonnes, Date.now(), null));
  const { rows } = await pool.query('SELECT id,x,y FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', [
    junkCellOf(x), junkCellOf(y),
  ]);
  return { id: rows[0].id as string, x: Number(rows[0].x), y: Number(rows[0].y) };
}

it('names a field in range with its true position, and never one beyond every sensor', async () => {
  const { sky } = await captain('Runa');
  const home = (await sky()).data.bodies.find((b) => b.owned)!;
  const reach = Math.max(BASE_SKY_PC, SHIP_SCAN_PC);
  const side = home.x > 1000 ? -1 : 1;
  const orbit = await field(home.x + 0.6 * side, home.y);
  const edge = await field(home.x + (reach - 1) * side, home.y);
  const beyond = await field(home.x + (reach + 1) * side, home.y);
  const { data, body } = await sky();
  const seen = new Map(data.junkFields.map((f) => [f.id, f]));
  const near = seen.get(orbit.id)!;
  expect(near).toMatchObject({ x: orbit.x, y: orbit.y });
  expect(near.amountT).toBeGreaterThan(0);
  expect(near.amountT).toBeLessThanOrEqual(40);
  expect(seen.has(edge.id)).toBe(true);
  // Neither the list nor any other part of the answer mentions it.
  expect(seen.has(beyond.id)).toBe(false);
  expect(body).not.toContain(beyond.id);
});

it('follows the radar of a ship, for its own captain only', async () => {
  const [a, b] = [await captain('Ysolt'), await captain('Bram')];
  const home = (await a.sky()).data.bodies.find((x) => x.owned)!;
  const { rows } = await pool.query('SELECT owner_id FROM bodies WHERE id=$1', [home.id]);
  const side = home.x > 1000 ? -1 : 1;
  const x = home.x + (BASE_SKY_PC + 3 * SHIP_SCAN_PC) * side,
    y = home.y;
  const { id } = await field(x + (SHIP_SCAN_PC - 1) * side, y);
  const seen = async (who: typeof a) => (await who.sky()).data.junkFields.some((f) => f.id === id);
  expect(await seen(a)).toBe(false);
  const ship = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status) VALUES($1,'cargo','s','Lookout',$2,$3,'idle') RETURNING id`,
    [rows[0].owner_id, x, y],
  );
  expect(await seen(a)).toBe(true);
  expect(await seen(b)).toBe(false);
  await pool.query('UPDATE ships SET x=$2 WHERE id=$1', [ship.rows[0].id, x - 2 * SHIP_SCAN_PC * side]);
  expect(await seen(a)).toBe(false);
});

it('refuses the chart, and any debris on it, without a session', async () => {
  const answer = await app.inject({ method: 'GET', url: '/galaxy' });
  expect(answer.statusCode).toBe(401);
  expect(answer.body).not.toContain('junkFields');
});
