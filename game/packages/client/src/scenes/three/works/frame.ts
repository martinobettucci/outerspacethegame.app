/** @spec docs/BACKLOG.md#O1-81 | docs/DESIGN_SYSTEM_APP.md §14.138 | docs/DAT.md §14.142 */
import { Euler, Matrix4, Vector3 } from 'three';
import { coat, paint, type Atelier, type XYZ } from '../atelier';
import { lot, spread } from './sorting';
import type { Piece } from './survey';

/** Red oxide primer of the columns, zinc of the bracing. */
export const PRIMER = 0x9c4a35, ZINC = 0x98a0a5;
const CONCRETE = coat.concrete(0xb9b2a6);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Local frame of a piece: its most upright axis, then the two others. */
function stand(p: Piece) {
  const sizes = [p.half.x, p.half.y, p.half.z];
  const up = p.axes.reduce((best, a, i) => (Math.abs(a.y) > Math.abs(p.axes[best]!.y) + 1e-6 ? i : best), 0);
  const [u, w] = [0, 1, 2].filter((i) => i !== up) as [number, number];
  const sign = p.axes[up]!.y < 0 ? -1 : 1;
  const at = (a: number, h: number, b: number): XYZ => {
    const q = new Vector3().copy(p.at)
      .addScaledVector(p.axes[u]!, a * sizes[u]!).addScaledVector(p.axes[up]!, h * sign * sizes[up]!).addScaledVector(p.axes[w]!, b * sizes[w]!);
    return [q.x, q.y, q.z];
  };
  return { at, width: 2 * sizes[u]!, height: 2 * sizes[up]!, depth: 2 * sizes[w]!, upright: Math.abs(p.axes[up]!.y) };
}
/** A rolled section between two points: four faces are enough at this size, three
 * for the bracing. */
const bar = (kit: Atelier, colour: number, a: XYZ, b: XYZ, r: number) => kit.bar(colour, a, b, r, r < 0.0045 ? 3 : 4);
const bays = (length: number, pitch: number, most: number) => clamp(Math.round(length / pitch), 1, most);
const step = (i: number, n: number, inset: number) => (-1 + (2 * i) / n) * inset;

/** Thickness of the steel for a volume of this size. */
const gauge = (p: Piece) => clamp(0.0045 + 0.016 * spread(p)[1], 0.0055, 0.0095);

/** Storeys, columns, ring beams, joists and bracing of a rectangular volume. */
function skeletonOfBox(kit: Atelier, p: Piece) {
  const { at, width, height, depth, upright } = stand(p), r = gauge(p);
  const inU = 1 - (2 * r) / Math.max(width, 4 * r), inW = 1 - (2 * r) / Math.max(depth, 4 * r), inH = 1 - (2 * r) / Math.max(height, 4 * r);
  const nu = bays(width, 0.125, 5), nw = bays(depth, 0.125, 5), nh = bays(height, 0.105, 5);
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
    if (i > 0 && i < nu && j > 0 && j < nw) continue;
    const u = step(i, nu, inU), w = step(j, nw, inW);
    bar(kit, PRIMER, at(u, -1, w), at(u, 1, w), r);
  }
  for (let k = 1; k <= nh; k++) {
    const h = k === nh ? inH : -1 + (2 * k) / nh;
    for (const s of [-1, 1]) {
      bar(kit, PRIMER, at(-inU, h, s * inW), at(inU, h, s * inW), r * 0.86);
      bar(kit, PRIMER, at(s * inU, h, -inW), at(s * inU, h, inW), r * 0.86);
    }
    // Floors are poured as the frame rises. The last level stays open on its joists.
    if (k < nh && upright > 0.93 && Math.min(width, depth) > 0.07) {
      const turn = new Vector3(...at(1, h, 0)).sub(new Vector3(...at(-1, h, 0)));
      kit.box(CONCRETE, at(0, h, 0), [width - 3 * r, 0.009, depth - 3 * r], [0, Math.atan2(-turn.z, turn.x), 0]);
    } else for (let i = 1; i < nu; i++) bar(kit, ZINC, at(step(i, nu, inU), h, -inW), at(step(i, nu, inU), h, inW), r * 0.6);
  }
  for (let k = 0; k < nh; k++) for (const s of [-1, 1]) {
    const low = -1 + (2 * k) / nh, high = -1 + (2 * (k + 1)) / nh, lean = (k + (s > 0 ? 0 : 1)) % 2 ? -1 : 1;
    const edge = lean > 0 ? [step(0, nu, inU), step(1, nu, inU)] : [step(nu, nu, inU), step(nu - 1, nu, inU)];
    bar(kit, ZINC, at(edge[0]!, low, s * inW), at(edge[1]!, high, s * inW), r * 0.45);
  }
}

