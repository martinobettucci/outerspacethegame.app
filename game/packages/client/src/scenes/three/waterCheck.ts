/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @spec docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/MOVEMENTS.md §01 | docs/ANIMATION.md §21 | docs/DAT.md §14.165 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.144, 14.167 | docs/MANUAL_PLAN.md §10.145 */
import { Box3, Vector3, type Object3D } from 'three';
import { type Part, partsOf } from './jointSkin';
import { coupling, sampling, waterSweeps, type Sweep } from './architecture/waterDrive';
import { walk } from './architecture/waterShift';

const epsilon = 1e-6;
export type Body = { part: Part; rest: Box3; box: Box3; sweep?: Sweep };
const size = (n: number) => Math.round(n * 1e4) / 1e4;
const label = ({ part, rest }: Body) =>
  part.name + '@' + rest.getCenter(new Vector3()).toArray().map(size).join(',');

export function vertices(p: Part) {
  return p.rest ?? p.geometry.getAttribute('position').array.subarray(p.first * 3, 3 * (p.first + p.count));
}

/** The projection of a point about an axle is c + a cos(t) + b sin(t).
 * Endpoints and the two stationary phases enclose the entire arc. */
function arc(c: number, a: number, b: number, low: number, high: number) {
  const proj = (t: number) => c + a * Math.cos(t) + b * Math.sin(t);
  const u = proj(low), v = proj(high), peak = Math.atan2(b, a);
  let min = Math.min(u, v), max = Math.max(u, v);
  for (let t = peak + Math.ceil((low - peak) / Math.PI) * Math.PI; t <= high; t += Math.PI) {
    min = Math.min(min, proj(t));
    max = Math.max(max, proj(t));
  }
  return { min, max };
}

export function swept(part: Part, sweep?: Sweep): Body[] {
  const points = vertices(part), rest = new Box3().setFromArray(points), box = rest.clone();
  if (sweep?.kind === 'turn') {
    const pivot = new Vector3(...sweep.pivot), axis = new Vector3(...sweep.axis);
    const point = new Vector3(), centre = new Vector3(), perpendicular = new Vector3();
    box.makeEmpty();
    for (let i = 0; i < points.length; i += 3) {
      point.fromArray(points, i).sub(pivot);
      centre.copy(axis).multiplyScalar(point.dot(axis));
      point.sub(centre);
      centre.add(pivot);
      perpendicular.crossVectors(axis, point);
      for (const k of ['x', 'y', 'z'] as const) {
        const { min, max } = arc(centre[k], point[k], perpendicular[k], sweep.low, sweep.high);
        box.min[k] = Math.min(box.min[k], min);
        box.max[k] = Math.max(box.max[k], max);
      }
    }
  } else if (sweep?.kind === 'travel') {
    box.min.add(new Vector3(...sweep.low));
    box.max.add(new Vector3(...sweep.high));
  } else if (sweep?.kind === 'column') {
    box.min.y = Math.min(sweep.floor, box.min.y);
  } else if (sweep?.kind === 'walk') {
    const { start, turn, front, end, deck } = walk;
    // Each straight is a strip. At a turn both soles are together.
    let r = 0;
    for (let i = 0; i < points.length; i += 3)
      r = Math.max(r, Math.hypot(points[i]! - start, points[i + 2]! - front));
    const top = rest.max.y + .005;
    return [
      new Box3(new Vector3(start - r, deck, front - r), new Vector3(turn + r, top, front + r)),
      new Box3(new Vector3(turn - r, deck, end - r), new Vector3(turn + r, top, front + r)),
    ].map(box => ({ part, rest, box, sweep }));
  }
  return [{ part, rest, box, sweep }];
}

export function overlap(a: Body, b: Body) {
  const x = a.box.clone().intersect(b.box);
  if (x.isEmpty()) return false;
  const span = x.getSize(new Vector3());
  return Math.min(span.x, span.y, span.z) > epsilon;
}

/** Try a separating face of the actual support before reporting an
 * overlap of swept boxes. Bounds include all angles, not just the tips. */
