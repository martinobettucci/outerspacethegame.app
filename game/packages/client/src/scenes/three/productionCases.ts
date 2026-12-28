/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import type { Object3D } from 'three';
import { partsOf } from './jointSkin';
import { separatorY, separatorZ } from './machinery/sectionBearings';
import { BASIC_RESOURCES, GENERIC_MINE, type FoodId } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';
import type { PlanetBuilding } from '../../api';
import { cropsOf } from './crops';
import { buildStructure } from './colonyModels';
import { equipment } from './worksite/equipment';
import { mechanismFor } from './worksite/site';

export const foods: FoodId[] = ['food_1', 'food_2', 'food_3'];
function arrangements(free: FoodId[], n: number): FoodId[][] {
  if (n === 0) return [[]];
  return free.flatMap(food => arrangements(free.filter(x => x !== food), n - 1).map(next => [food, ...next]));
}

export function productionCases(level: number) {
  function plant(key: 'mine' | 'farm', recipe: string) {
    return specimen(key, 'temperate', recipe, level, 1).building;
  }
  const sites: PlanetBuilding[] = BASIC_RESOURCES.map(resource => plant('mine', 'extract:' + resource));
  if (level === GENERIC_MINE.level) sites.push(plant('mine', GENERIC_MINE.recipe));
  for (let count = 1; count <= level; count++)
    for (const list of arrangements(foods, count)) sites.push({
      ...plant('farm', list[0]!),
      lines: list.map(recipe => ({
        recipe, startedAt: null, readyAt: null, effBatchesPerDay: 1, on: true, limiting: 'ok',
      })),
    });
  return sites;
}

export const titleOf = (b: PlanetBuilding) =>
  [b.level, ...(b.lines?.map(l => l.recipe) ?? [b.recipe])].join('/');
export const placed = (b: PlanetBuilding, climate = 'temperate') =>
  buildStructure(b.key, b.level, climate, b.status, b.recipe, undefined, cropsOf(b));
export async function machine(b: PlanetBuilding, seed = 0, climate = 'temperate') {
  return (await equipment[mechanismFor(b)]())(seed, cropsOf(b), b.level, climate, b.recipe);
}

/** Measure the angle from the rendered vertices of the drum, including
 * both its ports and its teeth. This catches a stopped skin too. */
export function separatorTurn(root: Object3D) {
  let cross = 0, dot = 0;
  for (const part of partsOf(root)) if (part.name === 'head/rotor') {
    const pos = part.geometry.getAttribute('position'), rest = part.rest!;
    for (let i = 0; i < part.count; i++) {
      const y = rest[3 * i + 1]! - separatorY, z = rest[3 * i + 2]! - separatorZ;
      const v = pos.getY(i + part.first) - separatorY, w = pos.getZ(i + part.first) - separatorZ;
      cross += y * w - z * v;
      dot += y * v + z * w;
    }
  }
  if (!(cross || dot)) throw new Error('missing drum');
  return Math.atan2(cross, dot);
}
