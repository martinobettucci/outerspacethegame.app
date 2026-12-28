/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { Vector3, type Box3, type Object3D } from 'three';
import { stroke, type Track } from './architecture/stroke';
import { vertices } from './waterCheck';
import { cuts, leg } from './productionContacts';
import { productionVolumes, volumeAt, type Volume } from './productionCheck';

const epsilon = 1e-6;
const same = (a: number, b: number) => Math.abs(a - b) <= epsilon;
const centre = (box: Box3) => box.getCenter(new Vector3());
const spans = (box: Box3, axis: 'x' | 'z', lo: number, hi: number) =>
  box.min[axis] <= lo + epsilon && box.max[axis] >= hi - epsilon;
const below = (bed: Box3, point: Vector3) =>
  spans(bed, 'x', point.x, point.x) && spans(bed, 'z', point.z, point.z);

// A common monotone blend also keeps the relative coordinates affine in
// that blend. When one path dwells it can be cut at any point in its leg.
function together(a: Track, b: Track, left: number, right: number) {
  const x = leg(a, left)!, y = leg(b, left)!;
  const waits = (p: Track) => {
    const from = stroke(p, left), to = stroke(p, right);
    return same(from.x, to.x) && same(from.y, to.y) && same(from.z, to.z);
  };
  return waits(a) || waits(b) || (x[0] === y[0] && x[1] === y[1]);
}

