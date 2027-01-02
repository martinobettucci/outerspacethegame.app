/** @spec docs/BACKLOG.md#O1-65 | docs/COMBAT.md §15 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O1-65 | docs/COMBAT.md §15 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 | CLAUDE.md §10, §18 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { chartDesk } from '../../src/services/diplomacyCharts.js';
import { bodyIntel, visibleBodies } from '../../src/services/world.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function convoy() {
  const s = new CombatSite(pool), owner = await s.player(), other = await s.player('Settler');
  const carrier = await s.ship(owner, 'Carrier', { category: 'combat', size: 'l', status: 'idle' });
  const dock = (id: string) => pool.query(
    "UPDATE ships SET status='docked',follow_ship_id=$2 WHERE id=$1", [id, carrier]);
  const launch = (id: string) => pool.query(
    "UPDATE ships SET status='idle',follow_ship_id=NULL WHERE id=$1", [id]);
  const sees = async (world: string) => (await visibleBodies(pool, owner)).some((b) => b.id === world);
  return { s, owner, other, dock, launch, sees };
}

it('a ship docked aboard a carrier brings no sight of a distant world', async () => {
  const { s, owner, other, dock, launch, sees } = await convoy();
  const world = await s.planet(other, { dx: 50 });
  const scout = await s.ship(owner, 'Mirror freighter', { category: 'cargo', size: 's' });
  await pool.query(`UPDATE ships SET accessories='["signal_mirror"]' WHERE id=$1`, [scout]);

  await dock(scout);
  expect(await sees(world)).toBe(false);
  await expect(bodyIntel(pool, owner, world, s.now)).rejects.toMatchObject({ code: 'not_found' });

  await launch(scout);
  expect(await sees(world)).toBe(true);
  await expect(bodyIntel(pool, owner, world, s.now)).resolves.toMatchObject({ tier: 1 });
});

it('a probe docked aboard a carrier gives no deep sight and no report subject', async () => {
  const { s, owner, other, dock, launch } = await convoy();
  // Inside the carrier's own 20 pc, inside the probe's 60 pc.
  const world = await s.planet(other, { dx: 10 });
  const probe = await s.ship(owner, 'Scout', { category: 'probe' });
  const tier = async () => (await bodyIntel(pool, owner, world, s.now)).tier;
  const subjects = async () => (await chartDesk(pool, owner)).candidates.map((b) => b.id);

  await dock(probe);
  expect(await tier()).toBe(1);
  expect(await subjects()).not.toContain(world);

  await launch(probe);
  expect(await tier()).toBeGreaterThan(1);
  expect(await subjects()).toContain(world);
});
