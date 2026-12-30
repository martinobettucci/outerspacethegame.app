/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { WORKS_SHARES } from '@atg/shared';
import { Box3, Vector3, type Object3D } from 'three';
import { expect, it } from 'vitest';
import { BuildingDrive, BuildingDrives } from './architecture/buildingDrive';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { yardAt, yardKeys, yardOrders } from './architecture/yardOrders';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { partsOf } from './jointSkin';
import { siteActivity } from './siteActivity';
import { siteLamps } from './sky/siteLamps';
import { swept } from './waterCheck';
import { PLOT, SLAB } from './works/sorting';
import { deckY, dockMachine, equipmentBounds, houseX, rigX, yardWidth } from './worksite/mount';
import { equipped, progressOf, readWorksite, siteSignature } from './worksite/site';
import { instant, loaded, ticket, yardCases, yardPlant, yardWorld } from './yardCases';
import { plotOf, sectionOf } from './yardModels';

it.each(yardCases)('fits the whole stroke of $key $recipe L$level on two separate pads', async ({key,recipe,level}) => {
  const b = yardPlant(key,level,recipe), rear = plotOf(b), actor = await sectionOf(b);
  const front = actor.group.children[0]!, berth = dockMachine(actor);
  try {
    rear.position.set(houseX,.061,0);
    rear.updateMatrixWorld(true);
    berth.updateMatrixWorld(true);
    const mounted = equipmentBounds(berth);
    expect(mounted.min.y).toBeCloseTo(deckY,6);
    const limits = [];
    for (const [model,x,y,scale] of [[front,rigX,deckY,yardWidth],[rear,houseX,.061,1]] as const) {
      const motion = machineSweeps(model)!, bounds = new Box3();
      for (const part of partsOf(model)) {
        const { box } = swept(part,motion.get(part.name))[0]!;
        box.applyMatrix4(model.matrixWorld);
        bounds.union(box);
        if (part.mobile) expect(box.min.y,part.name).toBeGreaterThanOrEqual(y+SLAB*scale-.000001);
      }
      expect(Math.max(x-bounds.min.x,bounds.max.x-x,-bounds.min.z,bounds.max.z)).toBeLessThanOrEqual(PLOT*scale+.000001);
      limits.push(bounds);
    }
    const [opened,building] = limits;
    expect(opened!.min.x-building!.max.x).toBeGreaterThan(.15);
    expect(opened!.expandByScalar(.000001).containsBox(mounted)).toBe(true);
    expect(new Vector3(0,1,0).transformDirection(front.matrixWorld).y).toBeCloseTo(1,10);
  } finally { disposeTree(rear); actor.dispose(); }
});

it.each(yardCases)('locks both tools of $key $recipe L$level for works and keeps a separate construction site', ({key,level,recipe}) => {
  const b = yardPlant(key,level,recipe), world = yardWorld(b);
  const date = (delta: number) => new Date(instant + delta).toISOString();
  const durations = [0,WORKS_SHARES.structure,WORKS_SHARES.semi,1];
  const signature = siteSignature(readWorksite(world,b,1));
  for (const status of ['constructing','demolishing'] as const) {
    for (const goal of status === 'constructing' && level < 3 ? [null,level+1] : [null]) {
      const changed = { ...b, status, upgradeTo: goal, startedAt: date(0), completesAt: date(100_000) };
      const site = readWorksite(world,changed,1);
      expect(site.load).toBe(0);
      expect(siteActivity(changed,world)).toEqual({ use: 'works', load: 1 });
      for (const [i,stage] of (['grounds','structure','semi'] as const).entries()) {
        const model = buildStructure(key,level,'temperate',status,recipe,{stage,goal,live:true});
        try {
          expect(model.userData.stage).toBe(stage);
          expect(machineMotion(model)).toBeUndefined();
          expect(partsOf(model).some(p => /\/(part|article)$/.test(p.name))).toBe(false);
        } finally { disposeTree(model); }
        for (const u of [durations[i]!,durations[i+1]!-.00001]) {
          const now = instant + Math.round(100_000*(status === 'constructing' ? u : 1-u));
          expect(progressOf(site,now)).toMatchObject({stage,goal});
          expect(equipped(site,now)).toBe(goal !== null || stage === 'semi');
        }
      }
      if (goal) {
        expect(siteSignature(site)).toBe(signature);
        expect(siteSignature(readWorksite(world,{...b,level:goal},1))).not.toBe(signature);
      }
    }
  }
});

const bench = /^(callerBench|fittingBench|armourTest)\//;
function pose(root: Object3D, small: boolean) {
  return partsOf(root).filter(p => p.mobile && !p.name.endsWith('/light') &&
    !p.name.endsWith('/worker') && bench.test(p.name) === small).map(p =>
    p.geometry.getAttribute('position').array.slice(3*p.first,3*(p.first+p.count)));
}
function lit(root: Object3D, small: boolean) {
  return partsOf(root.getObjectByName('lamps')!).filter(p => !['foundation','climate','yardDesk','yardDeck'].includes(p.name)
    && bench.test(p.name) === small).some(p => p.geometry.getAttribute('color').array
      .subarray(3*p.first,3*(p.first+p.count)).some(n => n > 0));
}

