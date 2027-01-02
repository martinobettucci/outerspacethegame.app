/** @spec docs/BACKLOG.md#O1-78 | docs/ANIMATION.md §18 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';

export type P3 = readonly [number, number, number];
/** A hand on a thing: its wrist, where its fingers point and where its palm looks. */
export interface Grip { at: P3; fingers: P3; palm: P3; /** Less than 1: the hand is only on its way. */ share?: number }
/** What both hands do, in the frame of the person. `hold` goes from 0, free, to 1, on the thing. */
export interface Hands { left?: Grip; right?: Grip; hold: number; /** How the hands come to it: over an edge, or round the sides. */ by?: 'over' | 'round'; /** How far the back goes with the thing, 0 when it is at rest. */ push?: number }

const m = new T.Matrix4(), side = new T.Vector3();
/** Turn whose first axis is `along` and whose second one is `across`, made square to it. */
export function frameOf(along: T.Vector3, across: T.Vector3, out = new T.Quaternion()) {
  const y = across.clone().addScaledVector(along, -across.dot(along)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(along, y, side.crossVectors(along, y)));
}
/** Two bones and the joint between them, as they are drawn at rest. */
export class Limb {
  readonly upper: number; readonly lower: number;
  private rest1: T.Quaternion; private rest2: T.Quaternion;
  constructor(a: T.Vector3, b: T.Vector3, pole: T.Vector3) {
    this.upper = a.length(); this.lower = b.length();
    const d1 = a.clone().normalize(), d2 = b.clone().normalize();
    this.rest1 = frameOf(d1, pole.clone().cross(d1)).invert(); this.rest2 = frameOf(d2, pole.clone().cross(d2)).invert();
  }
  get reach() { return this.upper + this.lower - 0.003; }
  /** Turns of both bones, so that the end lies on `to` and the joint points at `pole`. */
  solve(from: T.Vector3, to: T.Vector3, pole: T.Vector3, q1: T.Quaternion, q2: T.Quaternion) {
    const { upper: a, lower: b } = this, way = to.clone().sub(from), far = way.length() || 1e-6, d = Math.min(this.reach, Math.max(Math.abs(a - b) + 0.03, far));
    way.divideScalar(far);
    const out = pole.clone().addScaledVector(way, -pole.dot(way));
    if (out.lengthSq() < 1e-8) out.set(0, 0, 1).addScaledVector(way, -way.z);
    out.normalize();
    const u = (a * a + d * d - b * b) / (2 * d), v = Math.sqrt(Math.max(0, a * a - u * u)), hinge = out.clone().cross(way);
    const d1 = way.clone().multiplyScalar(u).addScaledVector(out, v).normalize(), d2 = way.clone().multiplyScalar(d - u).addScaledVector(out, -v).normalize();
    frameOf(d1, hinge, q1).multiply(this.rest1); frameOf(d2, hinge, q2).multiply(this.rest2);
  }
}

/** Small case, carried in front of the body: 0.52 m wide, 0.34 m high, 0.36 m deep. */
export const CASE = { x: 0.52, y: 0.34, z: 0.36 } as const;
/** Where a case is carried, in the frame of the person. */
export const CARRY: P3 = [0, 1.12, 0.41];
/** Both hands on the sides of a case. */
export const caseGrip = ([x, y, z]: P3, hold: number): Hands => {
  const hand = (s: number): Grip => ({ at: [x + s * (CASE.x / 2 + 0.06), y - 0.03, z - 0.07], fingers: [0, -0.3, 1], palm: [-s, 0, 0] });
  return { left: hand(1), right: hand(-1), hold, by: 'round' };
};
/** The left hand carries the slate from below; the right one writes on it, or is free. */
export const SLATE: P3 = [0.05, 1.15, 0.34];
/** `write` goes from 0, a free right hand, to 1. */
export const slateGrip = (tap: number, write: number): Hands => ({
  left: { at: [0.215, 1.1, 0.26], fingers: [-0.8, 0, 0.6], palm: [0, 1, 0.12] },
  right: { share: write, at: [-0.1, 1.255 + tap * 0.02, 0.285], fingers: [0.62, -0.42, 0.55], palm: [0.2, -0.8, -0.3] },
  hold: 1, by: 'round',
});
/** Both hands on the rim of a wheel, at ten to two. `lean` is the tilt of the wheel. */
export const wheelGrip = ([x, y, z]: P3, radius: number, lean: number): Hands => {
  const hand = (s: number): Grip => ({ at: [x + s * (radius + 0.045), y + 0.048 - Math.sin(lean) * 0.02, z - 0.055], fingers: [-s * 0.35, -0.05, 1], palm: [-s * 0.6, -0.75, 0] });
  return { left: hand(1), right: hand(-1), hold: 1 };
};
/** Both hands flat on something upright or on a table in front: a post, a case, a desk. */
export const restGrip = (y: number, z: number, wide: number, flat: boolean, stir: number): Hands => {
  const hand = (s: number): Grip => {
    const k = Math.sin(stir + s) * 0.5 + 0.5;
    return flat
      ? { at: [s * (wide + 0.03 * k), y + 0.044 + 0.012 * k, z - 0.11 + 0.04 * k], fingers: [-s * 0.15, -0.1, 1], palm: [0, -1, 0] }
      : { at: [s * wide, y + s * 0.07 + 0.05 * k, z - 0.056], fingers: [-s * 0.3, 1, 0.3], palm: [0, 0, 1] };
  };
  return { left: hand(1), right: hand(-1), hold: 1, by: 'over' };
};
