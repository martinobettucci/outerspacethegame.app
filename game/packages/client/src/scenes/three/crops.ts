/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_SYSTEM_APP.md §14.144/14.150 | docs/VARIANTS.md */
/** The foods that a farm shows, at small and at large scale: one by line, and
 * whether that line works now. Both models read this list, so they agree. */
import { isFood, type FoodId } from '@atg/shared';

export interface Crop { food: FoodId; works: boolean }

/** A field without a reading, such as a design of the catalogue. */
export const PLAIN_FIELD: readonly Crop[] = [{ food: 'food_1', works: true }];

/** A line of a farm. A battle does not carry its rate: a line in service then works. */
interface Row { recipe: FoodId; on: boolean; readyAt?: string | null; effBatchesPerDay?: number | null }

export function cropsOf(b: { key: string; recipe: string | null; lines?: readonly Row[] | null }): readonly Crop[] | undefined {
  if (b.key !== 'farm') return undefined;
  if (b.lines?.length)
    return b.lines.map((line) => ({ food: line.recipe, works: line.on && !line.readyAt && (line.effBatchesPerDay === undefined || (line.effBatchesPerDay ?? 0) > 1e-6) }));
  return b.recipe && isFood(b.recipe) ? [{ food: b.recipe, works: true }] : PLAIN_FIELD;
}
/** Changes with the foods and with what works, never with an amount. */
export const cropMark = (crops: readonly Crop[] | undefined) => crops?.map(({ food, works }) => food + (works ? '+' : '-')).join() ?? '';