export function outsideSupport(a: Body, support: Body) {
  const shape = a.sweep, pts = vertices(a.part), fixed = vertices(support.part);
  if (!shape || support.part.mobile) return false;
  const point = new Vector3(), centre = new Vector3(), perp = new Vector3();
  const pivot = shape.kind === 'turn' ? new Vector3(...shape.pivot) : undefined;
  const axis = shape.kind === 'turn' ? new Vector3(...shape.axis) : undefined;
  const path = shape.kind === 'travel' && shape.path ? new Vector3(...shape.path) : undefined;
  if (!axis && !path) return false;
  for (let j = 0; j < fixed.length; j += 9) {
    const p = new Vector3().fromArray(fixed, j);
    const n = new Vector3().fromArray(fixed, j + 3).sub(p)
      .cross(new Vector3().fromArray(fixed, j + 6).sub(p)).normalize();
    if (n.lengthSq() < .9) continue;
    let surface = -Infinity, nearest = Infinity;
    for (let i = 0; i < fixed.length; i += 3)
      surface = Math.max(surface, n.dot(point.fromArray(fixed, i)));
    for (let i = 0; i < pts.length; i += 3) {
      point.fromArray(pts, i);
      if (axis && pivot && shape.kind === 'turn') {
        point.sub(pivot);
        centre.copy(axis).multiplyScalar(point.dot(axis));
        point.sub(centre);
        centre.add(pivot);
        perp.crossVectors(axis, point);
        nearest = Math.min(nearest, arc(n.dot(centre), n.dot(point), n.dot(perp), shape.low, shape.high).min);
      } else if (path) nearest = Math.min(nearest, n.dot(point) + Math.min(0, n.dot(path)));
      if (nearest <= surface + epsilon) break;
    }
    if (nearest > surface + epsilon) return true;
  }
  return false;
}

function radius(part: Part, centre: Vector3) {
  const pts = vertices(part);
  let r = 0;
  for (let i = 0; i < pts.length; i += 3)
    r = Math.max(r, Math.hypot(pts[i]! - centre.x, pts[i+2]! - centre.z));
  return r;
}

/** An entire piston fits in the polygonal bore, including the lateral
 * play of the pin. Find the inner support of every projected triangle. */
function inBore(a: Body, ring: Body) {
  const s = a.sweep;
  if (!s || (s.kind !== 'travel' && !(s.kind === 'turn' && Math.abs(s.axis[1]) === 1))) return false;
  const centre = s.kind === 'turn' ? new Vector3(...s.pivot) : ring.rest.getCenter(new Vector3());
  const play = s.kind === 'travel' ? Math.max(Math.abs(s.low[0]), Math.abs(s.high[0])) : 0;
  const r = radius(a.part, centre) + play;
  const pts = vertices(ring.part);
  for (let i = 0; i < pts.length; i += 9) {
    let x = 0, z = 0;
    for (let j = i; j < i + 9; j += 3) {
      x += pts[j]! - centre.x;
      z += pts[j+2]! - centre.z;
    }
    for (let j = i; j < i + 9; j += 3)
      if ((pts[j]! - centre.x) * x + (pts[j+2]! - centre.z) * z <= r * Math.hypot(x, z)) return false;
  }
  return true;
}

function bladeClearance(blade: Body, boss: Body) {
  if (blade.sweep?.kind !== 'turn') return false;
  const centre = new Vector3(...blade.sweep.pivot);
  const r = radius(boss.part, centre);
  const axis = blade.rest.getCenter(new Vector3()).sub(centre).setY(0).normalize();
  const pts = vertices(blade.part), v = new Vector3();
  for (let i = 0; i < pts.length; i += 3)
    if (v.fromArray(pts, i).sub(centre).dot(axis) < r - epsilon) return false;
  return true;
}

