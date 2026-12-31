/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** The hull on the slip, cut out of the model that flies: its keel, its frames and its skin, up to the place of the work. */
import * as T from 'three';
import type { HullCategory, HullSize } from '@atg/shared';
import type { HullStep, YardFacts } from '../../../interior/yard';
import { measured } from '../corners';
import { buildVessel } from '../vessels';
import { Kit, type V3 } from './kit';
import type { Matter } from './matter';
import { HULL_METRES } from './sidePlan';
import { tone } from './workshopLooks';
import { APART, JOINT, KEEL, PITCH, reachOf, seamAt, SLIP } from './yardPlan';
import { lengthOf, type Point, Relief, seamOf, SHORTEST } from './yardMoves';

export type Hull = NonNullable<YardFacts['hull']>;
/** Rays of an outline. The first one points to the front of the room, the next ones go up. */
const RAYS = 24;
/** One frame lies this far inside the skin. */
const INSIDE = 0.95;
export type Outline = (readonly [y: number, z: number])[];

/** The model at its true size, bow to the left, on its blocks. Nothing burns: no plume and no halo. */
export function modelOf(category: HullCategory, size: HullSize, engineType: string): T.Group {
  const model = buildVessel({ hullCategory: category, hullSize: size, engineType }, true, true), out: T.Object3D[] = [];
  model.traverse((o) => { if (o instanceof T.Sprite || o.name === 'plume') out.push(o); });
  for (const o of out) o.removeFromParent();
  const box = new T.Box3().setFromObject(model), s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), k = HULL_METRES[size] / s.x, holder = new T.Group();
  model.scale.setScalar(k);
  model.position.set(-c.x * k, KEEL[size] - box.min.y * k, -c.z * k);
  holder.name = 'Hull'; holder.position.set(SLIP.bow + HULL_METRES[size] / 2, 0, SLIP.z); holder.rotation.y = Math.PI;
  holder.add(model);
  holder.updateMatrixWorld(true);
  return holder;
}
const skins = (o: T.Object3D) => { const all: T.Mesh[] = []; o.traverse((x) => { if (x instanceof T.Mesh) all.push(x); }); return all; };
/** Places of the corners in the room, three numbers each, three corners a triangle. */
function roomed(o: T.Mesh) {
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.getAttribute('position'), out = new Float32Array(p.count * 3), v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); out[i * 3] = v.x; out[i * 3 + 1] = v.y; out[i * 3 + 2] = v.z; }
  return { g, out };
}
export interface Shell { mesh: T.Mesh; g: T.BufferGeometry; at: Float32Array }
export const shellOf = (hull: T.Object3D): Shell[] => skins(hull).map((mesh) => { const { g, out } = roomed(mesh); return { mesh, g, at: out }; });

/** The part of a skin between two planes across the slip. A triangle on a plane is cut there: its corners,
 * normals and colours are those of the model. */
export function cutSkin({ g, at }: Shell, from: number, to: number): T.BufferGeometry | null {
  const names = Object.keys(g.attributes), attrs = names.map((n) => g.getAttribute(n) as T.BufferAttribute), whole: number[] = [], cut = names.map((): number[] => []);
  type Corner = { x: number; of: number[][] };
  for (let i = 0, n = at.length / 9; i < n; i++) {
    const x0 = at[i * 9]!, x1 = at[i * 9 + 3]!, x2 = at[i * 9 + 6]!, lo = Math.min(x0, x1, x2), hi = Math.max(x0, x1, x2);
    if (hi <= from || lo >= to) continue;
    if (lo >= from && hi <= to) { whole.push(i); continue; }
    let ring: Corner[] = [x0, x1, x2].map((x, j) => ({ x, of: attrs.map((a) => Array.from({ length: a.itemSize }, (_, q) => a.array[(i * 3 + j) * a.itemSize + q]!)) }));
    for (const [edge, side] of [[from, 1], [to, -1]] as const) {
      const next: Corner[] = [];
      ring.forEach((a, j) => {
        const b = ring[(j + 1) % ring.length]!, da = (a.x - edge) * side, db = (b.x - edge) * side;
        if (da >= 0) next.push(a);
        if ((da >= 0) !== (db >= 0)) { const u = da / (da - db); next.push({ x: edge, of: a.of.map((v, k) => v.map((c, q) => c + (b.of[k]![q]! - c) * u)) }); }
      });
      ring = next;
      if (ring.length < 3) break;
    }
    for (let j = 1; j + 1 < ring.length; j++) for (const c of [ring[0]!, ring[j]!, ring[j + 1]!]) c.of.forEach((v, k) => cut[k]!.push(...v));
  }
  if (!whole.length && !cut[0]!.length) return null;
  const made = new T.BufferGeometry();
  names.forEach((name, k) => {
    const a = attrs[k]!, s = a.itemSize * 3, out = new (a.array.constructor as Float32ArrayConstructor)(whole.length * s + cut[k]!.length);
    whole.forEach((i, j) => { for (let q = 0; q < s; q++) out[j * s + q] = a.array[i * s + q]!; });
    out.set(cut[k]!, whole.length * s);
    made.setAttribute(name, new T.BufferAttribute(out, a.itemSize, a.normalized));
  });
  return measured(made);
}

