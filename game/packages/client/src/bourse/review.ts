/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O1-39 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM_APP.md §8/§14.79 | docs/MANUAL_PLAN.md §5/§10.59 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2f | docs/BOURSE.md §§5/12 | docs/DAT.md §14.31 | docs/DESIGN_SYSTEM_APP.md §14.52 | docs/ANIMATION.md §7 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §11 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { BOURSE_DEFAULT_SHARE_PCT, BOURSE_MAX_SHARE_PCT, type BourseDesk, type BoursePosition, type BourseReceipt, type ExchangeCue } from '@atg/shared';
import type { Acknowledgement, Instruction, SignedOrder } from './api';
import type { Context, Review } from './instruments';
import { available, decimal, loadingShips, loadLimit, parcelReward, titleFor, tradable, units } from './market';

export type Action = Exclude<Review, { kind: 'order' }>;
export interface Fields {
  amount: string;
  resource: string;
  shipId: string;
  worldId: string;
  pct: number;
}

export function initialFields(item: Review, { desk, lang }: Context): Fields {
  const ship = item.kind === 'load' ? loadingShips(desk, item.trip)[0] : undefined;
  const size = item.kind === 'load' ? loadLimit(item.trip, ship) :
    'position' in item ? available(item.position) : 0;
  return {
    amount: size ? decimal(size, 3, lang) : '',
    resource: 'water',
    shipId: ship?.id ?? '',
    worldId: '',
    pct: item.kind === 'share' ? item.depot.sharePct[item.resource] ?? BOURSE_DEFAULT_SHARE_PCT : BOURSE_DEFAULT_SHARE_PCT,
  };
}

export function instruction(item: Action, fields: Fields, desk: BourseDesk): Instruction | null {
  const { amount, resource, worldId, shipId, pct } = fields;
  const mT = units(amount, 3);
  const { kind } = item;
  switch (kind) {
    case 'place': return { kind, body: { bodyId: item.place.bodyId, open: !item.place.open } };
    case 'cancel': return { kind, body: { orderId: item.order.id } };
    case 'share': return Number.isInteger(pct) && pct >= 0 && pct <= BOURSE_MAX_SHARE_PCT
      ? { kind, body: { bodyId: item.depot.bodyId, resource: item.resource, pct } } : null;
    case 'accept': return desk.ships.some(s => s.id === shipId && s.freeContainers > 0)
      ? { kind, body: { tripId: item.trip.id, shipId } } : null;
    case 'load': {
      const vessel = loadingShips(desk, item.trip).find(s => s.id === shipId);
      return mT && mT <= loadLimit(item.trip, vessel) && parcelReward(item.trip, mT) !== 0
        ? { kind, body: { tripId: item.trip.id, shipId, mT } } : null;
    }
    case 'deliver': return item.trip.atDestination && item.trip.status === 'aboard'
      ? { kind, body: { tripId: item.trip.id } } : null;
    case 'unoffer': return { kind, body: { tripId: item.trip.id } };
    case 'offer': return worldId && mT
      ? { kind, body: { tripId: item.trip.id, reward: { resource, mT, depotBodyId: worldId } } } : null;
    case 'withdraw':
    case 'seal': {
      if (!mT || mT > available(item.position)) return null;
      const body = { bodyId: item.position.bodyId, resource: item.position.resource, mT };
      return kind === 'withdraw' ? { kind, body } :
        worldId && worldId !== body.bodyId ? { kind, body: { ...body, toBodyId: worldId } } : null;
    }
  }
}

/** Ore this signature takes from the stock of one of the player's worlds.
 * Titles already held at a place and sealed freight are not local stock. An
 * order counts its whole cover: a better price may leave a little more. */
export function oreTaken(
  item: Review, command: Instruction | null, receipt: BourseReceipt | null,
): { worldId: string; tons: number } | undefined {
  if (item.kind === 'order') {
    const { depot, give } = item.ticket;
    if (!receipt?.ok || give !== 'ore' || depot.kind !== 'world') return undefined;
    // Fuel may complete the cover: only the ore part leaves the ore stock.
    const ore = receipt.paid?.find((line) => line.resource === 'ore');
    const mT = receipt.paid ? (ore ? ore.principalMt + ore.bondMt : 0) : receipt.lockMt + receipt.bondMt;
    return mT ? { worldId: depot.bodyId, tons: mT / 1000 } : undefined;
  }
  if (command?.kind !== 'offer' || command.body.reward.resource !== 'ore') return undefined;
  return { worldId: command.body.reward.depotBodyId, tons: command.body.reward.mT / 1000 };
}

