/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
import type pg from 'pg';
import { PREFABRICATION, WORK_CREWS } from '@atg/shared';
import { config } from '../config.js';
import { orderTrades } from '../services/mixedColony.js';
import { placeBuilding, setBuildingSettings, unlockNode } from '../services/planets.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { seedIndustry, Settlement } from './proofIndustry.js';

export const WORKS_CAREER = {
  profile: 'flight', days: 4, workers: 6,
  target: { civilian: 85, engineer: 15, medic: 0, official: 0, soldier: 0 },
} as const;

/** A paid class, a study, a depot partly built and an empty neighbouring plot.
 * Every order goes through the same settlement and clocks as the visit. */
export async function seedCrews(pool: pg.Pool) {
  const end = Date.now(), timeScale = config.TIME_SCALE;
  const { profile, days, workers, target } = WORKS_CAREER;
  const host = await seedIndustry(pool, profile, end - Math.round(gameDaysToRealMs(days, timeScale)));
  const { playerId, bodyId } = host;
  await orderTrades(pool, playerId, bodyId, target, host.nowMs);
  const story = new Settlement(pool, host, profile, end, 'crews');
  await story.close(b => b.key === 'farm' || b.key === 'waterworks');
  await host.tick(end - Math.round(gameDaysToRealMs(1 / 24, timeScale)));
  await unlockNode(pool, playerId, bodyId, PREFABRICATION[0], host.nowMs);
  const world = await host.detail();
  for (const b of world.buildings) {
    if (b.workforce && b.key !== 'depot' && b.key !== 'residential')
      await setBuildingSettings(pool, playerId, bodyId, b.id, { workforce: 0 }, host.nowMs);
  }
  const empty = Array.from({ length: world.tiles }, (_, i) => i)
    .filter(tile => !world.buildings.some(b => b.tileIndex === tile));
  if (empty.length < 2) throw Error('Two plots must be free before the visit.');
  const { buildingId } = await placeBuilding(pool, playerId, bodyId, 'depot', empty[0]!, { ...story.opts, workers });
  await host.tick(end);
  const ready = await host.detail();
  const work = ready.buildings.find(b => b.id === buildingId)?.works;
  if (!work || work.state !== 'running' || work.doneMs <= 0 || !work.taken.ore ||
      work.workers !== workers || work.terms?.rank !== 1 || !work.terms.trade ||
      !ready.peoples.trades.active?.engineer || ready.worksStore.freeWorkers < WORK_CREWS[1] ||
      !ready.buildings.some(b => b.key === 'warehouse' && b.level === 1 && b.status === 'active'))
    throw Error('Expected a running depot, trained engineers, free adults and a warehouse to raise.');
  await story.mark('depot under way');
}
