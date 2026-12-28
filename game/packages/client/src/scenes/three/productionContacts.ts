/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { BASIC_RESOURCES } from '@atg/shared';
import { Vector3, type Box3 } from 'three';
import { stroke, type Track } from './architecture/stroke';
import { releaseAngle } from './architecture/genericMine';
import { TAU } from './atelier';
import type { Volume } from './productionCheck';
import { vertices } from './waterCheck';

const epsilon = 1e-6;
const same = (x: number, y: number) => Math.abs(x - y) < epsilon;
const centre = (box: Box3) => box.getCenter(new Vector3());
const width = (box: Box3) => box.max.x - box.min.x;
const depth = (box: Box3) => box.max.z - box.min.z;
const period = (path: Track) => path.keys.at(-1)![0];

/** Endpoints of all eased legs, repeated over the common period. */
export function cuts(paths: Track[]) {
  const end = Math.max(...paths.map(period)), points = new Set<number>();
  for (const path of paths) {
    const length = period(path);
    if (!(length > 0) || end % length) throw new Error('incommensurate strokes');
    for (let t = 0; t < end; t += length) for (const [at] of path.keys) points.add(t + at);
  }
  return [...points].sort((a,b) => a - b);
}

export function leg(path: Track | undefined, t: number) {
  if (!path) return;
  const offset = Math.floor(t / period(path)) * period(path);
  const i = path.keys.findIndex(k => k[0] > t - offset);
  return [path.keys[i-1]![0] + offset, path.keys[i]![0] + offset];
}


/** A constant segment may be split anywhere. For motion the two loads
 * must use identical easing endpoints as well as identical translations.
 * Matching only the ends of the observation interval can hide a slip. */
function coupled(a: Track, b: Track) {
  const keys = cuts([a,b]);
  for (let i = 1; i < keys.length; i++) {
    const t = keys[i-1]!, end = keys[i]!;
    const p = stroke(a,t), q = stroke(b,t), r = stroke(a,end), s = stroke(b,end);
    for (const axis of ['x','y','z'] as const) {
      if (!same(p[axis],q[axis]) || !same(r[axis],s[axis])) return false;
      if (p[axis] !== r[axis] || q[axis] !== s[axis]) {
        const first = leg(a,t)!, second = leg(b,t)!;
        if (first[0] !== second[0] || first[1] !== second[1]) return false;
      }
    }
  }
  return true;
}

/** All legs are monotone between cuts, so two ends with the same
 * reading prove a dwell throughout the interval. */
function spans(paths: Track[], visit: (start: number, end: number) => void) {
  const keys = cuts(paths);
  for (let i = 1; i < keys.length; i++) visit(keys[i-1]!,keys[i]!);
}

type Check = { named: (id: string) => Volume[]; faults: Set<string> };
const lowest = (list: Volume[]) => list.reduce((a,b) => a.rest.min.y < b.rest.min.y ? a : b);
const highest = (list: Volume[]) => list.reduce((a,b) => a.rest.max.y > b.rest.max.y ? a : b);

