/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§24–27 | docs/ANIMATION.md §30 | docs/DAT.md §14.210 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.221 | docs/MANUAL_PLAN.md §10.199 | docs/AUDIO_PLAN.md §18 */
/** @spec docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @verifies docs/BACKLOG.md#O1-91 | docs/BACKLOG.md#O1-94 | docs/MOVEMENTS.md §§04–07, 23 | docs/ANIMATION.md §27 | docs/DAT.md §14.184 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.184 | docs/MANUAL_PLAN.md §10.161 */
/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { InstancedMesh, Mesh, type BufferGeometry, type Object3D } from 'three';
import { worldSky } from '@atg/shared';
import { expect, it } from 'vitest';
import { machine, titleOf } from './productionCases';
import { sections } from './frontCases';
import { isYard } from './architecture/yardOrders';
import { sectionOf } from './yardModels';
import { dockMachine } from './worksite/mount';

function batches(root: Object3D) {
  let triangles = 0, draws = 0, shadow = 0, casters = 0;
  root.traverseVisible(o => {
    if (!(o instanceof Mesh)) return;
    const g: BufferGeometry = o.geometry;
    const copies = o instanceof InstancedMesh ? o.count : 1;
    const count = (g.index?.count ?? g.getAttribute('position').count) * copies / 3;
    const calls = Array.isArray(o.material) ? g.groups.length : 1;
    draws += calls;
    triangles += count;
    if (o.castShadow) { shadow += count; casters += calls; }
  });
  return { draws, triangles, casters, shadow };
}

// The cost of the selected machine alone. Exercise a full pair of
// loading cycles at 30 Hz. Prepare the same moving sky before timing.
// No wall-clock threshold on shared runners. Device costs need a visit.
const sky = Array.from({ length: 1200 }, (_, i) =>
  worldSky({ id: 'yard', seed: 'yard', artificial: false, climate: 'temperate' }, i * 1000 / 30, 3600));

it.each([1, 2, 3])('fits the inspection budget including people and products at L%i', async level => {
  for (const b of sections(level)) {
    const actor = isYard(b.key) ? await sectionOf(b) : await machine(b, 17), berth = dockMachine(actor);
    try {
      const title = b.key + ' L' + titleOf(b);
      const cost = batches(berth);
      const us: number[] = [];
      for (let i = 0; i < sky.length; i++) {
        const start = performance.now();
        actor.tick(i / 30, 1, false, sky[i]);
        const end = performance.now();
        if (i >= 240) us.push((end - start) * 1000);
      }
      us.sort((a, b) => a - b);
      console.info('cost', JSON.stringify({ title, ...cost, median: +us[480]!.toFixed(2), p95: +us[912]!.toFixed(2) }));
      expect.soft(cost.draws, title).toBeLessThanOrEqual(10);
      expect.soft(cost.triangles, title).toBeLessThanOrEqual(20_000);
      expect(batches(berth), title).toEqual(cost);
    } finally { actor.dispose(); }
  }
}, 60_000);
