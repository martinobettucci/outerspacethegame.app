/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§09, 10, 12 | docs/ANIMATION.md §24 | docs/DAT.md §14.172 | docs/DESIGN_SYSTEM_APP.md §14.173 | docs/MANUAL_PLAN.md §10.151 */
import { Mesh, Raycaster, Vector2, Vector3, type Group } from 'three';
import { WorkLens } from './worksite/workLens';
import { machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';
import { partsOf } from './jointSkin';

// The menu can reach every tag. A pointer must reach the same set from
// legal camera positions with the guards and the rest of the machine in
// the way. Aim at a large face first and round to a real screen pixel.
export function accessible(berth: Group, tags: Map<string, string>, count: number, w = 756, h = 152) {
  const seen = new Set<string>(), lens = new WorkLens(.92, machineTop(berth));
  lens.select('machine');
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
