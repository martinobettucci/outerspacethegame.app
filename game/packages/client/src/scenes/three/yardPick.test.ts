/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §19 */
import { Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { raisedYard, yardVisits } from '../../../studies/yard/yardTargets';
import { yardParts } from '../../i18n/yardTools';
import { BuildingDrive } from './architecture/buildingDrive';
import { yardOrders } from './architecture/yardOrders';
import { partsOf } from './jointSkin';
import { accessible } from './pickFaces';
import { yardCases, yardPlant, yardWorld } from './yardCases';
import { sectionOf } from './yardModels';
import { WorkLens } from './worksite/workLens';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';

it.each(yardCases)('picks the fitted key of $key $recipe L$level on a phone, bare, working and stopped', async ({key,level,recipe}) => {
  const b = yardPlant(key,level,recipe);
  const a = new Vector3(), v = new Vector3(), c = new Vector3(), ray = new Raycaster();
  for (const world of [yardWorld(b,[]),yardWorld(b)]) {
    const actor = await sectionOf(b,world), berth = dockMachine(actor), motor = new BuildingDrive(.13);
    try {
      for (const time of [0,1.5,2]) {
        const reading = yardOrders(time === 2 ? { ...b, workforce: 0 } : b,world);
        const expected = yardParts(key,level,recipe,reading.fit)!.sort();
        const frame = motor.sample(time,reading.load,false,b,undefined,reading);
        actor.tick(time,reading.load,false,undefined,frame);
        berth.updateMatrixWorld(true);
        const names = new Map<string,string>();
        berth.traverse(mesh => {
          if (!(mesh instanceof Mesh)) return;
          const pos = mesh.geometry.getAttribute('position');
          for (const part of partsOf(mesh)) {
            if (names.has(part.name)) continue;
            for (let i = part.first; i < part.first + part.count; i += 3) {
              for (const [k,p] of [a,v,c].entries()) p.fromBufferAttribute(pos,i+k).applyMatrix4(mesh.matrixWorld);
              ray.ray.origin.copy(a).add(v).add(c).multiplyScalar(1/3);
              ray.ray.direction.crossVectors(c.sub(a),v.sub(a));
              if (ray.ray.direction.lengthSq() < 1e-18) continue;
              ray.ray.origin.addScaledVector(ray.ray.direction.normalize(),-1e-6);
              const id = machinePartAt(mesh,ray);
              const target = part.name.endsWith('/part') ? 'yardWork'
                : part.name.endsWith('/article') ? 'benchWork' : part.name.split('/')[0];
              expect(id,part.name).toBe(target);
              names.set(part.name,id!);
              break;
            }
          }
        });
        expect([...new Set(names.values())].sort()).toEqual(expected);
        expect(accessible(berth,names,expected.length)).toEqual(expected);
      }
    } finally { actor.dispose(); }
  }
},30_000);

it.each([...yardVisits, raisedYard])('hits $key L$level from the visit at every phase, with and without stock', async visit => {
  const { key, level, recipe, finger: [x,y,wanted], list } = visit;
  const site = yardPlant(key,level,recipe), ray = new Raycaster();
  expect(yardParts(key,level,recipe)).toContain(list);
  expect(list).not.toBe(wanted);
  for (const world of [yardWorld(site),yardWorld(site,[])]) {
    const actor = await sectionOf(site,world), berth = dockMachine(actor), reading = yardOrders(site,world);
    const lens = new WorkLens(.92,machineTop(berth),key);
    lens.select('machine');
    try {
      for (let seat = 0; seat < (reading.load ? 12 : 1); seat++) {
        const motor = new BuildingDrive(seat/12);
        motor.sample(0,reading.load,false,site,undefined,reading);
        for (let i = 0; i < (seat || !reading.load ? 2 : 25); i++) {
          const time = i+.7;
          actor.tick(time,reading.load,false,undefined,motor.sample(time,reading.load,false,site,undefined,reading));
          berth.updateMatrixWorld(true);
          for (const [w,h] of [[1218,644],[1104,516],[866,204],[756,152]] as const) {
            lens.resize(w,h);
            for (const u of [-.025,0,.025]) for (const v of [-.025,0,.025]) {
              ray.setFromCamera(new Vector2(2*(x+u)*h/w,-2*(y+v)),lens.rig.camera);
              expect(machinePartAt(berth,ray),[w,h,seat,time,u,v].join('/')).toBe(wanted);
            }
          }
        }
      }
    } finally { actor.dispose(); }
  }
},30_000);
