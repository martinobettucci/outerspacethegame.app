/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { expect, it } from 'vitest';
import { Box3, MeshBasicMaterial, Mesh, Vector3, type Object3D, type BufferGeometry, type Material } from 'three';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { machineMotion } from './architecture/motionPlan';
import type { Call } from './architecture/stockReadings';
import { BuildingDrive } from './architecture/buildingDrive';
import { partsOf } from './jointSkin';
import { cost, measure, transfers, writes } from './plantCost';
import { siteLamps } from './sky/siteLamps';
import { mechanismFor } from './worksite/site';
import { equipment } from './worksite/equipment';
import { dockMachine } from './worksite/mount';
import { GAME_DAY_SECONDS, GENERIC_MINE, worldSky } from '@atg/shared';
import { dayShare } from './sky/skyLook';

// Read the current draw buffers. Bounds cached for culling enclose the
// complete sweep and cannot distinguish an empty shelf from a full one.
function probe(model: Object3D) {
  const parts = partsOf(model), point = new Vector3();
  return (name: string) => {
    const box = new Box3();
    for (const p of parts) {
      if (p.name !== name) continue;
      const attr = p.geometry.getAttribute('position');
      for (let i = p.first; i < p.first + p.count; i++) box.expandByPoint(point.fromBufferAttribute(attr,i));
    }
    if (box.isEmpty()) throw new Error('part absent ' + name);
    return { centre: box.getCenter(new Vector3()), size: box.getSize(new Vector3()), box };
  };
}

