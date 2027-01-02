/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { Vector3, type Object3D } from 'three';
import { machineSweeps } from './architecture/motionPlan';
import { partsOf } from './jointSkin';
import { overlap, outsideSupport, swept, vertices, type Body } from './waterCheck';

const epsilon = 1e-6;
const centre = (b: Body) => b.rest.getCenter(new Vector3());
const describe = (b: Body) => b.part.name + '@' + centre(b).toArray().map(n => n.toFixed(4)).join(',');

/** Furthest real corner in direction n across the ENTIRE stroke. For
 * a turn, project the circular path onto n and include the interior peak
 * as well as both pins. This also covers a shaft on a sloping roof. */
function extreme(body: Body, n: Vector3) {
  const { sweep: s } = body, pts = vertices(body.part);
  const pivot = s?.kind === 'turn' ? new Vector3(...s.pivot) : undefined;
  const axis = s?.kind === 'turn' ? new Vector3(...s.axis) : undefined;
  const point = new Vector3(), base = new Vector3(), radius = new Vector3(), normal = new Vector3();
  const best = new Vector3();
  let far = -Infinity;
  function candidate(t: number) {
    point.copy(base).addScaledVector(radius, Math.cos(t)).addScaledVector(normal, Math.sin(t));
    const distance = point.dot(n);
    if (distance > far) { best.copy(point); far = distance; }
  }
  for (let k = 0; k < pts.length; k += 3) {
    point.fromArray(pts, k);
    if (pivot && axis && s?.kind === 'turn') {
      base.copy(pivot).addScaledVector(axis, point.sub(pivot).dot(axis));
      radius.copy(point).add(pivot).sub(base);
      normal.crossVectors(axis, radius);
      const peak = Math.atan2(normal.dot(n), radius.dot(n));
      const first = peak + 2 * Math.PI * Math.ceil((s.low - peak) / (2 * Math.PI));
      candidate(s.low);
      candidate(s.high);
      if (first <= s.high) candidate(first);
    } else {
      const distance = n.dot(point);
      if (distance > far) { best.copy(point); far = distance; }
    }
  }
  if (s?.kind === 'travel') {
    if (s.path) {
      const path = new Vector3(...s.path);
      if (n.dot(path) > 0) best.add(path);
    } else {
      for (const [k,v] of n.toArray().entries()) best.setComponent(k, best.getComponent(k) + (v > 0 ? s.high : s.low)[k]!);
    }
  }
  return best;
}

/** Find a separating direction between the convex envelopes. Every
 * successful exit proves separation of the two projections. Failure to
 * find one is a fault, even if a few frames would have passed by eye. */
function separated(a: Body, b: Body) {
  const d = centre(a).sub(centre(b));
  if (d.lengthSq() < 1e-14) return false;
  const trial = new Vector3();
  for (let i = 0; i < 80; i++) {
    trial.copy(d).normalize();
    const point = extreme(b, trial);
    const gap = extreme(a, trial.negate()).sub(point);
    if (gap.dot(d) >= -epsilon * d.length()) return true;
    const edge = gap.sub(d);
    const mix = Math.max(0, Math.min(1, -d.dot(edge) / edge.lengthSq()));
    if (!(mix > 0)) return false;
    d.addScaledVector(edge, mix);
    if (d.lengthSq() < 1e-15) return false;
  }
  return false;
}

/** The empty centre of a hoop is lost in its convex hull. Every
 * triangle of the actual ring must stay outside the complete moving
 * cylinder, including the flats between the corners of the rim. */
function inRing(a: Body, rim: Body) {
  const s = a.sweep;
  if (!s || rim.part.mobile) return false;
  const axis = s.kind === 'turn' ? new Vector3(...s.axis)
    : s.kind === 'travel' && !s.high[0] && !s.high[2] && !s.low[0] && !s.low[2]
      ? new Vector3(0,1,0) : undefined;
  if (!axis) return false;
  const pin = s.kind === 'turn' ? new Vector3(...s.pivot) : centre(rim);
  const pts = vertices(a.part), fixed = vertices(rim.part);
  const offset = new Vector3(), normal = new Vector3();
  const project = (v: Vector3) => v.addScaledVector(axis, -v.dot(axis));
  let radius = 0;
  for (let i=0; i<pts.length; i+=3)
    radius = Math.max(radius, project(offset.fromArray(pts,i).sub(pin)).length());
  for (let i=0; i<fixed.length; i+=9) {
    normal.set(0,0,0);
    for (let j=i; j<i+9; j+=3) normal.add(offset.fromArray(fixed,j).sub(pin));
    project(normal).normalize();
    for (let j=i; j<i+9; j+=3)
      if (normal.dot(offset.fromArray(fixed,j).sub(pin)) <= radius + epsilon) return false;
  }
  return true;
}

/** The exposed rods end on the bottom face of the yoke. The same
 * monotone interpolation moves both faces by exactly the same distance. */
function commonLift(a: Body, b: Body) {
  const s = a.sweep, t = b.sweep;
  return !!s?.track && s.track === t?.track && s.kind === 'travel' && t.kind === 'travel' &&
    a.part.name.endsWith('/rods') && b.part.name.endsWith('/yoke') &&
    s.track.keys.every(([,x,y,z]) => !x && y >= 0 && !z) &&
    a.rest.max.y <= b.rest.min.y + epsilon && a.box.max.y <= b.rest.min.y + t.high[1] + epsilon;
}

export function civicBodies(root: Object3D) {
  const sweeps = machineSweeps(root);
  if (!sweeps?.size) throw new Error('Unbound assembly');
  return partsOf(root).map(part => swept(part, sweeps.get(part.name))[0]!);
}
export function civicFaults(root: Object3D, opening: boolean) {
  const bodies = civicBodies(root);
  const errors = new Set<string>();
  for (const a of bodies) {
    const { box, part } = a;
    if (!part.mobile) continue;
    if (!a.sweep) errors.add('unbounded ' + describe(a));
    if (box.min.y < (opening ? .03 : 0) - epsilon || box.max.y > .92 + epsilon ||
        Math.max(-box.min.x, -box.min.z, box.max.x, box.max.z) > .47 + epsilon)
      errors.add('off floor ' + describe(a));
    for (const b of bodies) {
      if (b.part.name === part.name || (b.part.mobile && b.part.name < part.name) || !overlap(a, b)) continue;
      if (!commonLift(a,b) && !inRing(a,b) && !outsideSupport(a,b) && !separated(a,b)) errors.add(describe(a) + ' against ' + describe(b));
    }
  }
  return [...errors];
}
