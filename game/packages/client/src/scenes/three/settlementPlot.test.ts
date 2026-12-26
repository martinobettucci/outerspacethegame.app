/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 */
import { describe, expect, it } from 'vitest';
import { groundAprons, apronRadius } from './groundCraft';
import { deckScale } from './orbitalPlatform';
import { moorings } from './parcelLayout';
import { perimeterPosts } from './perimeterWatch';
import { colonyGrid, reliefField } from './planetRelief';
import { clearBank } from './portResponse';
import { settlementPlot, domeLift } from './settlementPlot';

const units = Array.from({ length: 48 }, (_, i) => ({ id: 'u' + String(i).padStart(2, '0'), key: 'cannon' as const, level: 1, powered: true }));
const ships = Array.from({ length: 14 }, (_, i) => ({ id: 's' + i, hullSize: (['s', 'm', 'l'] as const)[i % 3]!, hullCategory: i ? 'cargo' : 'personal' }));
const cases = [
  ...Array.from({ length: 24 }, (_, i) => [i + 1, false] as const),
  ...[8, 9, 10, 11, 12].map((n) => [n, true] as const),
];
/** Distance from a point to the nearest edge of a unit parcel. */
const toParcel = (p: { x: number; z: number }, s: { x: number; z: number }) =>
  Math.hypot(Math.max(0, Math.abs(p.x - s.x) - 0.5), Math.max(0, Math.abs(p.z - s.z) - 0.5));

describe('place of the settlement dome', () => {
  it.each(cases)('stands clear of everything on %i parcels (orbital deck: %s)', (count, artificial) => {
    const grid = colonyGrid(count);
    const plot = settlementPlot(grid, artificial);
    expect(settlementPlot(grid, artificial)).toEqual(plot);
    for (const site of grid.sites) expect(toParcel(plot, site)).toBeGreaterThan(plot.radius);
    expect(grid.site(plot.x, plot.z)).toBe(-1);
    const piers = moorings(grid, artificial, 12);
    for (const pier of piers) expect(Math.hypot(pier.x - plot.x, pier.z - plot.z)).toBeGreaterThan(plot.reach + 0.5);
    const posts = perimeterPosts(grid, units, piers, plot);
    expect(posts).toHaveLength(units.length);
    for (const post of posts) expect(Math.hypot(post.x - plot.x, post.z - plot.z)).toBeGreaterThan(plot.reach + 0.2);
    const aprons = groundAprons(grid, ships, posts.slice(0, 9), piers, plot);
    expect(aprons).toHaveLength(ships.length);
    for (const [i, a] of aprons.entries()) {
      expect(Math.hypot(a.x - plot.x, a.z - plot.z)).toBeGreaterThan(plot.reach + a.radius);
      expect(a.radius).toBe(apronRadius(ships.find((s) => s.id === a.id)!));
      expect(aprons.slice(0, i).some((b) => b.id === a.id)).toBe(false);
    }
    const bank = clearBank(grid, artificial ? [plot] : [], piers);
    if (bank) {
      const along = Math.abs(bank.yaw ? plot.z - bank.z : plot.x - bank.x) - 1.9 * bank.fit;
      const across = Math.abs(bank.yaw ? plot.x - bank.x : plot.z - bank.z) - 0.21;
      expect(Math.max(along, across)).toBeGreaterThan(plot.radius);
    }
    if (artificial) expect(Math.hypot(plot.x, plot.z) + plot.radius).toBeLessThan(1.99 * deckScale(grid.cols, grid.rows) + 0.09);
  });
  it.each([1, 4, 7, 12, 20])('rests on level ground that joins %i parcels, whatever the scan', (count) => {
    const grid = colonyGrid(count);
    const plot = settlementPlot(grid);
    for (const [seed, sample] of [[3, 0], [128, 1], [90210, 0.42]] as const) {
      const land = reliefField(grid, seed, () => sample, plot);
      for (let i = 0; i < 24; i++) {
        const q = (i / 24) * Math.PI * 2;
        for (const r of [0, 0.5, 1]) {
          const y = land.height(plot.x + Math.cos(q) * plot.reach * r, plot.z + Math.sin(q) * plot.reach * r);
          expect(y).toBeGreaterThan(-0.03);
          expect(y).toBeLessThan(0.01);
        }
      }
      // A person can walk from the porch to the nearest parcel.
      const corner = { x: grid.cols / 2, z: grid.rows / 2 };
      for (let t = 0; t <= 1; t += 0.1)
        expect(land.height(corner.x + (plot.x - corner.x) * t, corner.z + (plot.z - corner.z) * t)).toBeGreaterThan(-0.12);
      // The rest of the coast is untouched.
      const plain = reliefField(grid, seed, () => sample);
      expect(land.height(-grid.cols / 2 - 0.6, -grid.rows / 2 - 0.3)).toBe(plain.height(-grid.cols / 2 - 0.6, -grid.rows / 2 - 0.3));
    }
  });
});

describe('resting view', () => {
  const plot = settlementPlot(colonyGrid(10), false);
  it('stays where it was when the window already shows the dome', () => {
    expect(domeLift(plot, 340, 105)).toBe(0);
  });
  it('rises by the hidden part on a shallow window, within a limit', () => {
    const foot = ((plot.x + plot.z) * Math.SQRT1_2 + plot.reach) * 0.5 * 105;
    expect(domeLift(plot, foot - 20, 105)).toBeCloseTo(26);
    expect(domeLift(plot, 0, 105)).toBe(48);
  });
});