export function contacts(model: Object3D) {
  const all = productionVolumes(model), faults = new Set<string>();
  const named = (id: string) => all.filter(p => p.part.name === id);
  const top = (list: Volume[]) => list.reduce((a,b) => a.rest.max.y > b.rest.max.y ? a : b);
  const bottom = (list: Volume[]) => list.reduce((a,b) => a.rest.min.y < b.rest.min.y ? a : b);
  const sweep = (paths: Track[], visit: (a: number, b: number) => void) => {
    const keys = cuts(paths);
    for (let i = 1; i < keys.length; i++) visit(keys[i-1]!, keys[i]!);
  };
  if (named('liftShaft/car').length) {
    const floor = bottom(named('liftShaft/car')), roof = top(named('liftShaft/car'));
    const passenger = named('liftShaft/resident');
    const feet = passenger.filter(p => same(p.rest.min.y,floor.rest.max.y));
    if (feet.length !== 2 || !same(top(passenger).rest.max.y-floor.rest.max.y,.116))
      faults.add('passenger scale or footing');
    for (const foot of feet) sweep([foot.track!,floor.track!],(a,b) => {
      if (!together(foot.track!,floor.track!,a,b)) faults.add('passenger timing');
      for (const t of [a,b]) {
        const car = volumeAt(floor,t).box, sole = volumeAt(foot,t).box;
        if (!same(sole.min.y,car.max.y) || !below(car,centre(sole))) faults.add('passenger footing ' + t);
      }
    });
    for (const side of [-1,1]) {
      const line = named('liftShaft/fall'+side)[0]!;
      const spool = named('liftShaft/spool'+side).find(p => p.rest.max.x-p.rest.min.x > .04)!;
      const axis = centre(spool.rest), rope = centre(line.rest);
      if (!same(line.rest.max.y,axis.y) || !same(rope.z,axis.z) ||
          !same(side < 0 ? line.rest.max.x : line.rest.min.x, side < 0 ? spool.rest.min.x : spool.rest.max.x))
        faults.add('fall off drum ' + side);
      sweep([roof.track!,line.track!],(a,b) => {
        if (!together(roof.track!,line.track!,a,b)) faults.add('fall timing ' + side);
        for (const t of [a,b]) {
          const cap = volumeAt(roof,t).box, link = volumeAt(line,t).box;
          if (!same(cap.max.y,link.min.y) || !below(cap,rope) || link.min.y > link.max.y)
            faults.add('loose cabin fall ' + side + ' ' + t);
        }
      });
    }
    return [...faults];
  }
  for (const id of ['valveBank/worker','dispatch/worker']) {
    const operator = named(id);
    if (!operator.length) continue;
    const floor = top(named('foundation')).rest;
    const feet = operator.filter(p => same(p.rest.min.y,floor.max.y) && below(floor,centre(p.rest)));
    if (feet.length !== 2 || !same(top(operator).rest.max.y-floor.max.y,.116))
      faults.add('operator scale or footing ' + id);
  }
  if (named('cutBin/contents').length) {
    for (const [id,housing] of [['feedScrew/auger','cutBin'],['agitator/paddles','mixTank']] as const) {
      const axle = bottom(named(id)).rest, c = centre(axle);
      const seats = named(housing).filter(v => {
        const hub = centre(v.rest);
        return same(hub.x,c.x) && same(hub.z,c.z);
      });
      if (!seats.some(v => same(v.rest.max.y,axle.min.y)) || !seats.some(v => same(v.rest.min.y,axle.max.y)))
        faults.add('loose shaft ' + id);
    }
    const slider = bottom(named('compressorRod/ram')).box;
    for (const side of [-1,1]) {
      const fit = named('compressorRod').some(({rest: rail}) =>
        same(side < 0 ? rail.max.x : rail.min.x, side < 0 ? slider.min.x : slider.max.x)
        && rail.min.y <= slider.min.y && rail.max.y >= slider.max.y
        && spans(rail,'z',centre(slider).z,centre(slider).z));
      if (!fit) faults.add('piston off guide ' + side);
    }
    return [...faults];
  }
  if (named('liftTable/platform').length) {
    const widest = (id: string) => named(id).reduce((a,b) =>
      a.rest.max.x-a.rest.min.x > b.rest.max.x-b.rest.min.x ? a : b);
    const load = widest('liftTable/case'), plate = widest('liftTable/platform');
    const shoe = widest('liftTable/shoe'), mast = bottom(named('stacker/mast'));
    const bed = top(named('transferBed')).rest;
    const run = load.track!, ride = plate.track!;
    const drums = all.filter(v => v.part.name.startsWith('infeed/roll') && v.rest.max.z-v.rest.min.z > .1)
      .sort((a,b) => centre(a.box).x-centre(b.box).x);
    const start = centre(load.rest), half = start.x-load.rest.min.x;
    const high = load.rest.min.y, take = centre(plate.rest);
    // Each generator supports the full depth of the case. Bounding the
    // pitch by its half width keeps its centre between two contacts,
    // including the last roller and the edge of the waiting platform.
    if (!drums.length || !same(centre(drums[0]!.box).x,start.x) ||
        plate.rest.min.x-centre(drums.at(-1)!.box).x > half) faults.add('short roller bed');
    for (const [i,v] of drums.entries()) {
      if (!same(v.box.max.y,high) || !spans(v.box,'z',load.rest.min.z,load.rest.max.z) ||
          i && centre(v.box).x-centre(drums[i-1]!.box).x > half) faults.add('infeed pitch');
    }
    const rails = named('stacker').filter(v => same(v.rest.max.y,mast.box.min.y) &&
      spans(v.rest,'x',mast.box.min.x,mast.box.max.x));
    if (rails.length !== 2) faults.add('stacker off rails');
    const posts = named('stacker/mast').filter(v => v.rest.max.y-v.rest.min.y > .2 &&
      same(v.rest.min.z,shoe.rest.max.z));
    if (posts.length !== 2) faults.add('stacker guide');
    sweep([ride,mast.track!,shoe.track!],(a,b) => {
      if (!together(ride,mast.track!,a,b) || !together(ride,shoe.track!,a,b)) faults.add('stacker timing');
      for (const t of [a,b]) {
        const tray = volumeAt(plate,t).box, link = volumeAt(shoe,t).box;
        const upright = centre(volumeAt(mast,t).box);
        if (!same(centre(tray).x,centre(link).x) || !same(link.min.z,tray.max.z) ||
            !same(link.max.y,tray.max.y) || !same(upright.x,centre(link).x) ||
            !posts.every(v => v.rest.min.y <= link.min.y && v.rest.max.y >= link.max.y))
          faults.add('loose platform ' + t);
      }
    });
    // Both suspension points must touch their seats throughout the
    // stroke. A correct swept volume alone would miss a short stem.
    const suspended = (pin: Volume, lower: Volume, upper: Volume, error: string) => {
      const paths = [pin.track!,lower.track!,...(upper.track ? [upper.track] : [])];
      sweep(paths,(a,b) => {
        if (paths.some(p => !together(p,pin.track!,a,b))) faults.add(error + ' timing');
        for (const t of [a,b]) {
          const base = volumeAt(lower,t).box, ceiling = volumeAt(upper,t).box;
          const link = volumeAt(pin,t).box;
          if (!same(link.min.y,base.max.y) || !same(link.max.y,ceiling.min.y) ||
              !below(base,centre(link)) || !below(ceiling,centre(link)) || link.min.y > link.max.y)
            faults.add(error + ' ' + t);
        }
      });
    };
    const bracket = named('liftTable/shoe').find(v => v.rest.max.z > .15 && v.rest.max.x-v.rest.min.x > .05)!;
    for (const s of [-1,1]) suspended(named('stacker/chain'+s)[0]!,bracket,top(named('stacker/mast')),'loose chain');
    const stem = named('bandPress/stem')[0];
    if (stem) suspended(stem,top(named('bandPress/platen')),widest('bandPress'),'loose press');
    const covers = (on: Box3, box: Box3) => same(on.max.y,box.min.y) &&
      spans(on,'x',box.min.x,box.max.x) && spans(on,'z',box.min.z,box.max.z);
    const bins = new Set(all.map(v => v.part.name).filter(id => /\/bin\d+$/.test(id)));
    for (const id of bins) if (!named(id.split('/')[0]!).some(v => covers(v.rest,widest(id).rest)))
      faults.add('floating bin ' + id);
    sweep([run,ride],(a,b) => {
      const pair = [a,b].map(t => {
        const {box,scale} = volumeAt(load,t), c = centre(box), support = volumeAt(plate,t).box;
        const at = centre(support);
        const entering = same(at.x,take.x) && same(support.max.y,high) && same(box.min.y,high) &&
          same(c.z,start.z) && c.x >= start.x-epsilon && c.x <= take.x+epsilon;
        const across = same(support.max.y,bed.max.y) && same(box.min.y,bed.max.y) &&
          same(support.min.z,bed.max.z) && same(at.x,centre(bed).x) &&
          spans(bed,'x',box.min.x,box.max.x) && spans(support,'x',box.min.x,box.max.x) &&
          box.min.z >= bed.min.z-epsilon && box.max.z <= support.max.z+epsilon;
        return {scale, entering, across, x:c.x, riding:covers(support,box), landed:covers(bed,box)};
      });
      if (pair.every(p => !p.scale)) return;
      const infeed = pair.every(p => p.entering) &&
        (pair.every(p => same(p.scale,1)) || pair.every(p => same(p.x,start.x)));
      if (infeed || pair.every(p => p.across) || pair.every(p => p.landed)) return;
      if (!pair.every(p => p.riding) || !together(run,ride,a,b)) faults.add('unsupported case ' + a);
    });
    return [...faults];
  }
  const home = !!named('cabin/car').length, warehouse = !!named('dock/leaf1').length;
  for (const id of ['airing', 'wing', 'extractor']) {
    const rotor = named(id + '/rotor');
    if (!rotor.length) continue;
    const hub = bottom(rotor), at = centre(hub.rest);
    if (!named(id).some(frame => same(frame.rest.max.y, hub.rest.min.y) && below(frame.rest, at)))
      faults.add('unsupported fan ' + id);
  }
  if (home || warehouse) {
    const owner = home ? 'shuttle' : 'forkTruck';
    const drive = named(owner + '/chassis')[0]!.track!;
    const road = named(home ? 'shuttle' : 'foundation');
    const wheels = all.filter(v => v.part.name.startsWith(owner + '/axle') && v.rest.max.y - v.rest.min.y > .037);
    if (wheels.length !== 4) faults.add('missing wheel');
    for (const w of wheels) {
      const { min, max } = w.box;
      if (!road.some(r => same(r.rest.max.y, min.y) && spans(r.rest,'x',min.x,max.x) &&
          spans(r.rest,'z',min.z,max.z))) faults.add('wheel leaves road ' + w.part.name);
      const path = w.track!;
      sweep([path, drive], (a,b) => {
        if (!together(path, drive, a, b) || [a,b].some(t => !same(stroke(path,t).x, stroke(drive,t).x)))
          faults.add('wheel slip ' + a);
      });
    }
  }
  if (home) {
    const car = top(named('cabin/car')), weight = top(named('balance/weight'));
    const wheel = named('balance/sheave').find(v => v.rest.max.x - v.rest.min.x > .07)!;
    for (const [id, body] of [['cabin', car], ['balance', weight]] as const) {
      const line = named(id + '/rope')[0]!, axis = centre(wheel.rest);
      const rope = centre(line.rest);
      if (!same(line.rest.max.y, axis.y) || !same(rope.z, axis.z) ||
          !same(id === 'cabin' ? line.rest.max.x : line.rest.min.x, id === 'cabin' ? wheel.rest.min.x : wheel.rest.max.x))
        faults.add('rope misses sheave ' + id);
      sweep([body.track!, line.track!, car.track!, weight.track!], (a,b) => {
        if (!together(body.track!, line.track!, a, b) || !together(car.track!, weight.track!, a, b))
          faults.add('rope timing ' + id);
        for (const t of [a,b]) {
          const box = volumeAt(body,t).box;
          if (!same(box.max.y, volumeAt(line,t).box.min.y) || !below(box, rope) ||
              !same(stroke(car.track!,t).y, -stroke(weight.track!,t).y)) faults.add('rope length ' + id + ' ' + t);
        }
      });
    }
    // The rope must run continuously from one vertical tangent to
    // the other above the rim. Every link joins the next at its end.
    const wrap = named('balance/wrap');
    const left = named('cabin/rope')[0]!.rest, right = named('balance/rope')[0]!.rest;
    const axis = centre(wheel.rest), tangent = axis.x - centre(left).x;
    const centreline = (theta: number, radius: number) => new Vector3(
      axis.x - Math.cos(theta) * radius, axis.y + Math.sin(theta) * radius, axis.z);
    const step = Math.PI / (wrap.length - 1);
    let last = centreline(0, tangent);
    if (wrap.length < 3 || !same(tangent, centre(right).x - axis.x)) faults.add('broken lift rope');
    for (const [i, segment] of wrap.entries()) {
      const next = i === wrap.length - 1 ? centreline(Math.PI, tangent) :
        centreline((i + .5) * step, tangent / Math.cos(step / 2));
      // Project every end vertex onto the intended tangent. A short
      // or shifted tube cannot use an overlapping box as a joint.
      const along = next.clone().sub(last), length = along.length();
      along.normalize();
      let low = Infinity, high = -Infinity;
      const p = vertices(segment.part), local = new Vector3();
      for (let j = 0; j < p.length; j += 3) {
        local.fromArray(p, j).sub(last);
        const t = local.dot(along);
        low = Math.min(low, t);
        high = Math.max(high, t);
        if (local.addScaledVector(along, -t).length() > .0015 + epsilon) faults.add('broken lift rope');
      }
      if (!same(low, 0) || !same(high, length)) faults.add('broken lift rope');
      last = next;
    }
    return [...faults];
  }

  const name = warehouse ? 'bridgeCrane' : 'gantry';
  const lines = named(name + '/ropes'), head = bottom(named(name + '/head'));
  const trolley = named(name + '/trolley')[0]!, grip = head.track!;
  const load = named(name + (warehouse ? '/case' : '/sample')).reduce((a,b) =>
    a.rest.max.x - a.rest.min.x > b.rest.max.x - b.rest.min.x ? a : b), path = load.track!;
  if (lines.length !== 2) faults.add('both suspension lines required');
  for (const line of lines) {
    const cable = line.track!, ride = trolley.track!;
    sweep([cable, grip, ride], (a,b) => {
      if (!together(grip, cable, a, b) || !together(cable, ride, a, b)) faults.add('line timing ' + a);
      for (const t of [a,b]) {
        const top = volumeAt(trolley,t).box, link = volumeAt(line,t).box, foot = volumeAt(head,t).box;
        const pin = centre(link);
        if (!same(top.min.y, link.max.y) || !same(link.min.y, foot.max.y) ||
            !below(top, pin) || !below(foot, pin) || link.min.y > link.max.y) faults.add('loose line ' + t);
      }
    });
  }
  const forks = named('fork/tines'), ledges = [...named(name), ...named('scale')];
  const rollers = all.filter(v => v.part.name.startsWith('rollers/drum') && v.rest.max.z - v.rest.min.z > .08 &&
    v.rest.max.x - v.rest.min.x > .03)
    .sort((a,b) => a.rest.min.x - b.rest.min.x);
  // A cylinder supports the case on its top generator. Consecutive
  // generators must be closer than the underside is wide. At the two
  // ends the case grows or shrinks at a fixed point on the bed.
  const pad = load.rest.max.x - load.rest.min.x;
  if (!warehouse) {
    const first = rollers[0]!, last = rollers.at(-1)!;
    const table = named('scale').find(v => same(v.rest.max.y, load.rest.min.y))!;
    if (rollers.length < 2 || !table || centre(first.rest).x > load.rest.min.x ||
        centre(last.rest).x + pad / 2 < table.rest.min.x) faults.add('roller span');
    rollers.forEach((v,i) => {
      if (!same(v.box.max.y,load.rest.min.y) || !spans(v.box, 'z', load.rest.min.z, load.rest.max.z) ||
          (i && centre(v.box).x - centre(rollers[i-1]!.box).x > pad / 2)) faults.add('roller pitch');
    });
  }
  const endpoints = [path, grip, ...forks.map(f => f.track!)];
  sweep(endpoints, (a,b) => {
    if (!stroke(path,a).scale && !stroke(path,b).scale) return;
    const both = [a,b].map(t => {
      const { box, scale } = volumeAt(load,t), point = centre(box), pick = volumeAt(head,t).box;
      const ti = stroke(path,t), under = box.min.y;
      const on = (other: Box3) => same(other.max.y, under) && below(other, point);
      const fork = forks.some(f => on(volumeAt(f,t).box));
      const bed = ledges.some(v => on(v.rest));
      const line = rollers.some(v => same(v.box.max.y, under) &&
        Math.abs(centre(v.box).x - point.x) <= pad * ti.scale / 2 + epsilon && spans(v.box, 'z', box.min.z, box.max.z));
      const lifted = same(scale,1) && same(pick.min.y,box.max.y) &&
        same(centre(pick).x,point.x) && same(centre(pick).z,point.z);
      return { lifted, fork, bed, line, point };
    });
    const supported = both.every(p => p.lifted) && together(path, grip, a, b);
    const chassis = both.every(p => p.fork) && together(path, forks[0]!.track!, a, b);
    const seated = both.every(p => p.bed) && same(both[0]!.point.x,both[1]!.point.x) &&
      same(both[0]!.point.z,both[1]!.point.z);
    const rolling = !warehouse && both.every(p => p.line || p.bed) && both.some(p => p.line);
    if (!supported && !chassis && !seated && !rolling) faults.add('unsupported load [' + a + ',' + b + ']');
    // Simultaneous contact is permitted only at rest during a handoff.
    if (supported && (chassis || seated || rolling) && !both[0]!.point.equals(both[1]!.point))
      faults.add('two moving supports [' + a + ',' + b + ']');
  });
  return [...faults];
}
