/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Box3, Vector3, type Object3D } from 'three';
import { clearPins, skyContacts } from './skyContacts';
import { checkContacts, cuts, leg } from './productionContacts';
import { partsOf } from './jointSkin';
import { machineSweeps } from './architecture/motionPlan';
import { stroke, type Track } from './architecture/stroke';
import { outsideSupport, overlap, swept, vertices, type Body } from './waterCheck';

const epsilon = 1e-6;
export type Volume = Body & { zero: Box3; track?: Track; food?: string };
const tag = (v: Volume) => v.part.name + '@' + v.rest.getCenter(new Vector3()).toArray()
  .map(x => x.toFixed(4)).join(',') + '#' + v.part.first;
/** For a moving axle the complete vertex arc is swept first. A charge
 * scales around a point on its bed. A hoist rope moves its foot only. */
export function volumeAt(v: Volume, t: number) {
  if (!v.track) return { box: v.box, scale: 1 };
  const { x, y, z, scale } = stroke(v.track, t);
  const box = v.zero.clone();
  if (v.sweep?.kind === 'column') {
    box.translate(new Vector3(x, 0, z));
    box.min.y += y;
  }
  else {
    if (v.track.anchor) {
      const centre = new Vector3(...v.track.anchor);
      for (const end of [box.min, box.max]) end.sub(centre).multiplyScalar(scale).add(centre);
    }
    box.translate(new Vector3(x, y, z));
  }
  return { box, scale };
}

export function productionVolumes(model: Object3D) {
  const sweeps = machineSweeps(model);
  if (!sweeps) throw new Error('missing bearings ' + model.name);
  return partsOf(model).map(part => {
    const sweep = sweeps.get(part.name), track = sweep?.track;
    const body = swept(sweep && !part.mobile ? { ...part, mobile: true } : part, sweep)[0]!;
    const zero = sweep?.kind === 'turn' ? body.box.clone() : body.rest;
    const v: Volume = { ...body, zero, track, food: /^food_\d+/.exec(part.name)?.[0] };
    if (track) {
      v.box.makeEmpty();
      for (const [t] of track.keys) v.box.union(volumeAt(v, t).box);
    }
    return v;
  });
}

/** Over a leg, each coordinate is affine in a monotone blend. Opposite
 * faces on the same blend can be compared in the moving frame. Otherwise
 * enclose the entire interval, halve uncertain ones and fail closed. */
function conflict(a: Volume, b: Volume, low: number, high: number): string | undefined {
  const a0 = volumeAt(a, low), a1 = volumeAt(a, high), b0 = volumeAt(b, low), b1 = volumeAt(b, high);
  if (!a0.scale && !a1.scale || !b0.scale && !b1.scale) return;
  const la = leg(a.track, low), lb = leg(b.track, low);
  const same = !la || !lb || (la[0] === lb[0] && la[1] === lb[1]);
  let depth = Infinity;
  for (const axis of ['x', 'y', 'z'] as const) {
    for (const [p,q,r,s] of [[a0,a1,b0,b1], [b0,b1,a0,a1]] as const) {
      const p1 = p.box.max[axis], p2 = q.box.max[axis], r1 = r.box.min[axis], r2 = s.box.min[axis];
      const delta = same ? Math.max(p1-r1, p2-r2) : Math.max(p1,p2) - Math.min(r1,r2);
      if (delta <= epsilon) return;
      depth = Math.min(depth, delta);
    }
  }
  if (same || high - low <= 1e-6) return '[' + low + ',' + high + '] gap ' + (-depth).toFixed(7);
  const mid = (low + high) / 2;
  return conflict(a,b,low,mid) ?? conflict(a,b,mid,high);
}

