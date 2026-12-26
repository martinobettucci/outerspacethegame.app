/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { expect, it } from 'vitest';
import { Color, Mesh, Box3 } from 'three';
import { crusaderDocks } from '@atg/shared';
import { buildVessel, hullSignature } from './vessels';
import { disposeTree, paint } from './atelier';

it('maps all three clamp bars to the actual count of docked ships, leaving the chart lightweight', () => {
  const make = (s: number, m: number, l: number) => ({
    hullCategory: 'combat',
    hullSize: 'l',
    crusader: { docks: { s, m, l } },
  });
  const vacant = make(0, 0, 0);
  const vessel = make(1, 2, crusaderDocks().l);
  expect(hullSignature(vacant)).not.toBe(hullSignature(vessel));
  const chart = buildVessel(vessel, false);
  expect(chart.getObjectByName('flying-berths')).toBeUndefined();
  disposeTree(chart);
  const read = (ship: ReturnType<typeof make>) => {
    const model = buildVessel(ship);
    try {
      const collars = model.getObjectByName('flying-berths')!;
      const mesh = collars.getObjectByName('lamps') as Mesh;
      expect(collars.userData.docked).toEqual(ship.crusader.docks);
      const box = new Box3().setFromObject(collars, true);
      expect(box.min.z).toBeGreaterThan(0.7);
      expect(box.max.z).toBeLessThan(1.6);
      const marked = [0, 0, 0],
        colors = mesh.geometry.getAttribute('color'),
        p = mesh.geometry.getAttribute('position');
      for (let i = 0; i < colors.count; i++) {
        if (new Color().fromBufferAttribute(colors, i).getHex() !== paint.amber) continue;
        const band = p.getX(i) > 0.5 ? 0 : p.getX(i) < -0.6 ? 2 : 1;
        marked[band]!++;
      }
      return marked;
    } finally {
      disposeTree(model);
    }
  };
  const empty = read(vacant);
  const full = read(vessel);
  // Each of the marked clamps contributes a six-sided box, two
  // triangles per side, three vertices per triangle to the merged mesh.
  expect(full.map((count, i) => (count - empty[i]!) / 36)).toEqual([1, 2, 6]);
});
