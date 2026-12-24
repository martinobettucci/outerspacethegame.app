/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
import type { CombatSide, CombatWatch, ShipContact } from './combat.js';
import { samePosition } from './orbitals.js';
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
  dueAt: number;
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
  id: string;
  name: string;
  speed: number;
  fuelType: string;
  consumed: number;
  loaded: number;
  remaining: number;
  days: number | null;
  crew: number;
}
export const FLEET_REVIEW_MS = 5 * 60_000;
export interface DeparturePlan {
  expiresAt: number;
  label: string;
  from: Vec2;
  to: Vec2;
  distance: number;
  speed: number;
  delayMs: number;
  arrivals: number;
  firstRound?: number;
  intervalMs?: number;
  firstShot?: number;
  camp?: CombatSide;
  charges: DepartureCheck[];
  signature: string;
  instant: boolean;
}
/** A captain may leave the review open across several volleys. The time
 * to fly stays fixed. A simultaneous arrival still misses that volley. */
export function entryWindow(
  plan: Pick<DeparturePlan, 'firstShot' | 'firstRound' | 'delayMs' | 'intervalMs'>,
  now: number,
) {
  const { firstShot, firstRound, delayMs, intervalMs } = plan;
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
  return (
    plan.instant === approved.instant &&
    plan.speed === approved.speed &&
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
        r.consumed >= 0 &&
        r.loaded >= 0 &&
        r.consumed <= prior.consumed + 1e-8 &&
        r.loaded <= prior.loaded + 1e-8
      );
    })
  );
}
