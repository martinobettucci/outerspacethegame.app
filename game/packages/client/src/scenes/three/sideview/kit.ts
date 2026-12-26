/** @spec docs/BACKLOG.md#O1-76 | docs/ASSET_PIPELINE.md §10.1 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import type { Stuff } from './matter';

export type V3 = readonly [number, number, number];
interface Batch { pos: number[]; nor: number[]; col: number[]; edge: number[] }
export interface BoxOptions { rot?: V3; bevel?: number; wear?: number }

/** Solid parts in metres, gathered by matter. Each bevel carries an `edge`
 * value: the matter shows bare metal and catches the light there. */
export class Kit {
  readonly batches = new Map<Stuff, Batch>();
  private frame = new T.Matrix4();
  private turn = new T.Matrix3();
  private v = new T.Vector3();
  private batch(stuff: Stuff) {
    let b = this.batches.get(stuff);
    if (!b) this.batches.set(stuff, (b = { pos: [], nor: [], col: [], edge: [] }));
    return b;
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
  private corner(b: Batch, p: T.Vector3, n: T.Vector3, c: T.Color, edge: number) {
    this.v.copy(p).applyMatrix4(this.frame);
    b.pos.push(this.v.x, this.v.y, this.v.z);
    this.v.copy(n).applyMatrix3(this.turn).normalize();
    b.nor.push(this.v.x, this.v.y, this.v.z);
    b.col.push(c.r, c.g, c.b);
    b.edge.push(edge);
  }
  box(stuff: Stuff, color: number, at: V3, size: V3, { rot, bevel, wear = 1 }: BoxOptions = {}) {
    const b = this.batch(stuff), c = new T.Color(color);
    const h = [size[0] / 2, size[1] / 2, size[2] / 2] as const;
    const r = Math.min(bevel ?? 0.025, Math.min(...h) * 0.45);
    const m = rot ? new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)) : undefined;
    const put = (p: number[], n: number[], e: number) => {
      const P = new T.Vector3(...p), N = new T.Vector3(...n);
      if (m) { P.applyMatrix4(m); N.applyMatrix4(m); }
      P.x += at[0]; P.y += at[1]; P.z += at[2];
      this.corner(b, P, N, c, e * wear);
    };
    const quad = (q: [number[], number[], number][]) => {
      // Winding follows the mean normal, so every caller may list the corners freely.
      const [p0, p1, p2] = [q[0]![0], q[1]![0], q[2]![0]];
      const u = [p1[0]! - p0[0]!, p1[1]! - p0[1]!, p1[2]! - p0[2]!], w = [p2[0]! - p0[0]!, p2[1]! - p0[1]!, p2[2]! - p0[2]!];
      const x = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
      const mean = [0, 1, 2].map((i) => q.reduce((s, k) => s + k[1][i]!, 0));
      const flip = x[0]! * mean[0]! + x[1]! * mean[1]! + x[2]! * mean[2]! < 0;
      const order = q.length === 3 ? (flip ? [0, 2, 1] : [0, 1, 2]) : flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
      for (const i of order) put(...q[i]!);
    };
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      const u = (a + 1) % 3, w = (a + 2) % 3, n = [0, 0, 0];
      n[a] = s;
      quad(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => {
        const p = [0, 0, 0];
        p[a] = s * h[a]!; p[u] = i * (h[u]! - r); p[w] = j * (h[w]! - r);
        return [p, n, 0] as [number[], number[], number];
      }));
    }
    if (r > 0.004) {
      for (let a = 0; a < 3; a++) for (const i of [-1, 1]) for (const j of [-1, 1]) {
        const u = (a + 1) % 3, w = (a + 2) % 3;
        const nu = [0, 0, 0], nw = [0, 0, 0];
        nu[u] = i; nw[w] = j;
        const p = (end: number, first: boolean) => {
          const q = [0, 0, 0];
          q[a] = end * (h[a]! - r);
          q[u] = i * (h[u]! - (first ? 0 : r)); q[w] = j * (h[w]! - (first ? r : 0));
          return q;
        };
        const nm = (k: number[], o: number[]) => k.map((x, z) => x * 0.8 + o[z]! * 0.45);
        quad([[p(-1, true), nm(nu, nw), 1], [p(1, true), nm(nu, nw), 1], [p(1, false), nm(nw, nu), 1], [p(-1, false), nm(nw, nu), 1]]);
      }
      for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
        const s = [i, j, k];
        quad([0, 1, 2].map((a) => [s.map((q, n) => q * (h[n]! - (n === a ? 0 : r))), s.map((q, n) => q * (n === a ? 0.8 : 0.42)), 1] as [number[], number[], number]));
      }
    }
    return this;
  }
  /** Round bar or cone between two points, with caps. */
  rod(stuff: Stuff, color: number, from: V3, to: V3, radius: number, tip = radius, sides = 10, caps = true) {
    const b = this.batch(stuff), c = new T.Color(color);
    const a = new T.Vector3(...from), z = new T.Vector3(...to), dir = z.clone().sub(a).normalize();
    const u = new T.Vector3(0, 1, 0);
    if (Math.abs(dir.y) > 0.9) u.set(1, 0, 0);
    const x = new T.Vector3().crossVectors(dir, u).normalize(), y = new T.Vector3().crossVectors(dir, x).normalize();
    const ring = Array.from({ length: sides + 1 }, (_, i) => {
      const q = (i / sides) * Math.PI * 2;
      return x.clone().multiplyScalar(Math.cos(q)).addScaledVector(y, Math.sin(q));
    });
    const p = (o: T.Vector3, n: T.Vector3, r: number) => o.clone().addScaledVector(n, r);
    for (let i = 0; i < sides; i++) {
      const m = ring[i]!, n = ring[i + 1]!;
      const [A, B, C, D] = [p(a, m, radius), p(a, n, radius), p(z, n, tip), p(z, m, tip)];
      for (const [P, N] of [[A, m], [B, n], [C, n], [A, m], [C, n], [D, m]] as const) this.corner(b, P, N, c, 0);
      if (!caps) continue;
      const back = dir.clone().negate();
      for (const [P, N] of [[a, back], [B, back], [A, back], [z, dir], [D, dir], [C, dir]] as const) this.corner(b, P, N, c, 0);
    }
    return this;
  }
  /** Hose or cable through points, smoothed. */
  hose(stuff: Stuff, color: number, points: readonly V3[], radius: number, steps = points.length * 4, sides = 6) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return this.add(stuff, color, new T.TubeGeometry(curve, steps, radius, sides));
  }
  /** Cable that sags between two points. */
  sag(stuff: Stuff, color: number, a: V3, b: V3, drop: number, radius: number) {
    const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    return this.hose(stuff, color, [0, 0.25, 0.5, 0.75, 1].map(at), radius, 12, 5);
  }
  /** A profile [across, out] pushed along the third axis. `axis` is the direction of the ribs. */
  ribs(stuff: Stuff, color: number, at: V3, width: number, height: number, pitch: number, depth: number, axis: 'x' | 'z' = 'z', side = 1) {
    // Pressed sheet: ribs stand vertical, the sheet faces +axis * side.
    const b = this.batch(stuff), c = new T.Color(color), n = Math.max(1, Math.round(width / pitch)), step = width / n;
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
      for (const k of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) this.corner(b, q[k]!, N, c, 0);
    }
    return this;
  }
  /** Steel section along an axis: flanges and web, the most common bar of both rooms. */
  girder(stuff: Stuff, color: number, from: V3, to: V3, depth: number, width: number) {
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
  add(stuff: Stuff, color: number, geometry: T.BufferGeometry, edge = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = new T.Color(color), b = this.batch(stuff);
    const P = new T.Vector3(), N = new T.Vector3();
    for (let i = 0; i < p.count; i++) this.corner(b, P.fromBufferAttribute(p, i), N.fromBufferAttribute(n, i), c, edge);
    geometry.dispose();
    if (g !== geometry) g.dispose();
    return this;
  }
  geometries() {
    return [...this.batches].map(([stuff, b]) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
      g.setAttribute('edge', new T.Float32BufferAttribute(b.edge, 1));
      return [stuff, g] as const;
    });
  }
}
