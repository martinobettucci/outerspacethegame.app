/** @spec docs/BACKLOG.md#O1-92 | docs/MOVEMENTS.md §§H01–H13 | docs/ANIMATION.md §32 | docs/DAT.md §14.221 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.190, 14.232 | docs/MANUAL_PLAN.md §10.210 | docs/AUDIO_PLAN.md §21 */
/** @verifies docs/BACKLOG.md#O1-92 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM_APP.md §14.184 */
import { Box3, Vector3, type Object3D } from 'three';
import type { XYZ } from './atelier';
import type { DriveFrame } from './architecture/buildingDrive';
import { machineMotion } from './architecture/motionPlan';
import { partsOf, type Part } from './jointSkin';

/** Contact without intrusion. Nine millimetres at fifteen metres per unit. */
export const touch = 0.0006;
const rim = 0.47, deck = 0.084;

/** One convex piece. Its faces and edges name corners, so they follow the pose. */
interface Solid {
  part: Part;
  corners: number[];
  faces: [number, number, number][];
  edges: [number, number][];
}
type Pose = { xyz: Float32Array; low: number[]; high: number[] };

const direction = (x: number, y: number, z: number) => {
  const n = Math.hypot(x, y, z);
  if (!(n > 0)) return '';
  const s = (x || y || z) < 0 ? -1 / n : 1 / n;
  return [x * s, y * s, z * s].map(v => Math.round(v * 500)).join();
};

/** Read the drawn triangles of a part. One that is hollow or bent gives a
 * separate thin piece for each triangle. */
function solidsOf(part: Part, triangles: number[]): Solid[] {
  const xyz = part.rest && part.mobile ? part.rest : part.geometry.getAttribute('position').array.subarray(3 * part.first, 3 * (part.first + part.count));
  const seat = new Map<string, number>(), corners: number[] = [];
  const own = (v: number) => {
    const i = v - part.first;
    const key = [0, 1, 2].map(k => Math.round(xyz[3 * i + k]! * 1e5)).join();
    let n = seat.get(key);
    if (n === undefined) { n = corners.length; seat.set(key, n); corners.push(v); }
    return n;
  };
  const at = (n: number, k: number) => xyz[3 * (corners[n]! - part.first) + k]!;
  const faces: Solid['faces'] = [], edges: Solid['edges'] = [], all: Solid['faces'] = [];
  const planes = new Set<string>(), runs = new Set<string>();
  for (let t = 0; t < triangles.length; t += 3) {
    const f = [own(triangles[t]!), own(triangles[t + 1]!), own(triangles[t + 2]!)] as [number, number, number];
    const u = [0, 1, 2].map(k => at(f[1], k) - at(f[0], k)), v = [0, 1, 2].map(k => at(f[2], k) - at(f[0], k));
    const plane = direction(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!);
    if (!plane) continue;
    all.push(f);
    if (!planes.has(plane)) { planes.add(plane); faces.push(f); }
    for (const [p, q] of [[f[0], f[1]], [f[1], f[2]], [f[2], f[0]]] as const) {
      const run = direction(at(q, 0) - at(p, 0), at(q, 1) - at(p, 1), at(q, 2) - at(p, 2));
      if (run && !runs.has(run)) { runs.add(run); edges.push([p, q]); }
    }
  }
  const convex = all.every(([a, b, c]) => {
    const u = [0, 1, 2].map(k => at(b, k) - at(a, k)), v = [0, 1, 2].map(k => at(c, k) - at(a, k));
    let x = u[1]! * v[2]! - u[2]! * v[1]!, y = u[2]! * v[0]! - u[0]! * v[2]!, z = u[0]! * v[1]! - u[1]! * v[0]!;
    const n = Math.hypot(x, y, z);
    x /= n; y /= n; z /= n;
    let over = false, under = false;
    for (let i = 0; i < corners.length; i++) {
      const d = (at(i, 0) - at(a, 0)) * x + (at(i, 1) - at(a, 1)) * y + (at(i, 2) - at(a, 2)) * z;
      over ||= d > 2e-4;
      under ||= d < -2e-4;
    }
    return !(over && under);
  });
  if (convex) return [{ part, corners, faces, edges }];
  return all.map(f => ({ part, corners: f.map(n => corners[n]!), faces: [[0, 1, 2]], edges: [[0, 1], [1, 2], [2, 0]] }));
}

