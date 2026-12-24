/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { canFitGear, HULLS, type GearDef } from '@atg/shared';
import type { ShipView } from '../api';
/** The hangar preview and the carrier panel give the same reason.
 * Inventory and eligibility are checked again under lock at installation. */
const reasons = {
  en: {
    refit: 'Finish the current refit first.',
    colony: 'Reserved for colony expeditions.',
    noFit: 'No fitting ports on this hull.',
    duplicate: 'Already installed',
    grade: 'An equal or higher grade is already installed',
  },
  fr: {
    refit: 'Terminez d’abord le rééquipement en cours.',
    colony: 'Réservé aux expéditions de colonisation.',
    noFit: 'Cette coque n’a aucun point de montage.',
    duplicate: 'Déjà installé',
    grade: 'Un niveau égal ou supérieur est déjà installé',
  },
};
export function fittingAdvice(ship: ShipView, fitting?: GearDef | null, lang: 'en' | 'fr' = 'en') {
  const reason = reasons[lang];
  if (ship.installingItem) return reason.refit;
  if (!fitting) return null;
  if (fitting.fabricator === 'spaceport') return reason.colony;
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  if (!hull) return reason.noFit;
  if (ship.accessories.includes(fitting.key)) return reason.duplicate;
  if (fitting.kind === 'upgrade' && (ship.upgrades[fitting.slot] ?? 0) >= (fitting.level ?? 0))
    return reason.grade;
  return canFitGear(fitting, ship.accessories, ship.upgrades, { ...hull.slots }, lang).reason;
}
