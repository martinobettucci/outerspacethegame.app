/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§11, 19–21 | docs/ANIMATION.md §28 | docs/DAT.md §14.208 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.219 | docs/MANUAL_PLAN.md §10.197 */
import { BUILDING_LEVELS } from '@atg/shared';
import { Box3, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { flightVisits, raisedTelescope } from '../../../studies/yard/flightTargets';
import { BuildingDrive } from './architecture/buildingDrive';
import { WorkLens } from './worksite/workLens';
import { specimen } from '../../../studies/yard/specimen';
import { flightParts } from '../../i18n/flightTools';
import { flightKeys } from './architecture/flightService';
import { partsOf } from './jointSkin';
import { accessible } from './pickFaces';
import { machine } from './productionCases';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';

it.each(flightKeys.flatMap(key => BUILDING_LEVELS.map(level => [key, level] as const)))(
  'names every surface in the %s at L%i and reaches every entry with a finger', async (key, level) => {
    const actor = await machine(specimen(key, 'temperate', null, level, 1).building), berth = dockMachine(actor);
    try {
      actor.tick(0, 1, false);
      actor.tick(1.75, 1, false);
      berth.updateMatrixWorld(true);
      const wanted = flightParts(key, level)!.sort(), tags = new Map<string, string>();
      const a = new Vector3(), b = new Vector3(), c = new Vector3(), ray = new Raycaster();
      const worker = new Box3(), equipment = new Box3();
      berth.traverse(mesh => {
        if (!(mesh instanceof Mesh)) return;
        const pos = mesh.geometry.getAttribute('position'), solids = partsOf(mesh);
        expect(solids.reduce((n, p) => n + p.count, 0)).toBe(pos.count);
        for (const p of solids) {
          const id = p.name.split('/')[0]!;
          expect(wanted, p.name).toContain(id);
          const box = new Box3().setFromArray(pos.array.subarray(3*p.first, 3*(p.first+p.count)));
          equipment.union(box);
          if (p.name.endsWith('/worker')) worker.union(box);
          if (tags.has(p.name)) continue;
          for (let i = p.first; i < p.first + p.count; i += 3) {
            for (const [k, v] of [a, b, c].entries()) v.fromBufferAttribute(pos, i+k).applyMatrix4(mesh.matrixWorld);
            ray.ray.origin.copy(a).add(b).add(c).multiplyScalar(1/3);
            ray.ray.direction.crossVectors(c.sub(a), b.sub(a));
            if (ray.ray.direction.lengthSq() < 1e-18) continue;
            ray.ray.origin.addScaledVector(ray.ray.direction.normalize(), -1e-6);
            if (machinePartAt(mesh, ray) === id) { tags.set(p.name, id); break; }
          }
        }
      });
      // Real metres on the machinery deck, before the yard mount changes scale.
      expect(worker.min.y).toBeCloseTo(.084, 5);
      expect(15 * (worker.max.y - worker.min.y)).toBeCloseTo(1.74, 4);
      expect(Math.max(-equipment.min.x, equipment.max.x, -equipment.min.z, equipment.max.z)).toBeLessThan(.47);
      expect([...new Set(partsOf(berth).map(p => p.name))].sort()).toEqual([...tags.keys()].sort());
      expect([...new Set(tags.values())].sort()).toEqual(wanted);
      for (const [w, h] of [[1218,644], [866,204], [756,152], [336,456]] as const)
        expect(accessible(berth, tags, wanted.length, w, h), w + ' by ' + h).toEqual(wanted);
    } finally { actor.dispose(); }
  }, 30_000);

it.each([...flightVisits, raisedTelescope])(
  'reaches the first finger target with the fitted $key at L$level in both states of the service',
  async ({ key, level, finger: [x,y,wanted], list }) => {
    const b = specimen(key,'temperate',null,level,1).building, actor = await machine(b), model = dockMachine(actor);
    try {
      expect(flightParts(key,level)).toEqual(expect.arrayContaining([wanted,list]));
      expect(wanted).not.toBe(list);
      const ray = new Raycaster();
      for (let seat = 0; seat < 12; seat++) {
        const motor = new BuildingDrive(seat/12), flight = { load: 1, occupied: seat % 2 ? 63 : 1, grade: level };
        motor.sample(0,1,false,b,flight);
        actor.tick(0,1,false,undefined,motor);
        const lens = new WorkLens(.92,machineTop(model));
        lens.select('machine');
        for (let step = 0; step < (seat ? 3 : 9); step++) {
          const time = step * 1.53 + .2, load = step === 1 ? 0 : 1;
          actor.tick(time,load,false,undefined,motor.sample(time,load,false,b,{...flight,load}));
          model.updateMatrixWorld(true);
          for (const [w,h] of [[1218,644],[1104,516],[866,204],[756,152]] as const) {
            lens.resize(w,h);
            for (const u of [-.018,0,.018]) for (const v of [-.018,0,.018]) {
              ray.setFromCamera(new Vector2(2*(x+u)*h/w, -2*(y+v)), lens.rig.camera);
              expect(machinePartAt(model,ray), [seat,step,w,h,u,v].join('/')).toBe(wanted);
            }
          }
        }
      }
    } finally { actor.dispose(); }
  }, 30_000);
