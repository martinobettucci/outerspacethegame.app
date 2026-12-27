/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/ANIMATION.md §19 | docs/DAT.md §14.142 */
import type { WorksStage } from '@atg/shared';
import type { Machines } from './stages';

/** The colony and the inspection play the same moves, from these functions of
 * time alone. Durations are seconds. [TUNE] */
const CRANE = [
  ['lower', 2.6], ['grip', 1.2], ['hoist', 3.4], ['carry', 6.2], ['set', 2.6], ['bolt', 3.2], ['rise', 1.8], ['back', 5], ['wait', 1],
] as const;
export const CRANE_LOOP = CRANE.reduce((sum, [, s]) => sum + s, 0);
const DIG = [['scoop', 2.4], ['lift', 1.5], ['turn', 1.7], ['tip', 1.3], ['back', 1.9], ['reach', 1.2]] as const;
export const DIG_LOOP = DIG.reduce((sum, [, s]) => sum + s, 0);

const ease = (v: number) => { const u = Math.min(1, Math.max(0, v)); return u * u * u * (u * (u * 6 - 15) + 10); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function clock<K extends string>(track: readonly (readonly [K, number])[], loop: number, seconds: number) {
  let t = ((seconds % loop) + loop) % loop;
  const done = {} as Record<K, number>;
  for (const [name, span] of track) { done[name] = ease(t / span); t -= span; }
  return done;
}

/** Height of a load under the end of its slings. */
export const loadHeight = (stage: WorksStage) => (stage === 'semi' ? 0.016 : 0.0075);
const TRAVEL = 0.052;

export interface CranePose { yaw: number; out: number; drop: number; held: boolean; signal: number }
/** Bearing, trolley and hook of the crane. The next load waits at the pick and
 * the last one lies at its place, so nothing appears or vanishes. */
export function cranePose({ pick, place, y }: NonNullable<Machines['crane']>, stage: WorksStage, seconds: number): CranePose {
  const p = clock(CRANE, CRANE_LOOP, seconds), h = loadHeight(stage);
  const there = p.carry - p.back, down = (top: number) => Math.max(TRAVEL, y - top - h - 0.001);
  const low = p.lower - p.hoist, set = p.set - p.rise;
  return {
    yaw: mix(pick.yaw, place.yaw, there),
    out: mix(pick.out, place.out, there),
    drop: TRAVEL + (down(pick.top) - TRAVEL) * low + (down(place.top) - TRAVEL) * set,
    held: p.grip > 0.5 && p.bolt < 0.5,
    signal: p.carry * (1 - p.bolt),
  };
}

export interface DigPose { yaw: number; arm: number; stick: number; earth: number }
export function digPose({ yaw, dump }: NonNullable<Machines['digger']>, seconds: number): DigPose {
  const p = clock(DIG, DIG_LOOP, seconds), turn = p.turn - p.back;
  return {
    yaw: mix(yaw, dump, turn),
    arm: -0.1 + 0.06 * p.scoop + 0.44 * p.lift - 0.1 * p.tip - 0.4 * p.reach,
    stick: 0.34 - 0.62 * p.scoop + 0.05 * p.lift + 0.72 * p.tip - 0.15 * p.reach,
    earth: Math.min(1, 2 * p.scoop) * (1 - p.tip),
  };
}