/** Ribs and hoops of a tower, a tank or a shaft, whatever way it lies. */
function skeletonOfDrum(kit: Atelier, p: Piece) {
  const [e, axis, f] = p.axes, wide = Math.max(p.foot, p.top), height = 2 * p.half.y, r = gauge(p);
  const n = wide > 0.16 ? 12 : wide > 0.08 ? 8 : 6, nh = bays(height, 0.11, 6);
  const at = (i: number, t: number): XYZ => {
    const angle = (2 * Math.PI * (i + 0.5)) / n, radius = Math.max(0.002, p.foot + (p.top - p.foot) * t - r);
    const q = p.at.clone().addScaledVector(axis, (t - 0.5) * (height - 2 * r)).addScaledVector(e, Math.cos(angle) * radius).addScaledVector(f, Math.sin(angle) * radius);
    return [q.x, q.y, q.z];
  };
  for (let i = 0; i < n; i++) {
    bar(kit, PRIMER, at(i, 0), at(i, 1), r);
    for (let k = 0; k <= nh; k++) bar(kit, k === nh ? PRIMER : ZINC, at(i, k / nh), at(i + 1, k / nh), r * (k === nh ? 0.86 : 0.62));
  }
  if (axis.y > 0.93) for (let k = 1; k < nh; k++) {
    const t = k / nh, radius = p.foot + (p.top - p.foot) * t - 2 * r;
    if (radius > 0.03) kit.drum(CONCRETE, [p.at.x, p.at.y + (t - 0.5) * (height - 2 * r), p.at.z], radius, 0.008, radius, n);
  }
}

/** Meridians and parallels of a dome or a sphere. */
function skeletonOfBall(kit: Atelier, p: Piece) {
  const { x, z } = p.half, tall = p.foot ? 2 * p.half.y : p.half.y, foot = p.foot ? p.box.min.y : p.at.y, r = gauge(p) * 0.85;
  const n = x > 0.12 ? 10 : 8, rows = x > 0.12 ? 4 : 3, first = p.foot ? 0 : -rows;
  const at = (i: number, k: number): XYZ => {
    const a = (2 * Math.PI * i) / n, t = (k / rows) * (Math.PI / 2);
    return [p.at.x + Math.cos(a) * Math.cos(t) * (x - r), foot + Math.sin(t) * (tall - r), p.at.z + Math.sin(a) * Math.cos(t) * (z - r)];
  };
  for (let i = 0; i < n; i++) for (let k = first; k < rows; k++) {
    bar(kit, PRIMER, at(i, k), at(i, k + 1), r);
    bar(kit, ZINC, at(i, k), at(i + 1, k), r * 0.66);
  }
}

/** Rim and purlins of a wall or a roof. */
function skeletonOfSheet(kit: Atelier, p: Piece) {
  const sizes = [p.half.x, p.half.y, p.half.z], thin = sizes.indexOf(Math.min(...sizes));
  const [u, w] = [0, 1, 2].filter((i) => i !== thin).sort((a, b) => sizes[b]! - sizes[a]!) as [number, number], r = 0.0052;
  const at = (a: number, b: number): XYZ => {
    const q = p.at.clone().addScaledVector(p.axes[u]!, a * (sizes[u]! - r)).addScaledVector(p.axes[w]!, b * (sizes[w]! - r));
    return [q.x, q.y, q.z];
  };
  const n = bays(2 * sizes[u]!, 0.105, 5);
  for (const s of [-1, 1]) bar(kit, PRIMER, at(-1, s), at(1, s), r);
  for (let i = 0; i <= n; i++) bar(kit, i % n ? ZINC : PRIMER, at(-1 + (2 * i) / n, -1), at(-1 + (2 * i) / n, 1), i % n ? r * 0.7 : r);
}

/** The bare steel of one piece, inside its own outline. */
export function skeleton(kit: Atelier, p: Piece) {
  if (p.shape === 'drum') skeletonOfDrum(kit, p);
  else if (p.shape === 'ball') skeletonOfBall(kit, p);
  else if (spread(p)[0] <= 0.034) skeletonOfSheet(kit, p);
  else skeletonOfBox(kit, p);
}
/** One girder through a block too small to have storeys. */
export function core(kit: Atelier, p: Piece) {
  const sizes = [p.half.x, p.half.y, p.half.z], i = sizes.indexOf(Math.max(...sizes)), along = p.axes[i]!.clone().multiplyScalar(sizes[i]!);
  bar(kit, PRIMER, p.at.clone().sub(along).toArray(), p.at.clone().add(along).toArray(), clamp(spread(p)[0] * 0.17, 0.0055, 0.011));
}

/** Panels already hung on a frame, in the paint of the real piece. The higher the
 * bay, the more of them are still missing. `top` is the height of the building. */
