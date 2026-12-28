/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O2-37 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import type { ResourceBundle } from './resources.js';

export interface MachiningOrder {
  id: string;
  kind: 'ship' | 'item' | 'unit';
  /** Charged worksite, producing yard or bench and allocated production line. */
  targetId: string | null;
  hostId: string | null;
  factoryId: string | null;
  name: string;
  category?: string;
  size?: string;
  /** Ground vehicle only. */
  level?: number;
  /** The existing ticket uses one step per real millisecond of work. */
  stepsDone: number;
  stepsTotal: number;
  position: number | null;
  nextCost: ResourceBundle;
  status: 'queued' | 'running' | 'starved' | 'no_line' | 'suspended';
}

/** A paid delivery has its deadline. New orders carry live progress in milliseconds. */
export type ProductionTicket = {
  id: string;
  waitingForStorage?: boolean;
  /** A finished hull stays in the yard until a berth or a place is free. */
  waitingForExit?: boolean;
  hostId: string | null;
} & ({ completesAt: string; order: null } | { completesAt: null; order: MachiningOrder });
export type ItemTicket = ProductionTicket & { itemKey: string };
export type HullTicket = ProductionTicket & { name: string; category: string; size: string };
