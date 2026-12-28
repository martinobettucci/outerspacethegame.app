/** @spec docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
/** @verifies docs/BACKLOG.md#O1-105 | docs/MOVEMENTS.md §§01–03, 30–31 | docs/ANIMATION.md §25 | docs/DAT.md §14.175 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.144, 14.176 | docs/MANUAL_PLAN.md §10.153 */
import { Box3, Mesh, Raycaster, Vector2, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { GENERATOR_KEYS, worldSky } from '@atg/shared';
import { generatorParts } from '../../i18n/generatorTools';
import { generatorVisit } from '../../../studies/yard/generatorTargets';
import { specimen } from '../../../studies/yard/specimen';
import { machine } from './productionCases';
import { accessible } from './pickFaces';
import { partsOf } from './jointSkin';
import { WorkLens } from './worksite/workLens';
import { dockMachine, machineTop } from './worksite/mount';
import { machinePartAt } from './worksite/waterPick';

it.each(GENERATOR_KEYS)('picks the visible %s faces with the gear turning and the covers on', async key => {
  const ray = new Raycaster();
  for (const level of [1, 2, 3]) {
    const actor = await machine(specimen(key, 'temperate', null, level, 1).building), berth = dockMachine(actor);
    try {
      const expected = generatorParts(key, level)!;
      const tags = new Map<string, string>();
      for (const { name } of partsOf(berth)) if (name !== 'foundation')
        tags.set(name, name.replace(/^flow-/, '').split('/')[0]!);
      expect([...new Set(tags.values())].sort()).toEqual([...expected].sort());
      const { finger: [x, y, wanted], list } = generatorVisit(key, level);
      expect(expected).toContain(list);
      const lens = new WorkLens(.92, machineTop(berth));
      lens.select('machine');
      for (let k = 0; k < 32; k++) {
        const sky = worldSky({ id: 'sky', seed: 'sky', artificial: false, climate: 'temperate' }, k * 2500, 3600);
        sky.wind = { heading: k * .6, speed: 1 };
        if (k > 18) sky.weather = 'thunderstorm';
        actor.tick(k * .14, k < 28 ? 1 : 0, k === 17, sky);
        berth.updateMatrixWorld(true);
        if (k === 5 || k === 27) {
          expect(accessible(berth, tags, expected.length)).toEqual([...expected].sort());
          expect(accessible(berth, tags, expected.length, 1218, 644)).toEqual([...expected].sort());
        }
        for (const [w, h] of [[1218, 644], [1104, 516], [866, 204], [756, 152]] as const) {
          lens.resize(w, h);
          for (const dx of [-.018, 0, .018]) for (const dy of [-.018, 0, .018]) {
            ray.setFromCamera(new Vector2(2 * (x + dx) * h / w, -2 * (y + dy)), lens.rig.camera);
            expect(machinePartAt(berth, ray), [key, level, w, h, k, dx, dy].join('/')).toBe(wanted);
          }
        }
      }
    } finally { actor.dispose(); }
  }
}, 30_000);


// The cell rack is in front of the inverters. A hit on the winding
// alone would still pass if it completely hid the turning fan.
it('shows the blades above the cell contacts from the opening angle', async () => {
  const ray = new Raycaster();
  for (const level of [1, 2, 3]) {
    const actor = await machine(specimen('solar_field', 'temperate', null, level, 1).building);
    const berth = dockMachine(actor), lens = new WorkLens(.92, machineTop(berth));
    try {
      lens.select('machine');
      berth.updateMatrixWorld(true);
      for (const [width, height] of [[1218, 644], [756, 152]] as const) {
        lens.resize(width, height);
        for (const id of level > 1 ? ['inverter', 'secondBank'] : ['inverter']) {
          let visible = 0;
          berth.traverse(mesh => {
            if (!(mesh instanceof Mesh)) return;
            for (const part of partsOf(mesh)) {
              if (part.name !== id + '/impeller' || part.count !== 36) continue;
              const points = part.geometry.getAttribute('position').array;
              const p = new Box3().setFromArray(points.subarray(3 * part.first, 3 * (part.first + part.count)))
                .getCenter(new Vector3()).applyMatrix4(mesh.matrixWorld).project(lens.rig.camera);
              const x = 2 * Math.round(p.x * width / 2) / width;
              const y = 2 * Math.round(p.y * height / 2) / height;
              if (Math.abs(x) >= 1 || Math.abs(y) >= 1) continue;
              ray.setFromCamera(new Vector2(x, y), lens.rig.camera);
              const hit = ray.intersectObject(berth, true)[0];
              if (hit?.object !== mesh || hit.faceIndex == null) continue;
              const i = hit.faceIndex * 3;
              if (i >= part.first && i < part.first + part.count) visible++;
            }
          });
          expect(visible, [level, id, height].join('/')).toBeGreaterThanOrEqual(4);
        }
      }
    } finally { actor.dispose(); }
  }
});
