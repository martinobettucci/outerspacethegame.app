/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§16–18, 28–29, 32 | docs/ANIMATION.md §31 | docs/DAT.md §14.215 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.226 | docs/MANUAL_PLAN.md §10.204 | docs/AUDIO_PLAN.md §20 */
import { Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { civicParts } from '../../i18n/civicTools';
import { BuildingDrive } from './architecture/buildingDrive';
import { civicWork } from './architecture/civicWork';
import { assembly, civicCases, civicPlant, civicWorld } from './civicCases';
import { partsOf } from './jointSkin';
import { accessible } from './pickFaces';
import { machine } from './productionCases';
import { civicVisits, raisedDistrict } from '../../../studies/yard/civicTargets';
import { WorkLens } from './worksite/workLens';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';

it.each(civicCases)('picks every fitted part of $key L$level from real faces and phone pixels', async ({key, level}) => {
  const b = civicPlant(key, level), active = civicWorld(b), empty = civicWorld(b);
  if (key === 'artificial_planet_yard') active.orders = [assembly(b, 9)];
  if (empty.land) empty.land.powered = false;
  empty.civil.cycle = null;
  empty.orders = [];
  empty.orbital = null;
  const actor = await machine(b), berth = dockMachine(actor), motor = new BuildingDrive(.13);
  const a = new Vector3(), v = new Vector3(), c = new Vector3(), ray = new Raycaster();
  try {
    for (const [time, state] of [civicWork(b, empty), civicWork(b, active),
      civicWork({ ...b, workforce: 0 }, key === 'artificial_land' ? empty : active)].entries()) {
      const expected = civicParts(key, level, state)!.sort();
      const frame = motor.sample(time, state.load, false, b, undefined, undefined, state);
      actor.tick(time, state.load, false, undefined, frame);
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
            ray.ray.origin.addScaledVector(ray.ray.direction.normalize(), -1e-6);
            const id = machinePartAt(mesh, ray);
            const tag = part.name.split('/')[0]!.replace(/^flow-/, '');
            expect(id, part.name).toBe(tag === 'foundation' ? 'civicDeck' : tag);
            names.set(part.name,id!);
            break;
          }
        }
      });
      expect([...new Set(names.values())].sort()).toEqual(expected);
      expect(accessible(berth, names, expected.length)).toEqual(expected);
    }
  } finally { actor.dispose(); }
}, 30_000);

it.each([...civicVisits, raisedDistrict])('hits the visit target on $world · $key L$level', async visit => {
  const { key, level, finger: [x,y,wanted], list } = visit;
  const b = civicPlant(key,level), ray = new Raycaster();
  expect(civicParts(key, level)).toContain(list);
  expect(list).not.toBe(wanted);
  const w = civicWorld(b), actor = await machine(b), berth = dockMachine(actor);
  const lens = new WorkLens(.92,machineTop(berth),key);
  lens.select('machine');
  try {
    for (let seat = 0; seat <= 12; seat++) {
      if (key === 'artificial_planet_yard') w.orders = [assembly(b,seat % 10)];
      const motor = new BuildingDrive(seat/12);
      if (seat === 12) { w.orders = []; w.orbital = null; w.civil.cycle = null; }
      const work = civicWork(b, w);
      motor.sample(0, work.load, false, b, undefined, undefined, work);
      for (let i = 0; i < (seat === 0 ? 32 : 2); i++) {
        const time = i+.7;
        actor.tick(time, work.load, false, undefined, motor.sample(time, work.load, false, b, undefined, undefined, work));
        berth.updateMatrixWorld(true);
        for (const [width,height] of [[1218,644],[1104,516],[866,204],[756,152]] as const) {
          lens.resize(width,height);
          for (const u of [-.025,0,.025]) for (const v of [-.025,0,.025]) {
            ray.setFromCamera(new Vector2(2*(x+u)*height/width,-2*(y+v)),lens.rig.camera);
            expect(machinePartAt(berth,ray),[width,height,seat,time,u,v].join('/')).toBe(wanted);
          }
        }
      }
    }
  } finally { actor.dispose(); }
},30_000);
