/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import { pair, type Argument } from './facts.js';

/** Refusals raised when the only free places are on public display. */
export const storage = {
  vehicleStorageFull: pair(
    'Private storage full. Move a unit or make a warehouse private.',
    'Réserve privée pleine. Déplacez une unité ou rendez un entrepôt privé.',
  ),
  itemStorageFull: pair(
    'Private item storage full. Move an item or make a warehouse private.',
    'Réserve privée d’objets pleine. Déplacez un objet ou rendez un entrepôt privé.',
  ),
  privateItemReserveFull: pair(
    'Private item space is full or reserved. Move an item or make a warehouse private.',
    'Les places privées pour objets sont prises ou réservées. Déplacez un objet ou rendez un entrepôt privé.',
  ),
  noGuestVehicleSpace: pair(
    'No private room here accepts a guest vehicle of this size.',
    'Aucune salle privée n’accueille ici un véhicule invité de cette taille.',
  ),
  noGuestHullSpace: pair(
    'No private room here accepts a guest hull of this size.',
    'Aucune salle privée n’accueille ici une coque invitée de cette taille.',
  ),
  largeHullsNeedPrivateRoom: pair(
    'Large hulls need an active private warehouse.',
    'Les grandes coques exigent un entrepôt privé actif.',
  ),
  choosePrivateRoomHull: pair(
    'Choose a private warehouse with space for this hull size.',
    'Choisissez un entrepôt privé ayant une place pour cette taille de coque.',
  ),
  privateHullStorageFull: (size: Argument) =>
    pair(
      `Private storage full for size ${size}. Move a unit or make a warehouse private.`,
      `Réserve privée pleine pour la taille ${size}. Déplacez une unité ou rendez un entrepôt privé.`,
    ),
};
