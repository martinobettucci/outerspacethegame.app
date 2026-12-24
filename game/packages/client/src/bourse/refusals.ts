/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { Refusal } from './api';
import { copy } from './copy';
import type { Language } from './market';

const reasons = {
  newSeries: ['The maturity changed. Reopen this book before signing.', 'L’échéance a changé. Rouvrez ce carnet avant de signer.'],
  newOffer: ['The right has changed. Check the latest listing.', 'Le droit a changé. Consultez la dernière offre.'],
  noHolder: ['Only the current holder can do this.', 'Seul le titulaire actuel peut le faire.'],
  expiredRight: ['This right has expired. Check your positions.', 'Le droit a expiré. Consultez vos positions.'],
  premium: ['Check the resource and premium amount.', 'Vérifiez la ressource et le montant de la prime.'],
  suspended: ['The place has suspended new orders.', 'La place a suspendu les nouveaux ordres.'],
  merchant: ['A Merchant must govern here.', 'Un Marchand doit gouverner ici.'],
  market: ['This market or depot is unavailable.', 'Cette place ou ce dépôt est indisponible.'],
  siege: ['A siege blocks this order.', 'Un siège empêche cet ordre.'],
  transfer: ['This transfer is no longer available.', 'Ce transfert n’est plus disponible.'],
  war: ['War blocks new trades here.', 'La guerre interdit les nouveaux échanges ici.'],
  banned: ['A trade ban prevents this order.', 'Une interdiction commerciale bloque cet ordre.'],
  excluded: ['Trade is restricted here.', 'Le commerce est restreint ici.'],
  hibernating: ['This world is sealed. Choose another depot.', 'Ce monde est en sommeil. Choisissez un autre dépôt.'],
  vital: ['Leave enough supplies for residents.', 'Laissez assez de provisions aux habitants.'],
  share: ['This lock exceeds your share cap.', 'Ce blocage dépasse la part autorisée.'],
  cover: ['This depot cannot cover the order and bond.', 'Ce dépôt ne couvre pas l’ordre et la caution.'],
  self: ['Your own resting order crosses this limit.', 'Un de vos ordres en attente croise cette limite.'],
  title: ['The title is too small for this amount.', 'Le titre ne couvre pas cette quantité.'],
  vault: ['There is too little on site. Check the vault.', 'La quantité sur place est insuffisante. Vérifiez le coffre.'],
  pair: ['Pick two different resources.', 'Choisissez deux ressources différentes.'],
  resource: ['Choose a tradable resource.', 'Choisissez une ressource échangeable.'],
  order: ['Check this order in the latest book.', 'Vérifiez cet ordre dans le dernier carnet.'],
  clock: ['Check the current server time.', 'Vérifiez l’heure du serveur.'],
  zero: ['The payment rounds to zero. Check the quantity and limit.', 'Le paiement arrondi est nul. Vérifiez la quantité et le cours.'],
  overflow: ['This amount is too large. Check the quantity and limit.', 'Montant trop élevé. Vérifiez la quantité et le cours.'],
  invalidShare: ['Check the share percentage.', 'Vérifiez le pourcentage autorisé.'],
  amount: ['Check quantity and precision.', 'Vérifiez la quantité et sa précision.'],
  price: ['Check the limit price.', 'Vérifiez le cours limite.'],
  duration: ['Choose a valid order duration.', 'Choisissez une durée valide.'],
  depot: ['Choose an available depot.', 'Choisissez un dépôt disponible.'],
  ship: ['Choose an available ship.', 'Choisissez un vaisseau disponible.'],
  origin: ['Bring the ship to the origin.', 'Amenez le vaisseau au départ.'],
  destination: ['Bring the ship to the destination.', 'Amenez le vaisseau à destination.'],
  capacity: ['The hold lacks free containers.', 'La soute manque de conteneurs libres.'],
  reserved: ['This trip is already reserved.', 'Ce trajet est déjà réservé.'],
  expired: ['The deadline has passed. Refresh the desk.', 'Délai dépassé. Actualisez le relevé.'],
  own: ['You cannot take your own offer.', 'Vous ne pouvez pas accepter votre offre.'],
  reward: ['The depot cannot cover this reward.', 'Le dépôt ne couvre pas cette prime.'],
  protection: ['Check your initial protection before trading.', 'Vérifiez votre protection initiale avant cet échange.'],
  allowance: ['The receiving allowance is exhausted.', 'Le plafond de réception est atteint.'],
} as const;