/** Where the skin crosses a plane: what each ray from the middle of the hull meets last. A wing or a fin is
 * followed up to a limit, so that a frame stays a frame. */
export function outlineAt(shell: readonly Shell[], x: number, middle: number): Outline | null {
  const far = new Float32Array(RAYS), ray = Array.from({ length: RAYS }, (_, i) => { const a = (i / RAYS) * Math.PI * 2; return [Math.sin(a), Math.cos(a)] as const; });
  const cross: number[] = [];
  for (const { at } of shell) for (let i = 0; i < at.length; i += 9) {
    cross.length = 0;
    for (const [a, b] of [[0, 3], [3, 6], [6, 0]] as const) {
      const xa = at[i + a]!, xb = at[i + b]!;
      if ((xa < x) === (xb < x)) continue;
      const u = (x - xa) / (xb - xa);
      cross.push(at[i + a + 1]! + (at[i + b + 1]! - at[i + a + 1]!) * u - middle, at[i + a + 2]! + (at[i + b + 2]! - at[i + a + 2]!) * u - SLIP.z);
    }
    if (cross.length < 4) continue;
    const [y0, z0, y1, z1] = cross as [number, number, number, number], dy = y1 - y0, dz = z1 - z0;
    ray.forEach(([ry, rz], k) => {
      const det = ry * -dz + rz * dy;
      if (Math.abs(det) < 1e-9) return;
      const t = (y0 * -dz + z0 * dy) / det, u = (ry * z0 - rz * y0) / det;
      if (t > far[k]! && u >= 0 && u <= 1) far[k] = t;
    });
  }
  const met = [...far].filter((r) => r > 0.05).sort((a, b) => a - b);
  if (met.length < RAYS * 0.6) return null;
  const limit = met[Math.floor(met.length / 2)]! * 2.4;
  // A ray that met nothing goes between its neighbours.
  const r = [...far].map((v, i) => { if (v > 0.05) return Math.min(v, limit); let a = 1, b = 1; while (far[(i - a + RAYS) % RAYS]! <= 0.05) a++; while (far[(i + b) % RAYS]! <= 0.05) b++; return Math.min(limit, (far[(i - a + RAYS) % RAYS]! * b + far[(i + b) % RAYS]! * a) / (a + b)); });
  return r.map((v, i) => [middle + ray[i]![0] * v, SLIP.z + ray[i]![1] * v] as const);
}
const shrunk = (ring: Outline, middle: number, k: number, by = 0): Outline => ring.map(([y, z]) => { const dy = y - middle, dz = z - SLIP.z, r = Math.hypot(dy, dz) || 1, s = Math.max(0.2, k - by / r); return [middle + dy * s, SLIP.z + dz * s] as const; });

