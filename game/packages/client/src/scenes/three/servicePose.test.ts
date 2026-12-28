/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { describe, expect, it } from 'vitest';
import { Box3, Mesh, Raycaster, Vector2, Vector3, type Object3D } from 'three';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { buildStructure } from './colonyModels';
import { disposeTree } from './atelier';
import { partsOf } from './jointSkin';
import { serviceParts, serviceTools } from '../../i18n/serviceTools';
import { serviceAngles, serviceScene, serviceVisits } from '../../../studies/yard/serviceTargets';
import { yardModels } from '../../../studies/yard/specimen';
import { WorkLens } from './worksite/workLens';
import { machinePartAt } from './worksite/waterPick';
import { dockMachine, machineTop, equipmentBounds, deckY, houseX, rigX, yardWidth } from './worksite/mount';
import { mechanismFor } from './worksite/site';
import { equipment } from './worksite/equipment';
import { productionClearance, productionVolumes, volumeAt, type Volume } from './productionCheck';
import type { Call } from './architecture/stockReadings';
import { contacts } from './serviceContacts';
import { accessible } from './pickFaces';

// Certify the envelopes against what the renderer actually receives,
// including both the packed and the cutaway vertices. A hidden bay has
// all its corners at a single point on the rack.
function escaped(bodies: Volume[], time: number) {
  const box = new Box3();
  for (const body of bodies) {
    const { geometry, first, count, name } = body.part;
    box.setFromArray(geometry.getAttribute('position').array.subarray(3 * first, 3 * (first + count)));
    if (name.includes('/bin') && box.min.equals(box.max)) continue;
    const { min, max } = volumeAt(body, time).box;
    for (const axis of ['x','y','z'] as const) {
      if (!(box.min[axis] >= min[axis] - 1e-6 && box.max[axis] <= max[axis] + 1e-6))
        return [name, first, time, axis, min[axis], max[axis], box.min[axis], box.max[axis]];
    }
  }
}

function signature(model: Object3D) {
  let bits = 1;
  model.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const points = o.geometry.getAttribute('position').array;
    for (const n of points) bits = Math.imul(bits ^ Math.round(n * 1e6), 16777619);
  });
  return bits;
}

