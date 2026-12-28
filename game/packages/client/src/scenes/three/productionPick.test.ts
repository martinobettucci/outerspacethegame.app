/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§02, 03 | docs/ANIMATION.md §23 | docs/DAT.md §14.168 | docs/DESIGN_SYSTEM_APP.md §14.169 | docs/MANUAL_PLAN.md §10.148 */
import { Mesh, Raycaster, Vector2, Vector3, type Group } from 'three';
import { expect, it } from 'vitest';
import { productionParts } from '../../i18n/productionTools';
import { BuildingDrive } from './architecture/buildingDrive';
import { cropsOf } from './crops';
import { machine, productionCases, titleOf } from './productionCases';
import { visits } from '../../../studies/yard/plantTargets';
import { WorkLens } from './worksite/workLens';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';
import { partsOf } from './jointSkin';

// The menu can reach every tag. A pointer must reach the same set from
// legal camera positions with the guards and the rest of the machine in
// the way. Aim at a large face first and round to a real screen pixel.
function accessible(berth: Group, tags: Map<string, string>, count: number) {
  const seen = new Set<string>(), lens = new WorkLens(.92, machineTop(berth));
  lens.select('machine');
  const w = 756, h = 152;
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), ray = new Raycaster();
  const views = [[19,28], [-65,32], [140,52], [235,42], [45,70], [310,65], [110,26], [195,28], [0,45], [275,28]] as const;
  for (const [yaw, tilt] of views) {
    if (seen.size === count) break;
    lens.rig.set({ yaw, tilt });
    lens.resize(w, h);
    const camera = lens.rig.camera;
    const faces = new Map<string, { area: number; point: Vector2 }[]>();
    berth.traverse(mesh => {
      if (!(mesh instanceof Mesh)) return;
      const pos = mesh.geometry.getAttribute('position');
      for (const part of partsOf(mesh)) {
        const id = tags.get(part.name);
        if (!id || seen.has(id)) continue;
        const batch = faces.get(id) ?? [];
        faces.set(id, batch);
        for (let i = part.first; i < part.first + part.count; i += 3) {
          a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).project(camera);
          b.fromBufferAttribute(pos, i+1).applyMatrix4(mesh.matrixWorld).project(camera);
          c.fromBufferAttribute(pos, i+2).applyMatrix4(mesh.matrixWorld).project(camera);
          const area = (b.x-a.x)*(c.y-a.y) - (b.y-a.y)*(c.x-a.x);
          if (area < 1e-5) continue;
          const x = Math.round((a.x + b.x + c.x)*w/6), y = Math.round((a.y + b.y + c.y)*h/6);
          if (Math.abs(x) < w/2 && Math.abs(y) < h/2)
            batch.push({ area, point: new Vector2(2*x/w, 2*y/h) });
        }
      }
    });
    for (const [id, batch] of faces) {
      for (const { point } of batch.sort((p,q) => q.area - p.area).slice(0,12)) {
        ray.setFromCamera(point, camera);
        const hit = machinePartAt(berth, ray);
        if (hit) seen.add(hit);
        if (seen.has(id)) break;
      }
    }
  }
  return [...seen].sort();
}

it('maps the actual triangle ranges after docking to the list, excluding supports', async () => {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), ray = new Raycaster();
  for (const level of [1, 2, 3]) for (const plant of productionCases(level)) {
    const actor = await machine(plant), berth = dockMachine(actor);
    try {
      actor.tick(0, 1, false);
      actor.tick(2, 1, false);
      berth.updateMatrixWorld(true);
      const wanted = productionParts(plant.key, level, plant.recipe, cropsOf(plant)?.map(c => c.food) ?? []);
      const tags = new Map<string, string>();
      berth.traverse(mesh => {
        if (!(mesh instanceof Mesh)) return;
        const pos = mesh.geometry.getAttribute('position');
        const tried = new Set<string>();
        // Approach from just outside each solid to check tiny pieces too.
        for (const p of partsOf(mesh)) {
          if (tried.has(p.name)) continue;
          for (let i = p.first; i < p.first + p.count; i += 3) {
            a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            b.fromBufferAttribute(pos, i+1).applyMatrix4(mesh.matrixWorld);
            c.fromBufferAttribute(pos, i+2).applyMatrix4(mesh.matrixWorld);
            ray.ray.origin.copy(a).add(b).add(c).multiplyScalar(1/3);
            ray.ray.direction.crossVectors(c.sub(a), b.sub(a));
            if (ray.ray.direction.lengthSq() < 1e-20) continue;
            ray.ray.origin.addScaledVector(ray.ray.direction.normalize(), -1e-6);
            const id = machinePartAt(mesh, ray);
            if (p.name === 'foundation') expect(id).toBeUndefined();
            else {
              expect(id, titleOf(plant) + ' ' + p.name).toBeDefined();
              tags.set(p.name, id!);
            }
            tried.add(p.name);
            break;
          }
        }
      });
      expect([...new Set(tags.values())].sort(), titleOf(plant)).toEqual([...wanted].sort());
      expect(accessible(berth, tags, wanted.length), titleOf(plant)).toEqual([...wanted].sort());
    } finally { actor.dispose(); }
  }
}, 30000);

it('keeps the first fingertip on the visible part at all film sizes as the machinery moves', async () => {
  for (const { level, recipe, finger: [x,y,wanted] } of visits) {
    const site = productionCases(level).find(b => b.recipe === recipe && (b.key !== 'farm' ||
      (b.lines?.length === level && b.lines.every((l,i) => l.recipe === 'food_' + (i+1)))))!;
    const actor = await machine(site), berth = dockMachine(actor);
    try {
      const ray = new Raycaster();
      for (let seat = 0; seat < 12; seat++) {
        const motor = new BuildingDrive(seat/12), power = recipe === 'extract:gold' ? 0 : 1;
        motor.sample(0, power, false, site);
        // WorkStage frames the machine at the height it has on opening.
        // Another line can be part way through a different stroke.
        actor.tick(0, power, false, undefined, motor.sample(.7, power, false, site));
        const lens = new WorkLens(.92, machineTop(berth));
        lens.select('machine');
        for (let i = 0; i < (seat === 0 ? 20 : 3); i++) {
          const time = .7 + 1.69*i;
          actor.tick(time, power, false, undefined, motor.sample(time, power, false, site));
          berth.updateMatrixWorld(true);
          for (const [w,h] of [[1218,644], [1104,516], [866,204], [756,152]] as const) {
            lens.resize(w,h);
            for (const u of [-.018, 0, .018]) for (const v of [-.018, 0, .018]) {
              ray.setFromCamera(new Vector2(2*(x+u)*h/w, -2*(y+v)), lens.rig.camera);
              expect(machinePartAt(berth,ray), [recipe,level,seat,w,h,time,u,v].join('/')).toBe(wanted);
            }
          }
        }
      }
    } finally { actor.dispose(); }
  }
}, 30000);
