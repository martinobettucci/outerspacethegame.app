/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { ALL_RESOURCE_IDS, BOURSE_MAX_MT, BOURSE_MIN_MT, BOURSE_MT_PER_T, BOURSE_ORDER_HOURS,
  RESOURCES, boursePair, type BourseDesk, type BourseLevel, type BoursePlaceRow, type BoursePosition,
  type BourseQuoteRow, type BourseTrip,
  type ResourceId } from '@atg/shared';
import type { Ticket } from './api';

export type Language = 'en' | 'fr';
export type Depot = BourseDesk['depots'][number];
export type Ship = BourseDesk['ships'][number];
export const validities = [...BOURSE_ORDER_HOURS, 0] as const satisfies readonly Ticket['hours'][];
export const minimumMt = BOURSE_MIN_MT;
export const maximumMt = BOURSE_MAX_MT;

const french: Record<ResourceId, string> = {
  oxygen: 'Oxygène', carbon: 'Carbone', hydrogen: 'Hydrogène', ore: 'Minerai', lithium: 'Lithium',
  sulfur: 'Soufre', gold: 'Or', uranium: 'Uranium', deuterium: 'Deutérium', aluminium: 'Aluminium',
  phosphor: 'Phosphore', silicon: 'Silicium', crystal_hot: 'Cristal Ignis', crystal_cold: 'Cristal Glace',
  crystal_temperate: 'Cristal Virid', crystal_nox: 'Cristal Nox', steel_l: 'Acier léger',
  steel_h: 'Acier lourd', water: 'Eau', heavy_water: 'Eau lourde', food_1: 'Rations de base',
  food_2: 'Conserves', food_3: 'Repas de culture', med_1: 'Soins de terrain', med_2: 'Soins cliniques',
  med_3: 'Médecine avancée', fuel_cells: 'Piles à combustible', fuel_cold: 'Carburant stellaire froid',
  fuel_hot: 'Carburant stellaire chaud', fuel_gas: 'Carburant stellaire gazeux', junk: 'Débris spatiaux',
};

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
  const date = new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    second: '2-digit', timeZoneName: 'short',
  });
  const grouped = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const resource = (id: string) => {
    const key = id as ResourceId;
    if (!ALL_RESOURCE_IDS.includes(key)) return id.replaceAll('_', ' ');
    return lang === 'fr' ? french[key] : RESOURCES[key].name;
  };
  const quantity = (n: number) => decimal(n, 3, lang) + ' T';
  return {
    resource, quantity, number: (n: number) => grouped.format(n),
    material: (n: number, id: string) => quantity(n) + ' ' + resource(id),
    price: (n: number) => decimal(n, 6, lang),
    fee: (bp: number) => grouped.format(bp / 100) + ' %',
    date: (value: string) => date.format(new Date(value)),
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
export const available = (p: BoursePosition) => Math.max(0, Math.min(unpledged(p), p.onSiteMt));
export const titleFor = (d: BourseDesk, bodyId: string, give: string) =>
  d.positions.find(p => p.bodyId === bodyId && p.resource === give && unpledged(p) > 0);

export function loadingShips(desk: BourseDesk, trip: BourseTrip) {
  return desk.ships.filter(ship => ship.freeContainers > 0 && ship.bodyId === trip.from.bodyId &&
    (!trip.shipId || trip.shipId === ship.id));
}

export function loadLimit(trip: BourseTrip, ship: Ship | undefined) {
  return Math.min(trip.mT, (ship?.freeContainers ?? 0) * BOURSE_MT_PER_T);
}

export function parcelReward(trip: BourseTrip, mt: number) {
  if (!trip.reward || !trip.mT) return null;
  return Number(BigInt(trip.reward.mT) * BigInt(mt) / BigInt(trip.mT));
}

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
