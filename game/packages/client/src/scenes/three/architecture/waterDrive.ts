/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import type { Group } from 'three';
import { unit, type DriveFrame } from './buildingDrive';
import { ease, MotionPlan, mountPlans } from './motionPlan';
export { ease, face, up, machineMotion as waterDrive, machineSweeps as waterSweeps, type Sweep } from './motionPlan';

const two = [-.25, .25], three = [-.25, .25, 0];
export const sampling = { clear: 3, traverse: 3 };
export const coupling = { seated: 5, open: 5, closed: 9, release: 9 };

/** One schedule for the overhead carrier, its child sampler and the outlet.
 * Keep the two end stops at the same times through a level change. At L3
 * break the return into two legs for the centre reading. */
export function waterCycle(frame: DriveFrame, level: number, wind = 0) {
  const { phase, seconds, pressure, engaged } = frame;
  const time = seconds + 24 * phase, t = time % 24;
  const stations = level >= 3 ? three : two;
  const stop = t < 12 ? 0 : level < 3 || t < 18 ? 1 : 2;
  const start = stop === 0 ? 0 : stop === 1 ? 12 : 18;
  const leg = stop === 0 || level < 3 ? 12 : 6;
  const at = stations[stop]!, next = stations[(stop + 1) % stations.length]!;
  const local = t - start;
  const bridge = at + (next - at) * ease((local - sampling.traverse) / (leg - sampling.traverse));
  const dip = engaged * ease(local) * ease(sampling.clear - local);
  // A spring-loaded coupling seats first and releases last. Pressure can
  // collapse at any point in the stroke without an open joint.
  const delivery = t % 12;
  const nozzle = ease(delivery - coupling.seated + 1) * ease(coupling.release + 1 - delivery) * ease(engaged * 2);
  const draw = ease(delivery - coupling.open) * ease(coupling.closed - delivery) * ease(engaged * 2 - 1);
  // Both ends of the rocking beam feed the pipe. Pressure falls on the
  // change of stroke, and again while filling the waiting tanker.
  const beat = Math.PI * 2 * (.4 * seconds + phase);
  const gauge = pressure * (1 - .04 * (1 - Math.cos(2 * beat)) - .1 * draw);
  return { phase, seconds, pressure, engaged, time, beat, gauge, bridge, dip, nozzle, draw, wind: unit(wind) };
}
export type WaterPose = ReturnType<typeof waterCycle>;

export class WaterLine extends MotionPlan<WaterPose> {
  attach(model: Group) { mountPlans(model, [this], waterCycle); }
}