export function cladding(kit: Atelier, p: Piece, top: number) {
  const draw = lot(p, 'panel');
  const closed = (y: number, more = 0) => draw() > 0.1 + more + 0.5 * clamp((y - 0.12) / Math.max(0.2, top - 0.12), 0, 1);
  const T = 0.007, gap = 0.0025;
  if (p.shape === 'drum') {
    const [e, axis, f] = p.axes, height = 2 * p.half.y, n = Math.max(p.foot, p.top) > 0.16 ? 12 : 8, nh = bays(height, 0.11, 6);
    const lean = Math.atan2(p.foot - p.top, height);
    for (let i = 0; i < n; i++) for (let k = 0; k < nh; k++) {
      const a = (2 * Math.PI * (i + 1)) / n, t = (k + 0.5) / nh, radius = p.foot + (p.top - p.foot) * t;
      const out = e.clone().multiplyScalar(Math.cos(a)).addScaledVector(f, Math.sin(a));
      const q = p.at.clone().addScaledVector(axis, (t - 0.5) * height).addScaledVector(out, radius * Math.cos(Math.PI / n) - T / 2);
      if (!closed(q.y)) continue;
      const side = axis.clone().cross(out), rise = axis.clone().applyAxisAngle(side, -lean), face = side.clone().cross(rise);
      kit.box(p.paint, q.toArray(), [2 * radius * Math.sin(Math.PI / n) - gap, height / nh - gap, T], euler(side, rise, face));
    }
    return;
  }
  if (p.shape === 'ball') {
    const { x, z } = p.half, tall = p.foot ? 2 * p.half.y : p.half.y, foot = p.foot ? p.box.min.y : p.at.y;
    const n = x > 0.12 ? 10 : 8, rows = x > 0.12 ? 4 : 3;
    for (let i = 0; i < n; i++) for (let k = p.foot ? 0 : -1; k < rows; k++) {
      const point = (a: number, t: number) => new Vector3(p.at.x + Math.cos(a) * Math.cos(t) * x, foot + Math.sin(t) * tall, p.at.z + Math.sin(a) * Math.cos(t) * z);
      const a = (2 * Math.PI * (i + 0.5)) / n, t = ((k + 0.5) / rows) * (Math.PI / 2), half = Math.PI / 4 / rows, w = Math.PI / n;
      const low = point(a, t - half), high = point(a, t + half), rise = high.clone().sub(low), length = rise.length();
      const side = point(a + w, t).sub(point(a - w, t)), width = side.length();
      rise.normalize(); side.normalize();
      const face = side.clone().cross(rise).normalize(), middle = low.add(high).multiplyScalar(0.5);
      if (closed(middle.y)) kit.box(p.paint, middle.addScaledVector(face, face.dot(middle.clone().sub(p.at)) > 0 ? -T / 2 : T / 2).toArray(), [width - gap, length - gap, T], euler(side, rise, face));
    }
    return;
  }
  const sizes = [p.half.x, p.half.y, p.half.z], thinnest = sizes.indexOf(Math.min(...sizes));
  const flat = 2 * sizes[thinnest]! <= 0.034;
  for (let i = 0; i < 3; i++) {
    if (flat && i !== thinnest) continue;
    const [u, w] = [0, 1, 2].filter((k) => k !== i) as [number, number];
    const nu = bays(2 * sizes[u]!, 0.105, 5), nw = bays(2 * sizes[w]!, 0.105, 5), thick = flat ? 2 * sizes[i]! : T;
    for (const s of flat ? [0] : [-1, 1]) {
      // Nobody sees the underside of a volume.
      if (p.axes[i]!.y * s < -0.7) continue;
      const roof = p.axes[i]!.y * s > 0.7;
      const spot = (a: number, b: number) => p.at.clone().addScaledVector(p.axes[i]!, s * (sizes[i]! - thick / 2))
        .addScaledVector(p.axes[u]!, (-1 + (2 * a) / nu) * sizes[u]!).addScaledVector(p.axes[w]!, (-1 + (2 * b) / nw) * sizes[w]!);
      // Neighbours along a row are one long panel.
      for (let b = 0; b < nw; b++) for (let a = 0, from = 0; a <= nu; a++) {
        if (a < nu && closed(spot(a + 0.5, b + 0.5).y, roof ? 0.16 : 0)) continue;
        if (a > from) {
          const size: XYZ = [0, 0, 0];
          size[i] = thick; size[u] = (2 * sizes[u]! * (a - from)) / nu - gap; size[w] = (2 * sizes[w]!) / nw - gap;
          kit.box(p.paint, spot((a + from) / 2, b + 0.5).toArray(), size, euler(...p.axes));
        }
        from = a + 1;
      }
    }
  }
}
function euler(x: Vector3, y: Vector3, z: Vector3): XYZ {
  const e = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  return [e.x, e.y, e.z];
}
