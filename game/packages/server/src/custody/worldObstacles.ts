/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Decides whether a world may enter hibernation, from one snapshot of its state.
 *
 * Pure and fail closed: only an own property that is exactly `false` clears an
 * obstacle. A missing, inherited or non-boolean flag counts as an obstacle.
 * The result is only as fresh as the snapshot, so evaluate it again at commit.
 */
import { refusals, type Notice } from '@atg/shared';

/** Priority order, most decisive first. `WorldObstacles` is derived from it. */
const PRIORITY = [
  'home',
  'dead',
  'pending',
  'titleLost',
  'underAttack',
  'inTransfer',
  'inCustody',
  'pledges',
  'openMarket',
  'outstandingContract',
  'alreadyHeld',
] as const;

/** One required boolean per obstacle; `true` means the obstacle is present. */
export type WorldObstacles = Record<(typeof PRIORITY)[number], boolean>;

/**
 * - `none`: eligible.
 * - `info`: nothing to fix, the request is redundant or already under way.
 * - `warning`: ineligible, without a threat to the world or its ownership.
 * - `critical`: the world or control over it is lost, threatened or unverifiable.
 */
export type WorldRisk = 'none' | 'info' | 'warning' | 'critical';

const RISKS: Readonly<Record<keyof WorldObstacles, WorldRisk>> = {
  home: 'warning',
  dead: 'critical',
  pending: 'info',
  titleLost: 'critical',
  underAttack: 'critical',
  inTransfer: 'warning',
  inCustody: 'critical',
  pledges: 'warning',
  openMarket: 'warning',
  outstandingContract: 'warning',
  alreadyHeld: 'info',
};

/** Returns the flag, or `undefined` when it is absent, inherited or not a boolean. */
function readFlag(state: unknown, code: keyof WorldObstacles): boolean | undefined {
  if (typeof state !== 'object' || state === null || !Object.hasOwn(state, code)) {
    return undefined;
  }
  const value = (state as Readonly<Record<string, unknown>>)[code];
  return typeof value === 'boolean' ? value : undefined;
}

/** True when every flag is an own boolean. Unrelated extra properties are ignored. */
export function isWorldObstacles(value: unknown): value is WorldObstacles {
  return PRIORITY.every((code) => readFlag(value, code) !== undefined);
}

/** Every obstacle present, in priority order. Unreadable flags are included. */
export function allObstacles(state: Readonly<WorldObstacles>): (keyof WorldObstacles)[] {
  return PRIORITY.filter((code) => readFlag(state, code) !== false);
}

/** The highest-priority obstacle, or `null` only when every flag is `false`. */
export function worldObstacle(state: Readonly<WorldObstacles>): keyof WorldObstacles | null {
  return PRIORITY.find((code) => readFlag(state, code) !== false) ?? null;
}

/** Player-facing remedy. Unknown codes and unreadable snapshots get the unverified copy. */
export function worldRefusal(code: keyof WorldObstacles): Notice {
  return Object.hasOwn(RISKS, code) ? refusals.worlds[code] : refusals.worlds.unverified;
}

/** The worst severity among all obstacles, which may exceed that of the first one. */
export function worldRisk(state: Readonly<WorldObstacles>): WorldRisk {
  if (!isWorldObstacles(state)) return 'critical';
  const present = allObstacles(state).map((code) => RISKS[code]);
  const worstFirst = ['critical', 'warning', 'info'] as const;
  return worstFirst.find((risk) => present.includes(risk)) ?? 'none';
}
