/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { BUILDINGS, recipesForBuilding } from '@atg/shared';
import { specimen } from '../../../studies/yard/specimen';

export const tradeKeys = ['lab', 'research_center', 'clinic', 'market', 'commerce_district'] as const;
export type TradeKey = typeof tradeKeys[number];
export const medicines = recipesForBuilding('lab').map(r => r.id);
export const tradeCases = tradeKeys.flatMap(key =>
  (key === 'lab' ? medicines : [null]).flatMap(recipe => [1, 2, 3].map(level => ({ key, recipe, level }))));

export function tradePlant(key: TradeKey, recipe: string | null, level: number) {
  const b = specimen(key, 'temperate', recipe, level, 1).building;
  return { ...b, effBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel?.[level - 1] ?? null };
}
