/** @spec docs/BACKLOG.md#O1-57 | docs/GAME_BOOK.md §§9, 14, 17 | docs/DESIGN_GUIDE.md §§5.1, 8.6 | docs/DAT.md §14.77 | docs/DESIGN_SYSTEM_APP.md §14.92 | docs/MANUAL_PLAN.md §10.74 */
import { spaceportDocks, type HullSize } from '@atg/shared';
import type { PlanetBuilding, PlanetDocks } from '../api';
import type { Craft } from './whereabouts';

const sizes: readonly HullSize[] = ['s', 'm', 'l'];
const rank = (size: HullSize) => sizes.indexOf(size);

/** The real berths of one port, smallest first. An index is stable from one
 * level to the next, so an upgrade never moves a hull. */
export function portBerths(level: number): HullSize[] {
  const docks = spaceportDocks(level);
  return sizes.flatMap((size) => Array.from({ length: docks[size] }, () => size));
}

type Building = Pick<PlanetBuilding, 'id' | 'key' | 'level' | 'status' | 'upgradeTo'>;
export interface Port {
  id: string;
  level: number;
  /** Only an open port counts for the server. A closed one keeps its hulls. */
  open: boolean;
}
/** A first construction site has no berth. An upgrade keeps the old ones. */
export const isStanding = (b: Pick<Building, 'status' | 'upgradeTo'>) =>
  b.status !== 'constructing' || b.upgradeTo != null;
export function standingPorts(buildings: readonly Building[]): Port[] {
  return buildings
    .filter((b) => b.key === 'spaceport' && isStanding(b))
    .map((b) => ({ id: b.id, level: b.level, open: b.status === 'active' }))
    .sort((a, b) => Number(b.open) - Number(a.open) || (a.id < b.id ? -1 : 1));
}

export interface Guest {
  id: string;
  size: HullSize;
  /** A foreign hull: the port counts it and says nothing more about it. */
  visitor: boolean;
}
/** Own hulls by identity, then the visitors that the port only counts. */
export function berthGuests(
  own: readonly Pick<Craft, 'id' | 'hullSize'>[],
  docks: PlanetDocks | null | undefined,
): Guest[] {
  const guests: Guest[] = [];
  for (const { id, hullSize } of own)
    if (hullSize === 's' || hullSize === 'm' || hullSize === 'l')
      guests.push({ id, size: hullSize, visitor: false });
  let left = docks?.visitors ?? 0;
  for (const size of sizes) {
    const mine = guests.filter((g) => !g.visitor && g.size === size).length;
    const others = Math.min(left, Math.max(0, (docks?.occupied[size] ?? 0) - mine));
    for (let i = 0; i < others; i++) guests.push({ id: `visitor-${size}-${i}`, size, visitor: true });
    left -= others;
  }
  return guests;
}

export interface Berth {
  portId: string;
  index: number;
  size: HullSize;
  guest: Guest | null;
}
export interface BerthPlan {
  berths: Berth[];
  /** Hulls on the world that no berth can take. */
  overflow: Guest[];
}

function fill(ports: readonly Port[], guests: readonly Guest[], previous?: BerthPlan): BerthPlan {
  const berths: Berth[] = ports.flatMap((port) =>
    portBerths(port.level).map((size, index) => ({ portId: port.id, index, size, guest: null })),
  );
  const waiting = new Map(guests.map((g) => [g.id, g]));
  for (const old of previous?.berths ?? []) {
    const guest = old.guest && waiting.get(old.guest.id);
    const berth = berths.find((b) => b.portId === old.portId && b.index === old.index);
    if (!guest || !berth || berth.guest || rank(guest.size) > rank(berth.size)) continue;
    berth.guest = guest;
    waiting.delete(guest.id);
  }
  // Large hulls first, each on the smallest berth that takes it. This is the
  // same overflow rule as the landing check on the server.
  const queue = [...waiting.values()].sort(
    (a, b) =>
      rank(b.size) - rank(a.size) || Number(a.visitor) - Number(b.visitor) || (a.id < b.id ? -1 : 1),
  );
  const overflow: Guest[] = [];
  for (const guest of queue) {
    const berth = sizes
      .slice(rank(guest.size))
      .flatMap((size) => berths.filter((b) => b.size === size && !b.guest))[0];
    if (berth) berth.guest = guest;
    else overflow.push(guest);
  }
  return { berths, overflow };
}

/** One hull per berth. A hull keeps its berth between two readings, unless
 * that would leave another one outside while a place exists. */
export function assignBerths(
  ports: readonly Port[],
  guests: readonly Guest[],
  previous?: BerthPlan,
): BerthPlan {
  const fresh = fill(ports, guests);
  if (!previous) return fresh;
  const kept = fill(ports, guests, previous);
  return kept.overflow.length > fresh.overflow.length ? fresh : kept;
}

/** Per port: hulls on berths and berths. The overflow belongs to the world
 * and is shown once, on the first port. */
export function portLoads(plan: BerthPlan, ports: readonly Port[]) {
  return ports.map((port, i) => {
    const own = plan.berths.filter((b) => b.portId === port.id);
    return {
      portId: port.id,
      taken: own.filter((b) => b.guest).length,
      berths: own.length,
      overflow: i ? 0 : plan.overflow.length,
    };
  });
}