function clear(a: Body, b: Body) {
  const left = a.part.name, right = b.part.name;
  if (left === 'bridge' && right === 'probe') {
    // The rod travels with the carriage. Cancel their common X displacement.
    return a.rest.max.x <= b.rest.min.x + epsilon || a.rest.min.x >= b.rest.max.x - epsilon;
  }
  if (right === 'water' && (left === 'bridge' || left === 'probe')) {
    const depth = left === 'probe' ? .005 : .002;
    return a.box.min.y >= b.box.max.y - depth - epsilon &&
      a.box.min.x >= b.box.min.x && a.box.max.x <= b.box.max.x &&
      a.box.min.z >= b.box.min.z && a.box.max.z <= b.box.max.z;
  }
  if (left.startsWith('fan-') && right === left.replace('fan-', 'boss-')) return bladeClearance(a, b);
  if (left.startsWith('fan-') && right === left.replace('fan-', 'lip-')) return inBore(a, b);
  if (left.startsWith('piston-') && right.startsWith('gland-')) return inBore(a, b);
  if (left.startsWith('sail-') && right === 'sail-pin') {
    const pin = b.rest.getCenter(new Vector3());
    // A clamped seam can extend into the pin only by its half thickness.
    const tip = pin.y < .5 ? a.rest.min.y : a.rest.max.y;
    return Math.abs(pin.y - tip) <= .002 && a.rest.min.x >= b.rest.min.x && a.rest.max.x <= b.rest.max.x;
  }
  return outsideSupport(a, b);
}

/** Reject any interval in which the motor can move two interlocked
 * pieces together, however short. Pressure only shortens the dip. */
export function interlocks(probe = sampling, valve = coupling) {
  const faults: string[] = [];
  if (probe.clear > probe.traverse) faults.push('probe still down at traverse');
  if (valve.seated > valve.open || valve.closed > valve.release) faults.push('open outlet without seal');
  return faults;
}

function landing(bodies: Body[], faults: Set<string>) {
  const named = (id: string) => bodies.filter(b => b.part.name === id);
  const [cap, pipe] = named('nozzle').sort((a, b) => a.box.min.y - b.box.min.y);
  const collar = named('filler')[0], sleeve = named('sleeve');
  if (!cap || !collar || !pipe || pipe.sweep?.kind !== 'travel') {
    faults.add('missing delivery fitting');
    return;
  }
  const centre = collar.rest.getCenter(new Vector3());
  const seat = radius(collar.part, centre) * Math.cos(Math.PI / 12);
  if (Math.abs(cap.box.min.y - collar.box.max.y) > epsilon || radius(cap.part, centre) > seat)
    faults.add('outlet seal');
  const tip = pipe.rest.max.y + pipe.sweep.low[1];
  if (sleeve.length !== 4 || sleeve.some(s => s.rest.min.y >= tip || s.rest.max.y <= pipe.box.max.y))
    faults.add('uncovered delivery tube');

  // Cover each boot strip with the union of the horizontal plates. Where
  // the walkway turns the far end of the short plate adjoins the long one.
  const plates = named('walkway').map(s => s.rest)
    .filter(b => Math.abs(b.max.y - walk.deck) < epsilon).sort((a, b) => a.min.z - b.min.z);
  const soles = named('operator').filter(s => Math.abs(s.rest.min.y - walk.deck) < epsilon);
  if (soles.length !== 4) faults.add('missing soles');
  for (const boot of soles) {
    const { min, max } = boot.box;
    let covered = min.z;
    for (const p of plates) if (p.min.x <= min.x && p.max.x >= max.x && p.min.z <= covered + epsilon)
      covered = Math.max(covered, p.max.z);
    if (covered < max.z - epsilon) faults.add('sole support ' + label(boot));
  }
}

