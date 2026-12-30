/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
import type { Object3D } from 'three';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { YardShafts } from './architecture/yardOrders';
import { factorySolids, gapBetween } from './factoryCheck';
import { partsOf } from './jointSkin';
import { outsideSupport, overlap, swept, vertices, type Body } from './waterCheck';

/** Compare the whole range of every joint with the whole range of every
 * other one, even across independent clutches. A slide is a segment. A
 * turn takes all the stationary phases of the vertex arcs. A disappearing
 * worker has only two poses, the initial one and a point at the soles. */
export function yardFaults(root: Object3D, animate = true) {
  const sweeps = machineSweeps(root)!, run = machineMotion(root)!;
  const bodies = partsOf(root).map(part => swept(part, sweeps.get(part.name))[0]!);
  const moving = bodies.filter(b => b.part.mobile);
  const errors = new Set<string>();
  for (const a of moving) {
    const { box, part } = a;
    if (!a.sweep) errors.add('unbounded ' + part.name);
    if (box.min.y < .083999 || box.max.y > .920001 ||
        Math.max(-box.min.x, -box.min.z, box.max.x, box.max.z) > .470001)
      errors.add(part.name + ' outside floor ' + JSON.stringify(box));
    for (const b of bodies) {
      if (part.name === b.part.name || (b.part.mobile && part.name > b.part.name)) continue;
      if (!overlap(a, b) || outsideSupport(a, b) || separateWheels(a,b)) continue;
      errors.add(part.name + ' hits ' + b.part.name + ' ' + JSON.stringify([box,b.box]));
    }
  }
  if (animate) {
    const yard = new YardShafts();
    yard.mainOn = yard.benchOn = 1;
    const start = new Map<typeof moving[number]['part'], Float32Array>();
    // The simple shafts close after 24 s. The plotted gate also has four
    // rollers at 348/20 turns per 12 s. Their index marks and the 8 s
    // feed coincide again at 120 s. Check the drawn vertices independently.
    const seconds = sweeps.has('former') ? 120 : 24;
    for (let i = 0; i <= 10 * seconds; i++) {
      yard.main = yard.bench = yard.medium = yard.large = i/10;
      run({ phase: 0, seconds: i/10, activity: 1, pressure: 1, engaged: 1, yard }, 0, false);
      for (const {part, box: { min, max }} of moving) {
        const pos = part.geometry.getAttribute('position').array;
        if (!i) start.set(part, new Float32Array(pos.slice(3*part.first, 3*(part.first+part.count))));
        if (i === 10*seconds && start.get(part)!.some((x, k) => Math.abs(x - pos[3*part.first+k]!) > 1e-6))
          errors.add(part.name + ' did not complete its turn');
        for (let j = 3*part.first; j < 3*(part.first+part.count); j += 3) {
          const x = pos[j]!, y = pos[j+1]!, z = pos[j+2]!;
          if (x >= min.x-1e-6 && x <= max.x+1e-6 && y >= min.y-1e-6 && y <= max.y+1e-6 &&
              z >= min.z-1e-6 && z <= max.z+1e-6) continue;
          errors.add(part.name + ' exceeds declared travel');
          break;
        }
      }
    }
  }
  return [...errors];
}

/** Two parallel wheels have non-intersecting disks when their
 * centre distance covers both outer radii, at any relative phase. */
function separateWheels(a: Body, b: Body) {
  const x = a.sweep, y = b.sweep;
  if (x?.kind !== 'turn' || y?.kind !== 'turn' || x.axis[2] !== 1 || y.axis[2] !== 1) return false;
  function radius({ part }: Body, [cx, cy]: number[]) {
    const v = vertices(part);
    let far = 0;
    for (let i = 0; i < v.length; i += 3) far = Math.max(far, Math.hypot(v[i]! - cx!, v[i+1]! - cy!));
    return far;
  }
  return Math.hypot(x.pivot[0]-y.pivot[0], x.pivot[1]-y.pivot[1]) >= radius(a,x.pivot) + radius(b,y.pivot);
}

/** A product must meet a stationary seat and stay out of every other
 * solid. Work on the actual indexed or unindexed faces, including the
 * sloping blocks at both ends of a sector. */
export function seatFaults(model: Object3D) {
  const cargo = (key: string) => key.endsWith('/part') || key.endsWith('/article');
  const all = partsOf(model).map(p => swept(p)[0]!);
  const items = all.filter(s => cargo(s.part.name)), problems = new Set<string>();
  const needs = new Set(items.map(s => s.part.name));
  const held = new Set<Body['part']>(), contacts = new Map(items.map(item => [item.part, new Set<Body['part']>()]));
  const candidates = new Set(all.filter(b => !b.part.mobile && items.some(a =>
    a.part.name !== b.part.name && a.box.distanceToPoint(b.box.min) <= b.box.min.distanceTo(b.box.max)+1e-5)).map(b => b.part));
  const pieces = factorySolids(model).filter(s => cargo(s.part.name) || candidates.has(s.part)).map(s => {
    const pos = s.part.geometry.getAttribute('position');
    const xyz = new Float32Array(s.corners.flatMap(i => [pos.getX(i),pos.getY(i),pos.getZ(i)]));
    const low = [0,1,2].map(k => Math.min(...s.corners.map((_,i) => xyz[3*i+k]!)));
    const high = [0,1,2].map(k => Math.max(...s.corners.map((_,i) => xyz[3*i+k]!)));
    return { s, xyz, low, high };
  });
  for (const a of pieces) if (cargo(a.s.part.name)) for (const b of pieces) {
    const name = a.s.part.name, other = b.s.part.name;
    const own = name === other;
    if (a.s.part === b.s.part || (!own && !candidates.has(b.s.part))) continue;
    if (own && contacts.get(a.s.part)!.has(b.s.part)) continue;
    if ([0,1,2].some(k => a.low[k]! > b.high[k]!+1e-5 || b.low[k]! > a.high[k]!+1e-5)) continue;
    const distance = gapBetween(a.s,a,b.s,b,1e-5);
    if (own) {
      // Plates, glazing and fittings are bolted to one another. Each
      // solid must have a chain of real contacts down to its own seat.
      if (distance <= 1e-5) {
        contacts.get(a.s.part)!.add(b.s.part);
        contacts.get(b.s.part)!.add(a.s.part);
      }
      continue;
    }
    if (distance < -1e-5) problems.add([name,'hits',other,'depth',distance.toFixed(5),a.low.map(x=>x.toFixed(4)),b.low.map(x=>x.toFixed(4))].join(' '));
    if (Math.abs(distance) < 1e-5 && !cargo(other)) {
      held.add(a.s.part);
      needs.delete(name);
    }
  }
  for (const piece of needs) problems.add('unsupported ' + piece);
  for (const p of held) for (const next of contacts.get(p)!) held.add(next);
  for (const { part, box } of items) if (!held.has(part) && !needs.has(part.name))
    problems.add('detached ' + part.name + ' at ' + box.min.toArray().map(n => n.toFixed(5)).join(','));
  return [...problems];
}
