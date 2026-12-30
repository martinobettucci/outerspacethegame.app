/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { Box3, Vector3, type Group, type Object3D } from 'three';
import { BUILDING_LEVELS, HULLS } from '@atg/shared';
import { expect, it } from 'vitest';
import { specimen } from '../../../studies/yard/specimen';
import { flightKeys } from './architecture/flightService';
import { factorySolids, gapBetween } from './factoryCheck';
import { flightFaults } from './flightSweep';
import { BuildingDrive } from './architecture/buildingDrive';
import { machineMotion, machineSweeps } from './architecture/motionPlan';
import { berthSpots, BERTH_DECK } from './berths';
import { hullScale, shrouded } from './groundCraft';
import { partsOf } from './jointSkin';
import { buildVessel } from './vessels';
import { Atelier, disposeTree, paint } from './atelier';
import { buildStructure } from './colonyModels';
import { machine } from './productionCases';

it.each(flightKeys)('clears the whole swept space inside the %s, including independent stops', async key => {
  for (const level of BUILDING_LEVELS) {
    const b = specimen(key, 'temperate', null, level, 1).building, actor = await machine(b);
    try {
      expect.soft(flightFaults(actor.group.children[0]!), key + ' L' + level).toEqual([]);
    } finally { actor.dispose(); }
  }
}, 60_000);

it.each(flightKeys)('clears every outside bearing on the %s in each climate', key => {
  for (const level of BUILDING_LEVELS) for (const climate of ['temperate', 'hot', 'cold', 'poison']) {
    const model = buildStructure(key,level,climate);
    try {
      expect.soft(flightFaults(model), key + ' L' + level + ' ' + climate).toEqual([]);
    } finally { disposeTree(model); }
  }
}, 60_000);

function obstruct(model: Object3D, name: string) {
  const part = partsOf(model).find(p => p.name === name)!;
  const src = part.geometry.getAttribute('position').array;
  const box = new Box3().setFromArray(src.subarray(3*part.first, 3*(part.first + part.count)));
  const stop = new Atelier(8);
  stop.mark('obstruction', () => stop.box(paint.terra, box.getCenter(new Vector3()).toArray(), [.055,.055,.055]));
  const pivot = model.getObjectByName('pivot');
  const holder = pivot && partsOf(pivot).includes(part) ? pivot : model;
  holder.add(stop.finish('obstruction'));
}

it.each(flightKeys)('finds a misplaced stop in the %s on both mounts at every level', async key => {
  for (const level of BUILDING_LEVELS) {
    const b = specimen(key,'temperate',null,level,1).building, actor = await machine(b), model = buildStructure(key,level);
    const motor = new BuildingDrive(0), flight = { occupied: 63, grade: level, load: 1 };
    motor.sample(0,1,false,b,flight);
    motor.sample(1.375,1,false,b,flight);
    try {
      for (const mount of [model, actor.group.children[0]!]) {
        machineMotion(mount)!(motor,0,false);
        const names = [...machineSweeps(mount)!.keys()].filter(n => !n.endsWith('worker'));
        const name = names.at(-1)!;
        obstruct(mount,name);
        const faults = flightFaults(mount);
        expect(faults.some(f => f.includes(name + '@') && f.includes('obstruction')), name + ' ' + faults).toBe(true);
      }
    } finally { disposeTree(model); actor.dispose(); }
  }
}, 60_000);

it('keeps the berth arms clear of every standard hull and every cover at its real scale', () => {
  const vessels = new Map<string,Group>();
  try {
    for (const { category, size } of Object.values(HULLS)) for (const fine of [false,true])
      vessels.set(category + '/' + fine + '/' + size, buildVessel({ hullSize: size, hullCategory: category }, fine));
    for (const size of ['s','m','l'] as const) vessels.set('cover/' + size, shrouded(size));
    const sizes = berthSpots(3);
    for (const level of BUILDING_LEVELS) {
      const blocks = new Atelier(8), port = buildStructure('spaceport',level);
      try {
        for (const spot of berthSpots(level)) for (const [id, model] of vessels) {
          const own = sizes.find(s => s.size === id.at(-1))!;
          if (own.radius > spot.radius) continue;
          const box = new Box3().setFromObject(model,true);
          const scale = hullScale(own.radius);
          const size = box.getSize(new Vector3()).multiplyScalar(scale);
          const centre = box.getCenter(new Vector3()).multiplyScalar(scale).applyAxisAngle(new Vector3(0,1,0),spot.yaw);
          blocks.mark(id, () => blocks.box(paint.slate,
            [spot.x + centre.x, BERTH_DECK + size.y/2, spot.z + centre.z], size.toArray(),[0,spot.yaw,0]));
        }
        port.add(blocks.finish('hull clearances'));
        expect.soft(flightFaults(port)).toEqual([]);
      } finally { disposeTree(port); }
    }
  } finally { for (const vessel of vessels.values()) disposeTree(vessel); }
}, 60_000);

it.each(['telescope', 'obs_station'] as const)('keeps the %s slides on their carriers across both strokes', key => {
  for (const level of BUILDING_LEVELS) {
    const model = buildStructure(key,level), move = machineMotion(model)!;
    const solids = factorySolids(model);
    const local = (s: typeof solids[number]) => {
      const p = s.part.geometry.getAttribute('position').array;
      const xyz = new Float32Array(s.corners.flatMap(i => [p[3*i]!,p[3*i+1]!,p[3*i+2]!]));
      return { xyz, low: [], high: [] };
    };
    const supports = solids.filter(s => s.part.name === (key === 'telescope' ? 'dishPitch' : 'dome'));
    const names = key === 'telescope' ? ['skyFocus'] : ['shutter--1','shutter-1'];
    try {
      for (const seconds of [0,1.5,3,4.5,6,9,15]) {
        move({ seconds, phase: 0, activity: 1, pressure: 1, engaged: 1 },0,false);
        for (const name of names) {
          const contacts = new Set<typeof solids[number]>();
          for (const a of solids.filter(s => s.part.name === name)) {
            const here = local(a);
            for (const b of supports)
              if (Math.abs(gapBetween(a,here,b,local(b),.0001)) < .00006) contacts.add(b);
          }
          expect(contacts.size, name + ' at ' + seconds).toBeGreaterThanOrEqual(key === 'telescope' ? 2 : 1);
        }
      }
    } finally { disposeTree(model); }
  }
}, 30_000);
