/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** The foods that a farm shows, at small and at large scale: one by line, and
 * whether that line works now. Both models read this list, so they agree. */
import { isFood, type FoodId } from '@atg/shared';

export interface Crop { food: FoodId; works: boolean }

/** A field without a reading, such as a design of the catalogue. */
export const PLAIN_FIELD: readonly Crop[] = [{ food: 'food_1', works: true }];

/** A line of a farm. A battle does not carry its rate: a line in service then works. */
export interface Row { recipe: FoodId; on: boolean; readyAt?: string | null; effBatchesPerDay?: number | null }

// A study may know only which lines run, so it divides the load
// equally. A null rate is a measured absence of production.
export function delivered(line: Row) {
  if (!line.on || line.readyAt) return 0;
  const rate = line.effBatchesPerDay;
  if (rate === undefined) return 1;
  return rate && rate > 1e-6 && Number.isFinite(rate) ? rate : 0;
}

export function cropsOf(b: { key: string; recipe: string | null; lines?: readonly Row[] | null }): readonly Crop[] | undefined {
  if (b.key !== 'farm') return undefined;
  if (b.lines?.length)
    return b.lines.map((line) => ({ food: line.recipe, works: delivered(line) > 0 }));
  return b.recipe && isFood(b.recipe) ? [{ food: b.recipe, works: true }] : PLAIN_FIELD;
}
/** Load changes update the same bearings. A different crop needs a new tool. */
export const cropPlan = (crops: readonly Crop[] | undefined) => crops?.map(c => c.food).join() ?? '';
/** Changes with the foods and with what works, never with an amount. */
export const cropMark = (crops: readonly Crop[] | undefined) => crops?.map(({ food, works }) => food + (works ? '+' : '-')).join() ?? '';
