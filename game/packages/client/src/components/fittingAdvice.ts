/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { canFitGear, HULLS, type GearDef } from '@atg/shared';
import type { ShipView } from '../api';
/** The hangar preview and the carrier panel give the same reason.
 * Inventory and eligibility are checked again under lock at installation. */
export function fittingAdvice(ship: ShipView, fitting?: GearDef | null) {
  if (ship.installingItem) return 'Finish the current refit first.';
  if (!fitting) return null;
  if (fitting.fabricator === 'spaceport') return 'Reserved for colony expeditions.';
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  if (!hull) return 'No fitting ports on this hull.';
  if (ship.accessories.includes(fitting.key)) return 'Already installed';
  if (fitting.kind === 'upgrade' && (ship.upgrades[fitting.slot] ?? 0) >= (fitting.level ?? 0))
    return 'An equal or higher grade is already installed';
  return canFitGear(fitting, ship.accessories, ship.upgrades, { ...hull.slots }).reason;
}
