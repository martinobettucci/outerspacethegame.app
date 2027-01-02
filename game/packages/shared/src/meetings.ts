/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/COMBAT.md §31 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 */
import { GAME_DAY_SECONDS, UNIVERSE_SIZE_PC } from './constants.js';
import { MIN_FLIGHT_PC } from './courseLeg.js';
import { LINE_STOP_DAYS, lineFlyingDays } from './lineStops.js';
import type { Plot } from './orbitals.js';
import type { SightCircle } from './sightCover.js';
import { planTrip, slowestPaces, type TripPace } from './trip.js';

/** [TUNE] Limit appointments on either side. Dates are saved calendar milliseconds. */
export const MEETING_LIMIT = 3;
export const MEETING_WINDOW_DAYS = 1;
export const MEETING_SHIPS = 64;
export const MEETING_HISTORY = 30;
export const MEETING_RECHECK_HOURS = 6;
export const meetingWindow = (date: number, scale: number) => {
  const half = Math.max(1, Math.round(MEETING_WINDOW_DAYS * GAME_DAY_SECONDS * 1000 / scale));
  return { opens: date - half, closes: date + half };
};

/** The caller supplies only this captain's instruments. No hint as to which
 * condition failed belongs in a reply to the other captain. */
export function meetingPoint(p: Plot, own: readonly SightCircle[], bodies: readonly Plot[]) {
  return [p.x, p.y].every(n => Number.isFinite(n) && n >= 0 && n < UNIVERSE_SIZE_PC)
    && own.some(s => Math.hypot(s.x - p.x, s.y - p.y) <= s.radius)
    && !bodies.some(b => Math.hypot(b.x - p.x, b.y - p.y) < MIN_FLIGHT_PC);
}

export interface MeetingLeg {
  id: string;
  paces: TripPace[];
  ordinarySpeed: number;
  burnPerPc: number;
  usable: number;
  crewDays: number | null;
  hoverPerDay: number;
  asleep?: boolean;
}

/** Common speed on the way out. Known stops can outlast a primer.
 * Allow for waiting to the end of the window, then ordinary speed home,
 * without free fuel, a catch on the way or another boost. */
export function meetingTrip(pc: number, legs: MeetingLeg[], shares: number[], now: number, closes: number, scale: number) {
  const day = GAME_DAY_SECONDS * 1000 / scale;
  const paces = slowestPaces(legs.map(l => l.paces));
  const direct = planTrip(pc, paces).days;
  const stops = shares.length * LINE_STOP_DAYS;
  const out = lineFlyingDays(pc, paces, shares) + stops;
  const wait = Math.max(0, (closes - now) / day - out);
  const home = pc / Math.min(...legs.map(l => l.ordinarySpeed)) + stops;
  const arrival = Math.max(now + 1, Math.ceil(now + direct * day)) + Math.round((out - direct) * day);
  const bills = legs.map(l => {
    const outward = pc * l.burnPerPc + stops * l.hoverPerDay;
    const fuel = 2 * outward + wait * l.hoverPerDay;
    const days = out + wait + home;
    return {
      id: l.id, fuel, aboard: l.usable, days, crewDays: l.crewDays,
      fuelShort: l.usable + 1e-9 < fuel,
      storesShort: !!l.asleep || (l.crewDays !== null && l.crewDays <= days),
      waiting: !!l.asleep || l.usable + 1e-9 < outward || (l.crewDays !== null && l.crewDays <= 0),
    };
  });
  // The flight home alone, for a fleet already at the point.
  const wayHome = legs.map(l => ({
    id: l.id, fuelShort: l.usable + 1e-9 < pc * l.burnPerPc + stops * l.hoverPerDay,
    storesShort: !!l.asleep || (l.crewDays !== null && l.crewDays <= home),
  }));
  return { paces, arrival, bills, home, wayHome };
}

/** The commander is first on the signed list. Neither promises nor the
 * last known position of a departed escort count as present. */
export function meetingBerths(
  roster: readonly string[], arrived: ReadonlyMap<string, number>, limit: number,
  window: { opens: number; closes: number }, at: number,
) {
  const commander = arrived.get(roster[0]!);
  if (commander === undefined || commander > at || at < window.opens || at >= window.closes) return [];
  return [...new Set(roster.slice(0, limit))].flatMap(id => {
    const arrival = arrived.get(id);
    return arrival === undefined || arrival > at ? [] : [{ id, since: Math.max(window.opens, commander, arrival) }];
  });
}

export interface MeetingTerms extends Plot { date: number; limit: number }
export interface MeetingStamp { id: string; revision: number }
export interface MeetingDraft { terms: MeetingTerms; ships: string[] }
export type MeetingOrder =
  | ({ kind: 'propose' } & MeetingDraft)
  | ({ kind: 'counter' } & MeetingDraft & MeetingStamp)
  | ({ kind: 'accept'; ships: string[] } & MeetingStamp)
  | ({ kind: 'depart' | 'attack'; review: string } & MeetingStamp)
  | ({ kind: 'decline' | 'withdraw' | 'return' } & MeetingStamp);
export interface MeetingVessel { name: string; issuedName?: import('./ships.js').IssuedName }
export interface MeetingRoster {
  home: (Plot & { id: string; name: string; helped: boolean }) | null;
  ships: (MeetingVessel & { id: string; commander: boolean; category: string; size: string | null })[];
  circles: SightCircle[];
}
export interface MeetingReview {
  home: NonNullable<MeetingRoster['home']>;
  now: number;
  arrival: number;
  bills: ReturnType<typeof meetingTrip>['bills'];
  stops: number;
  review: string;
  /** The account still has its first shield, which a docked ship loses. */
  unshielded?: true;
}
/** What an attack would do, for the captain who thinks of it. Of the other
 * fleet, only the docked count that both captains already read. */
export interface AttackReading {
  ships: (MeetingVessel & { id: string; armed: boolean; docked: boolean })[];
  opposite: number;
  /** The attack ends the first shield of the attacker's account. */
  voids: boolean;
  /** The attack ends the help between two members of one faction. */
  ally: boolean;
  review: string;
}
export interface MeetingAttack {
  mine: boolean;
  battle: string;
  /** This captain still has a ship in the battle. */
  open: boolean;
  /** Arrival of the own commander, null once landed. */
  home: number | null;
}
export interface MeetingPresence {
  mine: boolean;
  commander: MeetingVessel;
  count: number;
  since: number;
  until: number;
}
export type MeetingDecision = 'propose' | 'counter' | 'accept' | 'decline' | 'withdraw' | 'return' | 'expire' | 'end' | 'attack';
export interface MeetingRecord {
  mine: boolean | null;
  kind: MeetingDecision;
  terms: MeetingTerms;
  at: number;
}
export interface Appointment extends MeetingStamp {
  channel: string;
  partner: string;
  terms: MeetingTerms;
  opens: number;
  closes: number;
  mine: boolean;
  phase: 'offered' | 'agreed' | 'ended';
  passage: 'ready' | 'waiting' | 'away' | 'returning' | 'home';
}
export interface MeetingCard extends Appointment {
  /** The other captain sits at the open table. */
  tableCall?: true;
  reviewAgain?: boolean;
  ships: string[];
  home: string | null;
  presence: MeetingPresence[];
  /** Docked ships stand outside the first shield of this account. */
  unshielded?: true;
  /** How this meeting ended, for its two captains alone. */
  attack?: MeetingAttack;
}
export interface MeetingPage {
  current: MeetingCard | null;
  history: MeetingRecord[];
  before: string | null;
}