for (const key of ['residential', 'warehouse', 'depot'] as const) {
  it(key + ' releases each cutaway exactly once across visits with extreme seeds', async () => {
    const create = await equipment[mechanismFor({ key, recipe: null })]();
    for (const seed of [0, 0xffffffff]) for (const level of [1, 2, 3]) {
      const actor = create(seed, undefined, level, seed ? 'poison' : 'cold');
      const berth = dockMachine(actor);
      const surfaces = new Set<BufferGeometry | Material>();
      berth.traverse(o => {
        if (o instanceof Mesh) {
          surfaces.add(o.geometry);
          for (const finish of [o.material].flat()) surfaces.add(finish);
        }
      });
      expect(surfaces.size).toBeGreaterThan(0);
      const disposed = new Map<object, number>();
      for (const s of surfaces) s.addEventListener('dispose', () => disposed.set(s, (disposed.get(s) ?? 0) + 1));
      actor.tick(0, 1, false);
      actor.tick(1, 1, false);
      const writesBefore = writes(berth);
      actor.dispose();
      actor.dispose();
      actor.tick(2, 1, false);
      expect(berth.children).toHaveLength(0);
      expect(writes(actor.group)).toBe(writesBefore);
      for (const s of surfaces) expect(disposed.get(s)).toBe(1);
    }
  });

  it.each([1, 2, 3])(key + ' shows the same job from both pads at level %i', async level => {
    const create = await equipment[mechanismFor({ key, recipe: null })]();
    const plot = buildStructure(key, level), actor = create(123, undefined, level);
    try {
      const front = actor.group.children[0]!, see = probe(plot), close = probe(front);
      const run = machineMotion(plot)!, lamps = siteLamps(plot);
      const bulbs = plot.getObjectByName('lamps') as Mesh;
      if (!(bulbs.material instanceof MeshBasicMaterial)) throw new Error('working lamps');
      const finish = bulbs.material, light = () => finish.color.r;
      const dry = key === 'depot', homes = key === 'residential';
      const load = dry ? 'gantry/sample' : 'bridgeCrane/case';
      const inside = dry ? 'cutBin/contents' : homes ? 'liftShaft/car' : 'liftTable/case';
      let revision = 0;
      const pose = (t: number, amount: number, call?: Call) => {
        const frame = {
          activity: 1, seconds: t, phase: 0, pressure: 1, engaged: 1,
          store: homes ? undefined : { revision: ++revision, elapsed: t, call, carrying: !!call,
            levels: { solid: amount, liquid: amount / 2, gas: amount / 4, items: amount } },
        };
        run(frame, 0, false);
        actor.tick(t, 1, false, undefined, frame);
        if (homes) {
          const outdoor = (see('cabin/car').box.min.y - .314) / .222;
          const indoor = (close(inside).box.min.y - .09) / (.19 * level);
          expect(indoor).toBeCloseTo(outdoor, 5);
          expect(close('liftShaft/resident').box.min.y).toBeCloseTo(close(inside).box.min.y + .008, 6);
        } else if (dry) {
          expect(close(inside).size.y).toBeCloseTo(.21 * amount, 6);
          expect(close('mixTank/contents').size.y).toBeCloseTo(.18 * amount / 2, 6);
          expect(close('pressureCell/contents').size.y).toBeCloseTo(.2 * amount / 4, 6);
        } else {
          const cells = partsOf(front).filter(p => p.name.endsWith('/bin0') || /\/bin\d+$/.test(p.name));
          const bins = [...new Set(cells.map(p => p.name))];
          expect(bins.length).toBeGreaterThan(6);
          expect(bins.filter(name => close(name).size.x > .02)).toHaveLength(Math.ceil(bins.length * amount));
          if (!call) expect(close(inside).size.length()).toBeLessThan(1e-6);
        }
      };
      lamps(0, 1);
      const noon = light();
      lamps(1, 1);
      expect(light()).toBeGreaterThan(noon * (homes ? 10 : 1.5));
      lamps(1, 0);
      expect(light()).toBe(0);
      pose(0, 0);
      if (homes) {
        const low = see('cabin/car'), high = see('balance/weight'), parked = see('shuttle/chassis');
        pose(6, 0);
        expect(see('cabin/car').centre.y - low.centre.y).toBeCloseTo(.222, 6);
        expect(see('balance/weight').centre.y - high.centre.y).toBeCloseTo(-.222, 6);
        expect(see('shuttle/chassis').centre.x - parked.centre.x).toBeCloseTo(.36, 6);
        expect(see('cabin/rope').box.min.y).toBeCloseTo(see('cabin/car').box.max.y, 6);
        pose(7, 0);
        expect(see('shuttle/chassis').centre.x - parked.centre.x).toBeCloseTo(.36, 6);
        pose(14, 0);
        expect(see('cabin/car').centre.y).toBeCloseTo(low.centre.y, 6);
        return;
      }
      expect(see(load).size.length()).toBeLessThan(1e-6);
      if (dry) {
        expect(see('liquidTank/level').size.y).toBeCloseTo(0, 6);
        const idle = see('gasTank/valve');
        for (const amount of [.003, .42, 1]) {
          pose(1, amount);
          expect(see('dryBin/level').size.y).toBeCloseTo(.115 * amount, 6);
          expect(see('liquidTank/level').size.y).toBeCloseTo(.129 * amount / 2, 6);
          expect(see('gasTank/level').size.y).toBeCloseTo(.241 * amount / 4, 6);
          expect(see(load).size.length()).toBeLessThan(1e-6);
        }
        for (const kind of ['liquid', 'gas'] as const) {
          const id = kind === 'gas' ? 'gasTank' : 'liquidTank';
          pose(3, .4, { kind, sign: 1 });
          const inlet = see(id + '/flow');
          expect(inlet.size.y).toBeGreaterThan(.005);
          expect(see((kind === 'gas' ? 'liquidTank' : 'gasTank') + '/flow').size.y).toBeCloseTo(0, 6);
          expect(see(load).size.length()).toBeLessThan(1e-6);
          if (kind === 'liquid') expect(see('gasTank/valve')).toEqual(idle);
          pose(3, .4, { kind, sign: -1 });
          expect(see(id + '/flow').centre.y).toBeGreaterThan(inlet.centre.y);
        }
      } else {
        const bins = ['shelves', 'upperRack', 'highRack'].slice(0, level)
          .flatMap(row => Array.from({ length: 5 }, (_, i) => row + '/bin' + i));
        for (const amount of [0, .003, .43, .85, 1]) {
          pose(1, amount);
          expect(bins.filter(name => see(name).size.x > .02)).toHaveLength(Math.ceil(bins.length * amount));
          expect(see(load).size.length()).toBeLessThan(1e-6);
        }
      }
      const kind = dry ? 'solid' : 'items';
      for (const at of [.47, 1.6, 2.75, 3.2, 4.99, 5.25, 6.3, 7.1, 8.6, 9.91]) {
        pose(at, .5, { kind, sign: 1 });
        const forward = see(load);
        const shown = close(inside);
        if (!dry && at > .5 && at < 7) expect(shown.size.y).toBeCloseTo(.062, 6);
        if (at < 7.11) expect(forward.size.y).toBeCloseTo(.056, 6);
        else expect(forward.size.length()).toBeLessThan(1e-6);
        if (!dry && at === 5.25) {
          expect(see('dock/leaf1').box.min.x).toBeGreaterThan(forward.box.max.x);
          expect(see('dock/leaf-1').box.max.x).toBeLessThan(forward.box.min.x);
        }
        pose(10 - at, .5, { kind, sign: -1 });
        expect(see(load).centre.distanceTo(forward.centre)).toBeLessThan(1e-6);
        expect(close(inside).centre.distanceTo(shown.centre)).toBeLessThan(1e-6);
      }
    } finally { disposeTree(plot); actor.dispose(); }
  });
}

