/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–§6 | docs/DESIGN_GUIDE.md §1/§9.2/§10 | docs/MANUAL_PLAN.md §6 */
import { finishSiteRepair } from '../services/structureRepair.js';
import type { EventHandler, EventKind } from './events.js';
import { onContact, onCrossing, staleSafe } from '../services/combatWatch.js';
import { onMuster } from '../services/expeditions.js';
import { onPursuitScan } from '../services/pursuitWatch.js';
import { onRound } from '../services/combatRound.js';
import { onGroundDescent, onGroundHour, onGroundReopen } from '../services/groundEvents.js';
import { onOperation } from '../services/combatOperations.js';
import { onGroundEdge } from '../services/combatGround.js';

/** The processor owns the transaction. Every deadline is the historical
 * game edge, including catch-up after downtime, never wall-clock now(). */
export const combatHandlers = {
  combat_round: onRound,
  fleet_muster:onMuster,
  pursuit_scan:onPursuitScan,
  structure_mended: finishSiteRepair,
  combat_operation: onOperation,
  combat_ground: onGroundEdge,
  ground_descent: onGroundDescent,
  ground_hour: onGroundHour,
  ground_reopen: onGroundReopen,
  combat_crossing: onCrossing,
  combat_contact: async (c, event) => staleSafe(c, () => onContact(c, event)),
} satisfies Partial<Record<EventKind, EventHandler>>;
