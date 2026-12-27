/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
import { addResidents, emptyResidents, mealDays, residentNeeds, type FoodStock, type Residents } from '@atg/shared';

/** What a landing party takes each day, in tonnes, on a world without air. The
 * food is in real meals. Coolant is water. `mealsIn` is what a store of food
 * holds for this party, in the same real meals. */
export function partyNeeds(groups: readonly Residents[]) {
  const need = residentNeeds(groups.reduce((sum, group) => addResidents(sum, group), emptyResidents()), true, 0);
  return {
    waterT: need.water + need.coolant, foodT: need.food, oxygenT: need.oxygen,
    mealsIn: (foods: FoodStock) => (need.food > 0 ? mealDays(foods, need.meals) * need.food : 0),
  };
}
