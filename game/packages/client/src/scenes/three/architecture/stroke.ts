/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import type { Group } from 'three';
import type { FoodId } from '@atg/shared';
import type { XYZ } from '../atelier';
import type { Crop } from '../crops';
import type { DriveFrame } from './buildingDrive';
import { ease, face, MotionPlan, mountPlans } from './motionPlan';

/** A tool stops before reversing or handing off. Piecewise monotone
 * strokes give the checker all the extrema, including short dwells. */
export type Knot = [at: number, x: number, y: number, z: number, scale?: number];
export type Track = { keys: Knot[]; anchor?: XYZ; flow?: boolean };
export function stroke(track: Track, time: number) {
  const keys = track.keys;
  const t = time % keys[keys.length - 1]![0];
  let i = 1;
  while (keys[i]![0] < t) i++;
  const a = keys[i - 1]!, b = keys[i]!, u = ease((t - a[0]) / (b[0] - a[0]));
  const s = a[4] ?? 1;
  return { x: a[1] + (b[1] - a[1]) * u, y: a[2] + (b[2] - a[2]) * u,
    z: a[3] + (b[3] - a[3]) * u, scale: s + ((b[4] ?? 1) - s) * u };
}
export function reach(track: Track) {
  const low: XYZ = [0, 0, 0], high: XYZ = [0, 0, 0];
  for (const key of track.keys) for (const k of [0, 1, 2] as const) {
    low[k] = Math.min(low[k], key[k + 1]!);
    high[k] = Math.max(high[k], key[k + 1]!);
  }
  return { low, high };
}

// A sixteen-second offset would repeat the plant sway every third
// seat, the vents every sixth and the cooling fan every fifth.
export const processPose = (frame: DriveFrame) => ({
  seconds: frame.seconds, phase: frame.phase, pressure: frame.pressure, engaged: frame.engaged,
  time: frame.seconds + 15.7 * frame.phase, civic: frame.civic, yard: frame.yard, job: frame.job, flight: frame.flight, quotes: frame.quotes,
});
export type ProcessPose = ReturnType<typeof processPose>;

/** The phase offset is carried by the site. No clock belongs to a model. */
export class ProductionLine extends MotionPlan<ProcessPose> {
  private branches: ProductionLine[] = [];
  branch(food: FoodId) {
    const branch = new ProductionLine(this.kit, this.level, food);
    this.branches.push(branch);
    return branch;
  }
  travel(name: string, track: Track, draw: () => void) {
    this.move(name, { kind: 'travel', track, ...reach(track) }, (joint, q) => {
      const { x, y, z, scale: fraction } = stroke(track, q.time);
      if (track.anchor) {
        const scale = track.flow ? fraction * q.engaged : fraction;
        const [u, v, w] = track.anchor;
        joint.transform(x + u * (1 - scale), y + v * (1 - scale), z + w * (1 - scale), scale);
      } else joint.shift(x, y, z);
    }, draw);
  }
  tyre(name: string, pivot: XYZ, r: number, track: Track, draw: () => void) {
    this.move(name, { kind: 'turn', pivot, axis: face, low: -Math.PI, high: Math.PI, track },
      (joint, q) => joint.roll(pivot[0], pivot[1], stroke(track, q.time).x, r), draw);
  }
  attach(model: Group, crops?: readonly Crop[]) {
    const initial: DriveFrame = { phase: 0, seconds: 0, activity: 1, pressure: 0, engaged: 0 };
    const lines = crops && Object.fromEntries(crops.map(c => [c.food, { ...initial, activity: Number(c.works) }]));
    mountPlans(model, [this, ...this.branches], processPose, { ...initial, lines });
  }
}