function sameTitle(a: BoursePosition, b: BoursePosition) {
  return a.bodyId === b.bodyId && a.resource === b.resource && a.dueAt === b.dueAt &&
    !a.maturityAt && !b.maturityAt && a.place === b.place && a.mT === b.mT && a.onSiteMt === b.onSiteMt && a.lockedMt === b.lockedMt;
}

/** Never silently move a review to a different world, order, lot or ship. */
export function current(item: Review, fields: Fields, desk: BourseDesk) {
  if (fields.worldId && !desk.depots.some(d => d.bodyId === fields.worldId)) return false;
  if (fields.shipId && !desk.ships.some(s => s.id === fields.shipId)) return false;
  if ('place' in item) {
    const place = desk.places.find(p => p.bodyId === item.place.bodyId);
    if (!place || place.name !== item.place.name || place.own !== item.place.own) return false;
    if (item.kind === 'place') return place.own && place.open === item.place.open && (place.open || place.canOpen);
    const { ticket } = item;
    const { depot } = ticket;
    return tradable(place) && (depot.kind === 'title' ? (!ticket.termDays || !!ticket.expectedMaturityAt) && !!titleFor(desk, place.bodyId, ticket.give, ticket.expectedMaturityAt) :
      desk.depots.some(d => d.bodyId === depot.bodyId));
  }
  if ('position' in item) return desk.positions.some(p => sameTitle(p, item.position));
  if (item.kind === 'share') return desk.depots.some(d => d.bodyId === item.depot.bodyId &&
    d.name === item.depot.name && d.sharePct[item.resource] === item.depot.sharePct[item.resource]);
  if (item.kind === 'cancel') return desk.orders.some(o =>
    o.id === item.order.id && o.openMt === item.order.openMt && o.filledMt === item.order.filledMt);
  const source = item.kind === 'accept' ? desk.carrierOffers : desk.trips;
  const trip = source.find(row => row.id === item.trip.id);
  if (!trip || trip.status !== item.trip.status || trip.mT !== item.trip.mT ||
      trip.shipId !== item.trip.shipId || trip.from.bodyId !== item.trip.from.bodyId ||
      trip.to.bodyId !== item.trip.to.bodyId || trip.resource !== item.trip.resource ||
      trip.mine !== item.trip.mine || trip.dueAt !== item.trip.dueAt ||
      trip.reward?.resource !== item.trip.reward?.resource || trip.reward?.mT !== item.trip.reward?.mT ||
      trip.rewardFuel?.mT !== item.trip.rewardFuel?.mT) return false;
  if (item.kind === 'deliver' && (!trip.atDestination || !item.trip.atDestination || trip.status !== 'aboard')) return false;
  if (item.kind === 'deliver' && trip.shipId) {
    return desk.ships.some(s => s.id === trip.shipId && s.bodyId === trip.to.bodyId);
  }
  return item.kind !== 'load' || !fields.shipId || loadingShips(desk, trip).some(s => s.id === fields.shipId);
}

/** A preview, an ambiguous write and a refusal never acknowledge a movement. */
export function confirmedCue(kind: Review['kind'], result?: Acknowledgement | SignedOrder): ExchangeCue | null {
  if (!result) return null;
  if ('receipt' in result) {
    if (kind !== 'order' || !result.receipt.ok || result.receipt.refusal) return null;
    return result.receipt.fills.length ? 'bell' : 'teletype';
  }
  if (kind === 'load') return 'load';
  if (kind === 'deliver') return 'delivery';
  return null;
}

export function editable(action: Review) {
  return ['share', 'withdraw', 'seal', 'load', 'offer', 'accept'].includes(action.kind);
}

export function heading(item: Review, { t }: Context) {
  switch (item.kind) {
    case 'order': return t.receipt;
    case 'place': return item.place.open ? t.closePlace : t.openPlace;
    case 'share': return t.shareEdit;
    case 'cancel': return t.cancelOrder;
    default: return t[item.kind];
  }
}