export function factorySolids(model: Object3D, include: (part: Part) => boolean = () => true) {
  const list: Solid[] = [], parts = new Map<unknown, Part[]>();
  for (const part of partsOf(model)) {
    const same = parts.get(part.geometry) ?? [];
    same.push(part);
    parts.set(part.geometry, same);
  }
  for (const same of parts.values()) {
    const { geometry } = same[0]!, { index } = geometry;
    const owner = new Map<Part, number[]>(same.filter(include).map(p => [p, []]));
    if (!owner.size) continue;
    if (!index) for (const [p, list] of owner) for (let i = 0; i < p.count; i++) list.push(p.first + i);
    else {
      const sorted = [...same].sort((a, b) => a.first - b.first);
      for (let i = 0; i < index.count; i += 3) {
        const v = index.getX(i);
        let lo = 0, hi = sorted.length - 1;
        while (lo < hi) { const m = (lo + hi + 1) >> 1; if (sorted[m]!.first <= v) lo = m; else hi = m - 1; }
        owner.get(sorted[lo]!)?.push(v, index.getX(i + 1), index.getX(i + 2));
      }
    }
    for (const [part, triangles] of owner) list.push(...solidsOf(part, triangles));
  }
  return list;
}

function pose(s: Solid): Pose {
  const all = s.part.geometry.getAttribute('position').array, xyz = new Float32Array(3 * s.corners.length);
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.corners.length; i++) for (let k = 0; k < 3; k++) {
    const v = all[3 * s.corners[i]! + k]!;
    xyz[3 * i + k] = v;
    low[k] = Math.min(low[k]!, v);
    high[k] = Math.max(high[k]!, v);
  }
  return { xyz, low, high };
}
const shown = (p: Pose) => Math.max(p.high[0]! - p.low[0]!, p.high[1]! - p.low[1]!, p.high[2]! - p.low[2]!) > 2e-4;

function normals(s: Solid, { xyz }: Pose) {
  const out: number[] = [];
  for (const [a, b, c] of s.faces) {
    const u = [0, 1, 2].map(k => xyz[3 * b + k]! - xyz[3 * a + k]!), v = [0, 1, 2].map(k => xyz[3 * c + k]! - xyz[3 * a + k]!);
    out.push(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!);
  }
  return out;
}
const runs = (s: Solid, { xyz }: Pose) => s.edges.flatMap(([a, b]) => [0, 1, 2].map(k => xyz[3 * b + k]! - xyz[3 * a + k]!));

/** Widest gap along a face or a pair of edges. Two convex pieces are apart
 * exactly when one of these directions separates them. A negative reading is
 * the shortest way out. */
export function gapBetween(a: Solid, p: Pose, b: Solid, q: Pose, enough = Infinity, hint?: { axis?: XYZ }) {
  let best = -Infinity;
  const along = (x: number, y: number, z: number) => {
    const n = Math.hypot(x, y, z);
    if (n < 1e-12) return;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let i = 0; i < p.xyz.length; i += 3) {
      const d = p.xyz[i]! * x + p.xyz[i + 1]! * y + p.xyz[i + 2]! * z;
      if (d < a0) a0 = d;
      if (d > a1) a1 = d;
    }
    for (let i = 0; i < q.xyz.length; i += 3) {
      const d = q.xyz[i]! * x + q.xyz[i + 1]! * y + q.xyz[i + 2]! * z;
      if (d < b0) b0 = d;
      if (d > b1) b1 = d;
    }
    const gap = Math.max(b0 - a1, a0 - b1) / n;
    if (gap <= best) return;
    best = gap;
    if (hint) hint.axis = [x, y, z];
  };
  // The direction that separated a pair a moment ago usually still does.
  if (hint?.axis) along(...hint.axis);
  if (best >= enough) return best;
  along(1, 0, 0); along(0, 1, 0); along(0, 0, 1);
  for (const n of [normals(a, p), normals(b, q)]) for (let i = 0; i < n.length && best < enough; i += 3) along(n[i]!, n[i + 1]!, n[i + 2]!);
  if (best >= enough) return best;
  const e = runs(a, p), f = runs(b, q);
  for (let i = 0; i < e.length; i += 3) for (let j = 0; j < f.length; j += 3) {
    const x = e[i + 1]! * f[j + 2]! - e[i + 2]! * f[j + 1]!, y = e[i + 2]! * f[j]! - e[i]! * f[j + 2]!, z = e[i]! * f[j + 1]! - e[i + 1]! * f[j]!;
    if (x * x + y * y + z * z > 1e-6 * (e[i]! ** 2 + e[i + 1]! ** 2 + e[i + 2]! ** 2) * (f[j]! ** 2 + f[j + 1]! ** 2 + f[j + 2]! ** 2)) along(x, y, z);
    if (best >= enough) return best;
  }
  return best;
}

