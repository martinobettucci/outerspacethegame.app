/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §12 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14/25 | docs/DAT.md §14.84 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
import type { CombatSide, CombatWatch, ShipContact } from './combat.js';
import type { CompanyHull } from './company.js';
import type { HomeShortage, SupplyLine } from './founding.js';
import { samePosition } from './orbitals.js';
import { lineFlyingDays, lineMeetings } from './lineStops.js';
import { pacesAfter, type TripPace } from './trip.js';
import type { Vec2 } from './types.js';

export interface CommandFleet {
  id: string;
  name: string;
  revision: number;
  members: string[]; // leader first, then succession
}
export type FleetRevision = Pick<CommandFleet, 'id' | 'revision'>;
export type DraftFleet = Pick<CommandFleet, 'name' | 'members'> & { current?: FleetRevision };
export type ExpeditionWing = { solo: string } | { group: FleetRevision };
export type Objective =
  | { kind: 'point'; x: number; y: number }
  | { kind: 'orbit'; bodyId: string }
  | { kind: 'relief'; battleId: string }
  | { kind: 'vengeance'; sightingId: string; extraPc: number; reserve: number };
export interface ExpeditionDraft {
  wing: ExpeditionWing;
  goal: Objective;
  /** Hulls a Crusader of the wing must not take along (O2.43). */
  keepBehind?: string[];
}
export interface ThreatRecord {
  id: string;
  name: string;
  attacker: string;
  victim: string;
  observedAt: number;
  /** Only a fresh authorized echo binds an old event to a command target. */
  contactId?: string;
}
export type SortieSignal =
  | 'flying'
  | 'arrived'
  | 'joined'
  | 'late'
  | 'interrupted'
  | 'lost'
  | 'engaged'
  | 'reserve'
  | 'stopped'
  | 'refused';
export interface SortieLog {
  id: string;
  name: string;
  kind: 'course' | 'relief' | 'vengeance';
  startedAt: number;
  /** No arrival while a stop waits for a decision, supplies or the end of a battle. */
  dueAt: number | null;
  leg: number;
  result: SortieSignal;
  battleId?: string;
}
export interface FleetDesk {
  wings: CommandFleet[];
  battles: CombatWatch[];
  contacts: Pick<ShipContact, 'id' | 'name' | 'ownerName' | 'protected' | 'hostile'>[];
  records: ThreatRecord[];
  missions: SortieLog[];
}
export interface DepartureCheck {
  /** Worst case with no help from the planet. */
  lineReserve?: ReturnType<typeof import('./lineStops.js').lineReserves>;
  id: string;
  name: string;
  speed: number;
  fuelType: string;
  consumed: number;
  loaded: number;
  remaining: number;
  days: number | null;
  crew: number;
  /** The founding supplies that this expedition takes at departure, line by
   * line. A later check of the order compares only their presence.
   * @spec docs/BACKLOG.md#O6-49 | docs/DAT.md §14.88, §14.98 */
  foundingSupplies?: Pick<SupplyLine, 'key' | 'tons'>[];
}
export const FLEET_REVIEW_MS = 5 * 60_000;
export interface DeparturePlan {
  /** Calendar instant of the review when signature life uses a separate clock. */
  reviewedAt?: number;
  stops?: import('./lineStops.js').LineWorld[];
  stopMs?: number;
  expiresAt: number;
  label: string;
  from: Vec2;
  to: Vec2;
  distance: number;
  /** Speed at departure, set by the slowest hull. */
  speed: number;
  /** Successive speeds, only when a primer boost sets the first one. */
  paces?: TripPace[];
  delayMs: number;
  arrivals: number;
  firstRound?: number;
  intervalMs?: number;
  firstShot?: number;
  camp?: CombatSide;
  charges: DepartureCheck[];
  /** What leaves with a Crusader of the wing, and what stays (O2.43). */
  company?: CompanyHull[];
  /** What this departure leaves too low on the world it leaves (O6.49). */
  home?: { id: string; name: string; low: HomeShortage[] };
  signature: string;
  instant: boolean;
}
type FlightTiming = Pick<DeparturePlan, 'reviewedAt' | 'delayMs' | 'distance' | 'paces' | 'expiresAt' | 'stopMs' | 'from' | 'to' | 'stops'>;
/** Calendar duration of the flight if it leaves now. A primer boost keeps
 * running out while the captain reads, so the trip gets longer. */
export function flightDelay(
  { delayMs, distance, paces, expiresAt, reviewedAt, stopMs = 0, from, to, stops }: Pick<FlightTiming, 'delayMs'> & Partial<FlightTiming>, now: number,
): number {
  // An order carried out on the spot has no flight to lengthen.
  if (!paces || !distance || delayMs <= 0 || expiresAt === undefined) return delayMs;
  const shares = from && to && stops ? lineMeetings(from, to, stops).map(m => m.share) : [];
  const planned = lineFlyingDays(distance, paces, shares);
  const waited = Math.max(0, now - (reviewedAt ?? expiresAt - FLEET_REVIEW_MS));
  const dayMs = (delayMs - stopMs) / planned;
  return stopMs + dayMs * lineFlyingDays(distance, pacesAfter(paces, waited / dayMs), shares);
}

