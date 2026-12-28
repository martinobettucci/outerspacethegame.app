/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 | docs/SCHEMA.md §153 */
import {
  legInstant, lineFlyingDays, lineMeetings, LINE_STOP_DAYS, planTrip, unearnedPickup, type TripPace,
  type FlightProgress, type LegBend, type LineEnd, type LineJourney, type LineToll, type LineWorld,
} from '@atg/shared';
import type { PaidLeg } from './paidLeg.js';

/** A muster and its reinforcement watch use the same available arrival.
 * The due_at in storage remains the scheduler's receipt until resumption. */
export const missionArrival = `CASE WHEN outcome='flying' AND EXISTS (
  SELECT FROM fleet_passages p JOIN ships s ON s.id=p.ship_id
    WHERE p.expedition_id=fleet_expeditions.id AND NOT p.released
      AND s.owner_id=fleet_expeditions.owner_id AND
      (s.line_course->'held'->>'reason'<>'day' OR s.line_course->'held'->>'returning'='true')
) THEN NULL ELSE due_at END`;

export type Held = NonNullable<LineJourney['held']> & {
  opened?: boolean;
  /** The unused part of the original pickup. Never sent to a reader. */
  scoop?: PaidLeg['scoop'];
  /** The ruler who asked for this unpaid toll. */
  creditor?: string;
};

/** One wave per simultaneous departure. The launch chart and the history
 * survive the next wave. A discovery joins known, never the launch chart. */
export interface LineCourse {
  wave: string;
  from: LineEnd;
  to: LineEnd;
  known: (LineWorld & { surprise?: boolean })[];
  served: string[];
  share: number;
  dayMs: number;
  arrival: number;
  reserve: number;
  /** A boost runs out on the clock. A gravity assist is paid once for this leg. */
  paces?: readonly TripPace[];
  sling?: number;
  free: boolean;
  held?: Held;
  receipt?: string;
}

export type LineLaunch = {
  wave: string;
  first: boolean;
  known: LineCourse['known'];
  /** Only the stop controller may depart a held hull. */
  leaving?: boolean;
  continued?: LineCourse;
  free?: boolean;
};

/** A separate escort never chases its leader past the signed fix. No
 * matching course means the original rendezvous check still decides. */
export function meetingAt(point: FlightProgress['course'], leader?: LineCourse | null) {
  if (!point || !leader || leader.held?.returning || point.x !== leader.to.x || point.y !== leader.to.y) return;
  if (leader.held && leader.held.reason !== 'day') return null;
  return Math.max(point.at, leader.arrival);
}

export function lineView(
  order?: LineCourse | null, currentPrice?: LineToll | null, nowMs?: number,
): LineJourney | undefined {
  if (!order || (!order.known.length && !order.held && !order.free && !order.served.length)) return;
  const { from, to, known, served, held, free, arrival } = order;
  const stops = lineMeetings(from, to, known, served).map(({ world: { id, name, x, y, toll } }) =>
    ({ id, name, x, y, ...(toll && !free && { toll }) }));
  const { scoop: _scoop, creditor: _owner, opened: _opened, ...visible } = held ?? {} as Held;
  // A new price is never applied to a paid passage. A cancelled price lets
  // the captain choose to continue without first signing a stale charge.
  if (held && !held.paid && currentPrice !== undefined) {
    visible.world = { ...held.world, toll: currentPrice ?? undefined };
    if (!currentPrice) {
      visible.paid = true;
      if (visible.reason === 'toll') visible.reason = !held.extended && (nowMs ?? 0) < held.until ? 'day' : 'orders';
    }
  }
  return { from, to, stops, free, arrival: held && (held.reason !== 'day' || held.returning) ? null : arrival,
    ...(held && { held: visible }) };
}

export function courseShares({ from, to, known, served, share }: Pick<LineCourse, 'from' | 'to' | 'known' | 'served' | 'share'>) {
  return lineMeetings(from, to, known, served)
    .filter(hit => hit.share >= share && hit.world.id !== from.id && hit.world.id !== to.id)
    .map(hit => (hit.share - share) / (1 - share));
}

export function stopDelayMs(distance: number, shares: number[], paces: readonly TripPace[] | undefined, dayMs: number) {
  if (!shares.length) return 0;
  const lostBoost = paces && paces.length > 1
    ? lineFlyingDays(distance, paces, shares) - planTrip(distance, paces).days : 0;
  return Math.round(dayMs * (shares.length * LINE_STOP_DAYS + Math.max(0, lostBoost)));
}

export function lineEta(order: LineCourse, arrival: number) {
  const { from, to, share } = order;
  const distance = Math.hypot(to.x - from.x, to.y - from.y) * (1 - share);
  return arrival + stopDelayMs(distance, courseShares(order), order.paces, order.dayMs);
}

export interface LineClock { depart: number; arrival: number; bends?: LegBend[] }
export interface LineMoment { kind: 'sight' | 'stop'; at: number; world: LineWorld; share: number }

function lineTick(order: LineCourse, clock: LineClock, share: number) {
  const part = (share - order.share) / (1 - order.share);
  return Math.max(clock.depart, Math.min(clock.arrival - 1,
    Math.ceil(legInstant(clock.depart, clock.arrival, part, clock.bends))));
}

/** Ignore a world that moved behind the hull after it flew past. Only a
 * projection between the first overdue survey and this order can block it. */
export function stopBeforeTurn(
  order: LineCourse, clock: LineClock, worlds: LineWorld[], alarm: number, now: number,
) {
  const { from, to, served } = order;
  return lineMeetings(from, to, worlds, served).some(({ world, share }) => {
    if (share < order.share || world.id === from.id || world.id === to.id) return false;
    const at = lineTick(order, clock, share);
    return alarm <= at && at <= now;
  });
}

/** Only the worker sees this list. One next alarm, at the entry into sight
 * or at the projection. Keep the original segment even at two equal projections.
 * Round up the entry so a contact never precedes its radar by a fraction of a tick. */
export function lineMoment(
  order: LineCourse, clock: LineClock, worlds: LineWorld[], radius: number, now = clock.depart,
): LineMoment | null {
  const { from, to, served, known } = order;
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  let next: LineMoment | null = null;
  for (const { world, share } of lineMeetings(from, to, worlds, served)) {
    if (share < order.share || world.id === from.id || world.id === to.id) continue;
    const stop = lineTick(order, clock, share);
    if (stop < now) continue;
    const sight = !known.some(w => w.id === world.id && w.x === world.x && w.y === world.y);
    const offset = ((world.x - from.x) * (to.y - from.y) - (world.y - from.y) * (to.x - from.x)) / length;
    const enter = share - Math.sqrt(Math.max(0, radius * radius - offset * offset)) / length;
    const at = sight ? Math.max(now, lineTick(order, clock, enter)) : stop;
    if (!next || at < next.at || (at === next.at && sight && next.kind !== 'sight'))
      next = { kind: sight ? 'sight' : 'stop', at, world, share };
  }
  return next;
}

export function remainingScoop(scoop: PaidLeg['scoop'], share: number): PaidLeg['scoop'] {
  if (!scoop || share >= 1) return;
  const credited = unearnedPickup(scoop.credited, scoop.arcs, share);
  if (!(credited > 0)) return;
  const arcs = scoop.arcs.filter(a => a.to > share).map(a => ({
    from: Math.max(0, a.from - share) / (1 - share), to: (a.to - share) / (1 - share),
    units: a.units * (a.to - Math.max(share, a.from)) / (a.to - a.from),
  }));
  return { ...scoop, credited, arcs };
}
