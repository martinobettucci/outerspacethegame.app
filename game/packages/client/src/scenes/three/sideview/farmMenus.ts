/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 | docs/DESIGN_SYSTEM_APP.md §14.201 | docs/ANIMATION.md §18 */
import type { FoodId } from '@atg/shared';

/** Time played in each case of the farm. `ROOM_SECONDS=600` plays ten minutes of each, on demand. */
export const LONG = Number(process.env.ROOM_SECONDS ?? 0);
export const all = ['food_1', 'food_2', 'food_3'] as const satisfies readonly FoodId[];
/** One, two and three foods, and each of them at the first place, where the cook tastes it. */
const menus: [number, readonly FoodId[]][] = [
  [1, ['food_1']], [1, ['food_2']], [1, ['food_3']], [2, ['food_1']], [2, ['food_2', 'food_3']], [2, ['food_3', 'food_1']], [3, ['food_2']], [3, ['food_1', 'food_2']], [3, all],
];
export const names = menus.map(([level, foods]) => ({ level, foods, name: foods.join(' and ') }));