for (const key of ['residential', 'depot', 'warehouse'] as const) {
  describe(key + ' in both views', () => {
    it('has a different actual shape and every fitted part at each level', async () => {
      const create = await equipment[mechanismFor({ key, recipe: null })]();
      const shapes: number[] = [];
      for (const level of [1, 2, 3]) {
        const plot = buildStructure(key, level);
        const actor = create(123, undefined, level);
        const berth = dockMachine(actor);
        try {
          const front = actor.group.children[0]!;
          const bounds = equipmentBounds(berth);
          expect(bounds.min.y).toBeCloseTo(deckY);
          expect(Math.max(rigX - bounds.min.x, bounds.max.x - rigX, -bounds.min.z, bounds.max.z))
            .toBeLessThanOrEqual(yardWidth * .470001);
          for (const model of [plot, front]) {
            expect(machineMotion(model)).toBeDefined();
            shapes.push(signature(model));
            const names = new Set(partsOf(model).map(p => p.name.split('/')[0]));
            if (model === plot && key === 'residential') expect(names).toContain('atrium');
            if (model === plot && key === 'depot') {
              expect(names).toContain('scaleHouse');
              expect(names.has('lookout')).toBe(level > 1);
            }
            if (model === plot && key === 'warehouse') {
              expect(names).toContain('powerBank');
              expect(names).toContain('hall');
            }
            if (model === front) for (const part of serviceParts(key, level)!) {
              expect(names, model.name).toContain(part);
              for (const words of [serviceTools.en, serviceTools.fr]) expect(words[part][1].length).toBeGreaterThan(18);
            }
            expect([...machineSweeps(model)!.keys()].length).toBeGreaterThan(5);
          }
        } finally { actor.dispose(); disposeTree(plot); }
      }
      expect(new Set(shapes).size).toBe(6);
    });

    it('can name the fitted parts on the posed faces, including on a phone', async () => {
      const create = await equipment[mechanismFor({ key, recipe: null })]();
      for (const level of [1, 2, 3]) {
        const actor = create(123, undefined, level), berth = dockMachine(actor);
        try {
          const wanted = serviceParts(key, level)!;
          const frame = { phase: .26, seconds: 4.65, pressure: 1, engaged: 1, activity: 1,
            store: key === 'residential' ? undefined : {
              revision: 1, levels: { solid: .32, liquid: .24, gas: .11, items: .68 },
              call: { kind: key === 'depot' ? 'solid' as const : 'items' as const, sign: 1 as const },
              carrying: true, elapsed: 4.65,
            } };
          actor.tick(0, 1, false, undefined, frame);
          berth.updateMatrixWorld(true);
          const tags = new Map(partsOf(berth).filter(p => p.name !== 'foundation')
            .map(p => [p.name, p.name.split('/')[0]!]));
          expect([...new Set(tags.values())].sort()).toEqual([...wanted].sort());
          for (const working of [true,false]) {
            if (!working) {
              actor.tick(0,0,false,undefined,{ phase:0,seconds:0,pressure:0,engaged:0,activity:0 });
              berth.updateMatrixWorld(true);
            }
            for (const [w,h] of [[756,152], [336,182]] as const)
              expect(accessible(berth,tags,wanted.length,w,h),[key,level,w,working].join('/'))
                .toEqual([...wanted].sort());
          }
        } finally { actor.dispose(); }
      }
    }, 20_000);

    it.each([1, 2, 3])('encloses the live draw buffers between stops at L%i', async level => {
      const create = await equipment[mechanismFor({ key, recipe: null })]();
      const plot = buildStructure(key, level), actor = create(123, undefined, level);
      const berth = dockMachine(actor);
      try {
        const run = machineMotion(plot)!, front = actor.group.children[0]!;
        const bodies = [plot, front].map(m => productionVolumes(m).filter(v => v.part.mobile));
        const end = key === 'residential' ? 14 : 10;
        const knots = new Set([0, end, ...bodies.flat().flatMap(b => b.track?.keys.map(k => k[0]) ?? [])]);
        const times = [...knots].sort((a,b) => a - b);
        const samples = times.flatMap((t,i) => i ? [(times[i-1]! + t) / 2, t] : [t]);
        const kinds: (Call['kind'] | undefined)[] = key === 'depot' ? ['solid', 'liquid', 'gas'] :
          key === 'warehouse' ? ['items'] : [undefined];
        let revision = 0;
        for (const kind of kinds) for (const sign of [1,-1] as const) for (const t of samples) {
          const value = t / end;
          const frame = {
            phase: 0, seconds: t, activity: 1, pressure: 1, engaged: 1,
            store: kind && { revision: ++revision, elapsed: t, call: { kind, sign }, carrying: true,
              levels: { solid: value, liquid: 1 - value, gas: value, items: value } },
          };
          run(frame, 0, false);
          actor.tick(t, 1, false, undefined, frame);
          const time = kind === 'gas' || kind === 'liquid' ? 0 : kind && sign < 0 ? end - t : t;
          expect(escaped(bodies[0]!, time)).toBeUndefined();
          expect(escaped(bodies[1]!, key === 'depot' ? (sign < 0 ? end - t : t) : time)).toBeUndefined();
        }
        const bounds = equipmentBounds(berth);
        expect(bounds.min.y).toBeCloseTo(deckY, 6);
        expect(Math.max(rigX - bounds.min.x, bounds.max.x - rigX, -bounds.min.z, bounds.max.z))
          .toBeLessThanOrEqual(yardWidth * .470001);
      } finally { disposeTree(plot); actor.dispose(); }
    });

    it.each([1, 2, 3])('keeps the complete sweep clear at L%i', async level => {
      const create = await equipment[mechanismFor({ key, recipe: null })]();
      const actor = create(0, undefined, level);
      try {
        for (const climate of ['temperate', 'hot', 'cold', 'poison']) {
          const plot = buildStructure(key, level, climate);
          try {
            expect(productionClearance(plot), climate).toEqual([]);
            expect(contacts(plot), climate).toEqual([]);
          }
          finally { disposeTree(plot); }
        }
        const envelope = productionVolumes(actor.group.children[0]!);
        expect(Math.max(...envelope.map(s => s.box.max.y))).toBeLessThanOrEqual(.920001);
        expect(productionClearance(actor.group.children[0]!)).toEqual([]);
        expect(contacts(actor.group.children[0]!)).toEqual([]);
      } finally { actor.dispose(); }
    });
  });
}

