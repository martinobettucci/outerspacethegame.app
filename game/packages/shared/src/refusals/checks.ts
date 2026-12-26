/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import { decimal, pair, type Argument } from './facts.js';
import { peopleUnit } from '../people.js';

type Side = 'requested' | 'offered';
const side = (value: Side) => (value === 'requested' ? 'demandée' : 'proposée');

/** Refusals of the shared rules that both the server and a form apply. */
export const checks = {
  rulesMax: (limit: number) =>
    pair(`Set at most ${limit} auto-trade rules.`, `Fixez au maximum ${limit} règles d’achat automatique.`),
  trigger: pair('Set the trigger level to zero or more.', 'Réglez le seuil de déclenchement à zéro ou plus.'),
  purchasePositive: pair(
    'Enter a purchase quantity greater than zero.',
    'Indiquez une quantité à acheter supérieure à zéro.',
  ),
  uniqueRule: pair(
    'Set only one auto-trade rule per resource.',
    'Fixez une seule règle d’achat automatique par ressource.',
  ),
  unknownResource: (resource: Argument) =>
    pair(`Unknown resource (${resource}).`, `Ressource inconnue (${resource}).`),
  requestDifferent: pair(
    'Request a different resource from the one you offer.',
    'Demandez une autre ressource que celle que vous proposez.',
  ),
  amountPositive: (label: Side) =>
    pair(
      `The ${label} quantity must be greater than zero.`,
      `La quantité ${side(label)} doit être supérieure à zéro.`,
    ),
  reduceAmount: (label: Side) =>
    pair(
      `The ${label} quantity is too large. Enter a smaller amount.`,
      `La quantité ${side(label)} est trop élevée. Réduisez-la.`,
    ),
  openOffer: pair(
    'You already have an open offer for this resource on this world.',
    'Vous avez déjà une offre ouverte pour cette ressource sur ce monde.',
  ),
  offerLimit: (limit: number) =>
    pair(
      `You have reached the limit of ${limit} offers in 24 hours. Try again later.`,
      `Vous avez atteint la limite de ${limit} offres en 24 heures. Réessayez plus tard.`,
    ),
  distinct: pair(
    'Choose two different resources for this pair.',
    'Choisissez deux ressources différentes pour cette paire.',
  ),
  liquidityFloor: (leg: Argument, limit: number) =>
    pair(`Deposit ${leg} must be at least ${limit} T.`, `Le dépôt ${leg} doit atteindre au moins ${decimal(limit)} T.`),
  validPurchase: pair(
    'Choose a known resource for the market to buy.',
    'Choisissez une ressource connue que le marché doit acheter.',
  ),
  validPayment: pair(
    'Choose a known resource for the market to pay with.',
    'Choisissez une ressource de paiement connue du marché.',
  ),
  ratePositive: pair(
    'Enter an exchange rate greater than zero.',
    'Indiquez un taux de change supérieur à zéro.',
  ),
  dailyLimit: pair('Set the daily limit to zero or more.', 'Fixez le plafond journalier à zéro ou plus.'),
  totalLimit: pair('Set the lifetime limit to zero or more.', 'Fixez le plafond cumulé à zéro ou plus.'),
  whitelist: pair('Check the list of allowed customers.', 'Vérifiez la liste des clients autorisés.'),
  hospitality: pair(
    'Hospitality offers can sell only food, water, oxygen or fuel.',
    'Les offres d’accueil sont réservées à la nourriture, à l’eau, à l’oxygène et au carburant.',
  ),
  paymentResource: pair('Choose a known payment resource.', 'Choisissez une ressource de paiement connue.'),
  differentPayment: pair(
    'Choose a different resource for payment.',
    'Choisissez une autre ressource de paiement.',
  ),
  pricePositive: pair('Enter a price greater than zero.', 'Indiquez un prix supérieur à zéro.'),
  minimumReserve: pair('Set the reserve floor to zero or more.', 'Fixez la réserve minimale à zéro ou plus.'),
  homePopulation: (leaveAtHome: number) =>
    pair(
      `Keep ${peopleUnit(String(leaveAtHome))} people at home and a working adult in both colonies.`,
      `Gardez ${peopleUnit(decimal(leaveAtHome))} personnes sur le monde d’origine et un adulte actif dans chaque colonie.`,
    ),
  crew: pair('No working crew available.', 'Aucun équipage actif disponible.'),
  food: pair(
    'Leave one day of food at home after loading supplies.',
    'Après chargement, laissez un jour de nourriture sur le monde d’origine.',
  ),
  water: pair(
    'Leave one day of water at home after loading supplies.',
    'Après chargement, laissez un jour d’eau sur le monde d’origine.',
  ),
  air: pair('Keep one day of oxygen at home.', 'Gardez un jour d’oxygène sur le monde d’origine.'),
  cells: (cells: number) =>
    pair(`Load ${cells} T of fuel cells.`, `Chargez ${cells} T de piles à combustible.`),
};
