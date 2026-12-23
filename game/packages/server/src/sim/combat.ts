/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–§6 | docs/DESIGN_GUIDE.md §1/§9.2/§10 | docs/MANUAL_PLAN.md §6 */
import { finishSiteRepair } from '../services/structureRepair.js';
import type { EventHandler, EventKind } from './events.js';
import { onContact, onCrossing, staleSafe } from '../services/combatWatch.js';
import { onRound } from '../services/combatRound.js';
import { onOperation } from '../services/combatOperations.js';
import { onGroundEdge } from '../services/combatGround.js';

/** The processor owns the transaction. Every deadline is the historical
 * game edge, including catch-up after downtime, never wall-clock now(). */
export const combatHandlers = {
  combat_round: onRound,
  structure_mended: finishSiteRepair,
  combat_operation: onOperation,
  combat_ground: onGroundEdge,
  combat_crossing: onCrossing,
  combat_contact: async (c, event) => staleSafe(c, () => onContact(c, event)),
} satisfies Partial<Record<EventKind, EventHandler>>;
