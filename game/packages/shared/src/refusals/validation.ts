/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { pair } from './facts.js';

/** A malformed request. The sentence names what to check, never the rejected value. */
export const validation = {
  meeting: pair(
    'Check the meeting point, date, berths and ships.',
    'Vérifiez le point de rendez-vous, la date, les places et les vaisseaux.',
  ),
  table: pair(
    'Check the goods and quantities on the table.',
    'Vérifiez les biens et les quantités sur la table.',
  ),
  identity: pair('Log in to continue.', 'Connectez-vous pour continuer.'),
  registry: pair('Check the local docket.', 'Vérifiez le dossier local.'),
  exchange: pair(
    'Check the selected port and exchange terms.',
    'Vérifiez le port choisi et les conditions de l’échange.',
  ),
  course: pair(
    'Review the route, quantities and conditions.',
    'Vérifiez le trajet, les quantités et les conditions.',
  ),
  programme: pair('Check the current order.', 'Vérifiez l’ordre en cours.'),
  combat: pair(
    'Choose a current asset and a valid order.',
    'Sélectionnez un moyen disponible et un ordre valide.',
  ),
  diplomacy: pair(
    'Check the recipient, amount and character limits.',
    'Vérifiez le destinataire, la quantité et les limites de caractères.',
  ),
  bourse: pair('Check the exchange terms.', 'Vérifiez les conditions de la Bourse.'),
};