describe('the checks reject faults on the actual solids and paths', () => {
  it('detects an open lift cable and a blade passing through an annular guard', async () => {
    const actor = (await equipment.homeStation())(7,undefined,3);
    const section = actor.group.children[0]!;
    try {
      const cable = partsOf(section).find(p => p.name === 'liftShaft/fall1')!.rest!;
      const saved = cable.slice();
      for (let i=1;i<cable.length;i+=3) cable[i] = cable[i]! + .003;
      expect(contacts(section).join(' ')).toContain('loose cabin fall');
      cable.set(saved);
      expect(contacts(section)).toEqual([]);
      const blade = partsOf(section).find(p => p.name === 'airPlant/wheel' && p.rest!.some((x,i) =>
        i%3 === 0 && x > .218))!.rest!;
      const fresh = blade.slice();
      for (let i=0;i<blade.length;i+=3) blade[i] = .172 + (blade[i]! - .172) * 1.25;
      expect(productionClearance(section).join(' ')).toMatch(/airPlant\/wheel@.* \/ airPlant@/);
      blade.set(fresh);
      expect(productionClearance(section)).toEqual([]);
    } finally { actor.dispose(); }
  });

  it('rejects a short screw shaft and a gas piston that hits the head at full stroke', async () => {
    const actor = (await equipment.supplySilo())(0,undefined,3);
    const section = actor.group.children[0]!;
    try {
      const axle = productionVolumes(section).find(v => v.part.name === 'feedScrew/auger' &&
        v.rest.max.y-v.rest.min.y > .3)!.part.rest!;
      const saved = axle.slice();
      for (let i=1;i<axle.length;i+=3) if (axle[i]! > .5) axle[i] = axle[i]!-.003;
      expect(contacts(section)).toContain('loose shaft feedScrew/auger');
      axle.set(saved);
      expect(contacts(section)).toEqual([]);
      const ram = machineSweeps(section)!.get('compressorRod/ram')!;
      if (ram.kind !== 'travel') throw new Error('gas stroke');
      const limit = ram.high[1];
      ram.high[1] += .026;
      expect(productionClearance(section).join(' ')).toMatch(/compressorRod\/ram@.* \/ pressureCell@/);
      ram.high[1] = limit;
      expect(productionClearance(section)).toEqual([]);
    } finally { actor.dispose(); }
  });

  it('rejects a lift slipping away from its case and a late cold shutter between clear stops', async () => {
    const actor = (await equipment.itemStation())(0,undefined,3);
    const section = actor.group.children[0]!;
    try {
      const paths = machineSweeps(section)!;
      const lift = paths.get('liftTable/platform')!.track!;
      const high = lift.keys.find(k => k[0] === 4.55)!;
      const y = high[2];
      high[2] -= .004;
      expect(contacts(section).join(' ')).toContain('unsupported case');
      high[2] = y;
      expect(contacts(section)).toEqual([]);
      const door = paths.get('coldShutter/door')!.track!;
      const start = door.keys[1]!, end = door.keys[2]!;
      const a = start[0], b = end[0];
      start[0] = 6.46;
      end[0] = 6.92;
      expect(productionClearance(section).join(' ')).toMatch(/coldShutter\/door@.* \/ liftTable\/case@/);
      start[0] = a;
      end[0] = b;
      expect(productionClearance(section)).toEqual([]);
    } finally { actor.dispose(); }
  });

  it('rejects a broken mast chain and a shortened packing stem', async () => {
    const actor = (await equipment.itemStation())(0,undefined,3);
    const section = actor.group.children[0]!;
    try {
      for (const [part,error] of [['stacker/chain1','loose chain'],['bandPress/stem','loose press']] as const) {
        const points = partsOf(section).find(p => p.name === part)!.rest!;
        const saved = points.slice();
        for (let i=1;i<points.length;i+=3) points[i] = points[i]!+.005;
        expect(contacts(section).join(' ')).toContain(error);
        points.set(saved);
        expect(contacts(section)).toEqual([]);
      }
    } finally { actor.dispose(); }
  });

  it('rejects a real vertex that leaves a correct theoretical sweep', () => {
    const model = buildStructure('warehouse', 3);
    try {
      const bodies = productionVolumes(model).filter(v => v.part.name === 'fork/tines');
      expect(escaped(bodies, 0)).toBeUndefined();
      const { geometry, first } = bodies[0]!.part;
      geometry.getAttribute('position').setY(first, .14);
      expect(escaped(bodies, 0)?.[0]).toBe('fork/tines');
    } finally { disposeTree(model); }
  });

  it('rejects a gap in the rope over the lift sheave and a fan off its bearing', () => {
    const model = buildStructure('residential', 3);
    try {
      const rope = partsOf(model).filter(p => p.name === 'balance/wrap');
      expect(rope.length).toBeGreaterThan(2);
      const link = rope[Math.floor(rope.length / 2)]!;
      const position = link.geometry.getAttribute('position');
      for (let i = link.first; i < link.first + link.count; i++) position.setZ(i, position.getZ(i) + .008);
      expect(contacts(model)).toContain('broken lift rope');
      const hub = partsOf(model).find(p => p.name === 'airing/rotor')!.rest!;
      for (let i = 1; i < hub.length; i += 3) hub[i] = hub[i]! + .003;
      expect(contacts(model)).toContain('unsupported fan airing');
    } finally { disposeTree(model); }
  });

  it('catches a rotating blade through the fixed guard, and a shuttle running off its lane', () => {
    const model = buildStructure('residential', 3);
    const sweeps = machineSweeps(model)!;
    try {
      const axle = sweeps.get('airing/rotor')!;
      if (axle.kind !== 'turn') throw new Error('fan pivot');
      const [x, , z] = axle.pivot;
      const blade = partsOf(model).find(p => p.name === 'airing/rotor' && p.rest!.some((v,i) =>
        i % 3 === 0 && v - x > .05))!.rest!;
      const uncut = blade.slice();
      for (let i = 0; i < blade.length; i += 3) {
        blade[i] = x + 1.25 * (blade[i]! - x);
        blade[i+2] = z + 1.25 * (blade[i+2]! - z);
      }
      expect(productionClearance(model).join('\n')).toMatch(/airing\/rotor@.* \/ airing@/);
      blade.set(uncut);
      expect(productionClearance(model)).toEqual([]);
      const path = sweeps.get('shuttle/chassis')!.track!;
      const end = path.keys[2]!, old = end[1];
      try {
        end[1] = .7;
        expect(contacts(model).join('\n')).toContain('wheel leaves road shuttle/axle');
        expect(productionClearance(model).join('\n')).toContain('rim shuttle/chassis');
      } finally { end[1] = old; }
      expect(contacts(model)).toEqual([]);
    } finally { disposeTree(model); }
  });

  it('detects a hoist with a short rope and a tray that loses support', () => {
    const model = buildStructure('depot', 2);
    try {
      const rope = partsOf(model).find(p => p.name === 'gantry/ropes')!.rest!;
      const original = rope.slice();
      for (let k = 1; k < rope.length; k += 3) rope[k] = rope[k]! + .003;
      expect(contacts(model).join('\n')).toContain('loose line');
      rope.set(original);
      const key = machineSweeps(model)!.get('gantry/sample')!.track!.keys[3]!;
      key[2] += .017;
      expect(contacts(model).join('\n')).toContain('unsupported load');
      key[2] -= .017;
      expect(contacts(model)).toEqual([]);
    } finally { disposeTree(model); }
  });

  it('catches a dock opening after the case passes, even with both end poses clear', () => {
    const model = buildStructure('warehouse', 3);
    try {
      const path = machineSweeps(model)!.get('dock/leaf-1')!.track!;
      path.keys[1]![0] = 5.9;
      path.keys[2]![0] = 6.4;
      expect(productionClearance(model).join('\n')).toMatch(/bridgeCrane\/case@.* \/ dock\/leaf-1@/);
      path.keys[1]![0] = 2.5;
      path.keys[2]![0] = 3.9;
      expect(productionClearance(model)).toEqual([]);
    } finally { disposeTree(model); }
  });
});

