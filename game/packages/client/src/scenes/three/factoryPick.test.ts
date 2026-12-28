/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
import { Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { factoryVisits, raisedVisit } from '../../../studies/yard/factoryTargets';
import { factoryParts } from '../../i18n/factoryTools';
import { BuildingDrive } from './architecture/buildingDrive';
import type { Factory } from './colonyModels';
import { factoryPlant, factoryRecipes } from './factoryCases';
import { partsOf } from './jointSkin';
import { accessible } from './pickFaces';
import { machine } from './productionCases';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';
import { WorkLens } from './worksite/workLens';

/** Name every drawn piece from just outside one of its faces, then reach every
 * name with a pointer on a phone, with the rest of the machine in the way. */
it.each((Object.keys(factoryRecipes) as Factory[]).flatMap(key => [1, 2, 3].map(level => [key, level] as const)))(
  'names the pieces of the %s at level %i and leaves none out of reach', async (key, level) => {
    const actor = await machine(factoryPlant(key, factoryRecipes[key][0]!, level)), berth = dockMachine(actor);
    const wanted = [...factoryParts(key, level)!].sort(), tags = new Map<string, string>();
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), ray = new Raycaster();
    try {
      actor.tick(0, 1, false);
      actor.tick(2, 1, false);
      berth.updateMatrixWorld(true);
      berth.traverse(mesh => {
        if (!(mesh instanceof Mesh)) return;
        const pos = mesh.geometry.getAttribute('position');
        for (const p of partsOf(mesh)) {
          if (tags.has(p.name)) continue;
          for (let i = p.first; i < p.first + p.count; i += 3) {
            for (const [k, v] of [a, b, c].entries()) v.fromBufferAttribute(pos, i + k).applyMatrix4(mesh.matrixWorld);
            ray.ray.origin.copy(a).add(b).add(c).multiplyScalar(1 / 3);
            ray.ray.direction.crossVectors(c.sub(a), b.sub(a));
            // A piece that has not arrived yet has no face to touch.
            if (ray.ray.direction.lengthSq() < 1e-18) continue;
            ray.ray.origin.addScaledVector(ray.ray.direction.normalize(), -1e-6);
            const id = machinePartAt(mesh, ray);
            if (p.name === 'foundation') expect(id).toBeUndefined();
            else {
              expect(id, p.name).toBeDefined();
              tags.set(p.name, id!);
            }
            break;
          }
        }
      });
      expect([...new Set(tags.values())].sort()).toEqual(wanted);
      expect(accessible(berth, tags, wanted.length)).toEqual(wanted);
    } finally { actor.dispose(); }
  }, 30_000);

/** The visit touches the picture at any moment of the cycle, on every film size. */
it.each([...factoryVisits, raisedVisit].map(v => [v.key, v.level, v] as const))(
  'keeps the first fingertip of the visit on the %s at level %i', async (key, level, { recipe, finger: [x, y, wanted], list }) => {
    const site = factoryPlant(key, recipe, level), actor = await machine(site), berth = dockMachine(actor), ray = new Raycaster();
    expect(factoryParts(key, level)).toContain(list);
    try {
      for (let seat = 0; seat < 8; seat++) {
        const motor = new BuildingDrive(seat / 8);
        motor.job = 'item';
        motor.sample(0, 1, false, site);
        const lens = new WorkLens(.92, machineTop(berth));
        lens.select('machine');
        for (let i = 0; i < (seat ? 2 : 10); i++) {
          const time = .7 + 1.69 * i;
          actor.tick(time, 1, false, undefined, motor.sample(time, 1, false, site));
          berth.updateMatrixWorld(true);
          for (const [w, h] of [[1218, 644], [1104, 516], [866, 204], [756, 152]] as const) {
            lens.resize(w, h);
            for (const u of [-.018, 0, .018]) for (const v of [-.018, 0, .018]) {
              ray.setFromCamera(new Vector2(2 * (x + u) * h / w, -2 * (y + v)), lens.rig.camera);
              expect(machinePartAt(berth, ray), [w, h, seat, time, u, v].join('/')).toBe(wanted);
            }
          }
        }
      }
    } finally { actor.dispose(); }
  }, 30_000);
