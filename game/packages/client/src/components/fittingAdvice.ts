/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { afterGearRemoval, canFitGear, containersUsedTotal, HULLS, term, type GearDef } from '@atg/shared';
import type { ShipView } from '../api';
/** The hangar preview and the carrier panel give the same reason.
 * Inventory and eligibility are checked again under lock at installation. */
const reasons = {
  en: {
    refit: 'Finish the current refit first.',
    launch: 'A launch is already reserved.',
    freight: 'This article can travel only as cargo.',
    noFit: 'No fitting ports on this hull.',
    consumes: (slot: string, level: number) => `Fitting this grade consumes the mounted ${slot} L${level}.`,
    unload: (used: number, left: number) =>
      `Unload cargo first. The manifest uses ${used} container${used === 1 ? '' : 's'} and the remaining hold fits ${left}.`,
    settlers: 'Disembark settlers before removing their berths.',
    running: 'Stop this accessory before detaching it.',
  },
  fr: {
    refit: 'Terminez d’abord le rééquipement en cours.',
    launch: 'Un départ est déjà réservé.',
    freight: 'Cet article voyage uniquement comme fret.',
    noFit: 'Cette coque n’a aucun point de montage.',
    consumes: (slot: string, level: number) => `Ce montage consomme l’équipement en place · ${slot} N${level}.`,
    unload: (used: number, left: number) =>
      `Déchargez d’abord la soute. La cargaison occupe ${used} conteneur${used < 2 ? '' : 's'} et la soute restante en accepte ${left}.`,
    settlers: 'Débarquez les colons avant de retirer leurs couchettes.',
    running: 'Arrêtez cet accessoire avant de le démonter.',
  },
};
export function fittingAdvice(ship: ShipView, fitting?: GearDef | null, lang: 'en' | 'fr' = 'en') {
  const reason = reasons[lang];
  if (ship.installingItem) return reason.refit;
  if (ship.retrievesAt) return reason.launch;
  if (!fitting) return null;
  if (fitting.freightOnly) return reason.freight;
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  if (!hull) return reason.noFit;
  return canFitGear(fitting, ship.accessories, ship.upgrades, { ...hull.slots }, lang, hull.category).reason;
}

export function replacementNotice(ship: ShipView, fitting?: GearDef | null, lang: 'en' | 'fr' = 'en') {
  if (fitting?.kind !== 'upgrade') return null;
  const level = ship.upgrades[fitting.slot];
  if (!level || level >= (fitting.level ?? 0)) return null;
  return reasons[lang].consumes(fitting.slot === 'cargo' && lang === 'fr' ? 'soute' : term(lang, fitting.slot), level);
}

/** Never offer a permanent upgrade for removal or strand any part of the manifest. */
export function removalAdvice(ship: ShipView, fitting: GearDef, lang: 'en' | 'fr' = 'en') {
  const hull = HULLS[(ship.hullCategory + '_' + ship.hullSize) as keyof typeof HULLS];
  const next = afterGearRemoval(fitting, hull, ship.accessories, ship.upgrades);
  if (!next) return null;
  const used = containersUsedTotal(ship.cargo, ship.itemCargo, ship.vehicleContainers);
  const text = reasons[lang];
  let reason = fittingAdvice(ship, null, lang);
  if (!reason && used > next.containers) reason = text.unload(used, next.containers);
  if (!reason && ship.settlers > next.pax) reason = text.settlers;
  if (!reason && ship.conversions[fitting.key]) reason = text.running;
  return { containers: next.containers, reason };
}
