/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Box3, BufferAttribute, DynamicDrawUsage, Mesh, Vector3, type Group, type Object3D } from 'three';
import type { FoodId } from '@atg/shared';
import { jointSkin, partsOf, type Joint } from '../jointSkin';
import { paint, type Atelier, type XYZ } from '../atelier';
import { unit, type DriveFrame } from './buildingDrive';
import type { Track } from './stroke';

export const ease = (u: number) => { const t = unit(u); return t * t * (3 - 2 * t); };
export const up: XYZ = [0, 1, 0], face: XYZ = [0, 0, 1];
/** Limits use the same local axes as the build. They remain available to
 * the swept-volume check after the individual meshes have been welded. */
export type Sweep = (
  | { kind: 'travel'; low: XYZ; high: XYZ; path?: XYZ; flex?: boolean }
  | { kind: 'turn'; pivot: XYZ; axis: XYZ; low: number; high: number; slide?: { low: XYZ; high: XYZ; carriedPath?: XYZ } }
  | { kind: 'column'; floor: number }
  | { kind: 'walk' }) & {
    track?: Track;
    strand?: { axis: 0 | 2; pitch: number; index: number; count: number; start: number };
  };

type Motion<P> = (joint: Joint, pose: P) => void;
export type MachineDrive = (frame: DriveFrame, wind: number, hold: boolean) => void;
const plants = new WeakMap<Object3D, { run: MachineDrive; sweeps: ReadonlyMap<string, Sweep> }>();
export const machineMotion = (model: Object3D) => plants.get(model)?.run;
export const machineSweeps = (model: Object3D) => plants.get(model)?.sweeps;

/** The plot and the cutaway use the same bearings. A survey calls the same
 * drawing functions in the parked position, without binding a motor. */
export class MotionPlan<P extends { time: number; engaged: number }> {
  private readonly motions = new Map<string, Motion<P>>();
  readonly sweeps = new Map<string, Sweep>();
  /** A rigid parent can carry several material batches on one bearing. */
  readonly carriers: ((pose: P) => void)[] = [];
  constructor(readonly kit: Atelier, readonly level: number, readonly food?: FoodId) {}
  name(label: string) { return this.food ? this.food + '/' + label : label; }
  fixed(label: string, draw: () => void) { this.kit.mark(this.name(label), draw); }

  move(name: string, sweep: Sweep, pose: Motion<P>, draw: () => void) {
    name = this.name(name);
    if (this.motions.has(name)) throw new Error('Duplicate bearing ' + name);
    const flex = sweep.kind === 'walk' || (sweep.kind === 'travel' && sweep.flex);
    this.kit.mark(name, draw, flex ? 'flex' : sweep.kind === 'turn' ? 'turn' : 'slide');
    this.sweeps.set(name, sweep);
    this.motions.set(name, pose);
  }
  turn(name: string, pivot: XYZ, axis: XYZ, low: number, high: number,
    angle: (p: P) => number, draw: () => void) {
    this.move(name, { kind: 'turn', pivot, axis, low, high },
      (joint, p) => joint.turn(pivot, axis, angle(p)), draw);
  }
  /** A moving glint on an exposed pipe or on the surface of the water.
   * Compress it at both ends so the return is invisible. */
  flow(name: string, from: XYZ, to: XYZ, width = .007, offset = 0, gate?: (p: P) => number) {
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
      joint.transform(x, y, z, scale);
    }, () => a.as('detail', () =>
      a.beam(paint.blue, from, endPoint.toArray(), width / 2, width / 2, true, 4)));
  }

  bind(joints: Map<string, Joint>, cycle: (frame: DriveFrame, level: number, wind: number) => P) {
    const actions = Array.from(this.motions, ([name, update]) => {
      const joint = joints.get(name);
      if (!joint) throw new Error('Missing bearing ' + name);
      return (p: P) => update(joint, p);
    });
    actions.push(...this.carriers);
    let last = -1, stock = -1, pressure = -1, gust = -1, phase = -1, engaged = -1;
    let job: DriveFrame['job'], quotes: DriveFrame['quotes'];
    return (reading: DriveFrame, wind: number, hold: boolean, initialise: boolean) => {
      // A held flight instrument keeps its angle, but the post can still empty.
      if (!reading.yard && !reading.civic && (hold || reading.still) && last >= 0 && (!reading.flight || !!pressure === !!reading.pressure) &&
          (!reading.store?.picture || stock === reading.store.revision)) return false;
      const frame = this.food ? reading.lines?.[this.food] ?? reading : reading;
      const activeWind = frame.civic && (hold || frame.still || !frame.pressure)
        ? Math.max(0, gust) : frame.pressure ? wind : 0;
      const revision = (frame.yard || frame.civic ? frame.revision : frame.store?.revision) ?? 0;
      if (stock === revision && last === frame.seconds && pressure === frame.pressure && phase === frame.phase &&
          gust === activeWind && engaged === frame.engaged && job === frame.job && quotes === frame.quotes) return false;
      const pose = cycle(frame, this.level, activeWind);
      for (const step of actions) step(pose);
      last = initialise ? -1 : frame.seconds;
      stock = revision;
      phase = frame.phase;
      engaged = frame.engaged;
      job = frame.job;
      quotes = frame.quotes;
      pressure = frame.pressure;
      gust = activeWind;
      return true;
    };
  }
}