it('keeps the entire working sweep in the recorded frame with the plot out of the sight line', async () => {
  const corner = new Vector3();
  for (const {key,level} of serviceVisits) {
    const make = await equipment[mechanismFor({ key,recipe:null })]();
    const plot = buildStructure(key,level), actor = make(37,undefined,level);
    const berth = dockMachine(actor), root = actor.group.children[0]!;
    try {
      plot.position.set(houseX,.061,0);
      const lens = new WorkLens(.92,machineTop(berth));
      const bodies = productionVolumes(root);
      const rightEdge = new Box3().setFromObject(plot,true).max.x;
      lens.select('machine');
      lens.resize(336,182);
      for (const {view,moves} of [{view:'inside',moves:[]} as const,...serviceAngles]) {
        for (const [key,count] of moves) for (let n=0;n<count;n++) lens.key(key);
        const camera = lens.rig.camera, id = key+' '+level+' '+view;
        // Every orthographic ray towards the eye goes away from the
        // plot, including when inspecting the side and the rear.
        expect(camera.position.x,id).toBeGreaterThan(rigX);
        let edge = 0, left = Infinity;
        for (const {box:{min,max}} of bodies) {
          for (const x of [min.x,max.x]) for (const y of [min.y,max.y]) for (const z of [min.z,max.z]) {
            corner.set(x,y,z).applyMatrix4(root.matrixWorld);
            left = Math.min(left,corner.x);
            corner.project(camera);
            edge = Math.max(edge,Math.abs(corner.x),Math.abs(corner.y));
          }
        }
        expect(left,id).toBeGreaterThan(rightEdge);
        expect(edge,id).toBeLessThan(1);
      }
    } finally { disposeTree(plot); actor.dispose(); }
  }
});

