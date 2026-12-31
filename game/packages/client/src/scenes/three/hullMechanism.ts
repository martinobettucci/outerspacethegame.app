/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
import { Box3, BufferAttribute, DynamicDrawUsage, Mesh, MeshBasicMaterial, Vector3, type Group, type Object3D } from 'three';
import { Atelier, type XYZ } from './atelier';
import type { Sweep } from './architecture/motionPlan';
import { jetSignal, type HullFrame } from './hullDrive';
import { jointSkin, packPlot, partsOf, type Joint, type Part } from './jointSkin';
import { plumeClock } from './exhaust';

type Bearing = { name: string; sweep: Sweep; set: (joint: Joint, f: HullFrame) => void };
type Read = (f: HullFrame) => number;
const drawings = new WeakMap<Atelier, Bearing[]>();
const systems = new WeakMap<Object3D, Bearing[]>();
export const vertical: XYZ = [0, 1, 0];
export const transverse: XYZ = [0, 0, 1];
export const watchAngle = (f: HullFrame) => 0.65 * Math.sin(f.time * Math.PI / 6);
export const gunAngle = (f: HullFrame) => f.free ? 0.15 * Math.sin(f.time * Math.PI / 5) : 0;
export const vaneAngle = (f: HullFrame) =>
  0.14 + 0.31 * f.heat + 0.1 * (1 + Math.sin(f.time * Math.PI / 4));

function add(a: Atelier, label: string, sweep: Sweep, set: Bearing['set'], draw: () => void) {
  const bearings = drawings.get(a) ?? [];
  const name = label + '-' + bearings.length;
  bearings.push({ name, sweep, set });
  drawings.set(a, bearings);
  a.mark(name, draw, sweep.kind === 'turn' ? 'turn' : 'slide');
}

/** Drawing, drive and continuous check share the same pivot and end stops. */
export function revolve(a: Atelier, name: string, pivot: XYZ, axis: XYZ,
  low: number, high: number, value: Read, draw: () => void) {
  const arc = { kind: 'turn' as const, pivot, axis, low, high };
  add(a, name, arc, (joint, f) =>
    joint.turn(pivot, axis, Math.min(arc.high, Math.max(arc.low, value(f)))), draw);
}

export function travel(a: Atelier, name: string, path: XYZ, value: Read, draw: () => void,
  jack?: { base: number; length: number }) {
  const sweep = { kind: 'travel' as const, path, low: path.map(v => Math.min(v, 0)) as XYZ,
    high: path.map(v => Math.max(v, 0)) as XYZ };
  add(a, name, sweep, (joint, f) => {
    const t = Math.max(0, Math.min(1, value(f)));
    if (jack) joint.stretch(1, jack.base, 1 - path[1] * t / jack.length);
    else joint.shift(path[0] * t, path[1] * t, path[2] * t);
  }, draw);
}

export function finishHull(a: Atelier, name: string, fine = true) {
  // At chart scale the untextured finishes share the same metal.
  // Keep the vertex tints and separate lamp circuits in two calls.
  const g = a.finish(name, !fine);
  const bearing = drawings.get(a);
  if (bearing) systems.set(g, bearing);
  return g;
}

function mechanisms(root: Object3D) {
  const all: Bearing[] = [];
  root.traverse(o => {
    const assembly = systems.get(o);
    if (assembly) all.push(...assembly);
  });
  return all;
}

export function hullBearings(root: Object3D) {
  return new Map(mechanisms(root).map(b => [b.name, b.sweep]));
}

/** Conservative bound for culling and for rejecting distant neighbours
 * before the continuous test. A turn's chord is at most 2r sin(theta/2)
 * up to pi and never longer than the diameter. */
