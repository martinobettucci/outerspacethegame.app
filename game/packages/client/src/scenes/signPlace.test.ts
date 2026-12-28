/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O6-90 | docs/DAT.md §14.171 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.172 | docs/MANUAL_PLAN.md §10.150 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/BACKLOG.md#O1-72 | docs/DESIGN_SYSTEM_APP.md §§14.92, 14.99 */
import { describe, expect, it } from 'vitest';
import { signPlace } from './signPlace';
import { placeBeacons, siteCodes } from './workBeacons';
import { PlanCamera } from './three/orbit';
import { moorings, pierAt, pierDeck } from './three/parcelLayout';
import { deckScale } from './three/orbitalPlatform';
import { colonyGrid } from './three/planetRelief';
import { settlementPlot } from './three/settlementPlot';
import { frameColony, parcelMast, pierMast } from './three/surfaceFrame';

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
function resting(count: number, width: number, height: number, header = 62, berths = 0, artificial = false) {
  const grid = colonyGrid(count), plot = settlementPlot(grid, artificial);
  const piers = moorings(grid, artificial, berths);
  const rig = new PlanCamera({ minTilt: 22, maxTilt: 74, zoom: artificial ? .77 / deckScale(grid.cols, grid.rows) : 1 });
  frameColony(rig, grid, plot, piers, width, height, header);
  return { grid, plot, rig, piers };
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

describe.each([
  { name: '390 × 844 touch, header in its own row', width: 309, height: 253, header: 0 },
  { name: 'phone held sideways, with First steps', ...phone(863, 360), header: 65 },
  { name: 'small desk', ...bridge(1152, 720), header: 64 },
  { name: 'wide desk', ...bridge(1440, 900), header: 62 },
  { name: 'wide French rail, tall heading', width: 713, height: 262, header: 82 },
])('outer piers at rest · $name', ({ width, height, header }) => {
  it('leaves the selected waterworks and its number in the picture with the help present', () => {
    const h = height - (header && header < 82 ? 28 : 0);
    for (const count of [10, 11, 12]) {
      const { grid, rig } = resting(count, width, h, header);
      const positions = grid.sites.map(({ x, z }) => ({
        ...rig.project(x, z), top: rig.project(x, z, parcelMast).y,
      }));
      const site = { id: 'waterworks', tileIndex: 6, status: 'constructing' as const,
        completesAt: '2031-12-01T04:11:23.000Z' };
      const plots = new Map([[site.tileIndex, site]]);
      const mark = positions[site.tileIndex]!;
      const frame = { width, height: h, header };
      for (const selected of [null, site.id]) {
        const labels = placeBeacons(positions, plots, siteCodes([site], 99), selected, -1, [], frame);
        expect(labels).toMatchObject([{ code: '07', x: Math.round(mark.x), y: Math.round(mark.top) }]);
        expect(labels[0]!.y - 13).toBeGreaterThanOrEqual(header);
        expect(mark.y + 14).toBeLessThanOrEqual(h);
      }
    }
  });

  it.each([false, true])('fits the tops, whole targets and dome, including a partial row (orbital %s)', (orbital) => {
    const h = height - (header && header < 82 ? 28 : 0);
    for (const count of tiles) {
      for (const berths of [1, 4]) {
        const { grid, plot, rig, piers } = resting(count, width, h, header, berths, orbital);
        const why = count + ' parcels, ' + berths + ' piers';
        for (const p of piers) {
          const deck = rig.project(p.x, p.z, pierDeck);
          expect(rig.project(p.x, p.z, pierMast).y, why).toBeGreaterThan(header);
          expect(deck.x, why).toBeGreaterThanOrEqual(27);
          expect(deck.x, why).toBeLessThanOrEqual(width - 27);
          expect(deck.y, why).toBeGreaterThanOrEqual(header + 14);
          expect(deck.y, why).toBeLessThanOrEqual(h - 14);
          // As in the picker, first check the plot at ground level.
          const below = rig.ground(Math.round(deck.x), Math.round(deck.y));
          expect(grid.site(below.x, below.z), why).toBe(-1);
          const hit = rig.ground(deck.x, deck.y, pierDeck);
          expect(pierAt(piers, hit), why).toBe(piers.indexOf(p));
          expect(hit.x).toBeCloseTo(p.x);
          expect(hit.z).toBeCloseTo(p.z);
        }
        expect(rig.project(plot.x, plot.z).y + plot.reach * rig.scale / 2, why).toBeLessThan(h);
        for (const [i, p] of grid.sites.entries()) {
          const at = rig.project(p.x, p.z);
          expect(at.y, why).toBeGreaterThan(header);
          const hit = rig.ground(at.x, at.y);
          expect(grid.site(hit.x, hit.z)).toBe(i);
        }
      }
    }
  });
});

it.each(['mouse', 'touch'])('picks the projected deck with a %s after the frame changes', (pointerType) => {
  const { rig, grid, plot, piers } = resting(12, 309, 253, 0, 4);
  const surface = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 75.5, top: 118 }),
    focus() {}, setPointerCapture() {}, hasPointerCapture: () => false,
  });
  const picks: number[] = [];
  const detach = rig.attach(surface as unknown as HTMLElement, () => {}, {
    select(x, y) {
      const ground = rig.ground(x, y);
      if (grid.site(ground.x, ground.z) < 0) picks.push(pierAt(piers, rig.ground(x, y, pierDeck)));
    },
  });
  for (const [width, height, header] of [[309, 253, 0], [768, 262, 65], [940, 620, 62]] as const) {
    frameColony(rig, grid, plot, piers, width, height, header);
    for (const [i, pier] of piers.entries()) {
      const centre = rig.project(pier.x, pier.z, pierDeck);
      const event = { pointerType, pointerId: 7, isPrimary: true, button: 0, shiftKey: false,
        clientX: Math.round(centre.x + 75.5), clientY: Math.round(centre.y + 118) };
      for (const type of ['pointerdown', 'pointerup']) surface.dispatchEvent(Object.assign(new Event(type), event));
      expect(picks.pop()).toBe(i);
    }
  }
  detach();
  rig.set({ x: .3, z: -.1, yaw: 91, zoom: 1.8 });
  const moved = { ...rig.view };
  frameColony(rig, grid, plot, piers, 780, 320, 71);
  expect(rig.view).toEqual(moved);
  expect(pierAt(piers, { x: 0, z: 0 })).toBe(-1);
});
