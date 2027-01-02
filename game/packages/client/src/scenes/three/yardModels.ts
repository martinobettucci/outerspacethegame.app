/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import type { PlanetBuilding } from '../../api';
import { yardOrders } from './architecture/yardOrders';
import { buildStructure } from './colonyModels';
import { equipment } from './worksite/equipment';
import { mechanismFor } from './worksite/site';
import { yardWorld } from './yardCases';

export function plotOf(b: PlanetBuilding, world = yardWorld(b), climate = 'temperate') {
  return buildStructure(b.key, b.level, climate, b.status, b.recipe, undefined, undefined, yardOrders(b, world).fit);
}

export async function sectionOf(b: PlanetBuilding, world = yardWorld(b), climate = 'temperate') {
  const make = await equipment[mechanismFor(b)]();
  return make(15, undefined, b.level, climate, b.recipe, yardOrders(b, world).fit);
}