/** A captain may leave the review open across several volleys. The time
 * to fly at given speeds stays fixed. A simultaneous arrival still misses that volley. */
export function entryWindow(
  plan: Pick<DeparturePlan, 'firstShot' | 'firstRound' | 'delayMs' | 'intervalMs'> & Partial<FlightTiming>,
  now: number,
) {
  const { firstShot, firstRound, intervalMs } = plan;
  const delayMs = flightDelay(plan, now);
  if (firstShot == null || firstRound == null || !intervalMs || intervalMs <= 0) return null;
  const delta = Math.max(0, Math.floor((now + delayMs - firstShot) / intervalMs) + 1);
  return { round: firstRound + delta, at: firstShot + delta * intervalMs };
}

export type FleetInstruction =
  | { action: 'organize'; draft: DraftFleet }
  | { action: 'dissolve'; group: FleetRevision }
  | { action: 'review'; draft: ExpeditionDraft }
  | { action: 'send'; draft: ExpeditionDraft; signature: string }
  | { action: 'stop'; mission: string };

/** A new estimate may be cheaper and time will pass as the pilot
 * reads it. Neither price nor automatic loading may rise per vessel,
 * even when a different vessel now needs less. The database supplies
 * both snapshots. Admission and signature expiry are checked separately. */
export function withinFlightReview(plan: DeparturePlan, approved: DeparturePlan) {
  const takes = (p: DeparturePlan) =>
    (p.company ?? []).filter((h) => h.follows).map((h) => h.id).sort().join();
  const prices = (p: DeparturePlan) => (p.stops ?? []).map(w =>
    [w.id, w.x, w.y, w.toll?.resource, w.toll?.tons].join('/')).join();
  return (
    prices(plan) === prices(approved) &&
    takes(plan) === takes(approved) &&
    plan.instant === approved.instant &&
    plan.speed === approved.speed &&
    // A boost that ran out since the review changes the trip that was approved.
    plan.paces?.length === approved.paces?.length &&
    plan.camp === approved.camp &&
    plan.charges.length === approved.charges.length &&
    samePosition(plan.from, approved.from) &&
    samePosition(plan.to, approved.to) &&
    plan.charges.every((r, i) => {
      const prior = approved.charges[i]!;
      return (
        r.id === prior.id &&
        r.fuelType === prior.fuelType &&
        r.crew === prior.crew &&
        r.speed === prior.speed &&
        (!r.foundingSupplies || !!prior.foundingSupplies) &&
        r.consumed >= 0 &&
        r.loaded >= 0 &&
        r.consumed <= prior.consumed + 1e-8 &&
        r.loaded <= prior.loaded + 1e-8
      );
    })
  );
}

type Serial = { id: string; category: string };
export type StrikeDetail = { firing: string[]; support: string[]; missing: string[] };
export function strikeDetail(roster: readonly Serial[], fleet: CommandFleet): StrikeDetail {
  const ships = new Map(roster.map((s) => [s.id, s]));
  const detail: StrikeDetail = { firing: [], support: [], missing: [] };
  for (const id of fleet.members) {
    const ship = ships.get(id);
    if (!ship) detail.missing.push(id);
    else if (ship.category === 'combat') detail.firing.push(id);
    else detail.support.push(id);
  }
  return detail;
}

export type DisengagePlan = { eligible: string[]; locked: string[]; leaving: string[] };
export type DisengageStatus = {
  id: string;
  engaged?: string | null;
  mobile: boolean;
  retreating: boolean;
};
/** Only the local part of this formation receives this request. A split
 * fleet may still have members far away or involved in another fight. */
export function withdrawalPlan(
  ships: readonly DisengageStatus[],
  fleet: CommandFleet,
  battle: string,
): DisengagePlan {
  const found = new Map(ships.map((s) => [s.id, s]));
  const plan: DisengagePlan = { eligible: [], locked: [], leaving: [] };
  for (const id of fleet.members) {
    const member = found.get(id);
    if (!member || member.engaged !== battle) continue;
    if (member.retreating) plan.leaving.push(id);
    else if (!member.mobile) plan.locked.push(id);
    else plan.eligible.push(id);
  }
  return plan;
}

export function sameWingSelection(wanted: readonly string[], submitted: readonly string[]) {
  const ids = new Set(submitted);
  return (
    wanted.length > 0 &&
    ids.size === wanted.length &&
    submitted.length === wanted.length &&
    wanted.every((id) => ids.has(id))
  );
}
