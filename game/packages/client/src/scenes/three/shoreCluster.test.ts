/** @verifies docs/BACKLOG.md#O1-43 | docs/OVERHAUL.md §O1.43 | docs/ASSET_PIPELINE.md §10.10 | docs/ANIMATION.md §9 | docs/DAT.md §14.44 | docs/MANUAL_PLAN.md §10.44 */
import * as T from 'three';
import { expect, describe, it } from 'vitest';
import { shoreCluster } from './shoreCluster';
import { coastline } from './landscape';
import { colonyGrid } from './planetRelief';
import { disposeTree } from './atelier';

describe('Native life, stone and wind near the camera', () => {
  for (const toxic of [false, true])
    it(toxic ? 'fruiting stalks' : 'fractured igneous rock', () => {
      const geometry = shoreCluster(toxic, 131);
      const position = geometry.getAttribute('position');
      expect(position.count / 3).toBeLessThan(355);
      expect(position.count / 3).toBeGreaterThan(120);
      for (const name of ['position', 'normal', 'color', 'uv']) {
        const attr = geometry.getAttribute(name);
        expect(attr.count).toEqual(position.count);
        expect(attr.array.every(Number.isFinite)).toBe(true);
      }
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.max.y).toBeLessThan(1.11);
      expect(geometry.boundingBox!.min.y).toBeLessThan(0);
      const repeat = shoreCluster(toxic, 131),
        other = shoreCluster(toxic, 15);
      expect(position.array).toEqual(repeat.getAttribute('position').array);
      expect(position.array).not.toEqual(other.getAttribute('position').array);
      for (const g of [geometry, repeat, other]) g.dispose();
    });
  for (const climate of ['poison', 'hot', 'cold', 'temperate'] as const)
    it('roots remain fixed in ' + climate, () => {
      const ground = coastline(colonyGrid(2), climate, 337);
      expect(Boolean(ground.sway)).toEqual(climate !== 'hot');
      const batch: T.InstancedMesh[] = [];
      ground.scenery.traverse((o) => {
        if (o instanceof T.InstancedMesh) batch.push(o);
      });
      expect(batch.length).toBeGreaterThanOrEqual(2);
      const before = batch.map((m) => m.instanceMatrix.version);
      ground.sway?.tick(43, false);
      ground.sway?.tick(44, true);
      expect(batch.map((m) => m.instanceMatrix.version)).toEqual(before);
      ground.sway?.dispose();
      disposeTree(ground.scenery);
    });
});
