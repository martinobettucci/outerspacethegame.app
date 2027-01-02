/** @spec docs/BACKLOG.md#O1-78 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
import * as T from 'three';
import type { Volume } from './kit';

/** A convex body: the hull of a few points, thickened by `skin`. Boxes, bars, limbs and
 * triangles all fit, so that one test serves them all. */
export interface Body { points: Float64Array; skin: number; /** One triangle of a drawn surface. */ thin?: boolean }
/** A body somewhere in the room, with the box around it. */
export interface Solid { name: string; owner: number; points: Float64Array; skin: number; lo: Float64Array; hi: Float64Array; thin: boolean; seen: number }

/** The core is a little smaller than the part: how deep two parts enter each other can then be measured. */
export function bodiesOf(v: Volume): Body[] {
  if (v.kind === 'box') {
    const l = v.half.map((h) => h.length()), skin = Math.min(0.03, Math.min(...l) * 0.95), points = new Float64Array(24), p = new T.Vector3();
    for (let i = 0; i < 8; i++) {
      p.copy(v.at);
      for (let a = 0; a < 3; a++) p.addScaledVector(v.half[a]!, ((i >> a) & 1 ? 1 : -1) * (l[a]! - skin) / (l[a]! || 1));
      p.toArray(points, i * 3);
    }
    return [{ points, skin }];
  }
  if (v.kind === 'skin') return Array.from({ length: v.points.length / 9 }, (_, i) => ({ points: Float64Array.from(v.points.subarray(i * 9, i * 9 + 9)), skin: 0.002, thin: true }));
  const way = v.to.clone().sub(v.from), l = way.length(), r = Math.max(v.radius, v.tip);
  way.divideScalar(l || 1);
  if (v.round || (l > r * 4 && Math.abs(v.radius - v.tip) < 0.02)) {
    // A long bar: its axis, thick by its radius. A flat end stops there, a hose is round.
    const cut = v.round ? 0 : r;
    return [{ points: Float64Array.of(...v.from.clone().addScaledVector(way, cut).toArray(), ...v.to.clone().addScaledVector(way, -cut).toArray()), skin: Math.min(v.radius, v.tip) }];
  }
  const skin = Math.min(0.03, l * 0.45, Math.min(v.radius, v.tip) * 0.95), side = new T.Vector3(...(Math.abs(way.y) > 0.9 ? [1, 0, 0] : [0, 1, 0]) as [number, number, number]).cross(way).normalize(), up = way.clone().cross(side), points = new Float64Array(72), p = new T.Vector3();
  for (let i = 0; i < 24; i++) {
    const q = ((i % 12) / 12) * Math.PI * 2, far = i > 11, w = (far ? v.tip : v.radius) - skin;
    p.copy(far ? v.to : v.from).addScaledVector(way, far ? -skin : skin).addScaledVector(side, Math.cos(q) * w).addScaledVector(up, Math.sin(q) * w).toArray(points, i * 3);
  }
  return [{ points, skin }];
}
export const place = (b: Body, name: string, owner: number): Solid => ({ name, owner, points: new Float64Array(b.points.length), skin: b.skin, lo: new Float64Array(3), hi: new Float64Array(3), thin: !!b.thin, seen: 0 });
/** Puts the body where the matrix says. A stretched part keeps its thickness. */
export function move(s: Solid, b: Body, m: ArrayLike<number>) {
  const { points: q, lo, hi } = s, p = b.points;
  s.skin = b.skin * Math.hypot(m[0]!, m[1]!, m[2]!);
  lo.fill(Infinity); hi.fill(-Infinity);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
    for (let a = 0; a < 3; a++) {
      const v = m[a]! * x + m[a + 4]! * y + m[a + 8]! * z + m[a + 12]!;
      q[i + a] = v;
      if (v < lo[a]!) lo[a] = v;
      if (v > hi[a]!) hi[a] = v;
    }
  }
  for (let a = 0; a < 3; a++) { lo[a]! -= s.skin; hi[a]! += s.skin; }
}
export const near = (a: Solid, b: Solid) => a.lo[0]! < b.hi[0]! && b.lo[0]! < a.hi[0]! && a.lo[1]! < b.hi[1]! && b.lo[1]! < a.hi[1]! && a.lo[2]! < b.hi[2]! && b.lo[2]! < a.hi[2]!;