function carrier({ named, faults }: Check, bodies: Volume[]) {
  const chassis = named('truck/chassis'), drive = chassis[0]!.track!;
  const rails = named('truck').filter(v => width(v.rest) > .8);
  const axles = bodies.filter(v => v.part.name.startsWith('truck/axle'));
  const wheels = axles.filter(v => width(v.rest) > .039);
  if (rails.length !== 2 || wheels.length !== 6) faults.add('missing wheel or rail');
  for (const wheel of wheels) {
    if (!coupled(drive,wheel.track!)) faults.add('wheel slip');
    const { min, max } = wheel.box;
    if (!rails.some(r => same(r.rest.max.y, min.y) && r.rest.min.x < min.x && r.rest.max.x > max.x &&
        r.rest.min.z < min.z && r.rest.max.z > max.z)) faults.add('wheel off rail');
    const beam = chassis.find(c => width(c.rest) > .2)!;
    const axle = axles.find(v => v.part.name === wheel.part.name &&
      ((same(v.rest.max.z,wheel.rest.min.z) && same(v.rest.min.z,beam.rest.max.z)) ||
       (same(v.rest.min.z,wheel.rest.max.z) && same(v.rest.max.z,beam.rest.min.z))));
    if (!axle) faults.add('unjoined wheel');
  }
  const coupling = named('coupler/nozzle');
  if (coupling.length) {
    const head = lowest(coupling), path = head.track!, neck = highest(chassis);
    const dock = centre(head.rest), receiver = centre(neck.rest);
    const tube = named('coupler/hose')[0];
    if (!tube || !coupled(path,tube.track!) || !same(tube.rest.min.y,highest(coupling).rest.max.y) ||
        !named('coupler').some(v => same(v.rest.min.y,tube.rest.max.y) && width(v.rest) > .18))
      faults.add('disconnected nozzle');
    const underside = head.rest.min.y, top = neck.rest.max.y;
    if (!same(dock.z,receiver.z) || width(head.rest) > width(neck.rest)) faults.add('bottle alignment');
    spans([path,drive],(a,b) => {
      for (const t of [a,b]) {
        const y = underside + stroke(path,t).y;
        if (y < underside && !same(receiver.x + stroke(drive,t).x,dock.x)) faults.add('moving bottle');
        if (t >= 9.3 && t <= 11 && !same(y,top)) faults.add('bottle seal');
      }
    });
    if (!path.keys.some(k => same(k[0],9.3)) || !path.keys.some(k => same(k[0],11))) faults.add('bottle dwell');
    return;
  }
  const charge = named('truck/charge'), load = charge[0]!.track!;
  if (!coupled(drive,load)) faults.add('truck load slip');
  const deck = chassis.find(c => width(c.rest) > .14 && depth(c.rest) > .1)!;
  for (const part of charge) {
    const { min, max } = part.rest;
    if (!same(min.y,deck.rest.max.y) || !same(min.y, load.anchor![1]) || min.x < deck.rest.min.x ||
      max.x > deck.rest.max.x || min.z < deck.rest.min.z || max.z > deck.rest.max.z) faults.add('truck bed');
  }
  for (const id of ['hopper','split']) {
    const outlet = named(id + '/stream')[0];
    if (!outlet) continue;
    const stream = outlet.track!, door = named(id + '/slide'), gate = door[0]!.track!;
    const [x,,z] = stream.anchor!, bed = centre(deck.rest);
    if (!same(bed.z,z)) faults.add('hopper axis');
    spans([stream,drive,gate,load],(a,b) => {
      const falling = stroke(stream,a).scale > 0 || stroke(stream,b).scale > 0;
      const filling = stroke(load,b).scale > stroke(load,a).scale;
      const beneath = same(x,bed.x + stroke(drive,a).x) && same(x,bed.x + stroke(drive,b).x);
      if (filling && beneath && !falling) faults.add('dry load');
      if (!falling && !stroke(gate,a).x && !stroke(gate,b).x) return;
      if (!beneath) faults.add('delivery without truck');
      for (const t of [a,b])
        if (falling && door.some(piece => piece.rest.min.x + stroke(gate,t).x < outlet.rest.max.x))
          faults.add('blocked stream');
    });
  }
}