it('keeps the photographed load while a stock reading changes and the voice expires', async () => {
  const model = buildStructure('warehouse', 3), motor = new BuildingDrive(0);
  const run = machineMotion(model)!, see = probe(model);
  const site = { key: 'warehouse' as const };
  const actor = (await equipment.itemStation())(19,undefined,3);
  const close = probe(actor.group);
  const show = (t: number, held: boolean) => {
    const frame = motor.sample(t,1,held,site);
    run(frame,0,held);
    actor.tick(t,1,held,undefined,frame);
  };
  try {
    show(0, false);
    const levels = { items: .08, solid: 0, gas: 0, liquid: 0 };
    motor.store!.read(levels, true, { kind: 'items', sign: 1 });
    for (let t = 0; t <= 4; t++) show(t, false);
    const goods = see('bridgeCrane/case'), stock = see('shelves/level').size.y;
    const aboard = close('liftTable/case');
    expect(aboard.size.y).toBeCloseTo(.062,6);
    expect(close('rackAisle/bin2').size.length()).toBeCloseTo(0,6);
    show(5, true);
    motor.store!.read({ ...levels, items: .16 }, true);
    show(6, true);
    expect(see('shelves/level').size.y).toBeCloseTo(stock * 2, 6);
    expect(close('rackAisle/bin2').size.y).toBeCloseTo(.062,6);
    const count = writes(model) + writes(actor.group);
    for (let t = 7; t < 18; t++) show(t, true);
    expect(motor.activity).toBe(0);
    expect(writes(model) + writes(actor.group)).toBe(count);
    expect(see('bridgeCrane/case')).toEqual(goods);
    expect(close('liftTable/case')).toEqual(aboard);
    const bulbs = actor.group.getObjectByName('lamps') as Mesh;
    expect((bulbs.material as MeshBasicMaterial).color.r).toBe(0);
    show(18, false);
    expect(see('bridgeCrane/case').size.length()).toBeLessThan(1e-6);
    expect(close('liftTable/case').size.length()).toBeLessThan(1e-6);
  } finally { disposeTree(model); actor.dispose(); }
});

it.each([1, 3600])('lights the same windows at local dusk on both pads even during Reduce at ×%i', async scale => {
  const create = await equipment.homeStation();
  const plot = buildStructure('residential', 3), front = create(123, undefined, 3);
  const lamps = siteLamps(plot), run = machineMotion(plot)!;
  const source = { id: 'dusk', seed: 'dusk', climate: 'temperate', artificial: false } as const;
  const start = worldSky(source, 0, scale);
  const motor = new BuildingDrive(.71);
  const light = (g: Object3D) => (g.getObjectByName('lamps') as Mesh).material as MeshBasicMaterial;
  const read = (hour: number, at: number, demand: number) => {
    const sky = worldSky(source, (hour - start.hour) * GAME_DAY_SECONDS * 1000 / (24 * scale), scale);
    const frame = motor.sample(at, demand, true);
    run(frame, 0, true);
    lamps(1 - dayShare(sky.sun.height), frame.activity);
    front.tick(at, demand, true, sky, frame);
    expect(light(front.group).color.r).toBeCloseTo(light(plot).color.r, 6);
    return light(plot).color.r;
  };
  try {
    expect(read(12, 0, .8)).toBe(0);
    const noon = read(12, 1, .8);
    const before = writes(plot) + writes(front.group);
    const evening = read(start.daylight.sunsetMinute / 60, 2, .8);
    const night = read(23, 3, .8);
    expect(evening).toBeGreaterThan(noon);
    expect(night).toBeGreaterThan(evening);
    read(23, 3, 0);
    expect(read(23, 4, 0)).toBe(0);
    expect(writes(plot) + writes(front.group)).toBe(before);
  } finally { disposeTree(plot); front.dispose(); }
});