it.each(yardKeys)('cuts motion and lamps on %s at the checkpoint even with a still camera', async key => {
  const b = yardPlant(key), orders = loaded(b);
  orders[0]!.stop = { at: new Date(instant+500).toISOString(), goods: ['steel_h'] };
  const world = yardWorld(b,orders), initial = yardOrders(b,world);
  const plot = plotOf(b,world), actor = await sectionOf(b,world);
  const views = [plot,actor.group.children[0]!];
  try {
    for (const model of views) {
      const run = machineMotion(model)!, lights = siteLamps(model), motor = new BuildingDrive(.21);
      const step = (ms: number, hold = false, attended = true) => {
        const reading = attended ? yardAt(initial,instant+ms) : yardOrders({ ...b, workforce: 0 },world);
        const frame = motor.sample(ms/1000,reading.load,hold,b,undefined,reading);
        run(frame,0,hold);
        lights(1,frame.activity);
      };
      expect(lit(model,false)).toBe(false);
      step(0);
      const first = pose(model,false);
      step(499);
      const active = pose(model,false);
      expect(active).not.toEqual(first);
      expect(lit(model,false)).toBe(true);
      step(500,true);
      expect(pose(model,false)).toEqual(active);
      expect(lit(model,false)).toBe(false);
      const side = pose(model,true);
      step(750);
      step(1100);
      expect(pose(model,false)).toEqual(active);
      if (key !== 'weapon_foundry') {
        expect(lit(model,true)).toBe(true);
        expect(pose(model,true)).not.toEqual(side);
      }
      const final = pose(model,true);
      step(1200,true,false);
      step(1900,false,false);
      expect(lit(model,true)).toBe(false);
      expect(lit(model,false)).toBe(false);
      expect(pose(model,true)).toEqual(final);
      expect(pose(model,false)).toEqual(active);
    }
  } finally { disposeTree(plot); actor.dispose(); }
});

it.each(yardKeys)('keeps one %s clock through two cameras, a pause and a level change', key => {
  const b = yardPlant(key), drives = new BuildingDrives('yard'), world = yardWorld(b);
  drives.observe(world);
  const motor = drives.get(b.id)!, live = yardOrders(b,world);
  const first = motor.sample(0,live.load,false,b,undefined,live);
  for (const t of [.5,1,1.5]) {
    expect(motor.sample(t,live.load,false,b,undefined,live)).toBe(first);
    expect(motor.sample(t,live.load,false,b,undefined,live).yard?.main).toBe(t);
  }
  motor.sample(2,live.load,true,b,undefined,live);
  motor.sample(900,live.load,false,b,undefined,live);
  expect(first.yard?.main).toBe(1.5);
  drives.reconcile([{ ...b,level:2 }],40);
  expect(drives.get(b.id)).toBe(motor);
  expect(motor.sample(900.25,live.load,false,b,undefined,live).yard?.main).toBe(1.75);
});

it.each([
  ['m', 'feedA', 'plateStand/lower'],
  ['l', 'upperGauge', 'highBridge/head'],
] as const)('leaves the %s head exactly where the previous hull released it', async (size, rear, front) => {
  const b = yardPlant('shipyard', 3, 'engine_cold'), motor = new BuildingDrive(.21);
  const measure = async (time: number, hull?: 's' | 'm' | 'l') => {
    const orders = hull ? [ticket(b, 'ship', 'Aube', { category: 'combat', size: hull })] : [];
    const world = yardWorld(b, orders), live = yardOrders(b, world);
    const frame = motor.sample(time, live.load, false, b, undefined, live);
    // Rebuild both seats on every reading, as after a change of stock.
    const plot = plotOf(b, world), actor = await sectionOf(b, world);
    function positions(root: Object3D, name: string) {
      machineMotion(root)!(frame, 0, false);
      const points = partsOf(root).filter(p => p.name === name).flatMap(p =>
        Array.from(p.geometry.getAttribute('position').array.subarray(3*p.first, 3*(p.first+p.count))));
      expect(points.length).toBeGreaterThan(0);
      return points;
    }
    try { return [positions(plot, rear), positions(actor.group.children[0]!, front)]; }
    finally { disposeTree(plot); actor.dispose(); }
  };
  const initial = await measure(0, size), working = await measure(.75, size);
  for (const i of [0, 1]) expect(working[i]).not.toEqual(initial[i]);
  for (const pose of [await measure(1), await measure(1.25, 's'), await measure(2, 's'), await measure(2.5, size)])
    for (const i of [0, 1]) expect(pose[i]!.every((n, k) => n === working[i]![k])).toBe(true);
  const restarted = await measure(3, size);
  for (const i of [0, 1]) expect(restarted[i]).not.toEqual(working[i]);
});
