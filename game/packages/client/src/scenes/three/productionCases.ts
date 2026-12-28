/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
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
