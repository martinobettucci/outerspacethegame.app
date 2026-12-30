/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import type { Object3D } from 'three';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { TAU, type XYZ } from './atelier';
import { factorySolids, gapBetween } from './factoryCheck';
import { partsOf, type Part } from './jointSkin';
import { overlap, swept } from './waterCheck';

type Solid = ReturnType<typeof factorySolids>[number];
type Pose = Parameters<typeof gapBetween>[1];
type Pair = { a: Solid; b: Solid; axis?: XYZ };
const tolerance = .00002; // 0.3 mm at the scale of the inspection desk.

/** A convex piece swept between two consecutive poses. Projection on
 * ANY separating axis is valid. The face and edge directions of the
 * first pose are only candidates. Failure to find a plane means split. */
function band(solid: Solid, first: Float32Array, last: Float32Array): Pose {
  const size = 3 * solid.corners.length;
  const xyz = new Float32Array(size * 2);
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < solid.corners.length; i++) {
    const index = 3 * (solid.corners[i]! - solid.part.first);
    for (let k = 0; k < 3; k++) {
      const a = first[index + k]!, b = last[index + k]!;
      xyz[3 * i + k] = a;
      xyz[size + 3 * i + k] = b;
      low[k] = Math.min(low[k]!, a, b);
      high[k] = Math.max(high[k]!, a, b);
    }
  }
  return { xyz, low, high };
}

/** Every reversal of a station slide is on a twentieth of a second.
 * Between cuts the whole slide is monotone on a straight segment. A
 * pendulum pan follows the arc of its pin with no tilt. All rotations,
 * including the full-speed exhaust, are at most one turn per second.
 * Enclose the corner arcs by their chords plus the maximum sagitta.
 * A slower drive, a hold or a brake takes a subinterval of the same path. */
export function stationClearance(model: Object3D) {
  const run = machineMotion(model)!, plans = machineSweeps(model)!;
  const pieces = new Map<Part, Solid[]>(), radius = new Map<Part, number>();
  for (const solid of factorySolids(model)) {
    const group = pieces.get(solid.part) ?? [];
    group.push(solid);
    pieces.set(solid.part, group);
  }
  const bodies = partsOf(model).map(p => swept(p, plans.get(p.name))[0]!);
  const pairs: Pair[] = [], wanted = new Set<Part>();
  const moving = bodies.filter(body => body.part.mobile);
  for (const a of moving) {
    const { box, part, sweep } = a;
    if (!sweep || (sweep.kind !== 'turn' && sweep.kind !== 'travel')) throw new Error('Unbounded ' + part.name);
    if (box.min.y < .084 - tolerance || Math.max(-box.min.x, -box.min.z, box.max.x, box.max.z) > .47 + tolerance)
      return [part.name + ' beyond deck ' + JSON.stringify(box)];
    let r = part.name.startsWith('priceBeam/pan') ? .209 : 0;
    if (sweep.kind === 'turn') {
      const [x, y, z] = sweep.pivot, v = part.rest!;
      for (let i = 0; i < v.length; i += 3)
        r = Math.max(r, Math.hypot(v[i]! - x, v[i + 1]! - y, v[i + 2]! - z));
    }
    radius.set(part, r);
    for (const b of bodies) {
      // The solid parts of a rigid joint have no relative movement.
      if (part.name === b.part.name || (b.part.mobile && part.name > b.part.name) || !overlap(a, b)) continue;
      for (const first of pieces.get(part)!) for (const second of pieces.get(b.part)!)
        pairs.push({ a: first, b: second });
      wanted.add(part);
      wanted.add(b.part);
    }
  }

  // A change of terms is independent of the drive. Enclose the entire
  // selector track at every instant, including the two extreme readings.
  const selectors = new Map<Solid, Pose>();
  for (const p of wanted) if (p.name.startsWith('terms-') || p.name.endsWith('/selector')) {
    const track = plans.get(p.name)!;
    if (track.kind !== 'travel') throw Error('Missing marker travel for ' + p.name);
    const low = p.rest!.map((v, i) => v + track.low[i % 3]!);
    const high = p.rest!.map((v, i) => v + track.high[i % 3]!);
    for (const solid of pieces.get(p)!) selectors.set(solid, band(solid, low, high));
  }
  const faults = new Set<string>();
  type Frame = Map<Part, Float32Array>;
  function frame(t: number): Frame {
    run({ phase: 0, seconds: t, pressure: 1, activity: 1, engaged: 1 }, 0, false);
    // The sweep is the first rejection test. Check even the joints which
    // currently have no neighbours, so a short declared travel cannot hide
    // an intrusion. All the extrema of each slide lie on the initial grid.
    for (const { part, box: { min, max } } of moving) {
      const v = part.geometry.getAttribute('position').array;
      const end = 3 * (part.first + part.count);
      for (let i = 3 * part.first; i < end; i += 3) {
        const x = v[i]!, y = v[i + 1]!, z = v[i + 2]!;
        if (x >= min.x - tolerance && x <= max.x + tolerance && y >= min.y - tolerance &&
            y <= max.y + tolerance && z >= min.z - tolerance && z <= max.z + tolerance) continue;
        faults.add(part.name + ' outside declared sweep at ' + t);
        break;
      }
    }
    const vertices: Frame = new Map();
    for (const p of wanted) {
      const array = p.geometry.getAttribute('position').array as Float32Array;
      const live = array.subarray(p.first * 3, (p.first + p.count) * 3);
      vertices.set(p, p.mobile ? live.slice() : live);
    }
    return vertices;
  }
  function enclose(from: number, to: number, first: Frame, last: Frame, candidates: Pair[], depth = 0) {
    const cache = new Map<Solid, Pose>(), doubt: Pair[] = [];
    function pose(s: Solid) {
      let p = selectors.get(s) ?? cache.get(s);
      if (!p) {
        p = band(s, first.get(s.part)!, last.get(s.part)!);
        cache.set(s, p);
      }
      return p;
    }
    const arc = 1 - Math.cos(TAU * (to - from) / 2);
    for (const pair of candidates) {
      const { a, b } = pair, p = pose(a), q = pose(b);
      const error = arc * ((radius.get(a.part) ?? 0) + (radius.get(b.part) ?? 0));
      const need = error - tolerance;
      if ([0, 1, 2].some(k => p.low[k]! - q.high[k]! > need || q.low[k]! - p.high[k]! > need)) continue;
      const bound = gapBetween(a, p, b, q, need, pair) - error;
      if (bound >= -tolerance) continue;
      if (depth < 8) doubt.push(pair);
      else faults.add([model.name, a.part.name, a.corners[0], b.part.name, b.corners[0],
        from, to, 'gap', bound, 'seat 0', p.low, q.low].join(' '));
    }
    if (doubt.length && !faults.size) {
      const middle = (from + to) / 2, next = frame(middle);
      enclose(from, middle, first, next, doubt, depth + 1);
      if (!faults.size) enclose(middle, to, next, last, doubt, depth + 1);
    }
  }
  let previous = frame(0);
  for (let k = 1; k <= 320 && !faults.size; k++) {
    const next = frame(k / 20);
    enclose((k - 1) / 20, k / 20, previous, next, pairs);
    previous = next;
  }
  return [...faults];
}