// A receipt may contain a code, or a more specific human refusal such as
// the number of the crossing order. Retain the latter as plain text.
const codes: Record<string, keyof typeof reasons> = {
  series_changed: 'newSeries', option_changed: 'newOffer', invalid_option: 'newOffer', not_listed: 'newOffer',
  already_listed: 'newOffer', option_expired: 'expiredRight', not_holder: 'noHolder', invalid_premium: 'premium',
  closed: 'suspended', place_closed: 'suspended', place_suspended: 'suspended', suspended: 'suspended',
  market_unavailable: 'market', siege: 'siege', transfer_not_available: 'transfer',
  not_open: 'suspended', no_merchant: 'merchant', merchant_required: 'merchant', war: 'war', at_war: 'war',
  banned: 'banned', trade_ban: 'banned', ban: 'banned', trade_excluded: 'excluded', excluded: 'excluded',
  hibernating: 'hibernating', sealed_world: 'hibernating', vital_minimum: 'vital', vital_floor: 'vital',
  vital: 'vital', share: 'share', share_cap: 'share', share_limit: 'share', insufficient_stock: 'cover',
  insufficient_cover: 'cover', cover: 'cover', uncovered: 'cover', self_trade: 'self', self_match: 'self',
  self_cross: 'self', insufficient_title: 'title', no_title: 'title', insufficient_vault: 'vault',
  vault_empty: 'vault', not_on_site: 'vault', invalid_pair: 'pair', bad_pair: 'pair',
  invalid_resource: 'resource', same_resource: 'pair', invalid_side: 'pair', invalid_order: 'order',
  invalid_time: 'clock', invalid_stock: 'depot', overflow: 'overflow', zero_quote: 'zero',
  invalid_share: 'invalidShare', invalid_limit: 'price', invalid_quantity: 'amount', invalid_amount: 'amount', invalid_price: 'price', invalid_duration: 'duration',
  invalid_depot: 'depot', no_depot: 'depot', invalid_ship: 'ship', ship_unavailable: 'ship',
  not_at_origin: 'origin', not_at_destination: 'destination', hold_full: 'capacity', no_capacity: 'capacity',
  insufficient_capacity: 'capacity', already_accepted: 'reserved', trip_reserved: 'reserved',
  expired: 'expired', load_expired: 'expired', own_offer: 'own', insufficient_reward: 'reward',
  protection: 'protection', receipt_limit: 'allowance', receive_limit: 'allowance', allowance: 'allowance',
};

