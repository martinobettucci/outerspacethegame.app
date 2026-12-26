/** @verifies docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { planetDetail } from '../../src/services/planets.js';
import { registerPlayer } from '../../src/services/players.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { transferSettlers } from '../../src/services/colonization.js';
import { thinShifts } from '../../src/sim/shifts.js';
import { createTestPool, LUCK_PEPPER } from './helpers.js';

/** One game day in real milliseconds, whatever the clock of the run. */
const DAY = 86_400_000 / config.TIME_SCALE;
let pool: pg.Pool;
let owner = '';
let world = '';
let born = 0;

const crews = async () =>
  (
    await pool.query<{ workforce: number }>(
      'SELECT workforce FROM buildings WHERE body_id=$1 AND tile_index IS NOT NULL ORDER BY tile_index',
      [world],
    )
  ).rows.map((row) => row.workforce);
async function staff(numbers: number[]) {
  await pool.query('UPDATE bodies SET workforce_remainder=0 WHERE id=$1', [world]);
  await pool.query('DELETE FROM buildings WHERE body_id=$1', [world]);
  for (const [tile, n] of numbers.entries())
    await pool.query(
      `INSERT INTO buildings (body_id,key,level,tile_index,status,workforce) VALUES ($1,'depot',1,$2,'active',$3)`,
      [world, tile, n],
    );
}
async function thin(before: number, after: number) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    try {
      await thinShifts(client, world, before, after);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    }
  } finally {
    client.release();
  }
  return crews();
}

beforeAll(async () => {
  pool = await createTestPool();
  const run = randomUUID().slice(0, 8);
  born = Date.now() - 20 * DAY;
  const player = await registerPlayer(
    pool,
    {
      email: `shifts-${run}@test.local`,
      password: 'Watch-bridge-47',
      displayName: 'Lior',
      politics: 'industrialist',
      universeSeed: `shifts-${run}`, luckPepper: LUCK_PEPPER,
    },
    born,
  );
  owner = player.playerId;
  world = player.spawn.starterPlanetId;
});
afterAll(() => pool.end());

describe('shifts after a loss of adults', () => {
  it('takes one worker from the planet, not one from every building', async () => {
    await staff([35, 7, 7, 3, 1]);
    expect(await thin(200, 199)).toEqual([34, 7, 7, 3, 1]);
  });

  it('keeps the proportion of a large loss and empties an extinct world', async () => {
    await staff([40, 20, 10]);
    expect(await thin(200, 100)).toEqual([20, 10, 5]);
    expect(await thin(100, 100)).toEqual([20, 10, 5]);
    expect(await thin(100, 0)).toEqual([0, 0, 0]);
  });

  it('keeps the unpaid fraction over separate committed counts and clears it on a complete departure', async () => {
    await staff([35, 7, 7, 3, 1]);
    const credit = async () =>
      Number(
        (await pool.query('SELECT workforce_remainder FROM bodies WHERE id=$1', [world])).rows[0]
          .workforce_remainder,
      );
    await thin(200, 199);
    expect(await credit()).toBe(735000000);
    await thin(199, 198);
    expect(await credit()).toBe(470000000);
    expect(await crews()).toEqual([34, 7, 7, 3, 1]);
    await thin(198, 0);
    expect(await crews()).toEqual([0, 0, 0, 0, 0]);
    expect(await credit()).toBe(0);
  });

  it('loses just one paid worker after separate manifests and never recruits from the return trip', async () => {
    await staff([35, 7, 7, 3, 1]);
    await pool.query("UPDATE buildings SET key='spaceport' WHERE body_id=$1 AND tile_index=0", [world]);
    const ship = (
      await pool.query<{ id: string }>(
        `INSERT INTO ships (owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,fuel,cargo)
      SELECT $1,'civil','m','Lightwell',x,y,'docked',id,'{"cold":100}','{}' FROM bodies WHERE id=$2 RETURNING id`,
        [owner, world],
      )
    ).rows[0]!.id;
    const manifest = (direction: 'embark' | 'disembark', actives: number) =>
      transferSettlers(
        pool,
        owner,
        ship,
        { direction, children: 0, actives, seniors: 0 },
        { nowMs: born },
      );
    expect((await manifest('embark', 1)).settlers).toBe(1);
    expect((await manifest('embark', 1)).settlers).toBe(2);
    expect(await crews()).toEqual([34, 7, 7, 3, 1]);
    expect((await manifest('disembark', 2)).settlers).toBe(0);
    expect(await crews()).toEqual([34, 7, 7, 3, 1]);
  });

  it('survives seven ordinary counts with small crews in place and no overbooking', async () => {
    const start = [30, 30, 28, 7, 7, 3];
    await staff(start);
    for (let day = 1; day <= 7; day++) {
      await processDueEvents(pool, baseHandlers(), { nowMs: born + day * DAY + 1 });
      const adults = (await planetDetail(pool, owner, world, born + day * DAY + 1)).pyramid.actives;
      expect((await crews()).reduce((a, b) => a + b)).toBeLessThanOrEqual(adults);
    }
    const kept = await crews();
    expect(kept.slice(3)).toEqual([7, 7, 3]);
    expect(kept.reduce((a, b) => a + b)).toBeGreaterThanOrEqual(105 - 8);
  });
});
