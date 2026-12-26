/** @verifies docs/BACKLOG.md#O1-57 | docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.99 */
import { describe, expect, it } from 'vitest';
import { signPlace } from './signPlace';
import { PlanCamera } from './three/orbit';
import { colonyGrid } from './three/planetRelief';
import { domeLift, settlementPlot } from './three/settlementPlot';
import { initialScale } from './three/surfaceRuntime';

/** Picture left to the ground: the bridge takes its rail and ribbon, the
 * colony its side panel and card rack (surface.css, bridge.css). */
const bridge = (width: number, height: number) => ({
  width: width - (width <= 1180 ? 75 : Math.min(188, Math.max(151, width * 0.1144))) - Math.min(380, Math.max(314, width * 0.24)),
  height: height - 56 - 194,
});
/** A phone shows the whole layout, 1280 px wide (DESIGN_SYSTEM_APP §7). */
const phone = (width: number, height: number) => bridge(1280, Math.round((1280 * height) / width));
const sizes = [[1280, 534], [844, 390], [390, 844], [768, 1024], [1440, 900]] as const;
const screens = [
  ...sizes.map(([w, h]) => ({ name: `${w}×${h} picture`, width: w, height: h })),
  { name: '1280×534 window', ...bridge(1280, 534) },
  // The same, with a few pixels more of chrome.
  { name: '1280×534 window, taller chrome', width: bridge(1280, 534).width, height: bridge(1280, 534).height - 10 },
  { name: '844×390 phone', ...phone(844, 390) },
  { name: '390×844 phone', ...phone(390, 844) },
  { name: '768×1024 window', ...bridge(768, 1024) },
  { name: '1440×900 window', ...bridge(1440, 900) },
];
const tiles = Array.from({ length: 24 }, (_, i) => i + 1);

/** The view at rest, as `createSurface` frames it on natural ground. */
function resting(count: number, width: number, height: number) {
  const grid = colonyGrid(count), plot = settlementPlot(grid);
  const rig = new PlanCamera({ minTilt: 22, maxTilt: 74 });
  rig.resize(width, height, initialScale, 0, -20 - domeLift(plot, height / 2 + 20, initialScale * rig.home.zoom));
  return { grid, plot, rig };
}
/** Whether any of the parcel, from its ground to its roof, reaches `inside`
 * pixels into the picture. */
function seen(rig: PlanCamera, site: { x: number; z: number }, inside: number) {
  const corners = [0, 0.76].flatMap((up) =>
    [[-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]].map(([dx, dz]) => rig.project(site.x + dx!, site.z + dz!, up)));
  const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y);
  return Math.max(...xs) > inside && Math.min(...xs) < rig.width - inside && Math.max(...ys) > inside && Math.min(...ys) < rig.height - inside;
}

describe.each(screens)('signs of the resting view, $name', ({ width, height }) => {
  it.each([false, true])('holds the sign of every parcel in view inside the picture (work plate: %s)', (busy) => {
    const lost: string[] = [], shown: string[] = [];
    for (const count of tiles) {
      const { grid, rig } = resting(count, width, height);
      for (const [index, site] of grid.sites.entries()) {
        const at = { ...rig.project(site.x, site.z), top: rig.project(site.x, site.z, 0.76).y };
        const { x, y } = signPlace(at, { width, height }, busy, rig.view);
        const where = `tile ${index + 1}/${count} at ${Math.round(x)},${Math.round(y)}`;
        // A corner that only touches an edge may go either way.
        if (seen(rig, site, 0.5)) {
          if (x < 30 || x > width - 30 || y < 12 || y > height - 12) lost.push(where);
        } else if (!seen(rig, site, -0.5) && x > -20 && x < width + 20 && y > -12 && y < height + 12) shown.push(where);
      }
    }
    expect(lost).toEqual([]);
    expect(shown).toEqual([]);
  });
});

describe('the port of the first parcel on a phone held sideways', () => {
  it.each([10, 11, 12])('rests below the header on a home world of %i parcels', (count) => {
    for (const taller of [0, 4, 6, 10]) {
      const { width, height } = phone(863, 360);
      const { grid, plot, rig } = resting(count, width, height - taller);
      const site = grid.sites[0]!;
      const at = { ...rig.project(site.x, site.z), top: rig.project(site.x, site.z, 0.76).y };
      const { x, y } = signPlace(at, { width, height: height - taller }, false, rig.view);
      expect(y).toBe(84);
      expect(x).toBeGreaterThan(at.x - (at.y - at.top));
      expect(x).toBeLessThanOrEqual(at.x);
      // The camera has not moved: the dome is still whole.
      expect(rig.project(plot.x + plot.reach * Math.SQRT1_2, plot.z + plot.reach * Math.SQRT1_2).y).toBeLessThanOrEqual(height - taller);
    }
  });
});