it('keeps linked bulbs on the same circuit and every independent machine on its own', () => {
  const block = buildStructure('residential', 3);
  const depot = buildStructure('depot', 2);
  const separator = buildStructure('mine', 3, 'temperate', 'active', GENERIC_MINE.recipe);
  try {
    block.add(depot);
    depot.add(separator);
    const pivot = separator.getObjectByName('pivot')!;
    const reading = (g: Object3D) => ((g.getObjectByName('lamps') as Mesh).material as MeshBasicMaterial).color.r;
    const lightHome = siteLamps(block), lightStore = siteLamps(depot), lightMine = siteLamps(separator);
    lightMine(1, 1);
    lightStore(1, .5);
    lightHome(1, 0);
    expect(reading(block)).toBe(0);
    expect(reading(depot)).toBeGreaterThan(0);
    expect(reading(pivot)).toBeGreaterThan(reading(depot));
    lightStore(1, 0);
    expect(reading(depot)).toBe(0);
    expect(reading(pivot)).toBeGreaterThan(0);
    lightMine(1, 0);
    expect(reading(pivot)).toBe(0);
    lightHome(1, .7);
    expect(reading(block)).toBeGreaterThan(0);
    expect(reading(depot)).toBe(0);
    expect(reading(pivot)).toBe(0);
  } finally { disposeTree(block); }
});

it('runs only the selected pipe, including the screen and upper pumps, in either direction', async () => {
  const actor = (await equipment.supplySilo())(37,undefined,3);
  const section = actor.group.children[0]!, see = probe(section);
  const parts = partsOf(section);
  const points = (id: string) => parts.filter(p => p.name === id).flatMap(p =>
    Array.from(p.geometry.getAttribute('position').array.subarray(3*p.first,3*(p.first+p.count))));
  const circuits = {
    solid: ['feedScrew/auger','screenDeck/grille'],
    liquid: ['agitator/paddles','pumpGallery/impeller','circulator/impeller'],
    gas: ['compressorRod/ram','gasCooler/fan'],
  };
  let revision = 0;
  const read = (elapsed: number, call?: Call) => {
    actor.tick(elapsed,1,false,undefined,{ phase: .37, seconds: elapsed, activity: 1, pressure: 1, engaged: 1,
      store: { revision: ++revision, elapsed, call, carrying: !!call, levels: { solid: .4, gas: .15, liquid: .08, items: 0 } } });
    return new Map(Object.values(circuits).flat().map(id => [id,points(id)]));
  };
  try {
    const still = read(0);
    expect(see('valveBank/worker').size.length()).toBeCloseTo(0,6);
    for (const kind of ['solid','liquid','gas'] as const) {
      const active = read(2.125,{ kind,sign:1 });
      expect(see('valveBank/worker').size.y).toBeCloseTo(.116,6);
      for (const [pipe,ids] of Object.entries(circuits)) {
        const moving = pipe === kind;
        for (const id of ids) {
          expect(active.get(id)!.some((x,i) => x !== still.get(id)![i]),kind+' / '+id).toBe(moving);
        }
        expect(see('valveBank/'+pipe+'Flow').size.y).toBeCloseTo(moving ? .017 : 0,6);
      }
      const mark = 'valveBank/'+kind+'Flow', inlet = see(mark).centre.y;
      read(6.875,{ kind,sign:1 });
      expect(see(mark).centre.y).toBeGreaterThan(inlet);
      expect(read(7.875,{ kind,sign:-1 })).toEqual(active);
      expect(see(mark).centre.y).toBeCloseTo(inlet,6);
    }
    expect(read(9)).toEqual(still);
  } finally { actor.dispose(); }
});

