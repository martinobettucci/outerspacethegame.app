/** @verifies docs/BACKLOG.md#O1 | docs/GAME_BOOK.md §17/26 | docs/ASSET_PIPELINE.md §10 | docs/DAT.md §12 | docs/DESIGN_SYSTEM.md §7/9 | docs/DESIGN_SYSTEM_APP.md §14 | docs/MANUAL_PLAN.md §10 */

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { PlanCamera } from './orbit';

describe('Planar tactical view', () => {
  it('starts on the historic equal tile centres', () => {
    const rig = new PlanCamera();
    rig.resize(900, 600, 148 / Math.SQRT2, 0, -20);
    const x = rig.project(1, 0),
      z = rig.project(0, 1);
    expect(x.x).toBeCloseTo(450 + 74);
    expect(z.x).toBeCloseTo(450 - 74);
    expect(x.y).toBeCloseTo(280 + 37);
    expect(z.y).toBeCloseTo(280 + 37);
  });

  it('inverts the GPU camera even with large coordinates, offsets, relief and rotation', () => {
    const rig = new PlanCamera({ x: 509012.15, z: 480006.106, minZoom: 0.08, maxZoom: 9 });
    for (const [w, h] of [
      [1440, 900],
      [1110, 738],
      [842, 617],
    ] as const) {
      rig.resize(w, h, 3.8, 29, -71);
      for (let yaw = -180; yaw <= 380; yaw += 30) {
        for (const tilt of [15, 30, 51, 78]) {
          rig.set({ yaw, tilt, zoom: 1.55 });
          const world = new Vector3(rig.view.x - 15.43, 2.9, rig.view.z + 7);
          const clip = world.clone().project(rig.camera);
          const pixel = rig.project(world.x, world.z, world.y);
          expect(pixel.x).toBeCloseTo(((1 + clip.x) * w) / 2, 6);
          expect(pixel.y).toBeCloseTo(((1 - clip.y) * h) / 2, 6);
          const p = rig.ground(pixel.x, pixel.y, world.y);
          expect(p.x).toBeCloseTo(world.x, 7);
          expect(p.z).toBeCloseTo(world.z, 7);
        }
      }
    }
  });

  it('keeps focus under the cursor during zoom and follows drag direction after orbit', () => {
    const rig = new PlanCamera({ yaw: 73, tilt: 26, minZoom: 0.33, maxZoom: 5 });
    rig.resize(700, 500, 40);
    const world = rig.ground(85, 243);
    rig.magnify(500, 85, 243);
    expect(rig.view.zoom).toBe(5);
    rig.pan(17, -4);
    const p = rig.project(world.x, world.z);
    expect(p.x).toBeCloseTo(102);
    expect(p.y).toBeCloseTo(239);
    rig.turn(482, -111);
    expect(rig.view.tilt).toBe(rig.minTilt);
    expect(rig.key('Home')).toBe(true);
    expect(rig.view).toEqual(rig.home);
    expect(rig.key('Enter')).toBe(false);
  });
});
