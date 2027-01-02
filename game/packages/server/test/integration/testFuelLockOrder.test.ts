/** @spec docs/BACKLOG.md#O6-44 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O6-44 | docs/DAT.md §14.92 | CLAUDE.md §18 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { setShipFuelForTest } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('the test fuel route locks the world before the ship, as player orders do', async () => {
  const site = new CombatSite(pool);
  const owner = await site.player();
  const world = await site.planet(owner);
  const ship = await site.ship(owner, 'Tanker', { hover: world });

  // A world recalculation holds the world, then needs its ships.
  const recalculation = await pool.connect();
  let order: Promise<void> | undefined;
  try {
    await recalculation.query('BEGIN');
    await recalculation.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [world]);
    order = setShipFuelForTest(pool, owner, ship, { units: 10 });
    order.catch(() => undefined);
    await expect.poll(async () => (await pool.query(
      `SELECT count(*)::int AS n FROM pg_stat_activity
         WHERE datname=current_database() AND wait_event_type='Lock'`)).rows[0]!.n,
    { timeout: 10_000, interval: 50 }).toBeGreaterThan(0);
    // The waiting order must not hold the ship: that is the deadlock.
    await expect(recalculation.query('SELECT id FROM ships WHERE id=$1 FOR UPDATE NOWAIT', [ship]))
      .resolves.toMatchObject({ rowCount: 1 });
    await recalculation.query('COMMIT');
    await order;
  } finally {
    await recalculation.query('ROLLBACK').catch(() => undefined);
    recalculation.release();
    await order?.catch(() => undefined);
  }
  expect((await pool.query('SELECT fuel FROM ships WHERE id=$1', [ship])).rows[0]!.fuel)
    .toMatchObject({ cold: 10 });
});
