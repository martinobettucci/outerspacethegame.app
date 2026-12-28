/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/SCHEMA.md §095 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 */
/** The recorded burn of a leg, and the tank that follows from it. */
import {
  flightTank, legProgress, legRate, unearnedPickup,
  type FlightPayment, type FlightTank, type ScoopArc,
} from '@atg/shared';
import type { ShipRow } from './shipDrain.js';

/** As stored in `ships.flight_leg`. The balance is `ships.fuel` itself. */
export interface PaidLeg extends Pick<FlightPayment, 'id' | 'draws' | 'bends'> {
  scoop?: { grade: string; credited: number; limit: number; arcs: ScoopArc[] };
}

export function flownShare(ship: ShipRow, now: number): number {
  return legProgress(new Date(ship.departed_at).getTime(), new Date(ship.arrives_at).getTime(), now,
    ship.flight_leg?.bends);
}

/** Units burned per real millisecond at this instant. */
export function burnRate(ship: ShipRow, now: number): number {
  const leg: PaidLeg | null = ship.status === 'transit' ? ship.flight_leg : null;
  const arrival = new Date(ship.arrives_at).getTime();
  if (!leg?.draws || now >= arrival) return 0;
  return legRate(new Date(ship.departed_at).getTime(), arrival, now, leg.bends) *
    leg.draws.reduce((sum, { units }) => sum + units, 0);
}

/** The leg as its owner may read it, without the fields crossed. */
export function ownerPayment(ship: ShipRow, now: number): FlightPayment | undefined {
  return paymentAtShare(ship, flownShare(ship, now));
}

function paymentAtShare(ship: ShipRow, share: number): FlightPayment | undefined {
  const leg: PaidLeg | null = ship.flight_leg;
  if (!leg) return;
  const { scoop, ...paid } = leg;
  const balance = { ...ship.fuel };
  if (!scoop) return { ...paid, balance };
  return { ...paid, balance, scoop: {
    grade: scoop.grade, limit: scoop.limit,
    unearned: unearnedPickup(scoop.credited, scoop.arcs, share),
  } };
}

/** The real tank of a hull under way, or null when it flies no recorded leg.
 * An escort takes the route of its host for its position, never its burn. */
export function tankInFlight(ship: ShipRow, now: number): (FlightTank & { unearned: number }) | null {
  if (ship.status !== 'transit' || !ship.departed_at || !ship.arrives_at) return null;
  return tankAtShare(ship, flownShare(ship, now));
}

/** The wake is rounded up to a clock tick. A stop settles only the exact
 * projected distance, including the fraction of a pickup already earned. */
export function tankAtShare(ship: ShipRow, share: number): (FlightTank & { unearned: number }) | null {
  const payment = ship.flight_leg?.draws && paymentAtShare(ship, share);
  if (!payment) return null;
  return {
    ...flightTank(payment.balance, payment.draws, share, payment.scoop),
    unearned: share < 1 ? payment.scoop?.unearned ?? 0 : 0,
  };
}
