/** @spec docs/BACKLOG.md#O1-76 | docs/BACKLOG.md#O1-78 | docs/ASSET_PIPELINE.md §10.1 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import { measured } from '../corners';
import type { Stuff } from './matter';

export type V3 = readonly [number, number, number];
/** Colour of a part, or of a lamp above white. */
type Ink = number | T.Color;
export interface BoxOptions { rot?: V3; bevel?: number; wear?: number }
/** The volume behind a drawn part, in the frame of its kit: a box from its middle and three
 * half edges, a bar between two points, or bare triangles. */
export type Volume =
  | { kind: 'box'; part: string; at: T.Vector3; half: [T.Vector3, T.Vector3, T.Vector3] }
  | { kind: 'bar'; part: string; from: T.Vector3; to: T.Vector3; radius: number; tip: number; round?: boolean }
  | { kind: 'skin'; part: string; points: Float32Array };

/** Corners of one matter: place, normal, colour and edge. Grows by doubling. */
class Batch {
  private n = 0;
  private pos = new Float32Array(768);
  private nor = new Float32Array(768);
  private col = new Float32Array(768);
  private edge = new Float32Array(256);
  /** Room for `more` corners. Called once a part, never once a corner. */
  need(more: number) {
    let size = this.edge.length;
    if (this.n + more <= size) return this;
    while (size < this.n + more) size *= 2;
    for (const [key, by] of [['pos', 3], ['nor', 3], ['col', 3], ['edge', 1]] as const) { const next = new Float32Array(size * by); next.set(this[key]); this[key] = next; }
    return this;
  }
  put(px: number, py: number, pz: number, nx: number, ny: number, nz: number, c: T.Color, edge: number) {
    const i = this.n++, k = i * 3, { pos, nor, col } = this;
    pos[k] = px; pos[k + 1] = py; pos[k + 2] = pz;
    nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    this.edge[i] = edge;
  }
  geometry() {
    const g = new T.BufferGeometry();
    for (const [name, key, by] of [['position', 'pos', 3], ['normal', 'nor', 3], ['color', 'col', 3], ['edge', 'edge', 1]] as const)
      g.setAttribute(name, new T.BufferAttribute(this[key].slice(0, this.n * by), by));
    return measured(g);
  }
}

/** A bevelled box is always the same solid: which end of each axis, how far inside
 * it, its normal and its edge. The size only moves the corners. Worked out once. */
function solid(bevelled: boolean) {
  const out: number[] = [];
  type Corner = [end: number[], inside: number[], normal: number[], edge: number];
  const quad = (q: Corner[]) => {
    // Winding follows the mean normal, read on a cube with a quarter of bevel.
    const [p0, p1, p2] = q.map(([end, inside]) => end.map((e, a) => e * (1 - inside[a]! / 4))) as [number[], number[], number[]];
    const u = p1.map((v, a) => v - p0[a]!), w = p2.map((v, a) => v - p0[a]!);
    const x = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const flip = x.reduce((s, v, a) => s + v * q.reduce((m, k) => m + k[2][a]!, 0), 0) < 0;
    for (const i of q.length === 3 ? (flip ? [0, 2, 1] : [0, 1, 2]) : flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
      const [end, inside, normal, edge] = q[i]!;
      out.push(...end, ...inside, ...normal, edge);
    }
  };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, w = (a + 2) % 3;
    quad(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
      const end = [0, 0, 0], inside = [1, 1, 1], normal = [0, 0, 0];
      end[a] = normal[a] = s; end[u] = i; end[w] = j; inside[a] = 0;
      return [end, inside, normal, 0];
    }));
  }
  if (!bevelled) return Float64Array.from(out);
  for (let a = 0; a < 3; a++) for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const u = (a + 1) % 3, w = (a + 2) % 3;
    const at = (end: number, first: boolean): Corner => {
      const e = [0, 0, 0], inside = [0, 0, 0], normal = [0, 0, 0];
      e[a] = end; e[u] = i; e[w] = j;
      inside[a] = 1; inside[first ? w : u] = 1;
      normal[u] = i * (first ? 0.8 : 0.45); normal[w] = j * (first ? 0.45 : 0.8);
      return [e, inside, normal, 1];
    };
    quad([at(-1, true), at(1, true), at(1, false), at(-1, false)]);
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    const s = [i, j, k];
    quad([0, 1, 2].map((a) => [s, s.map((_, n) => (n === a ? 0 : 1)), s.map((q, n) => q * (n === a ? 0.8 : 0.42)), 1]));
  }
  return Float64Array.from(out);
}
const PLAIN = solid(false), BEVELLED = solid(true), CORNER = 10;

