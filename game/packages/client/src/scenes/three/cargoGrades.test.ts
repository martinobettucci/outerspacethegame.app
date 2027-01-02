/** @verifies docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | docs/DESIGN_SYSTEM.md §6/9 | docs/DESIGN_SYSTEM_APP.md §5.1/14.6 | docs/MANUAL_PLAN.md §5 */
import { Box3, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { disposeTree } from './atelier';
import { buildVessel } from './vessels';

describe('Expanded freighter holds', () => {
  for (const hullSize of ['s', 'm', 'l']) {
    it.each([true, false])('adds visible racks on Cargo ' + hullSize + ' with detail %s', (fine) => {
      const racks = [0, 1, 2].map((cargo) => {
        const vessel = buildVessel({ hullCategory: 'cargo', hullSize, upgrades: { cargo },
          accessories: hullSize === 's' ? [] : ['cargo_netting_enhanced'] }, fine);
        try {
          let vertices = 0;
          vessel.traverse((part) => {
            if (part instanceof Mesh) vertices += part.geometry.getAttribute('position').count;
          });
          return { vertices, bottom: new Box3().setFromObject(vessel, true).min.y };
        } finally {
          disposeTree(vessel);
        }
      });
      for (const i of [1, 2]) {
        expect(racks[i]!.vertices).toBeGreaterThan(racks[i - 1]!.vertices);
        expect(racks[i]!.bottom).toBeLessThan(racks[i - 1]!.bottom);
      }
    });
  }
});
