/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/DESIGN_SYSTEM_APP.md §14.233 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import type { BuildingKey } from './buildings.js';
import type { Needs } from './crewSupplies.js';
import type { DescentPlan } from './descent.js';
import type { GroundBattle, GroundOrder } from './groundAssault.js';
import type { LeafletAnswer, LeafletReading } from './groundLeaflet.js';
import type { GroundParty } from './groundParty.js';
import type { ResourceBundle } from './resources.js';
import type { TradeTargets } from './trades.js';

/** The named people are a subset of the existing passengers, never extra crew. */
export interface GroundManifest {
  id: string;
  origin: string;
  operationId?: string;
  containers: number;
  aboard: GroundParty;
  lost: GroundParty;
}
export type PartyDraft =
  | { kind: 'load'; shipId: string; bodyId: string; trades: TradeTargets; operationId?: string }
  | { kind: 'return'; shipId: string; bodyId: string; partyId: string };

export type GroundRequest =
  | { action: 'review'; draft: PartyDraft }
  | { action: 'confirm'; shipId: string; reviewId: string }
  | { action: 'standing'; bodyId: string; version: number; instructions: GroundOrder }
  | { action: 'land'; bodyId: string; shipId: string; partyId: string; actorId: string; priority: string[] }
  | { action: 'relieve'; operationId: string; version: number; shipId: string; partyId: string }
  | { action: 'defend'; operationId: string; version: number; instructions: GroundOrder }
  | { action: 'offer'; operationId: string; version: number }
  | { action: 'answer'; operationId: string; version: number; answer: LeafletAnswer }
  | { action: 'priorities'; operationId: string; version: number; priority: string[] }
  | { action: 'withdraw'; operationId: string; version: number };

export interface PartyReview {
  reviewId: string;
  draft: PartyDraft;
  party: GroundParty;
  capacity: number;
  containers: number;
  needs: Needs;
  remaining: TradeTargets;
  pupilsLost: number;
  vacancies: { buildingId?: string; workId?: string; count: number }[];
  /** Net daily output before and after the shift changes, including local use. */
  before: ResourceBundle;
  after: ResourceBundle;
}

export interface GroundContact { id: string; key: BuildingKey; level: number }
export interface GroundReading {
  id: string;
  bodyId: string;
  name: string;
  side: 'attack' | 'defence';
  version: number;
  phase: 'descent' | GroundBattle['outcome'];
  hour: number;
  nextAt?: number;
  leaflet?: LeafletReading;
  roll: GroundParty;
  lost: GroundParty;
  priority: string[];
  /** A defender's own call. Absent on the attacker's wire. */
  instructions?: GroundOrder;
  /** A live defender only. False distinguishes the fallback or spent roll. */
  callPending?: boolean;
  /** A list of surveyed contacts, never a list of eligible votes. */
  contacts: (GroundContact & { control?: number; posted?: TradeTargets; lost?: number })[];
  /** The attacker's own M, with the Civil receipts below. */
  actorId?: string;
  landings?: { shipId: string; phase: 'descent' | 'turned' | 'wreck' | 'waiting' | 'ashore';
    manifest: GroundManifest; plan: DescentPlan }[];
}

export interface GroundDesk {
  nowMs: number;
  timeScale: number;
  carriers: { shipId: string; name: string; bodyId: string | null; capacity: number;
    /** Only while waiting at the owner's port, in real milliseconds. */
    quayOpensAt?: number; contacts: GroundContact[]; manifest?: GroundManifest; descent?: DescentPlan }[];
  worlds: { bodyId: string; name: string; version: number; instructions: GroundOrder;
    /** Whole seats after the home reserve. Null without an active port. */
    portLimit: number | null; available: TradeTargets; contacts: GroundContact[] }[];
  operations: GroundReading[];
}
export type GroundReply = PartyReview | { accepted: true; operationId?: string; partyId?: string };
