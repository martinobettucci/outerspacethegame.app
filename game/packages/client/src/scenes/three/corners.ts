/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 | docs/ASSET_PIPELINE.md §10.1 */
import * as T from 'three';

/** Loose corners of a part, three for each triangle. The arithmetic is the one of three.js,
 * number for number, without an object for each corner: a model is made of thousands of small parts. */
export interface Corners { position: Float32Array<ArrayBuffer>; normal?: Float32Array<ArrayBuffer>; uv?: Float32Array<ArrayBuffer>; color?: Float32Array<ArrayBuffer> }

const flat = (g: T.BufferGeometry, name: string) => {
  const a = g.getAttribute(name) as T.BufferAttribute | undefined;
  if (!a) return undefined;
  const from = a.array, index = g.index?.array, by = a.itemSize, out = new Float32Array((index?.length ?? a.count) * by);
  if (!index) out.set(from);
  else for (let i = 0, k = 0; i < index.length; i++) for (let j = 0, o = index[i]! * by; j < by; j++) out[k++] = from[o++]!;
  return out;
};
/** Position, normal and picture place of each corner of a solid. */
export const cornersOf = (g: T.BufferGeometry): Corners => ({ position: flat(g, 'position')!, normal: flat(g, 'normal'), uv: flat(g, 'uv') });

function placed(p: Float32Array, e: readonly number[], out: Float32Array, at = 0) {
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!, w = 1 / (e[3]! * x + e[7]! * y + e[11]! * z + e[15]!);
    out[at + i] = (e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) * w;
    out[at + i + 1] = (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) * w;
    out[at + i + 2] = (e[2]! * x + e[6]! * y + e[10]! * z + e[14]!) * w;
  }
}
const turning = new T.Matrix3();
function turned(n: Float32Array, m: T.Matrix4, out: Float32Array, at = 0) {
  const e = turning.getNormalMatrix(m).elements;
  for (let i = 0; i < n.length; i += 3) {
    const x = n[i]!, y = n[i + 1]!, z = n[i + 2]!;
    const a = e[0]! * x + e[3]! * y + e[6]! * z, b = e[1]! * x + e[4]! * y + e[7]! * z, c = e[2]! * x + e[5]! * y + e[8]! * z;
    const k = 1 / (Math.sqrt(a * a + b * b + c * c) || 1);
    out[at + i] = a * k; out[at + i + 1] = b * k; out[at + i + 2] = c * k;
  }
}
const still = new T.Matrix4();
/** A copy of the part, turned, then carried to its place. */
export function carried({ position, normal, uv }: Corners, at: readonly [number, number, number], turn?: T.Matrix4): Corners {
  const p = new Float32Array(position.length), n = normal && new Float32Array(normal.length);
  if (turn) {
    placed(position, turn.elements, p);
    if (n) { turned(normal!, turn, n); turned(n, still, n); }
  } else {
    p.set(position);
    if (n) turned(normal!, still, n);
  }
  for (let i = 0; i < p.length; i += 3) { p[i] = p[i]! + at[0]; p[i + 1] = p[i + 1]! + at[1]; p[i + 2] = p[i + 2]! + at[2]; }
  return { position: p, normal: n, uv };
}
/** Many parts of one finish as one geometry. */
export function welded(parts: readonly Corners[]) {
  const g = new T.BufferGeometry();
  for (const [name, by] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
    if (!parts[0]?.[name]) continue;
    const out = new Float32Array(parts.reduce((n, p) => n + p[name]!.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p[name]!, at); at += p[name]!.length; }
    g.setAttribute(name, new T.BufferAttribute(out, by));
  }
  return g;
}

/** Whole geometries, each with its own place, as one. They have the same attributes. */
export function joined(parts: readonly { geometry: T.BufferGeometry; matrix: T.Matrix4 }[]) {
  const g = new T.BufferGeometry(), first = parts[0]!.geometry, count = parts.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0);
  for (const [name, a] of Object.entries(first.attributes) as [string, T.BufferAttribute][]) {
    const out = new (a.array.constructor as Float32ArrayConstructor)(count * a.itemSize);
    let at = 0;
    for (const { geometry, matrix } of parts) {
      const own = geometry.getAttribute(name).array as Float32Array;
      if (name === 'position') placed(own, matrix.elements, out, at);
      else if (name === 'normal') turned(own, matrix, out, at);
      else out.set(own, at);
      at += own.length;
    }
    g.setAttribute(name, new T.BufferAttribute(out, a.itemSize, a.normalized));
  }
  if (first.index) {
    const out = new (count > 65535 ? Uint32Array : Uint16Array)(parts.reduce((n, p) => n + p.geometry.index!.count, 0));
    let at = 0, from = 0;
    for (const { geometry } of parts) {
      for (const i of geometry.index!.array) out[at++] = i + from;
      from += geometry.getAttribute('position').count;
    }
    g.setIndex(new T.BufferAttribute(out, 1));
  }
  return g;
}

/** The box and the sphere around a geometry, needed before its first picture. */
export function measured(g: T.BufferGeometry) {
  const p = g.getAttribute('position').array, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let a = 0; a < 3; a++) { const v = p[i + a]!; if (v < min[a]!) min[a] = v; if (v > max[a]!) max[a] = v; }
  const box = (g.boundingBox = new T.Box3(new T.Vector3().fromArray(min), new T.Vector3().fromArray(max))), { x, y, z } = box.getCenter(new T.Vector3());
  let far = 0;
  for (let i = 0; i < p.length; i += 3) { const a = x - p[i]!, b = y - p[i + 1]!, c = z - p[i + 2]!, d = a * a + b * b + c * c; if (d > far) far = d; }
  g.boundingSphere = new T.Sphere(new T.Vector3(x, y, z), Math.sqrt(far));
  return g;
}

/** Solids that come back, in one model and from one model to the next. They are kept up to a weight, in bytes. */
export class Moulds {
  private kept = new Map<string, Corners>();
  private weight = 0;
  constructor(private limit = 6e6) {}
  of(key: string, make: () => T.BufferGeometry) {
    const known = this.kept.get(key);
    if (known) return known;
    const c = cornersOf(make());
    this.weight += 4 * (c.position.length + (c.normal?.length ?? 0) + (c.uv?.length ?? 0));
    if (this.weight > this.limit) { this.kept.clear(); this.weight = 0; }
    this.kept.set(key, c);
    return c;
  }
}
