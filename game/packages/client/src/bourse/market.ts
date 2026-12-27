/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DESIGN_SYSTEM_APP.md §14.132 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { formatWatch } from '../i18n/displayUnits';
import { BOURSE_MAX_MT, BOURSE_MIN_MT, BOURSE_MT_PER_T, BOURSE_ORDER_HOURS,
  boursePair, percentSign, type BourseDesk, type BourseLevel, type BoursePlaceRow, type BoursePosition,
  type BourseQuoteRow, type BourseTrip } from '@atg/shared';
import type { Ticket } from './api';

import {resourceName, type Language} from '../i18n/terms';
export type { Language } from '../i18n/terms';
export type Depot = BourseDesk['depots'][number];
export type Ship = BourseDesk['ships'][number];
export const validities = [...BOURSE_ORDER_HOURS, 0] as const satisfies readonly Ticket['hours'][];
export const minimumMt = BOURSE_MIN_MT;
export const maximumMt = BOURSE_MAX_MT;

/** Decimal text goes straight to integer wire units, with no rounding step. */
export function units(text: string, digits: 3 | 6): number | null {
  const match = /^(\d+)(?:[.,](\d+))?$/.exec(text.trim());
  if (!match || (match[2]?.length ?? 0) > digits) return null;
  const n = Number(match[1]! + (match[2] ?? '').padEnd(digits, '0'));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function decimal(value: number, digits: 3 | 6, lang: Language) {
  const raw = String(Math.abs(value)).padStart(digits + 1, '0');
  const end = raw.slice(-digits).replace(/0+$/, '');
  return (value < 0 ? '−' : '') + raw.slice(0, -digits) + (end ? (lang === 'fr' ? ',' : '.') + end : '');
}

export function formats(lang: Language) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const grouped = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const resource = (id: string) => resourceName(lang, id);
  const quantity = (n: number) => decimal(n, 3, lang) + ' T';
  return {
    resource, quantity, number: (n: number) => grouped.format(n),
    material: (n: number, id: string) => quantity(n) + ' ' + resource(id),
    price: (n: number) => decimal(n, 6, lang),
    fee: (bp: number) => grouped.format(bp / 100) + percentSign(lang),
    percent: (n: number) => grouped.format(n) + percentSign(lang),
    date: (value: string) => formatWatch(lang, Date.parse(value), true),
    ratio: (base: string, quote: string) => resource(quote) + ' / ' + resource(base),
    fuel: (type: string) => resource(['cold', 'hot', 'gas'].includes(type) ? 'fuel_' + type : type),
  };
}

export function pair(give: string, get: string) {
  // Resource selectors and the desk boundary only admit distinct catalogue entries.
  return boursePair(give, get)!;
}

export const tradable = (place: BoursePlaceRow) => place.open && !place.suspended;
/** On a positive balance, lockedMt is the part already covering resting orders.
 * The reported on-site amount is already capped at the unpledged balance. */
export const unpledged = (p: BoursePosition) => Math.max(0, p.mT - p.lockedMt);
export const available = (p: BoursePosition) => p.maturityAt ? 0 : Math.max(0, Math.min(unpledged(p), p.onSiteMt));
export const titleFor = (d: BourseDesk, bodyId: string, give: string, maturityAt: string | null = null) =>
  d.positions.find(p => p.maturityAt === maturityAt && p.bodyId === bodyId && p.resource === give && unpledged(p) > 0);

export function loadingShips(desk: BourseDesk, trip: BourseTrip) {
  return desk.ships.filter(ship => ship.freeContainers > 0 && ship.bodyId === trip.from.bodyId &&
    (!trip.shipId || trip.shipId === ship.id));
}

export function loadLimit(trip: BourseTrip, ship: Ship | undefined) {
  return Math.min(trip.mT, (ship?.freeContainers ?? 0) * BOURSE_MT_PER_T);
}

export function parcelReward(trip: BourseTrip, mt: number, reward = trip.reward) {
  if (!reward || !trip.mT) return null;
  return Number(BigInt(reward.mT) * BigInt(mt) / BigInt(trip.mT));
}

/** What a haul pays: the offered good, then the fuel that completes it. */
export const rewards = (trip: BourseTrip) => [trip.reward, trip.rewardFuel].flatMap((line) => line ? [line] : []);

export function shipLabel(ship: Ship, ships: readonly Ship[]) {
  const others = ships.filter(s => s.id !== ship.id && s.name === ship.name);
  if (!others.length) return ship.name;
  let length = 6;
  while (length < ship.id.length && others.some(s => s.id.startsWith(ship.id.slice(0, length)))) length++;
  return ship.name + ' · ' + ship.id.slice(0, length);
}

export function placeLabel(place: BoursePlaceRow, places: readonly BoursePlaceRow[]) {
  return places.some(p => p.bodyId !== place.bodyId && p.name === place.name)
    ? place.name + ' · ' + place.x + ', ' + place.y : place.name;
}

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
export type Sorting = { by: 'averagePrice' | 'distancePc'; ascending: boolean };

export function rankQuotes(rows: BourseQuoteRow[], sort: Sorting) {
  const field = (row: BourseQuoteRow) => sort.by === 'averagePrice'
    ? row.averagePrice : row.trip?.distancePc ?? null;
  return [...rows].sort((a, b) => {
    const x = field(a), y = field(b);
    if (x === y) return a.place.localeCompare(b.place) || a.bodyId.localeCompare(b.bodyId);
    if (x === null) return 1;
    if (y === null) return -1;
    return sort.ascending ? x - y : y - x;
  });
}

/** Horizontal distance is price. Both staircases share the same cumulative
 * quantity scale. The table remains the authoritative per-level readout. */
export function depthPaths(bids: BourseLevel[], asks: BourseLevel[]) {
  const total = (rows: BourseLevel[]) => rows.reduce((sum, level) => sum + level.mT, 0);
  const height = Math.max(total(bids), total(asks), 1);
  const low = bids.at(-1)?.price ?? asks[0]?.price ?? 0;
  const high = asks.at(-1)?.price ?? bids[0]?.price ?? 0;
  const x = (n: number) => high === low ? 240 : 32 + 416 * (n - low) / (high - low);
  const steps = (rows: BourseLevel[], edge: number) => {
    if (!rows.length) return '';
    let sum = 0;
    let path = 'M' + x(rows[0]!.price) + ' 92';
    for (const { price, mT } of rows) {
      sum += mT;
      path += 'H' + x(price) + 'V' + (92 - 82 * sum / height);
    }
    return path + 'H' + edge;
  };
  return { bids: steps(bids, 0), asks: steps(asks, 480), height };
}
