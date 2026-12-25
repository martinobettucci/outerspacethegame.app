/** @verifies docs/BACKLOG.md#O1-38 | docs/BACKLOG.md#O1-46 | docs/ASSET_PIPELINE.md §10.12 | docs/DESIGN_SYSTEM_APP.md §§5.1, 14.9, 14.80 | docs/MANUAL_PLAN.md §10.60 | docs/DAT.md §14.60 */
import { describe, expect, it, vi } from 'vitest';
import { PlanCamera } from './orbit';
import { frameScope, plotScope, sweepAngle, telescopeSweep } from './telescope';
import { chartZoom, frameHeight } from './chartLayout';
import { telescopeHaloRadiusPc } from '../rangeOverlays';

describe('scope of the selected instrument', () => {
  for (const [width, height] of [
    [1088, 663],
    [1200, 752],
    [1630, 912],
    [2180, 1360],
  ] as const) {
    it('can show all instrument grades with a side panel, ' + width + ' × ' + height, () => {
      for (const tilt of [24, 46, 78])
        for (const offset of [-162, 178, 206]) {
          const rig = new PlanCamera({ ...chartZoom, x: 499321, z: 654321, yaw: 237, tilt });
          rig.resize(width, height, Math.min(width / 138, height / frameHeight), offset, 0);
          const site = rig.view;
          for (const level of [1, 2, 3]) {
            const radius = telescopeHaloRadiusPc(level);
            rig.set({ zoom: frameScope(rig, radius) });
            const pixels = radius * rig.scale;
            const centre = rig.project(site.x, site.z);
            expect(centre.x - pixels).toBeGreaterThan(offset > 0 ? 326 : 0);
            expect(centre.x + pixels).toBeLessThan(width - (offset > 0 ? 0 : 318));
            expect(centre.y - pixels).toBeGreaterThan(55);
            expect(centre.y + pixels).toBeLessThan(height - 80);
            expect(rig.view).toEqual({ ...site, zoom: rig.view.zoom });
          }
        }
    });
  }
  it('uses the same radius and angle in the fallback and 3D views, without accumulating rotations', () => {
    const scope = { x: 301253, y: 877873, radiusPc: telescopeHaloRadiusPc(2) };
    const camera = new PlanCamera({ x: scope.x, z: scope.y, yaw: 120, tilt: 55, ...chartZoom });
    camera.resize(1112, 657, 6, -162, 0);
    camera.set({ zoom: frameScope(camera, scope.radiusPc) });
    const geometry = telescopeSweep(scope);
    expect(geometry.geometry.parameters.radius).toBe(scope.radiusPc);
    expect(geometry.userData.scope).toEqual(scope);
    const lineTo = vi.fn(),
      save = vi.fn(),
      restore = vi.fn(),
      stroke = vi.fn();
    const ink = {
      lineTo,
      save,
      restore,
      stroke,
      moveTo: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
    } as unknown as CanvasRenderingContext2D;
    for (const seconds of [0, 3.8, 150.5, 30, 0]) {
      const angle = sweepAngle(seconds);
      geometry.rotation.z = angle;
      geometry.updateMatrixWorld(true);
      const tip = geometry.position.clone().set(scope.radiusPc, 0, 0).applyMatrix4(geometry.matrixWorld);
      const head = camera.project(tip.x, tip.z, tip.y);
      lineTo.mockClear();
      plotScope(ink, camera, geometry.userData.scope, angle);
      const at = lineTo.mock.calls[191]!;
      expect(at[0]).toBeCloseTo(head.x, 4);
      expect(at[1]).toBeCloseTo(head.y, 4);
    }
    expect(save).toHaveBeenCalledTimes(5);
    expect(restore).toHaveBeenCalledTimes(5);
    expect(stroke).toHaveBeenCalledTimes(10);
    geometry.geometry.dispose();
    geometry.material.dispose();
  });
});
