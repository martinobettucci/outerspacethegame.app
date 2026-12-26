/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/MANUAL_PLAN.md §10.99 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/BACKLOG.md#O1-41 | docs/DAT.md §14.33 | docs/MANUAL_PLAN.md §5 */
import { pair } from './facts.js';

/** Refusals of a vehicle transfer between a hold and a ground balance. */
export const freight = {
  freightNotHere: pair('No matching vehicle or carrier here.', 'Aucun véhicule ni transporteur correspondant ici.'),
  freightSiege: pair('Active siege. Reserve transfers are locked.', 'Siège en cours. Les transferts de réserve sont bloqués.'),
  freightPaused: pair('Transfers are paused here.', 'Les transferts sont suspendus ici.'),
  freightOnSale: pair('Withdraw the listing first.', 'Retirez d’abord la mise en vente.'),
  freightSealed: pair(
    'This reserve is under seal. Check Custody in the registry.',
    'Cette réserve est sous scellé. Consultez la garde au registre.',
  ),
  freightBusy: pair(
    'Finish the current operation before moving freight.',
    'Terminez l’opération en cours avant de déplacer du fret.',
  ),
  freightCrewed: pair(
    'Release the crew and disembark settlers first.',
    'Libérez d’abord l’équipage et débarquez les colons.',
  ),
  freightLaden: pair('Empty this vehicle before loading it.', 'Videz ce véhicule avant de le charger.'),
  freightHullsStayDocked: pair(
    'A flying colony stores ground vehicles only. Unload this hull at a world.',
    'Une colonie volante ne range que des véhicules terrestres. Débarquez ce vaisseau sur un monde.',
  ),
  freightElsewhere: pair(
    'Check the vehicle and its current carrier.',
    'Vérifiez le véhicule et son transporteur actuel.',
  ),
};
