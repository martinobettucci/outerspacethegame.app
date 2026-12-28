/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Box3, Vector3, type Group, type Object3D } from 'three';
import { jointSkin, type Joint } from '../jointSkin';
import { paint, type Atelier, type XYZ } from '../atelier';
import { unit, type DriveFrame } from './buildingDrive';

export const ease = (u: number) => { const t = unit(u); return t * t * (3 - 2 * t); };
export const up: XYZ = [0, 1, 0], face: XYZ = [0, 0, 1];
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

/** Limits use the same local axes as the build. They remain available to
 * the swept-volume check after the individual meshes have been welded. */
export type Sweep =
  | { kind: 'travel'; low: XYZ; high: XYZ; path?: XYZ; flex?: boolean }
  | { kind: 'turn'; pivot: XYZ; axis: XYZ; low: number; high: number }
  | { kind: 'column'; floor: number }
  | { kind: 'walk' };

type Motion = (joint: Joint, pose: WaterPose) => void;
export type WaterDrive = (frame: DriveFrame, wind: number, hold: boolean) => void;
const plants = new WeakMap<Object3D, { run: WaterDrive; sweeps: ReadonlyMap<string, Sweep> }>();
export const waterDrive = (model: Object3D) => plants.get(model)?.run;
export const waterSweeps = (model: Object3D) => plants.get(model)?.sweeps;

/** The plot and the cutaway use the same bearings. A survey calls the same
 * drawing functions in the parked position, without binding a motor. */
export class WaterLine {
  private readonly motions = new Map<string, Motion>();
  private readonly sweeps = new Map<string, Sweep>();
  constructor(readonly kit: Atelier, readonly level: number) {}

  move(name: string, sweep: Sweep, pose: Motion, draw: () => void) {
    const turns = sweep.kind === 'turn' || sweep.kind === 'walk' || (sweep.kind === 'travel' && sweep.flex);
    this.kit.mark(name, draw, turns ? 'turn' : 'slide');
    this.sweeps.set(name, sweep);
    this.motions.set(name, pose);
  }
  turn(name: string, pivot: XYZ, axis: XYZ, low: number, high: number,
    angle: (p: WaterPose) => number, draw: () => void) {
    this.move(name, { kind: 'turn', pivot, axis, low, high },
      (joint, p) => joint.turn(pivot, axis, angle(p)), draw);
  }
  /** A moving glint on an exposed pipe or on the surface of the water.
   * Compress it at both ends so the return is invisible. */
  flow(name: string, from: XYZ, to: XYZ, width = .007, offset = 0, gate?: (p: WaterPose) => number) {
    const a = this.kit;
    const run = new Vector3(...to).sub(new Vector3(...from)), length = run.length();
    // The ends of the window are hard stops, including the length of the
    // highlight. This also keeps an inclined drain on its actual centreline.
    const inset = Math.min(.031, length * .08);
    const startPoint = new Vector3(...from).addScaledVector(run, inset / length);
    const speed = .18 / length, phase = offset - Math.floor(offset);
    const endPoint = new Vector3(...from).addScaledVector(run, 2 * inset / length);
    const { x: dx, y: dy, z: dz } = run.multiplyScalar(1 - 2 * inset / length);
    const low: XYZ = [Math.min(0, dx), Math.min(0, dy), Math.min(0, dz)];
    const high: XYZ = [Math.max(0, dx), Math.max(0, dy), Math.max(0, dz)];
    this.move('flow-' + name, { kind: 'travel', low, high, path: [dx, dy, dz] }, (joint, p) => {
      const t = (p.time * speed + phase) % 1;
      const scale = p.engaged * ease(t * 7) * ease((1 - t) * 7) * (gate ? gate(p) : 1);
      const x = startPoint.x * (1 - scale) + dx * t;
      const y = startPoint.y * (1 - scale) + dy * t;
      const z = startPoint.z * (1 - scale) + dz * t;
      for (const { start, position, rest } of joint.ranges)
        for (let i = 0; i < rest.length; i += 3) {
          position[start + i] = x + rest[i]! * scale;
          position[start + i + 1] = y + rest[i+1]! * scale;
          position[start + i + 2] = z + rest[i+2]! * scale;
        }
    }, () => a.as('detail', () =>
      a.beam(paint.blue, from, endPoint.toArray(), width / 2, width / 2, true, 4)));
  }
  attach(model: Group) {
    const level = this.level;
    const skin = jointSkin(model, new Box3(new Vector3(-.47, 0, -.47), new Vector3(.47, .92, .47)));
    const actions = Array.from(this.motions, ([name, update]) => {
      const joint = skin.joints.get(name);
      if (!joint) throw new Error('Missing bearing ' + name);
      return (p: WaterPose) => update(joint, p);
    });
    let last = -1, pressure = -1, gust = -1, phase = -1, engaged = -1;
    const run: WaterDrive = (frame, wind, hold) => {
      if ((hold || frame.still) && last >= 0) return;
      const activeWind = frame.pressure ? wind : 0;
      if (last === frame.seconds && pressure === frame.pressure && phase === frame.phase &&
          gust === activeWind && engaged === frame.engaged) return;
      const pose = waterCycle(frame, level, activeWind);
      for (const step of actions) step(pose);
      skin.commit();
      last = frame.seconds;
      phase = frame.phase;
      engaged = frame.engaged;
      pressure = frame.pressure;
      gust = activeWind;
    };
    model.userData.waterPlant = true;
    plants.set(model, { run, sweeps: this.sweeps });
    // The survey, chart thumbnails and a retool have no frame loop.
    run({ phase: 0, seconds: 0, pressure: 0, activity: 0, engaged: 0 }, 0, false);
    last = -1;
  }
}
