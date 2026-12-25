/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Which services a world still offers while it is being suspended.
 *
 * Restrictions only ever tighten (active, then packing, then sealed), so each
 * service needs a single fact: the last stage at which it remains open.
 * Anything unrecognised is denied.
 */
import { refusals, type Notice } from '@atg/shared';

export type SuspensionMode = 'active' | 'packing' | 'sealed';

export type Access =
  | 'production'
  | 'newMarket'
  | 'newCustody'
  | 'outbound'
  | 'guestPickup'
  | 'hostSupply'
  | 'civilLanding'
  | 'externalFlight'
  | 'observation'
  | 'crossingPaid'
  | 'crossingFree'
  | 'combat'
  | 'foreclose'
  | 'garrison'
  | 'staff'
  | 'departure'
  | 'install'
  | 'credits'
  | 'exodus';

type Stage = 0 | 1 | 2;

const ACTIVE_ONLY = 0;
const THROUGH_PACKING = 1;
const ALWAYS = 2;

const STAGE_BY_MODE: Readonly<Record<SuspensionMode, Stage>> = {
  active: 0,
  packing: 1,
  sealed: 2,
};

/** Last stage at which each service stays open. The wording lives in the shared refusals.
 * `Record` makes a missing row a compile-time error. */
const SERVICE_BY_ACCESS: Readonly<Record<Access, Stage>> = {
  production: THROUGH_PACKING,
  newMarket: ACTIVE_ONLY,
  newCustody: ACTIVE_ONLY,
  outbound: ALWAYS,
  guestPickup: ALWAYS,
  hostSupply: THROUGH_PACKING,
  civilLanding: THROUGH_PACKING,
  externalFlight: ALWAYS,
  observation: ALWAYS,
  crossingPaid: THROUGH_PACKING,
  crossingFree: ALWAYS,
  combat: ALWAYS,
  foreclose: ALWAYS,
  garrison: THROUGH_PACKING,
  staff: THROUGH_PACKING,
  departure: ALWAYS,
  install: THROUGH_PACKING,
  credits: THROUGH_PACKING,
  exodus: ACTIVE_ONLY,
};

// Maps neither inherit keys ('constructor') nor coerce them (['active']), so
// malformed runtime input always misses and is denied.
const stages: ReadonlyMap<string, Stage> = new Map(Object.entries(STAGE_BY_MODE));
const services: ReadonlyMap<string, Stage> = new Map(Object.entries(SERVICE_BY_ACCESS));

/** True when `action` must be refused. Unknown modes and actions are refused. */
export function deniedDuring(mode: SuspensionMode, action: Access): boolean {
  const stage = stages.get(mode);
  const service = services.get(action);
  return stage === undefined || service === undefined || stage > service;
}

/**
 * A visitor-safe refusal, or null when the service is allowed.
 * The text is the same whichever mode caused the refusal.
 */
export function serviceRefusal(mode: SuspensionMode, action: Access): Notice | null {
  if (!deniedDuring(mode, action)) return null;
  return services.has(action) ? refusals.services[action] : refusals.services.unknown;
}
