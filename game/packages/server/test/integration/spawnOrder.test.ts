/** @spec docs/BACKLOG.md#O6-44 | docs/DESIGN_GUIDE.md §2.2 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O6-44 | docs/BACKLOG.md#O6-43 | docs/DESIGN_GUIDE.md §2.2 | docs/DAT.md §14.92 | CLAUDE.md §18 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { activeForeignAssets } from '../../src/gen/spawn.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
afterAll(() => pool.end());

/** One world is drawn by its rank, so the rank must not depend on where the
 * database happens to keep a row. */
it('ranks the foreign worlds by position, then identifier, whatever the storage order', async () => {
  const site = new CombatSite(pool);
  const newcomer = await site.player('Newcomer');
  const host = await site.player('Host');
  const world = async (id: string, x: number, y: number) => {
    await pool.query(
      `INSERT INTO bodies(id,body_type,name,x,y,seed,size,climate,quality,tiles,owner_id)
         VALUES ($1,'planet','Rank',$2,$3,$4,'m','temperate','B',12,$5)`,
      [id, x, y, randomUUID(), host],
    );
    return id;
  };
  const twin = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  await world(twin(9), 700, 100);
  await world(twin(2), 500, 300);
  await world(twin(8), 500, 200);
  await world(twin(1), 500, 300);
  const ranked = async () => {
    const client = await pool.connect();
    try {
      return (await activeForeignAssets(client, newcomer)).map(({ x, y }) => [x, y]);
    } finally {
      client.release();
    }
  };
  const expected = [[500, 200], [500, 300], [500, 300], [700, 100]];
  expect(await ranked()).toEqual(expected);
  // A row written again moves to the end of the table. Its rank stays.
  await pool.query('UPDATE bodies SET name=name WHERE id=$1', [twin(8)]);
  expect(await ranked()).toEqual(expected);
});
