/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { detailText } from '../i18n/problems';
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
  fuelNow: ['Only an immediate order can be paid in fuel.', 'Seul un ordre immédiat se paie en carburant.'],
  fuelSelf: ['Pay with another type of fuel than the one you buy.', 'Payez avec un autre type de carburant que celui que vous achetez.'],
  fuelType: ['Choose another type of fuel.', 'Choisissez un autre type de carburant.'],
  fuelRisen: ['The cost in fuel has risen. Review it before signing.', 'Le coût en carburant a augmenté. Relisez-le avant de signer.'],
  fuelShort: ['This depot is short of that fuel.', 'Ce dépôt manque de ce carburant.'],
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
  fuel_immediate_only: 'fuelNow', fuel_buys_itself: 'fuelSelf', invalid_fuel: 'fuelType',
  fuel_cost_changed: 'fuelRisen', fuel_short: 'fuelShort',
};

export function protectionNote(value: string | null, lang: Language) {
  if (!value) return copy[lang].conditional;
  if (lang === 'en') return value;
  if (value === 'An execution ends your initial protection.') return 'Une exécution lève votre protection initiale.';
  const left = /^(\d+(?:\.\d+)?) T remaining on ([\d-]+) UTC\.$/.exec(value);
  return left ? left[1]!.replace('.', ',') + ' T restantes le ' + left[2] + ' UTC.' : value;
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
  // The server names its refusals. Without a name, its sentence exists in one language only.
  const written = detailText(error.detail, lang);
  if (written) return written;
  if (error.message && ['not_available', 'invalid_input', 'forbidden', 'insufficient_resources'].includes(error.code))
    return (error.language ?? 'en') === lang ? error.message : t.refused;
  const raw = error.code.replace(/^bourse_/i, '');
  const match = /^(self_match|self_trade|self_cross)[: ]+(.+)$/i.exec(raw);
  const code = (match?.[1] ?? raw).toLowerCase();
  const key = Object.hasOwn(codes, code) ? codes[code] : undefined;
  const reason = key ? reasons[key][lang === 'fr' ? 1 : 0]
    : error.status === 403 ? t.forbidden : t.refused;
  const detail = match ? t.conflict + ' · ' + match[2] : error.message || (!key && code !== 'refused' ? error.code : '');
  return detail && detail !== reason ? reason + ' ' + detail : reason;
}
