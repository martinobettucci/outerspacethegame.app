/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Box3, BufferAttribute, DynamicDrawUsage, Mesh, Sphere, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Corners } from './corners';
import type { XYZ } from './atelier';

export type Solid = Corners & { label?: string; motion?: 'slide' | 'turn' | 'flex' };
const order = (s: Solid) => s.motion === 'slide' ? 1 : s.motion ? 2 : 0;
export const byMotion = (a: Solid, b: Solid) => order(a) - order(b);
export interface Part {
  name: string;
  mobile: boolean;
  changesNormal: boolean;
  flex: boolean;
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
    const piece = { geometry, first, count, name: s.label ?? 'fixed', mobile: !!s.motion,
      changesNormal: order(s) === 2, flex: s.motion === 'flex' };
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

// A bucket keeps all corners of one solid at a point. A hard edge
// need not evict its other face. Equality includes normals, tint
// and projected UVs. Never share corners between bearings or across a fold.
export function packPlot(root: Object3D) {
  const cache = new Int32Array(1024);
  let link = new Int32Array(512);
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry as BufferGeometry, solids = parts.get(g);
    if (!solids || g.index || !solids.some(p => p.mobile && !p.flex)) return;
    const position = g.getAttribute('position') as BufferAttribute;
    const n = position.count;
    const index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    const attrs = Object.values(g.attributes) as BufferAttribute[];
    const p = position.array;
    let next = 0;
    for (const solid of solids) {
      const first = solid.first, end = first + solid.count, base = next;
      // Fixed solids occupy the leading range unchanged.
      if (!solid.mobile) {
        while (next < end) { index[next] = next; next++; }
        continue;
      }
      if (solid.count > link.length) link = new Int32Array(solid.count);
      corners: for (let i = first; i < end; i++) {
        const h = (Math.imul(Math.round(p[3*i]! * 1e6), 137) ^
          Math.imul(Math.round(p[3*i+1]! * 1e6), 73) ^ Math.round(p[3*i+2]! * 1e6)) & 1023;
        let old = cache[h]! - 1;
        if (!solid.flex) {
          compare: while (old >= base) {
            for (const { array, itemSize: by } of attrs) {
              for (let k = 0; k < by; k++) if (array[i * by + k] !== array[old * by + k]) {
                old = link[old - base]!;
                continue compare;
              }
            }
            index[i] = old;
            continue corners;
          }
          link[next - base] = cache[h]! - 1;
          cache[h] = next + 1;
        }
        if (next !== i) for (const { array, itemSize: by } of attrs)
          for (let k = 0; k < by; k++) array[next * by + k] = array[i * by + k]!;
        index[i] = next++;
      }
      solid.first = base;
      solid.count = next - base;
    }
    cache.fill(0);
    if (next === n) return;
    g.setIndex(new BufferAttribute(index, 1));
    for (const [key, a] of Object.entries(g.attributes))
      g.setAttribute(key, new BufferAttribute(a.array.subarray(0, next * a.itemSize), a.itemSize, a.normalized));
  });
}

interface Range {
  position: Float32Array;
  normal: Float32Array;
  rest: Float32Array;
  direction: Float32Array;
}