it('opens the nine comparison scenes from the existing development catalogue', () => {
  const links = new Set<string>();
  for (const visit of serviceVisits) {
    const name = visit.key+'-'+visit.level;
    links.add(name);
    expect(serviceScene(name)).toEqual(visit);
    expect(yardModels(visit.level,'temperate').filter(item => item.key === visit.key)).toHaveLength(1);
    expect(serviceParts(visit.key,visit.level)).toContain(visit.list);
  }
  expect(links.size).toBe(9);
  for (const missing of [null,'','mine-2','depot-4','warehouse-0','residential-01'])
    expect(serviceScene(missing)).toBeUndefined();
});

it('keeps the first fingertip in the filmed views clear across the full stroke', async () => {
  for (const { key, level, finger: [x,y,wanted] } of serviceVisits) {
    const create = await equipment[mechanismFor({ key, recipe: null })]();
    const actor = create(123, undefined, level), berth = dockMachine(actor);
    try {
      const ray = new Raycaster(), lens = new WorkLens(.92, machineTop(berth));
      lens.select('machine');
      for (let i = -2; i <= 24; i++) {
        const t = (key === 'residential' ? 14 : 10) * Math.max(0,i) / 24;
        const running = Number(i >= 0);
        actor.tick(t, running, false, undefined, {
          phase: 0, seconds: t, pressure: running, engaged: running, activity: running,
          store: key === 'residential' ? undefined : {
            revision: i+2, elapsed: t, levels: i === -2 ? { solid:0,liquid:0,gas:0,items:0 } :
              { solid: .18, liquid: .08, gas: .06, items: .725 },
            carrying: !!running, call: running ? { kind: key === 'warehouse' ? 'items' : 'solid', sign: 1 } : undefined,
          },
        });
        berth.updateMatrixWorld(true);
        for (const [w,h] of [[1218,644], [1104,516], [866,204], [756,152]] as const) {
          lens.resize(w,h);
          for (const u of [-.018, 0, .018]) for (const v of [-.018, 0, .018]) {
            ray.setFromCamera(new Vector2(2*(x+u)*h/w, -2*(y+v)), lens.rig.camera);
            expect(machinePartAt(berth, ray), [key,level,w,h,t,u,v].join('/')).toBe(wanted);
          }
        }
      }
    } finally { actor.dispose(); }
  }
}, 30_000);
