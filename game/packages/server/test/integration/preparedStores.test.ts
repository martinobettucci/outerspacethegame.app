/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @verifies docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 | docs/DESIGN_GUIDE.md §§4.2, 12 */
/** What a preparation prints of its worlds, read from the real stores. */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { preparedStores } from '../../src/db/careerStores.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('reads the stores of each owned world at the instant asked, and no wild one', async () => {
  const s = new CombatSite(pool), owner = await s.player();
  const home = await s.planet(owner), outpost = await s.planet(owner, { dx: 40 });
  const wild = await s.planet(owner, { dx: 80 });
  await pool.query("UPDATE bodies SET name='Larder' WHERE id=$1", [home]);
  await pool.query("UPDATE bodies SET name='Outpost' WHERE id=$1", [outpost]);
  await pool.query("UPDATE bodies SET name='Wildland',owner_id=NULL WHERE id=$1", [wild]);
  await s.stock(home, 'food_3', 60);
  await s.stock(home, 'water', 40);
  await s.stock(home, 'oxygen', 12);
  await s.stock(home, 'ore', 500);
  await s.stock(outpost, 'water', 5);
  await s.stock(wild, 'water', 90);
  // The water of the home falls by one tonne a day.
  await pool.query("UPDATE planet_stock SET rate_t_per_day=-1 WHERE body_id=$1 AND resource='water'", [home]);

  const read = await preparedStores(pool, s.now + gameDaysToRealMs(10, config.TIME_SCALE));

  expect(read.map((world) => world.world)).toEqual(['Larder', 'Outpost']);
  expect(read[0]).toMatchObject({ meals: 30, oxygen: 12, founding: 'held' });
  expect(read[0]!.water).toBeCloseTo(30, 1);
  expect(read[1]).toMatchObject({ meals: 0, water: 5, oxygen: 0, founding: 'short' });
});