/** Recompute the face normals of a flexible, unindexed strip. */
export function foldNormals({ position: p, normal: n }: Range) {
  for (let k = 0; k < p.length; k += 9) {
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
  private rotation = NaN;
  private scale = NaN;
  private travel = NaN;
  private anchor = NaN;
  // Bit one marks positions, bit two the normal of a turning part.
  dirty = 3;
  private slide(axis: number, x: number) {
    if (this.offset[axis] === x) return;
    this.offset[axis] = x;
    this.dirty |= 1;
    for (const { position, rest } of this.ranges)
      for (let i = axis; i < rest.length; i += 3)
        position[i] = rest[i]! + x;
  }
  shift(dx: number, dy: number, dz: number) {
    this.slide(0, dx);
    this.slide(1, dy);
    this.slide(2, dz);
  }
  /** A trace grows inside its window. Uniform scaling preserves normals. */
  transform(x: number, y: number, z: number, scale: number) {
    if (this.scale === scale && this.offset[0] === x && this.offset[1] === y && this.offset[2] === z) return;
    this.scale = scale;
    this.offset[0] = x;
    this.offset[1] = y;
    this.offset[2] = z;
    this.dirty |= 1;
    for (const { position, rest } of this.ranges)
      for (let i = 0; i < rest.length; i += 3) {
        position[i] = x + rest[i]! * scale;
        position[i + 1] = y + rest[i+1]! * scale;
        position[i + 2] = z + rest[i+2]! * scale;
      }
  }
  /** An axis-aligned column or a moving band clipped to its window. */
  stretch(axis: number, base: number, scale: number, travel = 0) {
    if (this.scale === scale && this.travel === travel && this.anchor === base) return;
    this.scale = scale;
    this.travel = travel;
    this.anchor = base;
    this.dirty |= 1;
    for (const { position, rest } of this.ranges)
      for (let i = axis; i < rest.length; i += 3)
        position[i] = base + travel + (rest[i]! - base) * scale;
  }
  /** For the common vertical shafts and dial faces the third coordinate
   * and the third normal component can stay in their original buffers. */
  private plane(i: number, j: number, x: number, y: number, c: number, s: number, travel = 0) {
    const a = x - c*x + s*y + travel, b = y - s*x - c*y;
    // Most moving corners are on the vertical faces of the crop,
    // rollers and wheels. Use constant offsets for that common plane.
    if (i === 0 && j === 1) {
      for (const { position, normal, rest, direction } of this.ranges)
        for (let k = 0; k < rest.length; k += 3) {
          const u = rest[k]!, v = rest[k+1]!, l = direction[k]!, m = direction[k+1]!;
          position[k] = a + c*u - s*v;
          position[k+1] = b + s*u + c*v;
          normal[k] = c*l - s*m;
          normal[k+1] = s*l + c*m;
        }
      return;
    }
    for (const { position, normal, rest, direction } of this.ranges)
      for (let k = 0; k < rest.length; k += 3) {
        const u = rest[k+i]!, v = rest[k+j]!, l = direction[k+i]!, m = direction[k+j]!;
        position[k+i] = a + c*u - s*v;
        position[k+j] = b + s*u + c*v;
        normal[k+i] = c*l - s*m;
        normal[k+j] = s*l + c*m;
      }
  }
  /** A tyre in the XY plane translates and turns in the same pass. */
  roll(x: number, y: number, dx: number, radius: number) {
    if (this.rotation === dx) return;
    this.rotation = dx;
    this.dirty = 3;
    const angle = -dx / radius;
    this.plane(0, 1, x, y, Math.cos(angle), Math.sin(angle), dx);
  }
  /** @spec docs/BACKLOG.md#O1-91 | docs/ANIMATION.md §27 | docs/DAT.md §14.184
   * A hoist cable. It follows the trolley and keeps its top on the drum. */
  cable(dx: number, top: number, scale: number) {
    if (this.scale === scale && this.travel === dx) return;
    this.scale = scale;
    this.travel = dx;
    this.dirty |= 1;
    for (const { position, rest } of this.ranges)
      for (let i = 0; i < rest.length; i += 3) {
        position[i] = rest[i]! + dx;
        position[i + 1] = top + (rest[i + 1]! - top) * scale;
      }
  }
  /** @spec docs/BACKLOG.md#O1-91 | docs/ANIMATION.md §27 | docs/DAT.md §14.184
   * A tool that turns on its carriage. The normals follow the turn alone. */
  carry(pivot: XYZ, axis: XYZ, angle: number, dx: number, dy: number, dz: number) {
    const [x, y, z] = this.offset;
    if (this.rotation === angle && x === dx && y === dy && z === dz) return;
    this.rotation = this.scale = NaN;
    for (const { position, rest } of this.ranges) position.set(rest);
    this.turn(pivot, axis, angle);
    this.offset[0] = dx;
    this.offset[1] = dy;
    this.offset[2] = dz;
    for (const { position } of this.ranges)
      for (let i = 0; i < position.length; i += 3) {
        position[i] = position[i]! + dx;
        position[i + 1] = position[i + 1]! + dy;
        position[i + 2] = position[i + 2]! + dz;
      }
  }
  /** Remove a workpiece from its rotating seat. Invalidate the cached
   * angle so a new piece fitted on a held clock gets its full size back. */
  unseat([x, y, z]: XYZ) {
    this.rotation = NaN;
    this.transform(x, y, z, 0);
  }
  /** A turn about a coordinate axis only writes two coordinates.
   * Restore the third one too when a rotating workpiece returns. */
  seat(pivot: XYZ, axis: XYZ, angle: number) {
    if (this.scale === 0)
      for (const { position, rest } of this.ranges) position.set(rest);
    this.turn(pivot, axis, angle);
  }
  /** Rotate about a fixed unit axis. */
  turn(pivot: XYZ, axis: XYZ, angle: number) {
    // A joint has one pivot and one axis throughout its life. The windlass
    // and the belt rollers dwell for a large part of each loading cycle.
    if (this.rotation === angle) return;
    this.rotation = angle;
    this.scale = NaN;
    this.dirty = 3;
    const x = pivot[0], y = pivot[1], z = pivot[2], u = axis[0], v = axis[1], w = axis[2];
    const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
    if (v === 0 && w === 0) return this.plane(1, 2, y, z, c, u*s);
    if (u === 0 && w === 0) return this.plane(2, 0, z, x, c, v*s);
    if (u === 0 && v === 0) return this.plane(0, 1, x, y, c, w*s);
    const xx = c + u*u*k, xy = u*v*k - w*s, xz = u*w*k + v*s;
    const yx = u*v*k + w*s, yy = c + v*v*k, yz = v*w*k - u*s;
    const zx = u*w*k - v*s, zy = v*w*k + u*s, zz = c + w*w*k;
    for (const { position, normal, rest, direction } of this.ranges)
      for (let i = 0; i < rest.length; i += 3) {
        const a = rest[i]! - x, b = rest[i+1]! - y, d = rest[i+2]! - z;
        const l = direction[i]!, m = direction[i+1]!, n = direction[i+2]!;
        position[i]   = x + xx*a + xy*b + xz*d;
        position[i+1] = y + yx*a + yy*b + yz*d;
        position[i+2] = z + zx*a + zy*b + zz*d;
        normal[i]   = xx*l + xy*m + xz*n;
        normal[i+1] = yx*l + yy*m + yz*n;
        normal[i+2] = zx*l + zy*m + zz*n;
      }
  }
}

/** Fixed solids precede sliders, then parts that turn or flex. Trim
 * stationary ends. A single extra range can also skip an idle truck,
 * a belt or an entire shelf in the middle of a batch. */
export function jointSkin(root: Object3D, envelope: Box3) {
  type Span = { start: number; end: number; joint: Joint };
  const joints = new Map<string, Joint>(), uploads = new Map<BufferAttribute, { mask: number; spans: Span[] }>();
  const all = partsOf(root);
  for (let at = 0; at < all.length; at++) {
    const part = all[at]!;
    const { geometry, name, first, count, mobile } = part;
    if (!mobile) continue;
    const position = geometry.getAttribute('position') as BufferAttribute;
    const normal = geometry.getAttribute('normal') as BufferAttribute;
    if (!uploads.has(position)) {
      position.setUsage(DynamicDrawUsage);
      uploads.set(position, { mask: 1, spans: [] });
      // A bearing can move out of its box at rest. Include the whole sweep.
      geometry.computeBoundingBox();
      geometry.boundingBox!.union(envelope);
      geometry.boundingSphere = geometry.boundingBox!.getBoundingSphere(new Sphere(new Vector3()));
    }
    if (part.changesNormal && !uploads.has(normal)) {
      normal.setUsage(DynamicDrawUsage);
      uploads.set(normal, { mask: 2, spans: [] });
    }
    const start = first * 3;
    let end = start + count * 3;
    // Rigid solids on one bearing often follow each other in a batch.
    // Flexible pieces keep individual weights and face boundaries.
    const from = at;
    while (!part.flex && at + 1 < all.length) {
      const next = all[at+1]!;
      if (next.geometry !== geometry || !next.mobile || next.flex || next.name !== name ||
          next.changesNormal !== part.changesNormal || 3 * next.first !== end) break;
      end += next.count * 3;
      at++;
    }
    const p = position.array as Float32Array, n = normal.array as Float32Array;
    const joint = joints.get(name) ?? new Joint(), rest = p.slice(start, end);
    for (let i = from; i <= at; i++) {
      const solid = all[i]!, offset = solid.first * 3 - start;
      solid.rest = from === at ? rest : rest.subarray(offset, offset + 3 * solid.count);
    }
    // A view gives each joint write access to its own span of the finish
    // from offset zero, even when it crosses a material seam.
    const span = n.subarray(start, end);
    joint.ranges.push({ position: p.subarray(start, end), normal: span, rest,
      direction: part.changesNormal ? span.slice() : span });
    const write = { start, end, joint };
    uploads.get(position)!.spans.push(write);
    if (part.changesNormal) uploads.get(normal)!.spans.push(write);
    joints.set(name, joint);
  }
  // Cloth and articulated limbs write their corners directly.
  const flexible = new Set(all.filter(p => p.flex).map(p => joints.get(p.name)));
  const rigid = [...joints.values()].filter(j => !flexible.has(j));
  const tails = Array.from(uploads, ([attribute, { mask, spans }]) =>
    ({ attribute, mask, spans, first: { start: 0, count: 0 }, last: { start: 0, count: 0 } }));
  return {
    joints,
    commit() {
      for (const { attribute, mask, spans, first, last } of tails) {
        let low = 0, high = spans.length - 1;
        while (low <= high && !(spans[low]!.joint.dirty & mask)) low++;
        if (low > high) continue;
        while (!(spans[high]!.joint.dirty & mask)) high--;
        let start = spans[low]!.start, end = spans[high]!.end;
        const pending = attribute.updateRanges;
        if (pending.length) {
          // A second update before a draw must include every pending
          // position, including the far side of the previous gap.
          const tail = pending[pending.length - 1]!;
          start = Math.min(start, pending[0]!.start);
          end = Math.max(end, tail.start + tail.count);
          pending.length = 1;
        } else {
          pending.push(first);
          let gap = 1024, cut = 0; // Do not split for less than 4 KiB.
          if (end - start > gap) {
            let from = spans[low]!.end;
            for (let i = low + 1; i <= high; i++) {
              const span = spans[i]!;
              if (!(span.joint.dirty & mask)) continue;
              if (span.start - from > gap) {
                gap = span.start - from;
                cut = span.start;
              }
              from = span.end;
            }
          }
          if (cut) {
            last.start = cut;
            last.count = end - cut;
            pending.push(last);
            end = cut - gap;
          }
        }
        first.start = start;
        first.count = end - start;
        attribute.needsUpdate = true;
      }
      for (const joint of rigid) joint.dirty = 0;
    },
  };
}
