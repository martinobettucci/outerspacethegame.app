/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Box3, BufferAttribute, DynamicDrawUsage, Mesh, Sphere, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Corners } from './corners';
import type { XYZ } from './atelier';

export type Solid = Corners & { label?: string; motion?: 'slide' | 'turn' };
const order = (s: Solid) => s.motion === 'turn' ? 2 : s.motion ? 1 : 0;
export const byMotion = (a: Solid, b: Solid) => order(a) - order(b);
export interface Part {
  name: string;
  mobile: boolean;
  changesNormal: boolean;
  geometry: BufferGeometry;
  first: number;
  count: number;
  /** Exact rest vertices of a moving part, before the first step. */
  rest?: Float32Array;
}
const parts = new WeakMap<BufferGeometry, Part[]>();

/** One span per actual solid. Unlabelled supports are kept too, so clearance
 * checks can see the full surrounding building. Ordinary kits pay nothing. */
export function recordParts(geometry: BufferGeometry, solids: readonly Solid[]) {
  let first = 0;
  parts.set(geometry, solids.map(s => {
    const count = s.position.length / 3;
    const piece = { geometry, first, count, name: s.label ?? 'fixed', mobile: !!s.motion, changesNormal: s.motion === 'turn' };
    first += count;
    return piece;
  }));
}

export function partsOf(root: Object3D) {
  const result: Part[] = [];
  root.traverse(o => {
    if (o instanceof Mesh) result.push(...(parts.get(o.geometry) ?? []));
  });
  return result;
}

interface Range {
  start: number;
  position: Float32Array;
  normal: Float32Array;
  rest: Float32Array;
  direction: Float32Array;
}

/** Recompute the face normals of a flexible, unindexed strip. */
export function foldNormals({ start, position: p, normal: n, rest }: Range) {
  for (let k = start; k < start + rest.length; k += 9) {
    const ax = p[k+3]! - p[k]!, ay = p[k+4]! - p[k+1]!, az = p[k+5]! - p[k+2]!;
    const bx = p[k+6]! - p[k]!, by = p[k+7]! - p[k+1]!, bz = p[k+8]! - p[k+2]!;
    const x = ay*bz - az*by, y = az*bx - ax*bz, z = ax*by - ay*bx;
    const w = 1 / (Math.sqrt(x*x + y*y + z*z) || 1);
    for (let i = k; i < k + 9; i += 3) {
      n[i] = x*w;
      n[i+1] = y*w;
      n[i+2] = z*w;
    }
  }
}

/** All pieces on a bearing, even across the seam between a painted arm
 * and its work light. Always pose the original corners, avoiding drift. */
export class Joint {
  readonly ranges: Range[] = [];
  private readonly offset = [0, 0, 0];
  private slide(axis: number, x: number) {
    if (this.offset[axis] === x) return;
    this.offset[axis] = x;
    for (const { start, position, rest } of this.ranges)
      for (let i = axis; i < rest.length; i += 3)
        position[start + i] = rest[i]! + x;
  }
  shift(dx: number, dy: number, dz: number) {
    this.slide(0, dx);
    this.slide(1, dy);
    this.slide(2, dz);
  }
  /** An axis-aligned column or a moving band clipped to its window. */
  stretch(axis: number, base: number, scale: number) {
    for (const { start, position, rest } of this.ranges)
      for (let i = axis; i < rest.length; i += 3)
        position[start + i] = base + (rest[i]! - base) * scale;
  }
  /** For the common vertical shafts and dial faces the third coordinate
   * and the third normal component can stay in their original buffers. */
  private plane(i: number, j: number, x: number, y: number, c: number, s: number) {
    const a = x - c*x + s*y, b = y - s*x - c*y;
    for (const { start, position, normal, rest, direction } of this.ranges)
      for (let k = 0; k < rest.length; k += 3) {
        const u = rest[k+i]!, v = rest[k+j]!, l = direction[k+i]!, m = direction[k+j]!;
        position[start+k+i] = a + c*u - s*v;
        position[start+k+j] = b + s*u + c*v;
        normal[start+k+i] = c*l - s*m;
        normal[start+k+j] = s*l + c*m;
      }
  }
  /** Rotate about a fixed unit axis. */
  turn([x, y, z]: XYZ, [u, v, w]: XYZ, angle: number) {
    const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
    if (u === 0 && w === 0) return this.plane(2, 0, z, x, c, v*s);
    if (u === 0 && v === 0) return this.plane(0, 1, x, y, c, w*s);
    const xx = c + u*u*k, xy = u*v*k - w*s, xz = u*w*k + v*s;
    const yx = u*v*k + w*s, yy = c + v*v*k, yz = v*w*k - u*s;
    const zx = u*w*k - v*s, zy = v*w*k + u*s, zz = c + w*w*k;
    for (const { start, position, normal, rest, direction } of this.ranges)
      for (let i = 0; i < rest.length; i += 3) {
        const a = rest[i]! - x, b = rest[i+1]! - y, d = rest[i+2]! - z;
        const l = direction[i]!, m = direction[i+1]!, n = direction[i+2]!;
        position[start+i]   = x + xx*a + xy*b + xz*d;
        position[start+i+1] = y + yx*a + yy*b + yz*d;
        position[start+i+2] = z + zx*a + zy*b + zz*d;
        normal[start+i]   = xx*l + xy*m + xz*n;
        normal[start+i+1] = yx*l + yy*m + yz*n;
        normal[start+i+2] = zx*l + zy*m + zz*n;
      }
  }
}

/** Fixed solids precede sliders, then parts that turn or flex. Upload
 * one tail for positions and a shorter one for the changing normals.
 * The same buffer serves picking, depth and colour. */
export function jointSkin(root: Object3D, envelope: Box3) {
  const joints = new Map<string, Joint>(), uploads = new Map<BufferAttribute, number>();
  for (const part of partsOf(root)) {
    const { geometry, name, first, count, mobile } = part;
    if (!mobile) continue;
    const position = geometry.getAttribute('position') as BufferAttribute;
    const normal = geometry.getAttribute('normal') as BufferAttribute;
    if (!uploads.has(position)) {
      position.setUsage(DynamicDrawUsage);
      uploads.set(position, first * 3);
      // A bearing can move out of its box at rest. Include the whole sweep.
      geometry.computeBoundingBox();
      geometry.boundingBox!.union(envelope);
      geometry.boundingSphere = geometry.boundingBox!.getBoundingSphere(new Sphere(new Vector3()));
    }
    if (part.changesNormal && !uploads.has(normal)) {
      normal.setUsage(DynamicDrawUsage);
      uploads.set(normal, first * 3);
    }
    const start = first * 3, end = start + count * 3;
    const p = position.array as Float32Array, n = normal.array as Float32Array;
    const joint = joints.get(name) ?? new Joint();
    part.rest = p.slice(start, end);
    joint.ranges.push({ start, position: p, normal: n, rest: part.rest, direction: part.changesNormal ? n.slice(start, end) : n.subarray(start, end) });
    joints.set(name, joint);
  }
  return {
    joints,
    commit() {
      for (const [attribute, start] of uploads) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(start, attribute.array.length - start);
        attribute.needsUpdate = true;
      }
    },
  };
}
