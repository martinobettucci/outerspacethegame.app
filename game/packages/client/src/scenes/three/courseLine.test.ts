/** @verifies docs/BACKLOG.md#O1-64 | docs/FLIGHT.md §8/9/21 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM_APP.md §14.96 | docs/MANUAL_PLAN.md §10.78 */
import { ORBIT_PERIOD, orbitLane } from './chartOrbit';
import { describe, expect, it } from 'vitest';
import type { GalaxyBody, ShipView } from '../../api';
import { courseStart, destinationReach } from '../courseSight';
import { chartFootprints } from './chartLayout';
import { shipMarker } from './chartTraffic';
import { PlanCamera } from './orbit';
import { between, COURSE_MARGIN_PX, frameCourse, type OpenGlass, type Spot } from './courseLine';

const glass: OpenGlass = { left: 0, top: 70, right: 360, bottom: 690 };
function chart(view: Partial<{ x: number; z: number; zoom: number; yaw: number; tilt: number }> = {}) {
  const rig = new PlanCamera({ x: 5000, z: 5000, yaw: 100, tilt: 46, minZoom: 0.002, maxZoom: 8, ...view });
  rig.resize(1160, 790, 8.2, 172, 0);
  return rig;
}
const seen = (rig: PlanCamera, p: Spot, margin = COURSE_MARGIN_PX) => {
  const at = rig.project(p.x, p.y);
  return at.x >= glass.left + margin - 0.01 && at.x <= glass.right - margin + 0.01 &&
    at.y >= glass.top + margin - 0.01 && at.y <= glass.bottom - margin + 0.01;
};

describe('course framing', () => {
  it('puts both ends in the open glass at any length and bearing', () => {
    for (const pc of [2, 35, 260, 4000, 90_000])
      for (let bearing = 0; bearing < 360; bearing += 30) {
        const rig = chart({ yaw: 17 });
        const a = { x: 50_000, y: 60_000 },
          turn = (bearing * Math.PI) / 180;
        const b = { x: a.x + pc * Math.cos(turn), y: a.y + pc * Math.sin(turn) };
        rig.set(frameCourse(rig, a, b, glass, 0.0001));
        expect(rig.view.yaw).toBe(17);
        expect(rig.view.tilt).toBe(46);
        if (rig.view.zoom > 0.002) for (const end of [a, b]) expect(seen(rig, end), `${pc} pc at ${bearing}`).toBe(true);
      }
  });
  it('centres the course and does not dive on a short hop', () => {
    const rig = chart({ zoom: 0.6 });
    const a = { x: 5000, y: 5000 }, b = { x: 5003, y: 5000 };
    rig.set(frameCourse(rig, a, b, glass, 0.002));
    expect(rig.view.zoom).toBe(1.5);
    const middle = rig.project(5001.5, 5000);
    expect(middle.x).toBeCloseTo(180, 5);
    expect(middle.y).toBeCloseTo(380, 5);
  });
  it('keeps a closer view that the player chose when both ends fit in it', () => {
    const rig = chart({ zoom: 3 });
    expect(frameCourse(rig, { x: 5000, y: 5000 }, { x: 5002, y: 5000 }, glass, 0.002).zoom).toBe(3);
  });
  it('accepts a course that ends where it starts', () => {
    const pose = frameCourse(chart(), { x: 9, y: 9 }, { x: 9, y: 9 }, glass, 0.002);
    expect(Object.values(pose).every(Number.isFinite)).toBe(true);
  });
  it('glides from the first view to the last one', () => {
    const a = { x: 0, z: 0, yaw: 10, tilt: 40, zoom: 2 }, b = { x: 90, z: -30, yaw: 10, tilt: 40, zoom: 0.25 };
    expect(between(a, b, 0)).toMatchObject({ x: 0, z: 0, zoom: 2 });
    const end = between(a, b, 1);
    for (const key of ['x', 'z', 'zoom'] as const) expect(end[key]).toBeCloseTo(b[key], 9);
    let last = 2;
    for (let t = 0.1; t < 1; t += 0.1) {
      const { zoom } = between(a, b, t);
      expect(zoom).toBeLessThan(last);
      last = zoom;
    }
  });
  // What the chart really draws, not only the two points: a sun is far larger
  // than a point, and a hull at a world circles it.
  it('keeps the sun and the orbiting hull whole on every open glass', () => {
    const home = { id: 'h', bodyType: 'planet', size: 'm', x: 5000, y: 5000 } as GalaxyBody;
    const ship = { id: 's', hullCategory: 'cargo', hullSize: 's', x: 5000, y: 5000, dockedBodyId: 'h', accessories: [], upgrades: {}, conversions: {} } as unknown as ShipView;
    const marker = shipMarker(ship, false);
    for (const [width, height, open] of [
      [1160, 790, { left: 0, top: 70, right: 360, bottom: 690 }],
      [1750, 960, { left: 0, top: 70, right: 918, bottom: 860 }],
      [1070, 600, { left: 0, top: 80, right: 322, bottom: 500 }],
      [1110, 470, { left: 0, top: 60, right: 310, bottom: 373 }],
    ] as const)
      for (let bearing = 0; bearing < 360; bearing += 24) {
        const sun = { id: 'k', bodyType: 'star', starClass: 's', x: 5000 + 40 * Math.cos(bearing), y: 5000 + 40 * Math.sin(bearing) } as GalaxyBody;
        const rig = new PlanCamera({ x: 5000, z: 5000, yaw: 150, tilt: 46, minZoom: 0.002, maxZoom: 8 });
        rig.resize(width, height, 8.2, 0, 0);
        rig.set(frameCourse(rig, courseStart(ship, [home, sun], 0), { x: sun.x, y: sun.y, reach: destinationReach(sun) }, open, 0.002));
        const discs = chartFootprints(rig, [home, sun]);
        // One whole turn of the orbit, name plate under the globe included.
        const world = discs[0]!, hull = marker.fit(rig, ship);
        const plate = { x: 0, y: world.r + 20, w: 130, h: 36 };
        const turn = Array.from({ length: 12 }, (_, i) => orbitLane(world, 0, 1, hull, (i * ORBIT_PERIOD) / 12, plate));
        for (const [name, d, r] of [['sun', discs[1]!, discs[1]!.r], ...turn.map((at) => ['hull', at, at.r] as const)] as const) {
          const where = `${name} at ${bearing} on ${width}x${height}`;
          expect(d.x - r, where).toBeGreaterThanOrEqual(open.left - 0.01);
          expect(d.x + r, where).toBeLessThanOrEqual(open.right + 0.01);
          expect(d.y - r, where).toBeGreaterThanOrEqual(open.top - 0.01);
          expect(d.y + r, where).toBeLessThanOrEqual(open.bottom + 0.01);
        }
      }
  });
});