// Command refusals can carry a more precise explanation than their general
// category. Translate the public messages received from the exchange.
const frenchMessages: Record<string, string> = {
  'Check the exchange terms.': 'Vérifiez les conditions de l’échange.',
  'Only the current owner can manage this place.': 'Seul le propriétaire actuel peut gérer la place.',
  'A Merchant must govern here to open the exchange.': 'Un Marchand doit gouverner ici pour ouvrir la place.',
  'You do not control this depot.': 'Ce dépôt n’est pas à vous.',
  'Choose an exchange resource.': 'Choisissez une ressource échangeable.',
  'This exchange has changed. Check the latest receipt.': 'La place a changé. Vérifiez le dernier reçu.',
  'Use local collection at this exchange.': 'Utilisez le retrait local sur cette place.',
  'Select one of your worlds.': 'Choisissez un de vos mondes.',
  'There is no unpledged title available on site.': 'Aucun titre libre n’est disponible sur place.',
  'This shipment has already left.': 'Ce chargement est déjà parti.',
  'Withdraw the current offer first.': 'Retirez d’abord l’offre en cours.',
  'Choose a depot you own.': 'Choisissez un dépôt qui vous appartient.',
  'The reward exceeds the available exchange share or protected stores.': 'La prime dépasse la part disponible ou entame les réserves protégées.',
  'This trip has no carrier offer.': 'Ce trajet n’a pas d’offre de transport.',
  'Choose a vessel with free containers.': 'Choisissez un vaisseau avec des conteneurs libres.',
  'Load enough to earn at least one milli-tonne of this reward.': 'Chargez assez pour obtenir une part de la prime.',
  'The selected vessel has no loading mandate.': 'Ce vaisseau n’est pas autorisé à charger ce colis.',
  'Select a crewed, independent vessel.': 'Choisissez un vaisseau indépendant avec équipage.',
  'Check the remaining shipment and free containers.': 'Vérifiez la quantité restante et les conteneurs libres.',
  'Load this shipment first.': 'Chargez ce colis avant de le livrer.',
  'Select a canonical pair.': 'Vérifiez le sens de cotation de la paire.',
  'Choose two different exchange resources.': 'Choisissez deux ressources échangeables différentes.',
  'Choose one of your own vessels.': 'Choisissez un de vos vaisseaux.',
  'Bring a vessel to the pickup world.': 'Amenez le vaisseau au monde indiqué.',
  'Life support expired. Wait for the distress report.': 'Réserves de survie épuisées. Attendez le rapport de détresse.',
};

export function protectionNote(value: string | null, lang: Language) {
  if (!value) return copy[lang].conditional;
  if (lang === 'en') return value;
  if (value === 'An execution ends your initial protection.') return 'Une exécution lève votre protection initiale.';
  const left = /^(\d+(?:\.\d+)?) T remaining on ([\d-]+) UTC\.$/.exec(value);
  return left ? left[1]!.replace('.', ',') + ' T restantes le ' + left[2] + ' UTC.' : value;
}

function explanation(value: string, lang: Language) {
  if (lang === 'en') return value;
  const crew = /^Crew aboard (\d+\/\d+)\. Assign crew in the fleet before launch\.$/.exec(value);
  if (crew) return 'Équipage à bord · ' + crew[1] + '. Affectez un équipage dans la flotte avant le départ.';
  return Object.hasOwn(frenchMessages, value) ? frenchMessages[value]! : value;
}

export function uncertain(error: unknown) {
  return !(error instanceof Refusal) || error.code === 'unavailable' || error.status >= 500;
}

export function describeError(error: unknown, lang: Language, write = false): string {
  const t = copy[lang];
  if (!(error instanceof Refusal)) return write ? t.unknownWrite : t.unavailable;
  if (error.status === 404 || error.code === 'not_found') return t.notFound;
  if (error.status === 401) return t.session;
  if (error.status === 429) return t.tooMany;
  if (error.code === 'unavailable' || error.status >= 500) return write ? t.unknownWrite : t.unavailable;
  if (error.message && ['not_available', 'invalid_input', 'forbidden', 'insufficient_resources'].includes(error.code))
    return error.language === 'fr'
      ? (lang==='fr' ? error.message : t.refused)
      : explanation(error.message, lang);
  const raw = error.code.replace(/^bourse_/i, '');
  const match = /^(self_match|self_trade|self_cross)[: ]+(.+)$/i.exec(raw);
  const code = (match?.[1] ?? raw).toLowerCase();
  const key = Object.hasOwn(codes, code) ? codes[code] : undefined;
  const reason = key ? reasons[key][lang === 'fr' ? 1 : 0]
    : error.status === 403 ? t.forbidden : t.refused;
  const detail = match ? t.conflict + ' · ' + match[2] : explanation(error.message, lang) || (!key && code !== 'refused' ? error.code : '');
  return detail && detail !== reason ? reason + ' ' + detail : reason;
}
