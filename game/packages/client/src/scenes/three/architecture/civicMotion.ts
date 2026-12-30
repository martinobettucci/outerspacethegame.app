/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import type { Group } from 'three';
import { TAU, type XYZ } from '../atelier';
import { mountPlans } from './motionPlan';
import { ProductionLine, processPose, type ProcessPose, type Track } from './stroke';

export const cycle = (time: number, period: number, phase = 0) => TAU * (time / period + phase);
export const sweep = (time: number, period: number, phase = 0) => .5 - .5 * Math.cos(cycle(time, period, phase));

/** Cloth is held at the last angle when work or motion stops. */
export class FlagLine extends ProductionLine {
  breeze = 0;
  override attach(model: Group) {
    mountPlans(model, [this], (frame, _level, wind) => {
      this.breeze = Math.min(1, Math.max(0, wind));
      return processPose(frame);
    });
  }
}

/** A fitting has only two sizes. Its absent triangles have no area,
 * cast no shadow and cannot be hit by a ray. Never grow a half module. */
export function fitted(line: ProductionLine, name: string, anchor: XYZ,
    on: (q: ProcessPose) => boolean, draw: () => void) {
  line.move(name, { kind: 'travel', low: [0,0,0], high: [0,0,0] }, (joint, q) => {
    const off = Number(!on(q));
    joint.transform(anchor[0] * off, anchor[1] * off, anchor[2] * off, 1 - off);
  }, () => line.kit.as('detail', draw));
}

/** The limit and pose of a carriage are read from the same stroke. */
export function slide(line: ProductionLine, name: string, path: XYZ, period: number,
    draw: () => void, phase = 0) {
  const low = path.map(v => Math.min(v, 0)) as XYZ, high = path.map(v => Math.max(v, 0)) as XYZ;
  line.move(name, { kind: 'travel', low, high, path }, (joint, q) => {
    const t = sweep(q.time, period, phase);
    joint.shift(path[0] * t, path[1] * t, path[2] * t);
  }, draw);
}

export const pileIds = ['pileOne', 'pileTwo', 'pileThree'] as const;
export const pumpIds = ['pumpOne', 'pumpTwo', 'pumpThree'] as const;
export const pileX = (i: number, count: number) => (i - (count - 1) / 2) * .284;
export const jackTracks = pileIds.map((_, i): Track => {
  const beat = 2.2 * i;
  return { keys: [
    [0, 0, 0, 0], [1.1 + beat, 0, 0, 0], [3.4 + beat, 0, .112, 0], [6.1 + beat, 0, .112, 0],
    [8.7 + beat, 0, 0, 0], [15.4, 0, 0, 0],
  ] };
});