export function hullSpan(part: Part, sweep?: Sweep) {
  const { geometry, first, count, rest } = part;
  const xyz = rest ?? geometry.getAttribute('position').array.subarray(3 * first, 3 * (first + count));
  const box = new Box3().setFromArray(xyz);
  if (sweep?.kind === 'turn') {
    const centre = new Vector3(...sweep.pivot);
    const angle = Math.min(Math.PI, Math.max(Math.abs(sweep.low), Math.abs(sweep.high)));
    const r = centre.distanceTo(box.getCenter(new Vector3())) + box.getSize(new Vector3()).length() / 2;
    const d = 2 * r * Math.sin(angle / 2);
    box.expandByVector(new Vector3(...sweep.axis.map(v => d * Math.sqrt(Math.max(0, 1 - v*v)))));
  } else if (sweep?.kind === 'travel' && sweep.path)
    box.union(box.clone().translate(new Vector3(...sweep.path)));
  return box;
}

/** All circuits use the original lamp batch. No extra draw per cabin or
 * seam. Change colour only when the reading for that circuit changes. */
export function hullLamp(source: Mesh, colours: BufferAttribute, from = 0) {
  const count = source.geometry.getAttribute('color').array.length;
  const rgb = colours.array.subarray(from, from + count), rest = rgb.slice();
  const circuits: Record<string, Read> = {
    window: f => f.windows, beacon: f => f.beacon ? f.power : 0,
    fire: f => f.heat * f.power, socket: f => f.receiving ? f.power : 0,
  };
  const runs = partsOf(source).filter(p => circuits[p.name]).map(p => ({ name: p.name, first: p.first, count: p.count }));
  let power = -1, heat = -1, windows = -1, beacon = false, receiving = false;
  colours.setUsage(DynamicDrawUsage);
  return (f: HullFrame) => {
    if (power === f.power && heat === f.heat && windows === f.windows &&
        beacon === f.beacon && receiving === f.receiving) return;
    if (power !== f.power) {
      for (let i = 0; i < rgb.length; i++) rgb[i] = rest[i]! * f.power;
    }
    for (const p of runs) {
      const level = circuits[p.name]!(f);
      const end = (p.first + p.count) * 3;
      for (let j = 3 * p.first; j < end; j++) rgb[j] = rest[j]! * level;
    }
    power = f.power;
    heat = f.heat;
    windows = f.windows;
    beacon = f.beacon;
    receiving = f.receiving;
    colours.needsUpdate = true;
  };
}

function lampCircuits(root: Group) {
  const changes: ((f: HullFrame) => void)[] = [];
  root.traverse(o => {
    if (!(o instanceof Mesh) || o.name !== 'lamps' || !(o.material instanceof MeshBasicMaterial)) return;
    const colours = o.geometry.getAttribute('color') as BufferAttribute | undefined;
    if (!colours) {
      const bulb = o.material.color, tint = bulb.clone();
      changes.push(f => bulb.copy(tint).multiplyScalar(f.power));
      return;
    }
    changes.push(hullLamp(o, colours));
  });
  return (f: HullFrame) => { for (const update of changes) update(f); };
}

/** A second listener or a camera turn must never capture an already
 * posed mesh as its rest geometry. No scene objects outlive their root. */
const mounted = new WeakMap<Group, (f: HullFrame) => void>();
export function mountHull(root: Group) {
  const saved = mounted.get(root);
  if (saved) return saved;
  const bearings = mechanisms(root);
  if (bearings.length) packPlot(root);
  const envelope = new Box3();
  if (bearings.length) {
    const arcs = new Map(bearings.map(b => [b.name, b.sweep]));
    for (const piece of partsOf(root)) if (piece.mobile) envelope.union(hullSpan(piece, arcs.get(piece.name)));
  }
  const skin = jointSkin(root, envelope);
  const actions = bearings.map(({ name, set }) => {
    const joint = skin.joints.get(name);
    if (!joint) throw Error('Missing hull bearing ' + name);
    return (f: HullFrame) => set(joint, f);
  });
  const jets = plumeClock(root), lights = lampCircuits(root);
  let first = true;
  const run = (f: HullFrame) => {
    jets(f.time, jetSignal(f));
    lights(f);
    if (!first && (f.held || !f.power)) return;
    first = false;
    for (const act of actions) act(f);
    skin.commit();
    root.userData.pose?.(f.time, f.deployment, f.coupling);
  };
  mounted.set(root, run);
  return run;
}