/** A frame has no hollow and no spike: a mast or a crane of the hull does not bend a rib. */
export function ribOf(ring: Outline, middle: number): Outline {
  const r = ring.map(([y, z]) => Math.hypot(y - middle, z - SLIP.z)), way = Array.from({ length: RAYS }, (_, i) => { const a = (i / RAYS) * Math.PI * 2; return [Math.sin(a), Math.cos(a)] as const; });
  const trim = r.map((v, i) => { const near = [-2, -1, 0, 1, 2].map((d) => r[(i + d + RAYS) % RAYS]!).sort((a, b) => a - b); return Math.min(v, near[2]! * 1.2); });
  // Each ray goes out to the longest chord between its neighbours.
  const full = trim.map((v, i) => {
    let far = v;
    for (let a = 1; a < RAYS / 2; a++) for (let b = 1; a + b < RAYS / 2; b++) {
      const p = (i - a + RAYS) % RAYS, q = (i + b) % RAYS, ta = (a / RAYS) * Math.PI * 2, tb = (b / RAYS) * Math.PI * 2, rp = trim[p]!, rq = trim[q]!;
      far = Math.max(far, (rp * rq * Math.sin(ta + tb)) / (rp * Math.sin(ta) + rq * Math.sin(tb)));
    }
    return far;
  });
  return full.map((v, i) => [middle + way[i]![0] * v, SLIP.z + way[i]![1] * v] as const);
}
/** The keel under the frames: the tightest line that hangs under them all, with no hump. */
export function keelUnder(points: readonly { x: number; y: number }[]) {
  const line: { x: number; y: number }[] = [];
  for (const p of points) {
    while (line.length > 1) { const a = line.at(-2)!, b = line.at(-1)!; if ((b.y - a.y) * (p.x - a.x) >= (p.y - a.y) * (b.x - a.x)) line.pop(); else break; }
    line.push(p);
  }
  return (x: number) => { const i = Math.max(1, line.findIndex((q) => q.x >= x)), a = line[i - 1], b = line[i] ?? a; return !a || !b ? Infinity : a === b ? a.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x); };
}
const ringed = (relief: Relief, ring: Outline) => { ring.forEach(([y, z], i) => { const [y1, z1] = ring[(i + 1) % ring.length]!; relief.edge(z - SLIP.z, y, z1 - SLIP.z, y1); }); return relief; };

/** A band of steel that follows an outline. */
function band(k: Kit, x: number, outer: Outline, inner: Outline, thick: number, colour: number) {
  const pos: number[] = [], n = outer.length, h = thick / 2;
  const quad = (a: V3, b: V3, c: V3, d: V3) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [a, b, c, d] = [outer[i]!, outer[j]!, inner[j]!, inner[i]!];
    const at = (s: number, p: readonly [number, number]): V3 => [x + s * h, p[0], p[1]];
    quad(at(1, a), at(1, d), at(1, c), at(1, b)); quad(at(-1, a), at(-1, b), at(-1, c), at(-1, d));
    quad(at(-1, a), at(1, a), at(1, b), at(-1, b)); quad(at(-1, d), at(-1, c), at(1, c), at(1, d));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  k.add('paint', colour, g);
}
/** The dark bulkhead that closes the skin where the plates end. */
function bulkhead(k: Kit, x: number, ring: Outline, middle: number, way: number) {
  const pos: number[] = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!; pos.push(x, middle, SLIP.z, ...(way > 0 ? [x, b[0], b[1], x, a[0], a[1]] : [x, a[0], a[1], x, b[0], b[1]])); });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  k.add('machine', 0x20282d, g);
}
const PRIMER = 0x9a4a2c;