// A fixed cable may follow the outside of an axle. A moving spout
// may pass outside a fixed column. In either case bound one part by
// its full cylinder and separate the other with a plane along the axis.
function outsideShaft(a: Volume, b: Volume) {
  if (a.sweep?.kind !== 'turn' || a.track || b.part.mobile) return false;
  const pivot = new Vector3(...a.sweep.pivot), axis = new Vector3(...a.sweep.axis);
  const point = new Vector3();
  function beyond(outer: Volume, inner: Volume) {
    const normal = outer.rest.getCenter(new Vector3()).sub(pivot);
    normal.addScaledVector(axis,-normal.dot(axis)).normalize();
    if (normal.lengthSq() < .99) return false;
    const ring = vertices(outer.part), shaft = vertices(inner.part);
    let near = Infinity, radius = 0;
    for (let i = 0; i < ring.length; i += 3)
      near = Math.min(near, point.fromArray(ring,i).sub(pivot).dot(normal));
    for (let i = 0; i < shaft.length; i += 3) {
      point.fromArray(shaft,i).sub(pivot);
      radius = Math.max(radius,point.addScaledVector(axis,-point.dot(axis)).lengthSq());
    }
    return near > Math.sqrt(radius) + epsilon;
  }
  if (beyond(a,b) || beyond(b,a)) return true;
  // A guard ring surrounds the shaft, so no single plane separates the
  // whole ring. Each individual triangle must lie beyond a tangent of
  // the full swept cylinder. Work on loose triangles only.
  if (b.part.geometry.index) return false;
  const shaft = vertices(a.part), fixed = vertices(b.part);
  let radius = 0;
  for (let i=0;i<shaft.length;i+=3) {
    point.fromArray(shaft,i).sub(pivot);
    radius = Math.max(radius,point.addScaledVector(axis,-point.dot(axis)).length());
  }
  const normal = new Vector3();
  for (let i=0;i<fixed.length;i+=9) {
    normal.set(0,0,0);
    for (let k=i;k<i+9;k+=3) normal.add(point.fromArray(fixed,k).sub(pivot));
    normal.addScaledVector(axis,-normal.dot(axis)).normalize();
    for (let k=i;k<i+9;k+=3)
      if (point.fromArray(fixed,k).sub(pivot).dot(normal) <= radius + epsilon) return false;
  }
  return true;
}

function sameStrand(a: Volume, b: Volume) {
  const x = a.sweep?.strand, y = b.sweep?.strand;
  if (!x || !y || x.axis !== y.axis || x.pitch !== y.pitch || x.count !== y.count || x.start !== y.start ||
      a.part.name.split('/').slice(0, -1).join('/') !== b.part.name.split('/').slice(0, -1).join('/')) return false;
  // All treads add the same displacement modulo the strand length.
  // Their closest approach is therefore bounded even across the seam.
  const stations = Math.abs(x.index - y.index), axis = x.axis === 0 ? 'x' : 'z';
  const half = (b: Box3) => Math.max(b.max[axis] - x.start, x.start - b.min[axis]);
  return half(a.rest) + half(b.rest) < x.pitch * Math.min(stations, x.count - stations);
}

function interval(a: Volume, b: Volume) {
  const paths = [a.track, b.track].filter((p): p is Track => !!p);
  if (!paths.length || a.food !== b.food) return 'full sweep';
  const times = cuts(paths);
  for (let i = 1; i < times.length; i++) {
    const hit = conflict(a, b, times[i-1]!, times[i]!);
    if (hit) return hit;
  }
}

export function productionClearance(model: Object3D) {
  const bodies = productionVolumes(model), faults = new Set<string>();
  for (const a of bodies) {
    const { min, max } = a.box;
    const floor = ['foundation', 'climate'].includes(a.part.name) ? 0 : .084;
    if (Math.max(-min.x, -min.z, max.x, max.z) > .47 + epsilon || min.y < floor - epsilon)
      faults.add('rim ' + tag(a));
    if (!a.part.mobile) continue;
    if (!a.sweep) faults.add('missing limits ' + tag(a));
    for (const b of bodies) {
      if (a.part.name === b.part.name || (b.part.mobile && a.part.name > b.part.name)) continue;
      if (!overlap(a, b)) continue;
      if (a.sweep === b.sweep || sameStrand(a, b) || clearPins(a, b) || outsideShaft(a, b) || (!a.track && outsideSupport(a, b))) continue;
      const hit = interval(a, b);
      if (hit) faults.add(tag(a) + ' / ' + tag(b) + ' ' + hit);
    }
  }
  checkContacts(bodies, faults);
  skyContacts(bodies, faults);
  return [...faults];
}
