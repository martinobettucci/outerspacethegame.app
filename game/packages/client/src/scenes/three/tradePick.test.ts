/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§08, 13–15, 22 | docs/ANIMATION.md §29 | docs/DAT.md §14.209 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.220 | docs/MANUAL_PLAN.md §10.198 */
import { Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { raisedLab, tradeVisits } from '../../../studies/yard/tradeTargets';
import { BuildingDrive } from './architecture/buildingDrive';
import { tradeParts } from '../../i18n/tradeTools';
import { partsOf } from './jointSkin';
import { accessible } from './pickFaces';
import { machine } from './productionCases';
import { tradeCases, tradePlant } from './tradeCases';
import { WorkLens } from './worksite/workLens';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';

it.each(tradeCases)('picks the full key and no other part of $key $recipe level $level on a phone', async ({ key, level, recipe }) => {
  const b = tradePlant(key, recipe, level), actor = await machine(b), berth = dockMachine(actor);
  const a = new Vector3(), v = new Vector3(), c = new Vector3(), ray = new Raycaster();
  const names = new Map<string, string>(), expected = tradeParts(key, level, recipe)!.sort();
  try {
    actor.tick(0, 1, false);
    actor.tick(1.5, 1, false);
    berth.updateMatrixWorld(true);
    berth.traverse(mesh => {
      if (!(mesh instanceof Mesh)) return;
      const pos = mesh.geometry.getAttribute('position');
      for (const part of partsOf(mesh)) {
        if (names.has(part.name)) continue;
        for (let i = part.first; i < part.first + part.count; i += 3) {
          for (const [k, point] of [a, v, c].entries()) point.fromBufferAttribute(pos, i + k).applyMatrix4(mesh.matrixWorld);
          ray.ray.origin.copy(a).add(v).add(c).multiplyScalar(1 / 3);
          ray.ray.direction.crossVectors(c.sub(a), v.sub(a));
          if (ray.ray.direction.lengthSq() < 1e-18) continue;
          ray.ray.origin.addScaledVector(ray.ray.direction.normalize(), -1e-6);
          const id = machinePartAt(mesh, ray);
          expect(id, part.name).toBe(part.name === 'foundation' ? 'tradeDeck' : part.name.split('/')[0]);
          names.set(part.name, id!);
          break;
        }
      }
    });
    expect([...new Set(names.values())].sort()).toEqual(expected);
    // Now use whole rays through the legal camera. Nearer triangles, the
    // inspector and the guard may hide the target from a given angle.
    expect(accessible(berth, names, expected.length)).toEqual(expected);
  } finally { actor.dispose(); }
}, 30_000);

it.each([...tradeVisits, raisedLab])('keeps the visit on $key level $level through a whole turn', async visit => {
  const { key, level, recipe, finger: [x, y, wanted], list } = visit;
  const site = tradePlant(key, recipe, level), actor = await machine(site), berth = dockMachine(actor);
  const lens = new WorkLens(.92, machineTop(berth)), ray = new Raycaster();
  lens.select('machine');
  try {
    expect(tradeParts(key, level, recipe)).toContain(list);
    expect(list).not.toBe(wanted);
    for (let seat = 0; seat < 12; seat++) {
      const motor = new BuildingDrive(seat / 12);
      motor.sample(0, 1, false, site);
      for (let i = 0; i < (seat ? 2 : 17); i++) {
        const time = i + .7;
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
