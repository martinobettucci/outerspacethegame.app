/** @spec docs/BACKLOG.md#O2-38 | docs/EXCHANGE.md §9 | docs/DESIGN_SYSTEM_APP.md §14.106 */
import type { SupplyKey } from '@atg/shared';

/** The name under which the Exchange lists a reserve of the ship. */
export const reservoirOf = (slot: SupplyKey | 'fuel') => (slot === 'fuel' ? 'tank' : `survival_${slot}`) as
  'tank' | `survival_${SupplyKey}`;
