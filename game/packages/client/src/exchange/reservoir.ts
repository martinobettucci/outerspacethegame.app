/** @spec docs/BACKLOG.md#O5-27 | docs/BACKLOG.md#O2-38 | docs/EXCHANGE.md §9 | docs/DESIGN_SYSTEM_APP.md §14.106 */
import { isFood, type NeedKey, type SupplyKey } from '@atg/shared';

/** The name under which the Exchange lists a reserve of the ship. The three
 * foods are one reserve. */
export const reservoirOf = (slot: SupplyKey | 'fuel') => (slot === 'fuel' ? 'tank' : isFood(slot) ? 'survival_food' : `survival_${slot}`) as
  'tank' | `survival_${NeedKey}`;
