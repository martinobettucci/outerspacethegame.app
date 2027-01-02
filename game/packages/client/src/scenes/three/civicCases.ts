/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { BUILDING_LEVELS, HABITAT, blueprint, landUpkeep, LAND_RESTART_HOURS } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../api';
import { instant, ticket, yardWorld } from './yardCases';

import { civicKeys, type CivicKey } from './architecture/civicWork';
export { civicKeys };
export const civicCases = civicKeys.flatMap(key => BUILDING_LEVELS.map(level => ({ key, level })));
export const date = (delta: number) => new Date(instant + delta).toISOString();
export function civicPlant(key: CivicKey, level = 3) {
  const b = specimen(key, 'temperate', null, level, 1).building;
  if (key === 'artificial_land') return { ...b, workforce: 0, workforceOptimal: 0, workforceU: null };
  return b;
}

export function assembly(b: PlanetBuilding, fitted = 6): WorkReading {
  const total = HABITAT.price.cores;
  return { ...ticket(b, 'habitat', 'habitat', { parts: { fitted, total, waiting: false } }),
    totalMs: total * 100000, doneMs: (fitted + .5) * 100000, limitMs: (fitted + 1) * 100000 };
}

export function civicWorld(b: PlanetBuilding): PlanetDetail {
  const world = yardWorld(b, b.key === 'artificial_planet_yard' ? [assembly(b)] : []);
  world.civil = { projects: { terraformer: blueprint('terraformer', 0),
    artificial_planet_yard: blueprint('artificial_planet_yard', 0) }, artificial: false,
    completedAt: null, cycle: b.key === 'terraformer' ?
      { buildingId: b.id, startedAt: date(-60000), dueAt: date(60000) } : null };
  if (b.key === 'artificial_planet_yard') world.orbital = {
    hull: { id: 'hull', startedAt: date(-650000), readyAt: date(350000), assembling: true,
      paid: { ...HABITAT.price, cores: 6 }, total: HABITAT.price, revision: 1 },
  } as PlanetDetail['orbital'];
  if (b.key === 'artificial_land') world.land = { buildingId: b.id, limit: 3, plots: b.level, used: 0,
    powered: true, cutAt: null, upkeepCells: landUpkeep(b.level), restartCells: landUpkeep(b.level) * LAND_RESTART_HOURS / 24, outAt: null };
  return world;
}
