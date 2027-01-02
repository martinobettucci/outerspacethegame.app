/** @spec docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192 | docs/DESIGN_SYSTEM_APP.md §14.194 */
/** @spec docs/BACKLOG.md#O1-112 | docs/DESIGN_SYSTEM_APP.md §14.199 | docs/MANUAL_PLAN.md §10.177 */
/** What the colony hands to the stock inspection: the readings it holds, and the way to a place. */
import { createContext } from 'react';
import type { UsePlace, UsesReading } from './stockUses';

export interface StockUsesSource {
  /** The pod prices and the assembly are read when the inspection opens. */
  reading: Omit<UsesReading, 'pods' | 'assembly'>;
  go: (place: UsePlace) => void;
  /** Read the world again after an order given from the inspection (§14.194). */
  refresh?: () => unknown;
}
export const StockUsesContext = createContext<StockUsesSource | null>(null);