it.each([1,2,3])('hands a real case from the sorter to the receiving bay at warehouse L%i', async level => {
  const actor = (await equipment.itemStation())(0,undefined,level);
  const section = actor.group.children[0]!, see = probe(section);
  let revision = 0;
  const pose = (t: number, carrying = true, sign: -1 | 1 = 1) => {
    actor.tick(t,1,false,undefined,{ phase: .47,seconds:t,pressure:1,engaged:1,activity:1,
      store:{ elapsed:t, revision:++revision, carrying, call:carrying ? { kind:'items', sign } : undefined,
        levels:{ items:.5, solid:0,liquid:0,gas:0 } } });
    return see('liftTable/case');
  };
  try {
    expect(pose(1,false).size.length()).toBeCloseTo(0,6);
    expect(see('dispatch/worker').size.length()).toBeCloseTo(0,6);
    const press = pose(1.7);
    expect(see('dispatch/worker').size.y).toBeCloseTo(.116,6);
    expect(press.centre.x).toBeCloseTo(-.245,6);
    if (level > 1) expect(see('bandPress/platen').box.min.y).toBeCloseTo(press.box.max.y,6);
    for (const t of [3.18,4,5.08,5.81]) {
      const goods = pose(t), bed = see('liftTable/platform');
      expect(goods.box.min.y).toBeCloseTo(bed.box.max.y,6);
      expect(goods.centre.x).toBeCloseTo(bed.centre.x,6);
      expect(goods.centre.z).toBeCloseTo(bed.centre.z,6);
    }
    const across = pose(6.45);
    expect(across.box.min.y).toBeCloseTo(.19+.152*level,6);
    if (level === 3) expect(see('coldShutter/door').box.min.y).toBeGreaterThan(across.box.max.y);
    const delivered = pose(7.1);
    expect(delivered.centre.z).toBeCloseTo(-.18,6);
    expect(delivered.centre.x).toBeCloseTo(.345,6);
    expect(delivered.box.min.y).toBeCloseTo(see('transferBed').box.max.y,6);
    expect(pose(8.5).size.length()).toBeCloseTo(0,6);
    if (level === 3) expect(see('coldShutter/door').box.min.y).toBeCloseTo(.646,6);
    expect(pose(2.9,true,-1).centre.distanceTo(delivered.centre)).toBeLessThan(1e-6);
  } finally { actor.dispose(); }
});

// Inspect the actual mounted assembly, lamps, people, full racks and
// casings included. A separate bench exercises the forty outdoor plots.
for (const key of ['residential','depot','warehouse'] as const) {
  it.each([1,2,3])(key+' stays within the inspection budget at L%i', async level => {
    const actor = (await equipment[mechanismFor({ key,recipe:null })]())(37,undefined,level);
    const berth = dockMachine(actor);
    try {
      const exercise = (kind?: Call['kind']) => {
        const step = (t: number, hold = false) => actor.tick(t,1,hold,undefined,{
          phase:.17, seconds:t, pressure:1, engaged:1, activity:1,
          store: kind && { elapsed:t%10, carrying:true, revision:1, call:{ kind,sign:1 },
            levels:{ solid:.55,liquid:.23,gas:.14,items:.99 } },
        });
        step(0);
        const { colour, shadow, faces, depth } = cost(berth);
        expect(colour).toBeLessThanOrEqual(10);
        expect(faces).toBeLessThanOrEqual(20_000);
        expect(colour).toBeGreaterThan(1);
        expect(faces).toBeGreaterThan(0);
        const {p50,p95,meanBytes,peakBytes,peakRanges} = measure(step,0,berth);
        console.log('section',key,level,kind ?? 'lift',{colour,shadow,faces,depth,p50,p95,meanBytes,peakBytes,peakRanges});
        expect(peakBytes).toBeGreaterThan(0);
        expect(transfers(berth,() => step(23,true))).toEqual({bytes:0,ranges:0});
      };
      if (key === 'depot') for (const kind of ['solid','liquid','gas'] as const) exercise(kind);
      else exercise(key === 'warehouse' ? 'items' : undefined);
    } finally { actor.dispose(); }
  });
}
