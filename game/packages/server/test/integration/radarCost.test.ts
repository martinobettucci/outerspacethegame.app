/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import { readFile } from 'node:fs/promises';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { chartInstant, lockTimeline } from '../../src/sim/events.js';
import { advanceRadar } from '../../src/sim/radarSchedule.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(() => pool.end());

async function fixture(c: pg.PoolClient, owner: string, visitor: string, start: number, lanes: number, ships: number) {
  await chartInstant(c, start);
  // A grid of disjoint lanes. Every ship in a lane crosses exactly one world.
  await c.query(`INSERT INTO bodies(body_type,name,x,y,seed,owner_id,size,climate,quality,tiles,population)
    SELECT 'planet','Watch '||n,1000+(n%30)*2200,1000+(n/30)*2200,gen_random_uuid()::text,
      $1,'m','temperate','B',12,5000 FROM generate_series(0,$2::int-1) n`, [owner, lanes]);
  await c.query(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,origin_x,origin_y,
      dest_x,dest_y,departed_at,arrives_at)
    SELECT $1,'cargo','s','Ship '||i,x-100,y,'transit',x-100,y,x+100,y,$3,$4
    FROM (SELECT 1000+(n%30)*2200 AS x,1000+(n/30)*2200 AS y,i
      FROM generate_series(0,$2::int-1) i CROSS JOIN LATERAL (SELECT i%$5::int AS n) lane) routes`,
    [visitor, ships, new Date(start), new Date(start + 1000), lanes]);
}

it('measures a complete 3000/300 drain, with a constant quiet wake and no committed fixtures', async () => {
  const s = new CombatSite(pool), a = await s.player(), b = await s.player();
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await lockTimeline(c);
    await fixture(c, a, b, s.now, 300, 3000);
    await c.query('ANALYZE radar_tracks');
    let queries = 0;
    const counted = { query: (sql: string, values?: unknown[]) => {
      queries++;
      return c.query(sql, values);
    } } as pg.PoolClient;
    const start = performance.now();
    const count = await advanceRadar(counted, s.now + 1001);
    const elapsed = performance.now() - start;
    console.info(`Radar 3000/300 ×${config.TIME_SCALE}: ${queries} queries, ${elapsed.toFixed(1)} ms including SQL`);
    expect(count).toBe(3000);
    expect(queries).toBeLessThan(80);
    expect(elapsed).toBeLessThan(15_000);
    expect((await c.query('SELECT FROM combat_reports WHERE player_id=$1 AND radar IS NOT NULL', [a])).rowCount).toBe(3000);
    queries = 0;
    expect(await advanceRadar(counted, s.now + 1002)).toBe(0);
    expect(queries).toBeLessThanOrEqual(2);
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
}, 60_000);

it('reverses and installs 158 over occupied circles without announcing occupants or replaying the past', async () => {
  const s = new CombatSite(pool), a = await s.player(), b = await s.player();
  const read = (dir: string) => readFile(new URL('../../migrations/' + dir + '158_radar_watch.sql', import.meta.url), 'utf8');
  // The outer rollback covers both scripts and keeps the fixture schema intact.
  const down = (await read('return/')).replace(/^BEGIN;$/m, '').replace(/^COMMIT;$/m, '');
  const up = await read('');
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await lockTimeline(c);
    await c.query(down);
    await fixture(c, a, b, s.now, 1, 2);
    await chartInstant(c, s.now + 500);
    await c.query(up);
    expect((await c.query('SELECT FROM bodies WHERE owner_id=$1 AND radar_warn', [a])).rowCount).toBe(1);
    expect((await c.query('SELECT FROM ships WHERE owner_id=$1 AND NOT radar_warn', [b])).rowCount).toBe(2);
    expect(await advanceRadar(c, s.now + 1000)).toBe(0);
    expect((await c.query('SELECT FROM combat_reports WHERE player_id=$1', [a])).rowCount).toBe(0);
    await c.query(down);
  } finally {
    await c.query('ROLLBACK');
    c.release();
  }
});
