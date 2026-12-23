/** @verifies docs/BACKLOG.md#O1 | docs/DESIGN_SYSTEM_APP.md §14.6–§14.7 | docs/OVERHAUL.md §O6.7 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
import { describe, expect, it } from 'vitest';
import { Box3, Vector3, InstancedMesh, Mesh } from 'three';
import { buildVessel } from './vessels';
import { disposeTree } from './atelier';
import { aperture } from './aperture';

describe('Optical packages', () => {
  for (const level of [1, 2, 3]) {
    it('deploys two articulated solar wings on grade ' + level, () => {
      const vessel = buildVessel({ hullCategory: 'probe', hullSize: null, probeLevel: level });
      const box = () => new Box3().setFromObject(vessel, true).getSize(new Vector3());
      let cells = 0,
        skins = new Set<string>();
      vessel.traverse((o) => {
        if (o instanceof Mesh) {
          if (o.userData.skin) skins.add(o.userData.skin);
          for (const name of Object.keys(o.geometry.attributes))
            expect(o.geometry.getAttribute(name).array.every(Number.isFinite)).toBe(true);
        }
        if (o instanceof InstancedMesh) cells += o.count;
      });
      expect(cells).toEqual([200, 480, 576][level - 1]);
      expect(skins.size).toBe(3);
      expect(!!vessel.getObjectByName('boom-shoulder')).toBe(level === 3);
      expect(!!vessel.getObjectByName('dish-gimbal')).toBe(level > 1);
      const span = box();
      expect(span.z).toBeGreaterThan(3.55);
      vessel.userData.pose(0, 0);
      expect(box().z).toBeLessThan(1.2);
      for (let i = 1; i <= 16; i++) {
        vessel.userData.pose(i * 0.25, i / 16);
        expect(box().toArray().every(Number.isFinite)).toBe(true);
      }
      vessel.userData.pose(0, 1);
      expect(box().distanceTo(span)).toBeLessThan(0.000001);
      disposeTree(vessel);
    });
  }
  it('suppresses an exit flash until the crossing and releases both quads', () => {
    for (const exit of [false, true]) {
      const glow = aperture(exit);
      expect(glow.update(0)).toBe(true);
      expect(glow.mesh.visible).toBe(!exit);
      expect(glow.update(0.18)).toBe(true);
      expect(glow.mesh.visible).toBe(true);
      expect(glow.update(1.4)).toBe(false);
      expect(glow.mesh.visible).toBe(false);
      disposeTree(glow.mesh);
    }
  });
});
