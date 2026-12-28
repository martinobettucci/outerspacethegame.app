/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.166 | docs/MANUAL_PLAN.md §10.144 */
import type pg from 'pg';
import { config } from '../config.js';
import { buildShip } from '../services/ships.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { crewService, seedIndustry } from './proofIndustry.js';

/** The flight captain has made only light steel. A small cargo hull has
 * used some of it. The player can still order heavy armour at the same yard.
 * Registration, production and elapsed time go through the ordinary commands. */
export async function seedOtherWorks(pool: pg.Pool) {
  const end = Date.now(), timeScale = config.TIME_SCALE;
  const host = await seedIndustry(pool, 'flight', end - Math.round(gameDaysToRealMs(2 / 24, timeScale)));
  await crewService(pool, host, 'shipyard');
  await buildShip(pool, host.playerId, host.bodyId, { name: 'Alcyon', category: 'cargo', size: 's' },
    { nowMs: host.nowMs, timeScale });
  await host.tick(end);
  const world = await host.detail();
  const hull = world.orders.find(w => w.kind === 'ship' && w.subject?.name === 'Alcyon');
  if (!hull || hull.state !== 'running' || !hull.taken.steel_l || !hull.returns.steel_l ||
      hull.taken.steel_l >= hull.price.steel_l! || (world.stock.steel_h?.amount ?? 0) > 0)
    throw Error('Expected a partly paid cargo hull and no heavy steel.');
}
