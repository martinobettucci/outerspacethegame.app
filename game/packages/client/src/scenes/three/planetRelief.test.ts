/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */
import { describe, it, expect } from 'vitest';
import { geology, colonyGrid, servicePier, groundScans, reliefField } from './planetRelief';
import { PlanCamera } from './orbit';
import { initialScale } from './surfaceRuntime';

describe('Colony parcels and geology', () => {
  it('uses the same centres for picking, orientation and keyboard labels on partial rows', () => {
    for (const n of [0, 1, 7, 10, 12, 17, 20, 24]) {
      const grid = colonyGrid(n);
      const camera = new PlanCamera();
      camera.resize(1090, 572, initialScale, 0, -20);
      for (const tilt of [24, 30, 61])
        for (const yaw of [-74, 13.2, 45, 177, 291]) {
          camera.set({ tilt, yaw, zoom: 1.55 });
          for (const [i, p] of grid.sites.entries()) {
            const q = camera.project(p.x, p.z);
            const point = camera.ground(q.x, q.y);
            expect(grid.site(point.x, point.z)).toBe(i);
          }
        }
      expect(grid.site(grid.cols / 2, 0)).toBe(-1);
      expect(grid.site(-1 - grid.cols / 2, -1)).toBe(-1);
      if (n !== grid.cols * grid.rows)
        expect(grid.site((grid.cols - 1) / 2, (grid.rows - 1) / 2)).toBe(-1);
    }
  });
  it('anchors the first pad below the plaque without consuming a parcel or overlapping any secondary berth', () => {
    for (const n of [7, 10, 12, 17, 20, 24]) {
      const grid = colonyGrid(n);
      const camera = new PlanCamera();
      camera.resize(809, 550, initialScale, 0, -20);
      const piers = Array.from({ length: 60 }, (_, i) => servicePier(grid, i));
      const first = piers[0]!;
      const point = camera.project(first.x, first.z, 0.9);
      expect(point.y).toBeGreaterThan(66);
      expect(point.x).toBeLessThan(773);
      for (const [index, p] of piers.entries()) {
        expect(grid.site(p.x, p.z)).toBe(-1);
        for (const q of piers.slice(0, index))
          expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.97);
      }
    }
  });
  it('displaces peripheral terrain but leaves level foundations and a clear shore', () => {
    const grid = colonyGrid(17);
    const low = reliefField(grid, 128, () => 0),
      high = reliefField(grid, 128, () => 1);
    for (const { x, z } of grid.sites)
      for (const dx of [-0.47, 0.47])
        for (const dz of [-0.47, 0.47]) {
          expect(high.height(x + dx, z + dz)).toBeLessThan(0);
          expect(low.height(x + dx, z + dz)).toBeGreaterThan(-0.025);
        }
    const p = grid.cols / 2 + 0.92;
    expect(high.height(p, 0) - low.height(p, 0)).toBeGreaterThan(0.16);
    expect(low.height(p + 0.85, 0)).toBeLessThan(-0.5);
  });
  it('combines authored relief and normals, accounting for opposite Y and X signs', () => {
    const n = 8,
      len = n * n * 4;
    for (const climate of [...Object.keys(geology), 'basalt'] as (keyof typeof geology | 'basalt')[]) {
      const a = new Uint8ClampedArray(len).fill(113),
        h = a.slice(),
        t = a.slice();
      for (let i = 0; i < len; i += 4) t.set([211, 215, 210, 255], i);
      const { normal, heights } = groundScans(climate, a, h, t, n);
      expect(normal[0]! > 128).toBe(climate !== 'hot');
      expect(normal[1]! > 128).toBe(climate !== 'hot' && climate !== 'basalt');
      expect(normal[2]!).toBeGreaterThan(200);
      expect(heights[0]).toBeCloseTo(113 / 255);
      h[5] = 241;
      const cliff = groundScans(climate, a, h, undefined, n);
      expect(cliff.normal[0]!).toBeLessThan(118);
      expect(cliff.heights[1]!).toBeGreaterThan(heights[1]!);
      const bare = groundScans(climate, a, undefined, undefined, n);
      expect(Array.from(bare.normal.slice(0, 4))).toEqual([128, 128, 255, 255]);
    }
  });
});
