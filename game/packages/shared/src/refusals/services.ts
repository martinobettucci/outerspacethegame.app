/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/DAT.md §14.24/14.25 */
import { pair } from './facts.js';

/**
 * The wording is shown to visitors: it names the refused service and nothing
 * else (no mode, cause, owner or timing).
 */
export const services = {
  production: pair('Production is not available here.', 'La production n’est pas disponible ici.'),
  newMarket: pair('New market offers cannot be opened here.', 'Aucune nouvelle offre de marché ne peut être ouverte ici.'),
  newCustody: pair('New goods cannot be placed in custody here.', 'Aucun nouveau dépôt ne peut être confié ici.'),
  outbound: pair('Outbound shipments cannot leave from here.', 'Les expéditions ne peuvent pas partir d’ici.'),
  guestPickup: pair('Visitors cannot collect their goods here.', 'Les visiteurs ne peuvent pas retirer leurs biens ici.'),
  hostSupply: pair('Supplies from the host are not available here.', 'Le ravitaillement par l’hôte n’est pas disponible ici.'),
  civilLanding: pair('Civil ships cannot land here.', 'Les vaisseaux civils ne peuvent pas atterrir ici.'),
  externalFlight: pair('External flights are not available here.', 'Les vols extérieurs ne sont pas disponibles ici.'),
  observation: pair('Observation is not available here.', 'L’observation n’est pas disponible ici.'),
  crossingPaid: pair('Paid crossing is not available here.', 'La traversée payante n’est pas disponible ici.'),
  crossingFree: pair('Free crossing is not available here.', 'La traversée gratuite n’est pas disponible ici.'),
  combat: pair('Combat is not possible here.', 'Le combat n’est pas possible ici.'),
  foreclose: pair('Foreclosure is not possible here.', 'La saisie n’est pas possible ici.'),
  garrison: pair('Garrison orders are not available here.', 'Les ordres de garnison ne sont pas disponibles ici.'),
  staff: pair('Staff assignment is not available here.', 'L’affectation du personnel n’est pas disponible ici.'),
  departure: pair('Ships cannot depart from here.', 'Les vaisseaux ne peuvent pas quitter ce lieu.'),
  install: pair('Equipment cannot be installed here.', 'Aucun équipement ne peut être installé ici.'),
  credits: pair('Credit operations are not available here.', 'Les opérations en crédits ne sont pas disponibles ici.'),
  exodus: pair('An exodus cannot be started here.', 'Un exode ne peut pas être lancé ici.'),
  unknown: pair('This service is not available here.', 'Ce service n’est pas disponible ici.'),
};
