/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { Vector3 } from 'three';
import type { Volume } from './productionCheck';
import { vertices } from './waterCheck';

const epsilon = 1e-6;
type Circle = { x: number; y: number; dx: number; dy: number; r: number; orbit: number; reach: number };

// Two conservative bounds from all vertices of the real piece. One disc
// is concentric with its shaft, the other follows its offset centre.
function bound(v: Volume): Circle | undefined {
  const turn = v.sweep;
  if (turn?.kind !== 'turn' || turn.axis[2] !== 1 || turn.track) return;
  const [x, y] = turn.pivot, c = v.rest.getCenter(new Vector3());
  const dx = c.x - x, dy = c.y - y, points = vertices(v.part);
  let r = 0, reach = 0;
  for (let k = 0; k < points.length; k += 3) {
    r = Math.max(r, Math.hypot(points[k]! - c.x, points[k + 1]! - c.y));
    reach = Math.max(reach, Math.hypot(points[k]! - x, points[k + 1]! - y));
  }
  return { x, y, dx, dy, r, reach, orbit: Math.hypot(dx, dy) };
}

/** The axes turn through t and -2t. An independent sweep would put
 * every pin inside its neighbour. Bound the relative displacement in
 * either half interval by the sum of both arc lengths. Bisect until
 * every interval clears, failing closed at an unresolved contact. */
export function clearPins(a: Volume, b: Volume) {
  if (a.part.name !== 'gears/fast' || b.part.name !== 'gears/slow') return false;
  const fast = bound(a), slow = bound(b);
  if (!fast || !slow) return false;
  const dx = fast.x - slow.x, dy = fast.y - slow.y;
  if (fast.reach + slow.reach + epsilon < Math.hypot(dx, dy)) return true;
  const speed = slow.orbit + 2 * fast.orbit, touch = fast.r + slow.r + epsilon;
  const free = (mid: number, half: number): boolean => {
    const c = Math.cos(mid), s = Math.sin(mid), u = Math.cos(-2 * mid), v = Math.sin(-2 * mid);
    const x = dx + fast.dx * u - fast.dy * v - slow.dx * c + slow.dy * s;
    const y = dy + fast.dy * u + fast.dx * v - slow.dy * c - slow.dx * s;
    const gap = Math.hypot(x, y) - touch;
    if (gap > speed * half) return true;
    if (gap <= 0 || half < 1e-7) return false;
    return free(mid - half / 2, half / 2) && free(mid + half / 2, half / 2);
  };
  return free(0, Math.PI);
}

const equal = (a: number, b: number) => Math.abs(a - b) < epsilon;

/** A safe gap around the wheels is insufficient. Verify the journal
 * ends, the fast and slow rows and the frame under the yaw race. */
export function skyContacts(bodies: Volume[], faults: Set<string>) {
  const members = (id: string) => bodies.filter(v => v.part.name === id);
  const bearing = (id: string, seat: string, both = false) => {
    const group = members(id), sweep = group[0]?.sweep;
    if (sweep?.kind !== 'turn') return faults.add('missing ' + id);
    const axis = sweep.axis.findIndex(n => n === 1);
    const along = (['x', 'y', 'z'] as const)[axis]!;
    const centred = (v: Volume) => v.rest.getCenter(new Vector3()).toArray().every((n, i) =>
      i === axis || equal(n, sweep.pivot[i]!));
    const seats = members(seat).filter(centred), axle = group.filter(centred);
    const joined = seats.some(stop => axle.some(p => equal(p.rest.min[along], stop.rest.max[along])));
    const other = seats.some(stop => axle.some(p => equal(p.rest.max[along], stop.rest.min[along])));
    if (!joined || (both && !other)) faults.add('loose ' + id);
  };
  if (members('gears').length) {
    for (const [id, count] of [['gears/slow', 20], ['gears/fast', 10]] as const) {
      bearing(id, 'gears');
      const pins = members(id).filter(v => equal(v.rest.max.z - v.rest.min.z, .088));
      const wheel = members(id).find(v => v.rest.max.x - v.rest.min.x > .18);
      if (pins.length !== count || !wheel || pins.some(pin =>
        !equal(pin.rest.min.z, wheel.rest.max.z) && !equal(pin.rest.max.z, wheel.rest.min.z)))
        faults.add('pin row ' + id);
    }
    bearing('brake/disc', 'gears/slow');
    bearing('alternator/magnets', 'gears/fast');
    bearing('yaw/ring', 'yaw', true);
    if (members('radiator').length) bearing('radiator/fan', 'radiator');
  }
  if (members('traverse').length) {
    for (const id of ['traverse', 'tilt']) bearing(id + '/quadrant', id, true);
    for (const id of ['inverter', 'secondBank']) if (members(id).length)
      bearing(id + '/impeller', id);
  }
}
