/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 | docs/DESIGN_SYSTEM_APP.md §14.117 */
import { addResidents, emptyResidents, residentNeeds, type Residents } from '@atg/shared';

/** What a landing party takes each day, in tonnes, on a world without air.
 * Every meal counts as food. Coolant is water. */
export function partyNeeds(groups: readonly Residents[]) {
  const need = residentNeeds(groups.reduce((sum, group) => addResidents(sum, group), emptyResidents()), true, 0);
  return { waterT: need.water + need.coolant, foodT: need.food + need.cultured, oxygenT: need.oxygen };
}
