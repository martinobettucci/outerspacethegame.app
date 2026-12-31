/** @verifies docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DAT.md §14.198 */
/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 | docs/DAT.md §14.198 */
import type pg from 'pg';
import { headcount, RESCUE } from '@atg/shared';
import { config } from '../config.js';
import { proposedRates } from '../services/fuelRates.js';
import { setBuildingSettings } from '../services/planets.js';
import { rescueBill } from '../services/rescuePrice.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { beginLocalCareer, careers, crewService, Settlement } from './proofIndustry.js';

/** The same ordinary starting draw as the commerce career. The farm
 * keeps its water order, but the captain never builds the waterworks.
 * Only the colony clock can put the call on the census. */
export async function seedRescue(pool: pg.Pool) {
  const end = Date.now(), days = 80;
  const host = await beginLocalCareer(pool, careers.commerce, end, days);
  const work = new Settlement(pool, host, 'commerce', end, 'rescue');
  await work.build(['mine', 1, 'extract:ore'], ['mine', 1, 'extract:carbon'],
    ['mine', 1, 'extract:silicon'], ['depot']);
  await work.produce({ ore: 320, silicon: 65, carbon: 85 });
  await work.build(['farm', 1, 'food_3']);
  await crewService(pool, host, 'farm');
  const first = await work.world;
  const farm = first.buildings.find(b => b.key === 'farm')!;
  if (first.rescue || !((first.stock.water?.amount ?? 0) > 0) || !headcount(first.peoples.counts.forged))
    throw Error('A rescue career must start with water and all three peoples.');
  await setBuildingSettings(pool, host.playerId, host.bodyId, farm.id, { runPct: 100 }, host.nowMs);
  await work.mark('farm without waterworks');
  const day = gameDaysToRealMs(1, config.TIME_SCALE);
  while (work.age < days - 10 && !(await work.world).rescue?.lost) await work.pass(day);
  if (!(await work.world).rescue?.lost) throw Error('The water clock did not end.');
  await setBuildingSettings(pool, host.playerId, host.bodyId, farm.id, { runPct: 0 }, host.nowMs);
  await work.mark('last death');
  host.arrived?.();
  await host.tick(end);

  const world = await work.world;
  const { human, vess, forged } = world.peoples.counts;
  const { count } = rescueBill(await proposedRates(pool), [{ key: 'ore', tons: world.stock.ore?.amount ?? 0 }]);
  if (!world.rescue?.lost || world.rescue.blocked || world.rescue.nextAt || world.stock.water?.amount ||
      headcount(human) || headcount(vess) || !headcount(forged) || count !== RESCUE.max)
    throw Error('Expected the Forged, dry stores and enough mined ore for a full rescue.');
  await work.mark('ready to call');
}
