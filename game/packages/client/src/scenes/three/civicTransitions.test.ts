/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { worldSky } from '@atg/shared';
import { Group, InstancedMesh, Mesh, MeshBasicMaterial } from 'three';
import { expect, it } from 'vitest';
import { BuildingDrive } from './architecture/buildingDrive';
import { civicAt, civicWork } from './architecture/civicWork';
import { disposeTree } from './atelier';
import { buildStructure } from './colonyModels';
import { assembly, civicCases, civicPlant, civicWorld } from './civicCases';
import { inspectionProject, projectEffects } from './civicEffects';
import { sectionReading } from './sectionReading';

const views = [1, 3600].flatMap(scale => civicCases.map(s => ({ ...s, scale })));
it.each(views)('reads both machines at ×$scale · $key L$level', async ({ key, level, scale }) => {
  const b = civicPlant(key, level), w = civicWorld(b);
  const sky = worldSky({ id: w.id, seed: w.id, artificial: false, climate: w.climate }, w.serverNowMs, scale);
  sky.wind.speed = .8;
  for (const active of [true, false]) {
    if (!active) {
      if (w.land) w.land.powered = false;
      else b.workforce = 0;
    }
    const result = await sectionReading(w, b, scale, sky);
    expect(result).toMatchObject({
      load: Number(active), inspection: Number(active), shaft: Number(active), equipped: true,
      working: active, mapWorking: active, mapHeld: true, held: true, mapLights: active,
      machineLights: active, voiced: active, match: { copy: false }, faults: [],
    });
    if (!active) {
      expect(result.civic?.stop).toBe(w.land ? 'power' : 'crew');
      expect(result.sounds).toEqual([]);
    }
  }
});

function pose(g: Group) {
  const values: number[] = [];
  g.updateMatrixWorld(true);
  g.traverseVisible(o => {
    values.push(...o.matrixWorld.elements);
    if (o instanceof InstancedMesh) values.push(...o.instanceMatrix.array);
    else if (o instanceof Mesh && o.geometry.getAttribute('position').isBufferAttribute) {
      const xyz = o.geometry.getAttribute('position').array;
      for (let k=0; k<xyz.length; k+=7) values.push(xyz[k]!);
    }
  });
  return values;
}

it.each(['terraformer', 'artificial_planet_yard'] as const)('holds the high work, cuts the light and releases the site · %s', key => {
  const b = civicPlant(key), w = civicWorld(b), drive = new BuildingDrive(.125), model = new Group();
  const work = civicWork(b, w), effects = projectEffects(model, 707, work.piece!);
  const rig = model.children[0]!;
  const tick = (t: number, hold = false, s = civicAt(work, w.serverNowMs + 1000 * t)) =>
    effects(drive.sample(t, s.load, hold, b, undefined, undefined, s), hold);
  try {
    tick(0);
    const start = pose(model);
    expect(rig.visible).toBe(true);
    tick(.3);
    const moving = pose(model);
    expect(moving).not.toEqual(start);
    tick(.4, true);
    expect(pose(model).every((v,i) => v === moving[i])).toBe(true);
    tick(2, true);
    expect(pose(model).every((v,i) => v === moving[i])).toBe(true);
    if (key === 'artificial_planet_yard') {
      const hoist = model.getObjectByName('reactor-hoist')!;
      expect(hoist.visible).toBe(false);
      w.orders = [assembly(b, 7)];
      tick(4, true, civicWork(b, w));
      expect(hoist.visible).toBe(true);
    }
    tick(7, true, civicWork({ ...b, workforce: 0 }, w));
    expect(rig.visible).toBe(key === 'artificial_planet_yard');
    rig.traverseVisible(o => {
      if (o instanceof Mesh) expect(o.material).not.toBeInstanceOf(MeshBasicMaterial);
    });
    tick(8, false, civicWork(b, w));
    expect(rig.visible).toBe(true);
    tick(60);
    // A module due is a lock. Only release the frame on a cleared order.
    expect(rig.visible).toBe(key === 'artificial_planet_yard');
    tick(61,true,{ load: 0, stop: key === 'terraformer' ? 'cycle' : 'hull' });
    expect(rig.visible).toBe(false);
  } finally { disposeTree(model); }
});

it.each(['terraformer','artificial_planet_yard'] as const)('uses the same project above both pads · %s', key => {
  const b = civicPlant(key), w = civicWorld(b), plot = new Group(), rear = new Group();
  const motor = new BuildingDrive(.07), inspection = inspectionProject(rear,611,key)!;
  const empty = { load: 0, stop: key === 'terraformer' ? 'cycle' as const : 'hull' as const };
  try {
    inspection.tick(motor.sample(0,0,false,b,undefined,undefined,empty),false);
    expect(rear.children).toHaveLength(0);
    const map = projectEffects(plot,611,key === 'terraformer' ? 'field' : 'truss');
    for (const t of [1,2,3,4,5,6]) {
      if (key === 'artificial_planet_yard' && t === 2) w.orders = [assembly(b,8)];
      const work = t === 6 ? empty : civicWork(t === 4 ? { ...b, workforce: 0 } : b, w);
      const frame = motor.sample(t,work.load,t===3,b,undefined,undefined,work);
      map(frame,t===3);
      inspection.tick(frame,t===3);
      expect(rear.children[0]!.visible).toBe(plot.children[0]!.visible);
      const a = plot.children[0]!, z = rear.children[0]!;
      const visiblePart = key === 'terraformer' ? 'weather-tower-effects' : 'reactor-hoist';
      expect(z.getObjectByName(visiblePart)).toBeDefined();
      if (key === 'terraformer') {
        expect(z.children).toHaveLength(1);
        expect(pose(z.children[0] as Group)).toEqual(pose(a.children[0] as Group));
      } else {
        const one = pose(plot), other = pose(rear);
        expect(one.length).toBe(other.length);
        expect(one.every((x,i) => x === other[i])).toBe(true);
      }
    }
  } finally { disposeTree(plot); disposeTree(rear); }
});

it.each(civicCases.filter(c => c.level < 3 && c.key !== 'artificial_land'))(
  'keeps the standing $key L$level dark throughout construction', ({ key, level }) => {
    for (const stage of ['grounds','structure','semi'] as const) {
      const model = buildStructure(key,level,'temperate','constructing',null,{ stage, goal: level+1, live: true });
      try {
        expect(model.userData.machines).toBeDefined();
        expect(model.getObjectByName('lamps')).toBeUndefined();
      } finally { disposeTree(model); }
    }
  },
);