/** The box that each drawn piece fills over a whole cycle. */
export function factoryBoxes(model: Object3D, job?: DriveFrame['job'], rate = 5) {
  const run = machineMotion(model);
  if (!run) throw new Error('missing motor ' + model.name);
  const solids = factorySolids(model);
  const boxes = solids.map(s => ({ mobile: s.part.mobile, name: s.part.name, box: new Box3() }));
  for (let k = 0; k <= 16 * rate; k++) {
    run({ phase: 0, seconds: k / rate, activity: 1, pressure: 1, engaged: 1, job }, 0, false);
    solids.forEach((s, i) => {
      if (k && !s.part.mobile) return;
      const p = pose(s), box = boxes[i]!.box;
      if (!shown(p)) return;
      box.expandByPoint(new Vector3(...p.low as XYZ)).expandByPoint(new Vector3(...p.high as XYZ));
    });
  }
  return boxes.filter(b => !b.box.isEmpty());
}

function travelled(a: Pose, b: Pose) {
  let far = 0;
  for (let i = 0; i < a.xyz.length; i += 3)
    far = Math.max(far, Math.hypot(a.xyz[i]! - b.xyz[i]!, a.xyz[i + 1]! - b.xyz[i + 1]!, a.xyz[i + 2]! - b.xyz[i + 2]!));
  return far;
}
const apart = (a: Pose, b: Pose, slack: number) => [0, 1, 2].some(k => a.low[k]! - b.high[k]! > slack || b.low[k]! - a.high[k]! > slack);
const place = (s: Solid, p: Pose) => s.part.name + '@' + [0, 1, 2].map(k => ((p.low[k]! + p.high[k]!) / 2).toFixed(3)).join();

/** Pose the machine through its cycle. A pair whose gap exceeds its travel to
 * the next reading stays apart in between. A closer pair is read again at the
 * middle of the interval, down to an eighth of it. The boxes swept over the cycle choose the pairs to read. */