/** Per-food tints live in the lamp batch. The material still owns the
 * common day/night level and site power. A switch costs no mesh rebuild. */
function foodLamps(model: Group) {
  const lamps = model.getObjectByName('lamps');
  if (!(lamps instanceof Mesh)) return;
  const colors = lamps.geometry.getAttribute('color') as BufferAttribute;
  const ranges = partsOf(lamps).flatMap(part => {
    const food = part.name.split('/')[0] as FoodId;
    if (food !== 'food_1' && food !== 'food_2' && food !== 'food_3') return [];
    const start = 3 * part.first, count = 3 * part.count;
    return [{ food, start, count, source: colors.array.slice(start, start + count), prev: -1 }];
  });
  // The bulbs of different lines are interleaved by finish and motion.
  // Keep the entire colour batch pending if two changes precede a draw.
  const range = { start: 0, count: colors.array.length };
  colors.setUsage(DynamicDrawUsage);
  return (frame: DriveFrame) => {
    let dirty = false;
    for (const r of ranges) {
      const a = frame.lines?.[r.food]?.activity ?? frame.activity;
      const level = frame.activity ? a / frame.activity : 0;
      if (level === r.prev) continue;
      for (let i = 0; i < r.count; i++) colors.array[r.start + i] = level * r.source[i]!;
      dirty = true;
      r.prev = level;
    }
    if (dirty) {
      colors.clearUpdateRanges();
      colors.updateRanges.push(range);
      colors.needsUpdate = true;
    }
  };
}

export function mountPlans<P extends { time: number; engaged: number }>(model: Group, plans: MotionPlan<P>[],
  cycle: (frame: DriveFrame, level: number, wind: number) => P, initial?: DriveFrame,
  indicators?: (frame: DriveFrame) => void) {
  const skin = jointSkin(model, new Box3(new Vector3(-.47, 0, -.47), new Vector3(.47, .92, .47)));
  const steps = plans.map(plan => plan.bind(skin.joints, cycle));
  const sweeps = new Map(plans.flatMap(plan => [...plan.sweeps]));
  const lights = plans.some(p => p.food) ? foodLamps(model) : indicators;
  const run = (frame: DriveFrame, wind: number, hold: boolean, initialise = false) => {
    lights?.(frame);
    let dirty = false;
    for (const step of steps) if (step(frame, wind, hold, initialise)) dirty = true;
    if (dirty) skin.commit();
  };
  model.userData.poweredPlant = true;
  plants.set(model, { run, sweeps });
  // Survey pictures and chart models have no animation loop.
  run(initial ?? { phase: 0, seconds: 0, pressure: 0, activity: 0, engaged: 0 }, 0, false, true);
}