function bearings(bodies: Body[], faults: Set<string>) {
  const named = (id: string) => bodies.filter(b => b.part.name === id);
  const rails = named('rail'), bridge = named('bridge');
  const shoes = bridge.filter(b => Math.abs(b.rest.min.y - .529) < epsilon);
  if (rails.length !== 2 || shoes.length !== 2) faults.add('missing rail or shoe');
  for (const shoe of shoes) {
    if (!rails.some(r => Math.abs(r.rest.max.y - shoe.box.min.y) < epsilon &&
        r.rest.min.x <= shoe.box.min.x && r.rest.max.x >= shoe.box.max.x &&
        r.rest.min.z <= shoe.box.min.z && r.rest.max.z >= shoe.box.max.z))
      faults.add('unsupported shoe ' + label(shoe));
  }
  const probe = named('probe'), water = named('water')[0]!.box.max.y;
  if (Math.abs(Math.min(...probe.map(b => b.rest.min.y)) - water - .025) > epsilon ||
      Math.abs(Math.min(...probe.map(b => b.box.min.y)) - water + .005) > epsilon)
    faults.add('probe stroke');
  // At maximum dip the moving rod must remain between the guides.
  const rod = probe.reduce((a, b) => a.rest.max.y > b.rest.max.y ? a : b);
  const mid = rod.rest.getCenter(new Vector3());
  const fullDip = rod.rest.max.y + (rod.sweep?.kind === 'travel' ? rod.sweep.low[1] : 0);
  const supported = (across: 'x' | 'z', along: 'x' | 'z') =>
    [-1, 1].every(s => bridge.some(v => {
      const centre = v.rest.getCenter(new Vector3());
      return (centre[across] - mid[across]) * s > 0 && Math.abs(centre[across] - mid[across]) <= .012 &&
        v.rest.min[along] < mid[along] && v.rest.max[along] > mid[along] &&
        v.rest.min.y < fullDip && v.rest.max.y >= rod.rest.max.y - epsilon;
    }));
  if (rod.sweep?.kind !== 'travel' || !(supported('x', 'z') || supported('z', 'x'))) faults.add('unsupported probe');
  for (const index of [0, 1]) {
    const blades = named('fan-' + index), backing = named('backing-' + index)[0]!;
    const core = backing.rest.getCenter(new Vector3());
    // Each face of the polygonal backing gives a limit on the swept disc.
    const r = radius(backing.part, core) * Math.cos(Math.PI / 20);
    const angles: number[] = [];
    for (const blade of blades) {
      const centre = blade.rest.getCenter(new Vector3()).sub(core).setY(0).normalize();
      const p = vertices(blade.part), v = new Vector3();
      if (radius(blade.part, core) >= r || blade.box.min.y <= backing.box.max.y)
        faults.add('blade beyond lip ' + label(blade));
      for (let i = 0; i < p.length; i += 3) {
        v.fromArray(p, i).sub(core).setY(0).normalize();
        if (v.dot(centre) <= Math.cos(Math.PI / 6)) faults.add('blade outside sector ' + label(blade));
      }
      angles.push(Math.atan2(centre.z, centre.x));
    }
    angles.sort((a, b) => a - b);
    if (angles.length !== 6 || angles.some((t, i) => i && Math.abs(t - angles[i-1]! - Math.PI / 3) > epsilon))
      faults.add('blade spacing ' + index);
  }
}

/** Local swept solids, before applying a plot, pier or docking transform. */
export function waterVolumes(model: Object3D) {
  const sweeps = waterSweeps(model);
  if (!sweeps) throw new Error('missing drive');
  return new Map(partsOf(model).map(part => [part, swept(part, sweeps.get(part.name)).map(p => p.box)]));
}

export function waterClearance(model: Object3D, bench: boolean) {
  const sweeps = waterSweeps(model);
  if (!sweeps) return ['missing drive'];
  const bodies = partsOf(model).flatMap(part => swept(part, sweeps.get(part.name)));
  const faults = new Set<string>(interlocks());
  bearings(bodies, faults);
  if (!bench) landing(bodies, faults);
  for (const a of bodies) {
    const { min, max } = a.box;
    if (Math.max(-min.x, -min.z, max.x, max.z) > .47 + epsilon ||
        min.y < (a.part.name === 'foundation' || (!bench && a.part.name === 'climate') ? 0 : .084) - epsilon) faults.add('rim ' + label(a));
    if (!a.part.mobile) continue;
    if (!a.sweep) faults.add('no sweep ' + label(a));
    for (const b of bodies) {
      if (a.part.name === b.part.name || (b.part.mobile && a.part.name > b.part.name) || !overlap(a, b)) continue;
      if (!clear(a, b)) faults.add(label(a) + ' / ' + label(b));
    }
  }
  return [...faults];
}
