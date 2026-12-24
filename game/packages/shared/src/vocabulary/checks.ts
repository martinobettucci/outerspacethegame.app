/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
import type { Language } from './terms.js';

export const checkText = {
  rulesMax: (lang: Language, limit: number) =>
    lang === 'fr'
      ? `Fixez au maximum ${limit} règles d’achat automatique.`
      : `Set at most ${limit} auto-trade rules.`,
  trigger: (lang: Language) =>
    lang === 'fr'
      ? 'Réglez le seuil de déclenchement à zéro ou plus.'
      : 'Set the trigger level to zero or more.',
  purchasePositive: (lang: Language) =>
    lang === 'fr'
      ? 'Indiquez une quantité à acheter supérieure à zéro.'
      : 'Enter a purchase quantity greater than zero.',
  uniqueRule: (lang: Language) =>
    lang === 'fr'
      ? 'Fixez une seule règle d’achat automatique par ressource.'
      : 'Set only one auto-trade rule per resource.',
  knownItem: (lang: Language, getResource: string) =>
    lang === 'fr' ? `Ressource inconnue (${getResource}).` : `Unknown resource (${getResource}).`,
  knownOther: (lang: Language, giveResource: string) =>
    lang === 'fr' ? `Ressource inconnue (${giveResource}).` : `Unknown resource (${giveResource}).`,
  requestDifferent: (lang: Language) =>
    lang === 'fr'
      ? 'Demandez une autre ressource que celle que vous proposez.'
      : 'Request a different resource from the one you offer.',
  amountPositive: (lang: Language, label: string) =>
    lang === 'fr'
      ? `La quantité ${label === 'requested' ? 'demandée' : 'proposée'} doit être supérieure à zéro.`
      : `The ${label} quantity must be greater than zero.`,
  reduceAmount: (lang: Language, label: string) =>
    lang === 'fr'
      ? `La quantité ${label === 'requested' ? 'demandée' : 'proposée'} est trop élevée. Réduisez-la.`
      : `The ${label} quantity is too large. Enter a smaller amount.`,
  openOffer: (lang: Language) =>
    lang === 'fr'
      ? 'Vous avez déjà une offre ouverte pour cette ressource sur ce monde.'
      : 'You already have an open offer for this resource on this world.',
  offerLimit: (lang: Language, limit: number) =>
    lang === 'fr'
      ? `Vous avez atteint la limite de ${limit} offres en 24 heures. Réessayez plus tard.`
      : `You have reached the limit of ${limit} offers in 24 hours. Try again later.`,
  validLeft: (lang: Language, x: string) =>
    lang === 'fr' ? `Ressource inconnue (${x}).` : `Unknown resource (${x}).`,
  validRight: (lang: Language, y: string) =>
    lang === 'fr' ? `Ressource inconnue (${y}).` : `Unknown resource (${y}).`,
  distinct: (lang: Language) =>
    lang === 'fr'
      ? 'Choisissez deux ressources différentes pour cette paire.'
      : 'Choose two different resources for this pair.',
  liquidityFloor: (lang: Language, leg: string, limit: number) =>
    lang === 'fr'
      ? `Le dépôt ${leg} doit atteindre au moins ${limit.toLocaleString('fr-FR')} T.`
      : `Deposit ${leg} must be at least ${limit} T.`,
  validPurchase: (lang: Language) =>
    lang === 'fr'
      ? 'Choisissez une ressource connue que le marché doit acheter.'
      : 'Choose a known resource for the market to buy.',
  validPayment: (lang: Language) =>
    lang === 'fr'
      ? 'Choisissez une ressource de paiement connue du marché.'
      : 'Choose a known resource for the market to pay with.',
  ratePositive: (lang: Language) =>
    lang === 'fr'
      ? 'Indiquez un taux de change supérieur à zéro.'
      : 'Enter an exchange rate greater than zero.',
  dailyLimit: (lang: Language) =>
    lang === 'fr' ? 'Fixez le plafond journalier à zéro ou plus.' : 'Set the daily limit to zero or more.',
  totalLimit: (lang: Language) =>
    lang === 'fr' ? 'Fixez le plafond cumulé à zéro ou plus.' : 'Set the lifetime limit to zero or more.',
  whitelist: (lang: Language) =>
    lang === 'fr' ? 'Vérifiez la liste des clients autorisés.' : 'Check the list of allowed customers.',
  hospitality: (lang: Language) =>
    lang === 'fr'
      ? 'Les offres d’accueil sont réservées à la nourriture, à l’eau, à l’oxygène et au carburant.'
      : 'Hospitality offers can sell only food, water, oxygen or fuel.',
  paymentResource: (lang: Language) =>
    lang === 'fr' ? 'Choisissez une ressource de paiement connue.' : 'Choose a known payment resource.',
  differentPayment: (lang: Language) =>
    lang === 'fr'
      ? 'Choisissez une autre ressource de paiement.'
      : 'Choose a different resource for payment.',
  pricePositive: (lang: Language) =>
    lang === 'fr' ? 'Indiquez un prix supérieur à zéro.' : 'Enter a price greater than zero.',
  minimumReserve: (lang: Language) =>
    lang === 'fr' ? 'Fixez la réserve minimale à zéro ou plus.' : 'Set the reserve floor to zero or more.',
  homePopulation: (lang: Language, leaveAtHome: number) =>
    lang === 'fr'
      ? `Gardez ${leaveAtHome} personnes sur le monde d’origine et un adulte actif dans chaque colonie.`
      : 'Keep ' + leaveAtHome + ' people at home and a working adult in both colonies.',
  crew: (lang: Language) =>
    lang === 'fr' ? 'Aucun équipage actif disponible.' : 'No working crew available.',
  food: (lang: Language) =>
    lang === 'fr'
      ? 'Après chargement, laissez un jour de nourriture sur le monde d’origine.'
      : 'Leave one day of food at home after loading supplies.',
  water: (lang: Language) =>
    lang === 'fr'
      ? 'Après chargement, laissez un jour d’eau sur le monde d’origine.'
      : 'Leave one day of water at home after loading supplies.',
  air: (lang: Language) =>
    lang === 'fr' ? 'Gardez un jour d’oxygène sur le monde d’origine.' : 'Keep one day of oxygen at home.',
  cells: (lang: Language, cells: number) =>
    lang === 'fr' ? `Chargez ${cells} T de piles à combustible.` : 'Load ' + cells + ' T of fuel cells.',
};