/** Solid parts in metres, gathered by matter. Each bevel carries an `edge`
 * value: the matter shows bare metal and catches the light there. */
export class Kit {
  /** Only the check of the volumes turns this on: the game keeps nothing but the picture. */
  static witness = false;
  readonly volumes: Volume[] = [];
  private batches = new Map<Stuff, Batch>();
  private label = '';
  private frame = new T.Matrix4();
  private turn = new T.Matrix3();
  private batch(stuff: Stuff, more: number) {
    let b = this.batches.get(stuff);
    if (!b) this.batches.set(stuff, (b = new Batch()));
    return b.need(more);
  }
  /** Everything built by `make` is placed at `at`, turned by `yaw`. */
  at(at: V3, yaw: number, make: (k: this) => void, scale = 1) {
    const before = this.frame.clone();
    this.frame.multiply(new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0)), new T.Vector3().setScalar(scale)));
    this.turn.getNormalMatrix(this.frame);
    make(this);
    this.frame.copy(before);
    this.turn.getNormalMatrix(before);
    return this;
  }
  /** Names what `make` builds. The check of the volumes speaks of parts by their name. */
  part(name: string, make: (k: this) => void) {
    const before = this.label;
    this.label = name;
    make(this);
    this.label = before;
    return this;
  }
  private spot(p: V3) { return new T.Vector3(...p).applyMatrix4(this.frame); }
  private bar(from: V3, to: V3, radius: number, tip: number, round = false) {
    if (!Kit.witness) return;
    const k = this.frame.getMaxScaleOnAxis();
    this.volumes.push({ kind: 'bar', part: this.label, from: this.spot(from), to: this.spot(to), radius: radius * k, tip: tip * k, round });
  }
  /** One corner given in the frame of the caller. */
  private corner(b: Batch, x: number, y: number, z: number, nx: number, ny: number, nz: number, c: T.Color, edge: number) {
    const m = this.frame.elements, t = this.turn.elements;
    const X = t[0]! * nx + t[3]! * ny + t[6]! * nz, Y = t[1]! * nx + t[4]! * ny + t[7]! * nz, Z = t[2]! * nx + t[5]! * ny + t[8]! * nz, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
    b.put(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[2]! * x + m[6]! * y + m[10]! * z + m[14]!, X * l, Y * l, Z * l, c, edge);
  }
  box(stuff: Stuff, color: Ink, at: V3, size: V3, { rot, bevel, wear = 1 }: BoxOptions = {}) {
    const hx = size[0] / 2, hy = size[1] / 2, hz = size[2] / 2, r = Math.min(bevel ?? 0.025, Math.min(hx, hy, hz) * 0.45);
    const part = r > 0.004 ? BEVELLED : PLAIN, b = this.batch(stuff, part.length / CORNER), c = new T.Color(color);
    const m = rot && new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)).elements;
    if (Kit.witness) {
      const turn = new T.Matrix4().extractRotation(this.frame), k = this.frame.getMaxScaleOnAxis();
      if (rot) turn.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
      const edge = (i: number, h: number) => new T.Vector3().setComponent(i, h).applyMatrix4(turn).multiplyScalar(k);
      this.volumes.push({ kind: 'box', part: this.label, at: this.spot(at), half: [edge(0, hx), edge(1, hy), edge(2, hz)] });
    }
    for (let i = 0; i < part.length; i += CORNER) {
      let x = part[i]! * (hx - part[i + 3]! * r), y = part[i + 1]! * (hy - part[i + 4]! * r), z = part[i + 2]! * (hz - part[i + 5]! * r);
      let nx = part[i + 6]!, ny = part[i + 7]!, nz = part[i + 8]!;
      if (m) {
        const X = x, Y = y, NX = nx, NY = ny;
        x = m[0]! * X + m[4]! * Y + m[8]! * z; y = m[1]! * X + m[5]! * Y + m[9]! * z; z = m[2]! * X + m[6]! * Y + m[10]! * z;
        nx = m[0]! * NX + m[4]! * NY + m[8]! * nz; ny = m[1]! * NX + m[5]! * NY + m[9]! * nz; nz = m[2]! * NX + m[6]! * NY + m[10]! * nz;
      }
      this.corner(b, x + at[0], y + at[1], z + at[2], nx, ny, nz, c, part[i + 9]! * wear);
    }
    return this;
  }
  /** Round bar or cone between two points, with caps. */
  rod(stuff: Stuff, color: Ink, from: V3, to: V3, radius: number, tip = radius, sides = 10, caps = true) {
    this.bar(from, to, radius, tip);
    const b = this.batch(stuff, sides * (caps ? 12 : 6)), c = new T.Color(color);
    const d = new T.Vector3(...to).sub(new T.Vector3(...from)).normalize(), up = Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
    const x = new T.Vector3().crossVectors(d, up).normalize(), y = new T.Vector3().crossVectors(d, x).normalize();
    // A corner on the ring of one end, `u` across: its normal is the ring's, or the end's on a cap.
    const ring = (end: V3, r: number, u: V3, n: V3, s = 1) => this.corner(b, end[0] + u[0] * r, end[1] + u[1] * r, end[2] + u[2] * r, n[0] * s, n[1] * s, n[2] * s, c, 0);
    const way: V3 = [d.x, d.y, d.z];
    let m: V3 = [x.x, x.y, x.z];
    for (let i = 1; i <= sides; i++) {
      const q = (i / sides) * Math.PI * 2, u = Math.cos(q), v = Math.sin(q), n: V3 = [x.x * u + y.x * v, x.y * u + y.y * v, x.z * u + y.z * v];
      ring(from, radius, m, m); ring(from, radius, n, n); ring(to, tip, n, n);
      ring(from, radius, m, m); ring(to, tip, n, n); ring(to, tip, m, m);
      if (caps) {
        ring(from, 0, n, way, -1); ring(from, radius, n, way, -1); ring(from, radius, m, way, -1);
        ring(to, 0, n, way); ring(to, tip, m, way); ring(to, tip, n, way);
      }
      m = n;
    }
    return this;
  }
  /** Hose or cable through points, smoothed. */
  hose(stuff: Stuff, color: Ink, points: readonly V3[], radius: number, steps = points.length * 4, sides = 6) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    if (Kit.witness) curve.getPoints(steps).forEach((p, i, all) => { if (i) this.bar(all[i - 1]!.toArray(), p.toArray(), radius, radius, true); });
    return this.skin(stuff, color, new T.TubeGeometry(curve, steps, radius, sides));
  }
  /** Cable that sags between two points. */
  sag(stuff: Stuff, color: Ink, a: V3, b: V3, drop: number, radius: number) {
    const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    return this.hose(stuff, color, [0, 0.25, 0.5, 0.75, 1].map(at), radius, 12, 5);
  }
  /** A profile [across, out] pushed along the third axis. `axis` is the direction of the ribs. */
  ribs(stuff: Stuff, color: Ink, at: V3, width: number, height: number, pitch: number, depth: number, axis: 'x' | 'z' = 'z', side = 1) {
    // Pressed sheet: ribs stand vertical, the sheet faces +axis * side.
    if (Kit.witness) {
      const o = (side * depth) / 2, X = new T.Vector3(axis === 'z' ? width / 2 : depth / 2, 0, 0), Z = new T.Vector3(0, 0, axis === 'z' ? depth / 2 : width / 2), turn = new T.Matrix4().extractRotation(this.frame);
      this.volumes.push({ kind: 'box', part: this.label, at: this.spot([at[0] + (axis === 'x' ? o : 0), at[1], at[2] + (axis === 'z' ? o : 0)]), half: [X.applyMatrix4(turn), new T.Vector3(0, height / 2, 0), Z.applyMatrix4(turn)] });
    }
    const n = Math.max(1, Math.round(width / pitch)), step = width / n, b = this.batch(stuff, (n * 4 + 1) * 6), c = new T.Color(color);
    const line: [number, number][] = [];
    for (let i = 0; i < n; i++) for (const [f, o] of [[0, 0], [0.3, 0], [0.42, 1], [0.88, 1]] as const) line.push([(i + f) * step - width / 2, o * depth]);
    line.push([width / 2, 0]);
    const place = (u: number, v: number, o: number) => axis === 'z' ? new T.Vector3(at[0] + u, at[1] + v, at[2] + o * side) : new T.Vector3(at[0] + o * side, at[1] + v, at[2] + u);
    for (let i = 1; i < line.length; i++) {
      const [u0, o0] = line[i - 1]!, [u1, o1] = line[i]!;
      const du = u1 - u0, d = o1 - o0, l = Math.hypot(du, d);
      const N = axis === 'z' ? new T.Vector3(-d / l, 0, (du / l) * side) : new T.Vector3((du / l) * side, 0, -d / l);
      const q = [place(u0, -height / 2, o0), place(u1, -height / 2, o1), place(u1, height / 2, o1), place(u0, height / 2, o0)];
      const flip = q[1]!.clone().sub(q[0]!).cross(q[2]!.clone().sub(q[0]!)).dot(N) < 0;
      for (const k of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) this.corner(b, q[k]!.x, q[k]!.y, q[k]!.z, N.x, N.y, N.z, c, 0);
    }
    return this;
  }
  /** Steel section along an axis: flanges and web, the most common bar of both rooms. */
  girder(stuff: Stuff, color: Ink, from: V3, to: V3, depth: number, width: number) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), l = a.distanceTo(b), mid = a.clone().lerp(b, 0.5);
    const d = b.clone().sub(a).normalize();
    const e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), d));
    const m = new T.Matrix4().makeRotationFromEuler(e), up = new T.Vector3(0, 1, 0).applyMatrix4(m);
    const rot: V3 = [e.x, e.y, e.z], t = Math.max(0.03, depth * 0.09);
    for (const s of [-1, 1]) {
      const p = mid.clone().addScaledVector(up, (s * (depth - t)) / 2);
      this.box(stuff, color, [p.x, p.y, p.z], [l, t, width], { rot, bevel: 0.012 });
    }
    return this.box(stuff, color, [mid.x, mid.y, mid.z], [l, depth - t, Math.max(0.025, width * 0.12)], { rot, bevel: 0 });
  }
  /** Any three.js geometry, coloured and handed over to a matter. */
  add(stuff: Stuff, color: Ink, geometry: T.BufferGeometry, edge = 0) {
    if (Kit.witness) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.getAttribute('position'), points = new Float32Array(p.count * 3), v = new T.Vector3();
      for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(this.frame).toArray(points, i * 3);
      this.volumes.push({ kind: 'skin', part: this.label, points });
    }
    return this.skin(stuff, color, geometry, edge);
  }
  private skin(stuff: Stuff, color: Ink, geometry: T.BufferGeometry, edge = 0) {
    // Corners are read through the index: a copy without one would cost more than the part.
    const { position: p, normal: n } = geometry.attributes as Record<'position' | 'normal', T.BufferAttribute>, index = geometry.index, count = index ? index.count : p.count;
    const b = this.batch(stuff, count), c = new T.Color(color);
    for (let i = 0; i < count; i++) {
      const k = index ? index.getX(i) : i;
      this.corner(b, p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k), c, edge);
    }
    geometry.dispose();
    return this;
  }
  geometries() {
    return [...this.batches].map(([stuff, b]) => [stuff, b.geometry()] as const);
  }
}

/** What never moves again keeps its place: it is not worked out for each picture. */
export function settle(root: T.Object3D) {
  root.traverse((o) => { if (o.matrixAutoUpdate) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
}
