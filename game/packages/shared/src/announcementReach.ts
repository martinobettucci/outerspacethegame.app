/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
import { UNIVERSE_SIZE_PC } from './constants.js';
import { MIN_FLIGHT_PC } from './courseLeg.js';
import { returnPassage } from './flight.js';
import { distancePc, navigablePoint, type Plot } from './orbitals.js';
import { circleCrossings, type SightCircle } from './sightCover.js';
import { slowestPaces } from './trip.js';

export type ReachShip = Parameters<typeof returnPassage>[1];
export interface ReachFleet extends Plot {
  ships: readonly ReachShip[];
}
export interface ReachCaptain {
  fleets: readonly ReachFleet[];
  radar: readonly SightCircle[];
}

/** A wing flies together at its slowest pace. Start with the tightest
 * fuel budget. If food binds, find the last affordable return using the
 * departure review itself (including a primer ending on the way out). */
function flightDisc({ x, y, ships }: ReachFleet, factor: number): SightCircle[] {
  if (!ships.length) return [];
  const paces = slowestPaces(ships.map(s => s.paces));
  let ordinarySpeed = Infinity, fuel = Infinity, crew = Infinity;
  for (const ship of ships) {
    ordinarySpeed = Math.min(ordinarySpeed, ship.ordinarySpeed);
    if (ship.burnPerPc > 0) fuel = Math.min(fuel, ship.usable / ship.burnPerPc);
    crew = Math.min(crew, ship.crewDays ?? Infinity);
  }
  if (!(ordinarySpeed > 0 && fuel > 0 && crew > 0)) return [];
  const leg = { paces, ordinarySpeed, burnPerPc: 1, usable: fuel, crewDays: crew };
  let radius = Math.min(fuel / 2, Math.SQRT2 * UNIVERSE_SIZE_PC * factor);
  if (!returnPassage(radius, leg).returnReady) {
    let high = radius;
    radius = 0;
    for (let n = 0; n < 54; n++) {
      const trial = (radius + high) / 2;
      if (returnPassage(trial, leg).returnReady) radius = trial;
      else high = trial;
    }
  }
  radius /= factor;
  return radius >= MIN_FLIGHT_PC ? [{ x, y, radius }] : [];
}

const touches = (a: SightCircle, b: SightCircle) => distancePc(a, b) <= a.radius + b.radius;
const clearance = ({ x, y }: Plot): SightCircle => ({ x, y, radius: MIN_FLIGHT_PC });
const edge = UNIVERSE_SIZE_PC * (1 - Number.EPSILON);
const limits = [0, edge];

/** The leftmost legal point (lowest if tied) is a circle extremum, a
 * crossing of two boundaries or a chart corner. Include the forbidden
 * interiors too: their rims can bound a pocket wholly inside the lens.
 * The tolerance covers projection of intersections at the chart edge. */
function freePoint(a: SightCircle, b: SightCircle, scope: SightCircle, bodies: readonly Plot[]) {
  const inside = [a, b, scope];
  const outside = [clearance(a), clearance(b)];
  for (const body of bodies) {
    const rim = clearance(body);
    if (inside.every(c => touches(c, rim))) outside.push(rim);
  }
  const legal = (p: Plot) => navigablePoint(p)
    && inside.every(c => distancePc(c, p) <= c.radius + 1e-9)
    && outside.every(c => distancePc(c, p) >= c.radius - 1e-9);
  const rims = [...inside, ...outside];
  for (const [i, c] of rims.entries()) {
    if (legal({ x: c.x - c.radius, y: c.y }) || legal({ x: c.x + c.radius, y: c.y })) return true;
    for (let j = 0; j < i; j++) {
      if (circleCrossings(c, rims[j]!).some(legal)) return true;
    }
    for (const line of limits) {
      const dy = Math.sqrt(c.radius ** 2 - (line - c.x) ** 2);
      const dx = Math.sqrt(c.radius ** 2 - (line - c.y) ** 2);
      if (legal({ x: line, y: c.y - dy }) || legal({ x: line, y: c.y + dy })
        || legal({ x: c.x - dx, y: line }) || legal({ x: c.x + dx, y: line })) return true;
    }
  }
  return limits.some(x => limits.some(y => legal({ x, y })));
}

/** Does a common point exist? No target or distance leaves this function.
 * Pass the pair's factor for an announcement, omit it for exact geometry. */
export function canReachEachOther(
  first: ReachCaptain, second: ReachCaptain, bodies: readonly Plot[], distanceFactor = 1,
): boolean {
  if (!Number.isFinite(distanceFactor) || distanceFactor <= 0) return false;
  const left = first.fleets.flatMap(f => flightDisc(f, distanceFactor));
  const right = second.fleets.flatMap(f => flightDisc(f, distanceFactor));
  const radar = [...first.radar, ...second.radar];
  return left.some(a => right.some(b => touches(a, b) &&
    radar.some(s => touches(a, s) && touches(b, s) && freePoint(a, b, s, bodies))));
}
