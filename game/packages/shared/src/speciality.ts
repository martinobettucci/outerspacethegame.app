/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.97 */
/**
 * What the statistic of a character does. One table for the server, which
 * applies it, and for the card, which prints it: the figure shown is the
 * figure applied.
 *
 * The statistic is the percentage drawn when the pod opens. A pilot is the one
 * case where the effect is a part of it (`settlerTripRisk`). It never adds to
 * an effect already paid by rarity or by a privilege of government. The best
 * holder at a post counts alone. Pilots aboard one ship still add up.
 */
import { SETTLER_TRIP_RISK_BASE, settlerTripRisk } from './colonization.js';
import {
  RARITY_BASELINE_BONUS, RARITY_TIER_INDEX, ROLE_STAT, STAT_ROLL_RANGE, isGovernorGrade,
} from './pods.js';
import type { NpcRole, Rarity } from './types.js';

export type SpecialityEffectKind =
  | 'settlerRisk'
  | 'buildTime'
  | 'studyCost'
  | 'hails'
  | 'houseFeePaid'
  | 'houseFeeEarned'
  | 'batteryFire'
  | 'groundFire';

/** Where the effect lives.
 * aboard: on the ship of the holder. dock: at the port where that ship is docked.
 * world: on a world of its owner, governed by the holder or where that ship is docked.
 * seat: on the world the holder governs. */
export type SpecialityPost = 'aboard' | 'dock' | 'world' | 'seat';

export interface SpecialityEffect {
  kind: SpecialityEffectKind;
  /** A share (0.12 reads 12 %), except for hails, a whole number per window. */
  value: number;
  post: SpecialityPost;
}

/** The best draw at the same precision as a pod. A clipped draw cannot
 * exceed the printed and stored maximum, even by a rounding error. */
export const SPECIALITY_MAX_ROLL = Number(
  (RARITY_BASELINE_BONUS * RARITY_TIER_INDEX.legendary * STAT_ROLL_RANGE[1]).toFixed(6),
);

/** One more hail for each two points of the statistic, one at least. [TUNE] */
export const SPECIALITY_HAILS_PER_ROLL = 50;

export function specialityRoll(role: NpcRole, rolls: Record<string, unknown> | null | undefined): number {
  const roll = Number(rolls?.[ROLE_STAT[role]] ?? 0);
  return Number.isFinite(roll) ? Math.min(SPECIALITY_MAX_ROLL, Math.max(0, roll)) : 0;
}

export function specialityHails(roll: number): number {
  return roll > 0 ? Math.max(1, Math.round(roll * SPECIALITY_HAILS_PER_ROLL)) : 0;
}

const EFFECTS: Record<NpcRole, readonly { kind: SpecialityEffectKind; post: SpecialityPost }[]> = {
  pilot: [{ kind: 'settlerRisk', post: 'aboard' }],
  engineer: [{ kind: 'buildTime', post: 'world' }],
  merchant: [{ kind: 'houseFeePaid', post: 'dock' }, { kind: 'houseFeeEarned', post: 'seat' }],
  diplomat: [{ kind: 'hails', post: 'world' }],
  soldier: [{ kind: 'batteryFire', post: 'aboard' }, { kind: 'groundFire', post: 'seat' }],
  scientist: [{ kind: 'studyCost', post: 'world' }],
};

function effectValue(kind: SpecialityEffectKind, roll: number): number {
  if (kind === 'hails') return specialityHails(roll);
  // The points really removed from the risk, never the draw itself.
  if (kind === 'settlerRisk') return SETTLER_TRIP_RISK_BASE - settlerTripRisk([roll]);
  return roll;
}

/** The effects this person can have, or has at its present post. Empty means
 * that the statistic does nothing there, so nothing is announced. */
export function specialityEffects(person: {
  role: NpcRole;
  rarity: Rarity;
  statRolls: Record<string, unknown> | null | undefined;
  boundHostType?: string | null;
}): SpecialityEffect[] {
  const roll = specialityRoll(person.role, person.statRolls);
  if (!roll || person.boundHostType === 'building') return [];
  const seated = person.boundHostType === 'planet';
  const aboard = person.boundHostType === 'ship';
  return EFFECTS[person.role]
    .filter(({ post }) => (seated ? post === 'world' || post === 'seat'
      : post !== 'seat' || (!aboard && isGovernorGrade(person.rarity))))
    .map(({ kind, post }) => ({ kind, post, value: effectValue(kind, roll) }));
}
