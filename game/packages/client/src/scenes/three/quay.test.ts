/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
/** @verifies docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 | docs/DESIGN_SYSTEM_APP.md §14.183 */
import { describe, expect, it } from 'vitest';
import { LAND_LEVEL_BY_SIZE } from '@atg/shared';
import { groundAprons } from './groundCraft';
import { moorings, type ParcelPoint } from './parcelLayout';
import { perimeterPosts } from './perimeterWatch';
import { colonyGrid, reliefField } from './planetRelief';
import { clearBank } from './portResponse';
import { offRect, QUAY, quayFloor, quayPlots, quayRects, quayReserve, quayState, type Rect } from './quay';
import { settlementPlot } from './settlementPlot';
import { SHIPPING_LANE_RULES as LANE, shippingLanes } from './shippingLanes';
import { seaSurface } from './sky/swell';

const units = Array.from({ length: 48 }, (_, i) => ({ id: 'u' + String(i).padStart(2, '0'), key: 'cannon' as const, level: 1, powered: true }));
const ships = Array.from({ length: 14 }, (_, i) => ({ id: 's' + i, hullSize: (['s', 'm', 'l'] as const)[i % 3]!, hullCategory: i ? 'cargo' : 'personal' }));
/** The draw of `server/src/gen/rolls.ts`. */
const TILE_RANGES = { s: [4, 8], m: [6, 12], l: [10, 20] } as const;
// Each number of plots that the draw can give, at each level that its size allows.
const cases = (['s', 'm', 'l'] as const).flatMap((size) => {
  const [low, high] = TILE_RANGES[size];
  return Array.from({ length: high - low + 1 }, (_, i) =>
    Array.from({ length: LAND_LEVEL_BY_SIZE[size] }, (_, k) => [size, low + i, k + 1] as const)).flat() as (readonly [string, number, number])[];
});
const away = (rects: readonly Rect[], p: ParcelPoint) => Math.min(...rects.map((r) => offRect(r, p.x, p.z)));

describe('place of the artificial land', () => {
  it.each(cases)('covers nothing on a world of size %s with %i plots and %i on the shore', (_size, count, cells) => {
    const grid = colonyGrid(count), rects = quayRects(grid, cells), [deck] = rects;
    // Natural plots, the dome and its square.
    for (const s of grid.sites) {
      expect(s.x + 0.5 <= deck!.minX || s.x - 0.5 >= deck!.maxX || s.z + 0.5 <= deck!.minZ - QUAY.gap + 0.01).toBe(true);
    }
    const dome = settlementPlot(grid);
    expect(away(rects, dome)).toBeGreaterThan(dome.reach);
    // Service piers keep the room of the largest structure from the first day.
    const piers = moorings(grid, false, 12);
    expect(piers).toHaveLength(12);
    for (const p of piers) expect(away(quayRects(grid, QUAY.most), p)).toBeGreaterThan(0.53);
    expect(moorings(grid, false, 3)).toEqual(piers.slice(0, 3));
    // Garrison, parked ships and the emergency column make way.
    const posts = perimeterPosts(grid, units, piers, dome, rects);
    expect(posts).toHaveLength(units.length);
    for (const p of posts) expect(away(rects, p)).toBeGreaterThanOrEqual(0.21);
    const aprons = groundAprons(grid, ships, posts.slice(0, 9), piers, dome, rects);
    expect(aprons).toHaveLength(ships.length);
    for (const a of aprons) expect(away(rects, a)).toBeGreaterThanOrEqual(a.radius);
    const bank = clearBank(grid, [], piers, rects);
    if (bank) for (let i = -10; i <= 10; i++) {
      const u = (i / 10) * 1.9 * bank.fit;
      expect(away(rects, { x: bank.x + (bank.yaw ? 0 : u), z: bank.z + (bank.yaw ? u : 0) })).toBeGreaterThan(0.2);
    }
  });

  it('keeps the boats and their wake off the deck', () => {
    let sailed = 0;
    for (const count of [3, 6, 9, 12, 16]) for (const seed of [1, 33, 90210]) for (const cells of [1, 2, 3]) {
      const grid = colonyGrid(count), rects = quayRects(grid, cells), field = reliefField(grid, seed);
      const floor = quayFloor(rects)!;
      const lanes = shippingLanes(grid.cols, grid.rows, seed, (x, z) =>
        rects.some((r) => offRect(r, x, z) < QUAY.water) ? 0 : Math.min(field.height(x, z), floor(x, z)));
      for (const lane of lanes) {
        sailed++;
        const u = Math.sin(lane.heading), v = -Math.cos(lane.heading);
        for (let step = 0; step <= 40; step++) for (const side of [-1, 0, 1]) {
          const along = (step / 40) * lane.span, off = side * LANE.halfWidth;
          expect(away(rects, { x: lane.x + along * u - off * v, z: lane.z + along * v + off * u })).toBeGreaterThan(QUAY.water - 0.1);
        }
      }
    }
    expect(sailed).toBeGreaterThan(0);
  });

  it('clears the crest of the highest wave', () => {
    const sea = seaSurface();
    sea.set({ inPort: 1, heading: 0.4, gale: 1 } as never);
    let crest = -Infinity;
    for (let t = 0; t < 200; t += 0.7) {
      sea.time(t);
      for (let x = -6; x <= 6; x += 0.5) crest = Math.max(crest, sea.height(x, 3));
    }
    expect(crest).toBeGreaterThan(0.05);
    expect(-0.51 + crest).toBeLessThan(QUAY.under - 0.05);
  });

  it('opens deep water at the edge and leaves the rest of the shore alone', () => {
    const grid = colonyGrid(9), rects = quayRects(grid, 2), floor = quayFloor(rects)!, [deck] = rects;
    expect(floor((deck!.minX + deck!.maxX) / 2, deck!.maxZ)).toBeLessThan(-0.6);
    expect(floor(deck!.maxX + 2, deck!.maxZ + 2)).toBe(Infinity);
    for (const s of grid.sites) expect(floor(s.x, s.z)).toBeGreaterThan(-0.01);
    expect(quayFloor(quayRects(grid, 0))).toBeUndefined();
    const [first] = quayPlots(grid);
    expect(quayReserve(grid, first!.x, first!.z)).toBe(false);
  });

  it('draws the open plots, and one more cell while works are on', () => {
    const land = (level: number, status: string, upgradeTo?: number) => quayState({ key: 'artificial_land', level, status, upgradeTo });
    expect(quayState(null)).toEqual({ plots: 0, cells: 0, works: false });
    expect(land(1, 'constructing')).toEqual({ plots: 0, cells: 1, works: true });
    expect(land(2, 'active')).toEqual({ plots: 2, cells: 2, works: false });
    expect(land(1, 'constructing', 2)).toEqual({ plots: 1, cells: 2, works: true });
    expect(land(3, 'demolishing')).toEqual({ plots: 2, cells: 3, works: true });
  });
});