type P = [number, number, number];
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function far(p: Float64Array, d: P, sign: number): number {
  let best = -Infinity, at = 0;
  for (let i = 0; i < p.length; i += 3) {
    const k = sign * (p[i]! * d[0] + p[i + 1]! * d[1] + p[i + 2]! * d[2]);
    if (k > best) { best = k; at = i; }
  }
  return at;
}
/** Nearest point to the origin on a segment or a triangle, and the corners that carry it. */
function edge(a: P, b: P): [P, P[]] {
  const ab = sub(b, a), t = -dot(a, ab) / (dot(ab, ab) || 1);
  if (t <= 0) return [a, [a]];
  if (t >= 1) return [b, [b]];
  return [[a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t], [a, b]];
}
function plate(a: P, b: P, c: P): [P, P[]] {
  const n = cross(sub(b, a), sub(c, a)), l = dot(n, n);
  if (l > 1e-20) {
    const inside = dot(cross(sub(b, a), n), a) >= 0 && dot(cross(sub(c, b), n), b) >= 0 && dot(cross(sub(a, c), n), c) >= 0;
    if (inside) { const k = dot(a, n) / l; return [[n[0] * k, n[1] * k, n[2] * k], [a, b, c]]; }
  }
  return [edge(a, b), edge(b, c), edge(c, a)].reduce((x, y) => (dot(y[0], y[0]) < dot(x[0], x[0]) ? y : x));
}
function nearest(s: P[]): [P, P[]] | null {
  if (s.length === 1) return [s[0]!, s];
  if (s.length === 2) return edge(s[0]!, s[1]!);
  if (s.length === 3) return plate(s[0]!, s[1]!, s[2]!);
  const [a, b, c, d] = s as [P, P, P, P];
  let best: [P, P[]] | undefined, outside = false;
  for (const [x, y, z, o] of [[a, b, c, d], [a, b, d, c], [a, c, d, b], [b, c, d, a]] as const) {
    const n = cross(sub(y, x), sub(z, x)), side = dot(n, sub(o, x)), mine = -dot(n, x);
    if (Math.abs(side) > 1e-14 && side * mine > 0) continue;
    outside = true;
    const q = plate(x, y, z);
    if (!best || dot(q[0], q[0]) < dot(best[0], best[0])) best = q;
  }
  return outside ? best! : null;
}
/** How deep two bodies enter each other, 0 when they do not. Nothing under `ignore` is
 * measured. Beyond the thickness of both skins the answer is that thickness. */
export function depth(a: Solid, b: Solid, ignore = 0): number {
  const skins = a.skin + b.skin, reach = skins - ignore;
  if (reach <= 0) return 0;
  const A = a.points, B = b.points;
  let v: P = [A[0]! - B[0]!, A[1]! - B[1]!, A[2]! - B[2]!], held: P[] = [];
  for (let n = 0; n < 24; n++) {
    const vv = dot(v, v);
    if (vv < 1e-12) return skins;
    const i = far(A, v, -1), j = far(B, v, 1), w: P = [A[i]! - B[j]!, A[i + 1]! - B[j + 1]!, A[i + 2]! - B[j + 2]!], vw = dot(v, w);
    // The gap is at least v·w/|v|: far enough, the exact distance does not matter.
    if (vw > 0 && vw * vw > reach * reach * vv) return 0;
    if (vv - vw <= 1e-7 * vv || held.some((h) => h[0] === w[0] && h[1] === w[1] && h[2] === w[2])) break;
    const next = nearest([...held, w]);
    if (!next) return skins;
    [v, held] = next;
  }
  return Math.max(0, skins - Math.sqrt(dot(v, v)));
}

let turn = 0;
/** Solids that never move, found by where they are. */
export class Grid {
  private cells = new Map<number, Solid[]>();
  private big: Solid[] = [];
  constructor(solids: Iterable<Solid>, private size = 1.2) {
    for (const s of solids) {
      const span = [0, 1, 2].reduce((n, a) => n * (1 + Math.floor(s.hi[a]! / size) - Math.floor(s.lo[a]! / size)), 1);
      if (span > 600) { this.big.push(s); continue; }
      this.walk(s.lo, s.hi, (k) => { const c = this.cells.get(k); if (c) c.push(s); else this.cells.set(k, [s]); });
    }
  }
  private walk(lo: Float64Array, hi: Float64Array, f: (key: number) => void) {
    const q = this.size;
    for (let x = Math.floor(lo[0]! / q); x <= Math.floor(hi[0]! / q); x++) for (let y = Math.floor(lo[1]! / q); y <= Math.floor(hi[1]! / q); y++) for (let z = Math.floor(lo[2]! / q); z <= Math.floor(hi[2]! / q); z++) f((x + 512) * 1048576 + (y + 512) * 1024 + (z + 512));
  }
  around(s: Pick<Solid, 'lo' | 'hi'>, f: (o: Solid) => void) {
    const now = ++turn, see = (o: Solid) => { if (o.seen !== now) { o.seen = now; if (near(s as Solid, o)) f(o); } };
    this.big.forEach(see);
    this.walk(s.lo, s.hi, (k) => this.cells.get(k)?.forEach(see));
  }
}
