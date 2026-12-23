/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
import type { ResourceBundle } from './resources.js';

export const MACHINING_STEPS = 20;

export interface MachiningOrder {
  id: string;
  kind: 'ship' | 'building' | 'item';
  /** Charged worksite, producing yard or bench and allocated production line. */
  targetId: string | null;
  hostId: string | null;
  factoryId: string | null;
  name: string;
  category?: string;
  size?: string;
  stepsDone: number;
  stepsTotal: number;
  position: number | null;
  nextCost: ResourceBundle;
  status: 'queued' | 'running' | 'starved' | 'no_line';
}

/** A single cash payment has a deadline. Instalments carry live progress. */
export type ProductionTicket = {
  id: string;
  hostId: string | null;
} & ({ completesAt: string; order: null } | { completesAt: null; order: MachiningOrder });
export type ItemTicket = ProductionTicket & { itemKey: string };
export type HullTicket = ProductionTicket & { name: string; category: string; size: string };