function hoist({ named, faults }: Check) {
  const bed = lowest(named('lift/skip')), link = highest(named('lift/skip'));
  const line = named('winch/fall')[0]!, hoist = link.track!;
  const rope = centre(line.rest), hook = centre(link.rest);
  if (!coupled(hoist,line.track!) || !same(line.rest.min.y,link.rest.max.y) ||
      !same(rope.x,hook.x) || !same(rope.z,hook.z)) faults.add('slack cable');
  const top = line.rest.max.y, r = width(line.rest)/2;
  const drum = named('winch/drum'), sheave = named('winch/sheave');
  for (const discs of [drum,sheave]) {
    const wheel = discs.find(v => width(v.rest) > .05)!;
    const axle = centre(wheel.rest), radius = depth(wheel.rest) / 2;
    if (!same(top,axle.y) || !same(rope.x,axle.x) ||
        (discs === sheave && !same(rope.z - r,axle.z + radius))) faults.add('cable tangent');
    const sweep = wheel.sweep;
    if (sweep?.kind !== 'turn' || !same(-sweep.low*radius,bed.box.max.y - bed.rest.max.y))
      faults.add('windlass stroke');
  }
  const cable = named('winch/cable');
  const end = cable.at(-1), start = cable[0];
  if (!start || !end || !same(start.rest.min.y, highest(drum).box.max.y) ||
      !same(end.rest.min.y, top) || !same(centre(end.rest).z,rope.z))
    faults.add('broken winding path');
  for (let i = 1; i < cable.length; i++) {
    if (!cable[i]!.rest.clone().expandByScalar(epsilon).intersectsBox(cable[i-1]!.rest))
      faults.add('broken winding path');
  }
  for (const [i,id] of ['hopper','split'].entries()) {
    const roll = named('jaw/roll'+i);
    if (!roll.length) continue;
    const bearing = named(id + '/bearing')[0];
    if (!bearing || !roll.some(v => same(v.rest.min.z,bearing.rest.max.z)) ||
      !named(id).some(v => same(v.rest.max.z,bearing.rest.min.z))) faults.add('unsupported roll ' + id);
  }
  const mate = named('jaw/mate');
  if (mate.length) {
    const bearing = named('jaw/bearing')[0];
    if (!bearing || !mate.some(v => same(v.rest.min.z, bearing.rest.max.z)) ||
      !named('jaw').some(v => same(v.rest.max.z, bearing.rest.min.z))) faults.add('unsupported mate');
  }
  const rail = highest(named('belt')), rock = lowest(named('lift/rock'));
  const path = rock.track!, [x,y,z] = path.anchor!;
  if (!same(y,rock.rest.min.y) || !same(z,centre(rail.rest).z) ||
      !same(rail.rest.min.x,bed.rest.max.x) || !same(bed.box.max.y,rail.rest.max.y)) faults.add('transfer gap');
  spans([path,hoist],(a,b) => {
    const first = stroke(path,a), last = stroke(path,b);
    if (!first.scale && !last.scale) return;
    if (first.y !== last.y && leg(path,a)!.join() !== leg(hoist,a)!.join()) faults.add('hoist slip');
    for (const t of [a,b]) {
      const pose = stroke(path,t), u = x + pose.x;
      // The centre passes from one bed to the other at their common
      // edge. During that crossing both supports are stationary.
      const support = u < rail.rest.min.x ? bed.rest.max.y + stroke(hoist,t).y : rail.rest.max.y;
      if (!same(y + pose.y,support) || u < bed.rest.min.x || u > rail.rest.max.x ||
          (pose.x && pose.y < .22 - epsilon)) faults.add('lost charge');
    }
  });
  for (const id of ['hopper','split']) {
    const fine = named(id + '/fines');
    if (!fine.length) continue;
    const base = lowest(fine), rest = base.rest, [u,h] = base.track!.anchor!;
    const belt = named(id).find(p => same(p.rest.max.y,h) && depth(p.rest) > .2);
    if (!belt || !same(h,rest.min.y) || !same(centre(belt.rest).x,u) ||
      belt.rest.min.z > base.box.min.z || belt.rest.max.z < base.box.max.z) faults.add('lower belt ' + id);
  }
  for (const id of ['drill','collector']) {
    const bits = named(id + '/bit');
    if (!bits.length) continue;
    const point = lowest(bits), centreline = centre(point.rest);
    const seam = named(id).find(v => same(v.rest.max.y,point.box.min.y) &&
      Math.hypot(centre(v.rest).x-centreline.x,centre(v.rest).z-centreline.z) < epsilon);
    if (!seam) faults.add('no contact ' + id);
  }
}