export function factoryFaults(model: Object3D, { seconds = 16, rate = 20, job, inspect = true }:
  { seconds?: number; rate?: number; job?: DriveFrame['job']; inspect?: boolean } = {}) {
  const run = machineMotion(model);
  if (!run) throw new Error('missing motor ' + model.name);
  const faults = new Map<string, string>();
  const solids = factorySolids(model), moving = solids.filter(s => s.part.mobile), fixed = solids.filter(s => !s.part.mobile);
  const turnTo = (t: number) => run({ phase: 0, seconds: t, activity: 1, pressure: 1, engaged: 1, job }, 0, false);
  const still = fixed.map(pose), count = Math.round(seconds * rate);
  const keyOf = (s: Solid, o?: Solid) => s.part.name + ' / ' + (o?.part.name ?? 'rim');
  const report = (s: Solid, p: Pose, o: Solid | undefined, q: Pose | undefined, t: number, what: string) => {
    const key = keyOf(s, o);
    if (!faults.has(key)) faults.set(key, place(s, p) + ' / ' + (o ? place(o, q!) : 'rim') + ' at ' + t.toFixed(3) + ' ' + what);
  };
  const outside = (p: Pose) => Math.max(-p.low[0]!, -p.low[2]!, p.high[0]!, p.high[2]!) > rim + 1e-6 || p.low[1]! < deck - 1e-6;
  fixed.forEach((s, i) => {
    if (inspect && s.part.name !== 'foundation' && s.part.name !== 'climate' && outside(still[i]!)) report(s, still[i]!, undefined, undefined, 0, 'outside');
  });
  const readings: Pose[][] = [], strides: number[][] = [], swept = moving.map(() => ({ low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity], far: 0 }));
  for (let k = 0; k <= count; k++) {
    turnTo(k / rate);
    const now = moving.map(pose);
    now.forEach((p, i) => {
      const box = swept[i]!;
      if (!shown(p)) return;
      if (outside(p)) report(moving[i]!, p, undefined, undefined, k / rate, 'outside');
      for (let a = 0; a < 3; a++) { box.low[a] = Math.min(box.low[a]!, p.low[a]!); box.high[a] = Math.max(box.high[a]!, p.high[a]!); }
    });
    readings.push(now);
    if (k) strides.push(now.map((p, i) => travelled(readings[k - 1]![i]!, p)));
  }
  swept.forEach((box, i) => { for (const step of strides) box.far = Math.max(box.far, step[i]!); });
  type Pair = { s: number; o: number; fixed: boolean; axis?: XYZ };
  const pairs: Pair[] = [];
  moving.forEach((s, i) => {
    const box = swept[i]!, far = (a: typeof box | Pose, slack: number) => [0, 1, 2].some(k => box.low[k]! - a.high[k]! > slack || a.low[k]! - box.high[k]! > slack);
    fixed.forEach((o, j) => { if (o.part.name !== s.part.name && !far(still[j]!, box.far + touch)) pairs.push({ s: i, o: j, fixed: true }); });
    for (let j = i + 1; j < moving.length; j++)
      if (moving[j]!.part.name !== s.part.name && !far(swept[j]!, box.far + swept[j]!.far + touch)) pairs.push({ s: i, o: j, fixed: false });
  });
  /** The gap of a pair in one pose. A pair with a hidden piece has none. */
  const read = (pair: Pair, now: (i: number) => Pose, t: number, enough: number) => {
    const s = moving[pair.s]!, o = pair.fixed ? fixed[pair.o]! : moving[pair.o]!;
    const p = now(pair.s), q = pair.fixed ? still[pair.o]! : now(pair.o);
    if (apart(p, q, enough)) return enough;
    if (!shown(p) || !shown(q)) return NaN;
    const gap = gapBetween(s, p, o, q, enough, pair);
    if (gap < -touch) report(s, p, o, q, t, 'depth ' + (-gap).toFixed(4));
    return gap;
  };
  const legs = pairs.map(pair => (k: number) => {
    const stride = strides[k];
    return stride ? stride[pair.s]! + (pair.fixed ? 0 : stride[pair.o]!) : 0;
  });
  // Along a path of length `leg`, the gap stays above half of (a + b - leg).
  // Half a path at both ends is therefore enough, less than the contact itself.
  const need = (leg: number) => (leg - touch) / 2;
  const doubt = (a: number, b: number, leg: number) => leg > 0 && !(a + b - leg > -2 * touch);
  const gaps = pairs.map((pair, n) => read(pair, i => readings[0]![i]!, 0, need(legs[n]!(0))));
  for (let k = 0; k < count; k++) {
    let open: { n: number; a: number; b: number; from: number; to: number; leg: number }[] = [];
    pairs.forEach((pair, n) => {
      if (faults.has(keyOf(moving[pair.s]!, pair.fixed ? fixed[pair.o] : moving[pair.o]))) return;
      const leg = legs[n]!(k), after = legs[n]!(k + 1);
      if (!leg && !after) return;
      const next = read(pair, i => readings[k + 1]![i]!, (k + 1) / rate, need(Math.max(leg, after)));
      if (doubt(gaps[n]!, next, leg)) open.push({ n, a: gaps[n]!, b: next, from: 0, to: 8, leg });
      gaps[n] = next;
    });
    // Halve each doubtful interval, down to an eighth of the first one.
    for (let size = 4; size >= 1 && open.length; size /= 2) {
      const later: typeof open = [];
      for (const at of [...new Set(open.map(o => o.from + size))].sort((a, b) => a - b)) {
        const t = (k + at / 8) / rate, poses = new Map<number, Pose>();
        turnTo(t);
        const now = (i: number) => {
          let p = poses.get(i);
          if (!p) poses.set(i, p = pose(moving[i]!));
          return p;
        };
        for (const { n, a, b, from, to, leg } of open) if (from + size === at) {
          const mid = read(pairs[n]!, now, t, need(leg / 2)), half = leg / 2;
          if (doubt(a, mid, half)) later.push({ n, a, b: mid, from, to: at, leg: half });
          if (doubt(mid, b, half)) later.push({ n, a: mid, b, from: at, to, leg: half });
        }
      }
      open = later;
    }
  }
  return [...faults.values()];
}
