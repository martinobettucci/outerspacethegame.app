/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { CRUSADER, HULLS } from '@atg/shared';
import { drawn, type Deck } from './manifest';

export const areas = [
  'bridge', 'quarters', 'stores', 'docks', 'escorts', 'orders', 'article',
  'vehicles', 'probes', 'hulls', 'fittings', 'drive', 'armor', 'battery',
] as const;
export type Area = typeof areas[number];
export type Kind = Area | 'gun' | 'worker' | 'port' | 'warehouse' | 'lock' | 'escort'
  | 'loose' | 'carried' | 'vehicle' | 'part' | 'ticket' | 'item' | 'shield';
/** Metres. The position is at the middle of the footprint, on its floor. */
export type Bounds = { x: number; y: number; z: number; w: number; h: number; d: number };
export type Entry = { id: string; kind: Kind; area: Area; i: number; box?: Bounds };
export type Place = Entry & { box: Bounds };
export const inPicture = (entry: Entry): entry is Place => !!entry.box;
export const levels = { spine: 6.5, port: 1, industry: 2 } as const;
export const shields = ['hot', 'cold', 'radio'] as const;
const box = (x: number, y: number, z: number, w: number, h: number, d: number): Bounds => ({ x, y, z, w, h, d });

/** The picture, picking volumes and keyboard directory use one register. The
 * position of a guest may change. The key to that guest stays with the hull. */
export function register(deck: Deck): Entry[] {
  const entries: Entry[] = [];
  function add(area: Area, bounds: Bounds | undefined, kind: Kind = area, i = 0, name?: string) {
    entries.push({ id: name ?? (area === kind ? area : kind + '-' + i), area, kind, i, box: bounds });
  }
  const { spine, port, industry } = levels;
  add('bridge', box(-48, spine, 0, 34, 31, 22));
  add('quarters', box(-11, spine, 0, 35, 18, 22));
  add('orders', box(21, spine, 0, 23, 12, 21));
  add('fittings', box(58, spine, 0, 44, 2, 21));
  deck.fit.forEach((key, i) => add('fittings', i < drawn.fit
    ? box(42 + (i % 5) * 8, spine + 2, i < 5 ? -5 : 5, 7.7, 7, 8.8) : undefined, 'part', i, 'part-' + key));

  // Three sealed walks on each side. Their full swept volume stays free.
  deck.crew.forEach((_, i) => add('quarters',
    box(-48 + (i % 3) * 48, spine, i < 3 ? 14 : -14, 43, 2.4, 2.6), 'worker', i));
  add('drive', box(-103, -10, 0, 26, 23, 80));
  add('armor', box(106, 0, 0, 38, 6, 19));
  shields.forEach((_, i) => add('armor', box(95 + i * 10, 6, 0, 9.6, 7, 12), 'shield', i));
  for (let i = 0; i < HULLS.combat_l.slots.weapon; i++) {
    const side = i % 2 ? 1 : -1;
    add('battery', i < 2 ? box(-77, spine, side * 6.4, 19, 11, 12)
      : box(95, 0, side * 28, 21, 12, 19), 'gun', i);
  }

  // Low flight apron and the separate waterline outside it.
  CRUSADER.infra.spaceports.forEach((_, i) => add('docks', box((i - 1) * 51.6, port, 24.7, 24, 8, 6), 'port', i));
  add('escorts', box(75, port, 24.7, 12, 9, 6));
  deck.locks.forEach((p, i) => add('docks',
    box((i - (deck.locks.length - 1) / 2) * 8.6, port, 38.4, 8.4, p.draw ? 9 : p.used ? 3.15 : 1.32, 19.5), 'lock', i,
    p.guest ? 'guest-' + p.guest.id : 'lock-' + p.size + p.number));
  deck.escorts.forEach((s, i) => add('escorts', i < drawn.escorts
    ? box(-53 + i * 53, 5 + i * 1.5, 62, 24, 12, 17) : undefined, 'escort', i, 'escort-' + s.id));

  // Reserve, assembly tools, slip and pad occupy the high industrial outrigger.
  const houses = CRUSADER.infra.warehouses, roof = 10.235;
  const storeX = (i: number) => -75 + i * 16;
  houses.forEach((_, i) => add('stores',
    box(storeX(i), industry, -35, 15, roof, 22), 'warehouse', i));
  // These are markers for the common store. A case singles out a kind
  // of article, independent of how many of it are in stock.
  deck.items.forEach(([key], i) => add('stores', i < drawn.itemKinds
    ? box(storeX(i % houses.length) - 1.3, industry + roof, -41.8 + Math.floor(i / houses.length) * 3.4, 5.84, 1.38, 2.82)
    : undefined, 'item', i, 'item-' + key));
  deck.vehicleRows.forEach((row, i) => {
    const n = 1 + deck.vehicleRows.slice(0, i).filter((other) => row === other).length;
    add('vehicles', i < deck.examples.length
      ? box(-31 + i % 3 * 8, industry + 0.22, i < 3 ? -41 : -29, 7.4, 9, 10) : undefined,
    'vehicle', i, 'vehicle-' + row.key + '-' + row.level + '-' + n);
  });
  add('vehicles', box(-4, industry, -35, 12, 13, 22));
  add('article', box(15, industry, -35, 21, 13, 22));
  add('hulls', box(43, industry, -35, 30, 14, 22));
  add('probes', box(71, industry, -35, 21, 2, 22));
  deck.carried.forEach((s, i) => add('probes', i < drawn.carried
    ? box(71, industry + 2, -40 + i * 10, 15, 7, 8) : undefined, 'carried', i, 'carried-' + s.id));
  deck.probes.forEach((s, i) => add('probes', i < drawn.probes
    ? box(49 + i * 18, 6, -60, 13, 7, 12) : undefined, 'loose', i, 'loose-' + s.id));
  deck.ship.crusader.orders.forEach((o, i) => add('orders', undefined, 'ticket', i, 'ticket-' + o.id));
  return entries;
}

export function first(entries: Entry[], area: Area): Place {
  return (entries.find((p) => p.kind === area) ?? entries.find((p) => p.area === area && p.box)) as Place;
}

/** Touching a supporting deck is legal. Entering its interior is not. */
export function overlaps(entries: Entry[]) {
  const conflicts: string[][] = [], places = entries.filter(inPicture);
  places.forEach(({ box: a, id }, i) => {
    for (const { box: b, id: other } of places.slice(i + 1)) {
      if (Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.z - b.z) * 2 < a.d + b.d
        && a.y < b.y + b.h && b.y < a.y + a.h) conflicts.push([id, other]);
    }
  });
  return conflicts;
}