function bed({ named, faults }: Check, food: string) {
  const id = food + '/shutter';
  const base = lowest(named(id + '/tray')), tray = base.track!;
  const rails = named(id).filter(v => depth(v.rest) > .35 && same(v.rest.max.y,base.box.min.y));
  const top = highest(named(id + '/tray')).rest.max.y;
  if (rails.length !== 2 || !same(base.box.max.y,base.rest.max.y) || rails.some(r =>
    r.rest.min.x < base.box.min.x || r.rest.max.x > base.box.max.x ||
    r.rest.min.z > base.box.min.z || r.rest.max.z < base.box.max.z)) faults.add(food + ' tray support');
  for (const vault of [food + '/vent',food + '/nursery']) {
    const leaves = named(vault + '/flap');
    if (!leaves.length) continue;
    const pivot = leaves[0]!.sweep;
    if (pivot?.kind !== 'turn') throw new Error('vent without pivot');
    const onAxis = (v: Volume) => same(centre(v.rest).x,pivot.pivot[0]) && same(centre(v.rest).y,pivot.pivot[1]);
    const pins = leaves.filter(onAxis), supports = named(vault + '/bearing').filter(onAxis);
    if (!pins.length || pins.length + 1 !== supports.length ||
        pins.some(p => !supports.some(v => same(v.rest.max.z,p.rest.min.z)) ||
                       !supports.some(v => same(v.rest.min.z,p.rest.max.z)))) faults.add('roof hinge ' + vault);
  }
  const leaf = lowest(named(id + '/door')), door = leaf.track!;
  spans([tray,door],(a,b) => {
    if (!stroke(tray,a).z && !stroke(tray,b).z) return;
    const gap = stroke(door,a).y;
    if (!same(gap,stroke(door,b).y) || leaf.rest.min.y + gap <= top) faults.add(food + ' hatch timing');
  });
}

function fan({ named, faults }: Check, id: string) {
  const propeller = named(id + '/fan'), ring = named(id + '/guard');
  if (!propeller.length) return;
  const sweep = propeller[0]!.sweep;
  if (sweep?.kind !== 'turn' || ring.length !== 4) {
    faults.add('missing guard ' + id);
    return;
  }
  const [x,y,z] = sweep.pivot;
  const hub = propeller.find(v => same(centre(v.rest).x,x) && same(centre(v.rest).y,y));
  if (!hub || !named(id).some(v => same(v.rest.max.z,hub.rest.min.z) && same(centre(v.rest).x,x)))
    faults.add('unsupported fan ' + id);
  const runners = named(id + '/guides'), piston = named(id + '/piston').sort((a,b) => depth(b.rest)-depth(a.rest))[0]!;
  if (runners.length !== 2 || !runners.some(v => same(v.rest.max.z,piston.box.min.z)) ||
    !runners.some(v => same(v.rest.min.z,piston.box.max.z)) ||
    runners.some(v => v.rest.min.x > piston.box.min.x || v.rest.max.x < piston.box.max.x))
    faults.add('piston guides ' + id);
  const clearance = Math.min(...ring.map(r => r.rest.distanceToPoint(new Vector3(x,y,z))));
  for (const p of propeller) {
    const points = vertices(p.part);
    for (let i = 0; i < points.length; i += 3)
      if (Math.hypot(points[i]!-x,points[i+1]!-y) >= clearance)
        faults.add(id + '/fan beyond guard');
  }
  if (propeller.length !== 7) faults.add('blade count ' + id);
}

/** The nozzle recedes tangentially during the drop. The furthest point
 * of the visible pulse must still fit inside its inscribed opening. */
function distributor({ named, faults }: Check) {
  const pipe = lowest(named('outlet')), centreline = centre(pipe.rest).z;
  const body = vertices(pipe.part);
  let radius = 0;
  for (let i = 0; i < body.length; i += 3) if (same(body[i+1]!,pipe.rest.min.y))
    radius = Math.max(radius,Math.hypot(body[i]!,body[i+2]!-centreline));
  const mouth = radius*Math.cos(Math.PI/12);
  for (let i = 0; i < BASIC_RESOURCES.length; i++) {
    const theta = TAU*i/BASIC_RESOURCES.length;
    const x = centreline*Math.sin(theta), z = centreline*Math.cos(theta);
    const pulse = named('bins/stream'+i)[0]!;
    const seat = named('bins').find(v => same(v.rest.max.y,pulse.rest.min.y) &&
      Math.hypot(centre(v.rest).x-x,centre(v.rest).z-z) < epsilon);
    const points = vertices(pulse.part);
    let extent = 0;
    for (let j = 0; j < points.length; j += 3)
      extent = Math.max(extent,Math.hypot(points[j]!-x,points[j+2]!-z));
    const gap = pipe.rest.min.y - pulse.rest.max.y;
    if (!seat || gap < 0 || gap > .002 || extent > width(seat.rest)/2*Math.cos(Math.PI/8) ||
        2*centreline*Math.sin(releaseAngle/2)+extent >= mouth) faults.add('distributor mouth ' + i);
  }
}