export interface Built {
  /** The way of the weld head over the hull. Empty while there is nothing to weld. */ run: readonly Point[];
  /** Where the seam is along the room. */ seam: number;
  low: V3; high: V3;
}
/** The hull as far as it is built. A step at a time: a large hull has many corners. */
export function* yardHull(m: Matter, root: T.Group, level: number, { category, size, stage, step }: Hull, engine: string, finish: (o: T.Object3D) => void): Generator<void, Built> {
  const model = modelOf(category, size, engine);
  yield;
  const shell = shellOf(model), length = HULL_METRES[size], bow = SLIP.bow, stern = bow + length, box = new T.Box3().setFromObject(model), middle = box.min.y + (box.max.y - box.min.y) * 0.45;
  yield;
  const seam = bow + length * seamAt(stage, step), skin = new T.Group(), k = new Kit(), reach = reachOf(level);
  let run: Point[] = [], at = seam - 0.07;
  skin.name = 'Hull';
  const plate = function* (from: number, to: number, shift = 0) {
    for (const s of shell) {
      const g = from === -Infinity && to === Infinity ? s.g.clone() : cutSkin(s, from, to);
      yield;
      if (!g) continue;
      const o = new T.Mesh(g, s.mesh.material);
      o.name = 'Hull'; o.castShadow = o.receiveShadow = true;
      s.mesh.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      o.position.x += shift;
      skin.add(o);
    }
  };
  /** The skin in a band across the slip, seen along the hull: its upper side, or its belly when `turn` is -1. */
  const feel = (from: number, to: number, into: Relief, turn = 1) => {
    for (const { at } of shell) for (let i = 0; i < at.length; i += 9) {
      if (Math.max(at[i]!, at[i + 3]!, at[i + 6]!) < from || Math.min(at[i]!, at[i + 3]!, at[i + 6]!) > to) continue;
      let ring = [0, 3, 6].map((j) => [at[i + j]!, at[i + j + 1]!, at[i + j + 2]!] as V3);
      for (const [edge, side] of [[from, 1], [to, -1]] as const) ring = ring.flatMap((p, j) => {
        const q = ring[(j + 1) % ring.length]!, dp = (p[0] - edge) * side, dq = (q[0] - edge) * side, u = dp / (dp - dq);
        return [...(dp >= 0 ? [p] : []), ...((dp >= 0) !== (dq >= 0) ? [[edge, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u] as V3] : [])];
      });
      ring.forEach((p, j) => { const q = ring[(j + 1) % ring.length]!; into.edge(p[2] - SLIP.z, p[1] * turn, q[2] - SLIP.z, q[1] * turn); });
    }
    return into;
  };
  const plated = stage === 'plates' ? seam : stage === 'engine' ? bow + length * JOINT : stage === 'closed' ? stern + 1 : bow;
  if (stage === 'closed') yield* plate(-Infinity, Infinity);
  else if (plated > bow) yield* plate(-Infinity, plated);
  const shift = stage === 'engine' ? APART[step - 1] ?? 0 : 0;
  if (stage === 'engine') yield* plate(plated, Infinity, shift);

  // Frames stand where the plates are missing. In the first stage there is only the keel.
  const count = Math.floor((length - 1.6) / PITCH), stations = Array.from({ length: count + 1 }, (_, i) => bow + 0.8 + (i * (length - 1.6)) / count), shown = stage === 'frames' ? Math.ceil(((count + 1) * (step + 0.5)) / 5.5) : stage === 'plates' ? count + 1 : 0;
  const lines: (Outline | null)[] = [];
  for (const x of stations) { const ring = outlineAt(shell, x, middle); lines.push(ring && ribOf(ring, middle)); yield; }
  const lows = stations.flatMap((x, i) => { const ring = lines[i]; return ring ? [{ x, y: ring[Math.round(RAYS * 0.75)]![0] }] : []; }), keel = keelUnder(lows);
  const under = stations.map((x, i) => (lines[i] ? { x, y: keel(x) } : null));
  const open = (x: number) => x > plated + 0.25 && stage !== 'closed' && stage !== 'engine';
  k.part('frame', () => {
    lines.forEach((ring, i) => {
      const x = stations[i]!;
      if (!ring || i >= shown || !open(x)) return;
      band(k, x, shrunk(ring, middle, INSIDE), shrunk(ring, middle, INSIDE, 0.26), 0.14, PRIMER);
    });
    for (let i = 0; i + 1 < Math.min(shown, lines.length); i++) {
      const [a, b] = [lines[i], lines[i + 1]];
      if (!a || !b || !open(stations[i]!)) continue;
      const p = shrunk(a, middle, INSIDE, 0.13), q = shrunk(b, middle, INSIDE, 0.13);
      for (let r = 0; r < RAYS; r += 2) k.rod('steel', 0x8d9599, [stations[i]!, ...p[r]!], [stations[i + 1]!, ...q[r]!], 0.035, 0.035, 5);
    }
  });
  if (stage === 'keel' || stage === 'frames' || stage === 'plates') k.part('keel', () => {
    for (let i = 0; i + 1 < under.length; i++) {
      const [a, b] = [under[i], under[i + 1]];
      if (!a || !b || b.x < plated + 0.3) continue;
      const x0 = Math.max(a.x, plated + 0.12), y0 = a.y + ((b.y - a.y) * (x0 - a.x)) / (b.x - a.x), long = Math.hypot(b.x - x0, b.y - y0);
      k.box('steel', PRIMER, [(x0 + b.x) / 2, (y0 + b.y) / 2 + 0.27, SLIP.z], [long + 0.05, 0.42, 0.4], { rot: [0, 0, Math.atan2(b.y - y0, b.x - x0)], bevel: 0.03 });
    }
  });
  // The cut of the skin, and both sides of an open joint.
  const cap = outlineAt(shell, Math.min(plated, stern - 0.4), middle);
  if (cap && plated > bow && stage !== 'closed') k.part('bulkhead', () => {
    bulkhead(k, plated - 0.03, shrunk(cap, middle, 0.985), middle, 1);
    band(k, plated - 0.05, shrunk(cap, middle, 0.99), shrunk(cap, middle, 0.99, 0.18), 0.07, 0xb9c0c2);
    if (stage === 'engine') { bulkhead(k, plated + shift + 0.03, shrunk(cap, middle, 0.985), middle, -1); band(k, plated + shift + 0.05, shrunk(cap, middle, 0.99), shrunk(cap, middle, 0.99, 0.18), 0.07, 0xb9c0c2); }
  });
  yield;
  // Blocks under the belly, each as high as the lowest point of the skin over it.
  k.part('keel block', () => {
    // Where the skin is missing they carry the keel.
    const bare = (x: number) => stage === 'keel' || ((stage === 'frames' || stage === 'plates') && x > plated), line = (x: number) => (bare(x) ? keel(Math.max(lows[0]!.x, Math.min(lows.at(-1)!.x, x))) : Infinity);
    under.forEach((u, i) => {
      if (!u || i % 2 || i > count - 1) return;
      const high = Math.min(-feel(u.x - 0.46, u.x + 0.46, new Relief(), -1).over(0, 0.55), line(u.x - 0.46), line(u.x + 0.46)) - (bare(u.x + 0.46) ? 0.1 : 0.015), x = u.x + (stage === 'engine' && u.x > plated ? shift : 0);
      if (!(high > 0.8)) return;
      k.box('concrete', 0x6f7478, [x, 0.19, SLIP.z], [1.3, 0.28, 2.2], { bevel: 0.04 });
      k.box('paint', tone.cobalt, [x, (high + 0.15) / 2, SLIP.z], [0.84, high - 0.51, 1.5], { bevel: 0.04 });
      k.box('rubber', 0x2a2420, [x, high - 0.09, SLIP.z], [0.9, 0.18, 1.1], { bevel: 0.02 });
    });
  });
  if (stage === 'frames') {
    // The last frame that stands, or the one before it when its edge is too steep for the head.
    for (let i = Math.min(shown, lines.length) - 1; i >= 0 && lengthOf(run) < SHORTEST; i--) if (lines[i]) { run = seamOf(ringed(new Relief(), shrunk(lines[i]!, middle, INSIDE)), reach); at = stations[i]!; }
  } else if (stage !== 'keel') {
    const relief = feel(seam - 0.16, seam + 0.02, new Relief());
    // The edge of the bulkhead goes straight from ray to ray: where the skin is hollow it stands out.
    if (cap && stage !== 'closed') ringed(relief, shrunk(cap, middle, 0.99));
    run = seamOf(relief, reach);
  }
  yield;
  model.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); });
  root.add(skin); if (skin.children.length) finish(skin);
  root.add(m.mesh(k, 'Frames'));
  return { run, seam: at, low: [bow, 0, box.min.z], high: [stern + shift, stage === 'keel' ? KEEL[size] + 1 : box.max.y, box.max.z] };
}
