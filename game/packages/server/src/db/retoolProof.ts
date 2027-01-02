/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
import type pg from 'pg';
import { config } from '../config.js';
import { placeBuilding } from '../services/planets.js';
import { beginLocalCareer } from './proofIndustry.js';

/** Two staffed mines, built through ordinary orders during the first day.
 * Keep the personal ship in port and leave the free change for the player. */
export async function seedRetool(pool: pg.Pool) {
  const end = Date.now();
  const host = await beginLocalCareer(pool, {
    email: 'forge-crew@atg.local', displayName: 'Quarry', politics: 'industrialist',
  }, end, 1);
  for (const [tile, recipe] of [[3, 'extract:ore'], [4, 'extract:carbon']] as const) {
    await placeBuilding(pool, host.playerId, host.bodyId, 'mine', tile, {
      nowMs: host.nowMs, timeScale: config.TIME_SCALE, recipe,
    });
  }
  await host.tick(end);
  const world = await host.detail();
  const mines = world.buildings.filter(b => b.key === 'mine' && b.status === 'active' && b.workforce > 0);
  if (mines.length !== 2 || world.nextInstantRetoolMs !== end)
    throw new Error('Expected two staffed mines and an unused industrial privilege.');
}