/** A port passes the fixed slot for its lane. Even at either end of
 * the discharge window every corner must lie over that slot. For a
 * whole interval, bound the shift by the arc length at the outermost
 * radius. Each fixed spout and receiver must fit the whole pulse. */
function drum({ named, faults }: Check) {
  const rotor = named('head/rotor'), support = named('head/frame');
  const shaft = rotor.find(v => width(v.rest) > .7);
  const pivot = shaft?.sweep;
  if (!shaft || pivot?.kind !== 'turn' || pivot.axis[0] !== 1) {
    faults.add('missing drum');
    return;
  }
  const [, y, z] = pivot.pivot;
  for (const sign of [-1, 1]) {
    const seat = support.find(v => same(centre(v.rest).y, y) && same(centre(v.rest).z, z) &&
      (sign === -1 ? same(v.rest.max.x, shaft.rest.min.x) : same(v.rest.min.x, shaft.rest.max.x)));
    if (!seat) faults.add('drum bearings');
  }
  const mouth = named('outlet/mouth');
  for (let i = 0; i < BASIC_RESOURCES.length; i++) {
    const pulse = named('bins/stream' + i)[0];
    if (!pulse) {
      faults.add('missing pulse ' + i);
      continue;
    }
    const { x, z: lane } = centre(pulse.rest);
    const onLane = (v: Volume) => same(centre(v.rest).x, x);
    const pipe = mouth.find(v => onLane(v) && same(centre(v.rest).z, lane) && same(v.rest.min.y, pulse.rest.max.y));
    const bin = named('bins/receiver').find(v => onLane(v) && same(centre(v.rest).z, lane) && same(v.rest.max.y, pulse.rest.min.y));
    if (!pipe || !bin || width(pulse.rest) >= Math.min(width(bin.rest), width(pipe.rest)) * Math.cos(Math.PI / 8))
      faults.add('drum outlet ' + i);
    const slot = mouth.find(v => onLane(v) && same(centre(v.rest).z, z));
    const port = rotor.find(v => onLane(v) && width(v.rest) < .04);
    if (!slot || !port) {
      faults.add('missing slot ' + i);
      continue;
    }
    const angle = TAU * i / BASIC_RESOURCES.length;
    const points = vertices(port.part);
    for (let k = 0; k < points.length; k += 3) {
      const u = points[k]!, v = points[k + 1]! - y, w = points[k + 2]! - z;
      const tangent = v * Math.sin(angle) + w * Math.cos(angle);
      const gap = y + v * Math.cos(angle) - w * Math.sin(angle) - slot.rest.max.y;
      if (u < slot.rest.min.x || u > slot.rest.max.x || gap < 0 || gap > .012 ||
        Math.abs(tangent) + Math.hypot(v, w) * releaseAngle > depth(slot.rest) / 2)
        faults.add('drum slot ' + i);
    }
  }
}

export function checkContacts(bodies: Volume[], faults: Set<string>) {
  const named = (id: string) => bodies.filter(p => p.part.name === id);
  const check = { named, faults };
  if (named('truck').length) carrier(check, bodies);
  if (named('face').length) hoist(check);
  if (named('head').length) distributor(check);
  if (named('head/frame').length) drum(check);
  if (named('relief').length) {
    fan(check, 'compressor');
    fan(check, 'cooler');
  }
  for (const food of new Set(bodies.map(p => p.food))) if (food) bed(check, food);
}
