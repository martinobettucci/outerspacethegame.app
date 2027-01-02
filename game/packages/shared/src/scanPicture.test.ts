/** @spec docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 */
/** @verifies docs/BACKLOG.md#O2-42 | docs/GEAR_CATALOG.md §3 | docs/DAT.md §14.85 */
import { describe, expect, it } from 'vitest';
import { projectPlanetIntel, withScanPicture, type PlanetIntelFull } from './intel.js';
import type { IntelTier } from './types.js';

const full = (name: string, population: number): PlanetIntelFull => ({
  id: 'b', bodyType: 'planet', name, x: 1, y: 2, size: 's', climate: 'temperate',
  ownerId: 'o', ownerName: 'Owner', isStarter: false, tiles: 10, tilesUsed: 1,
  population, spaceportOpen: true, marketPairs: [], innateOffers: [],
  buildings: [{ key: 'warehouse', level: 1, status: 'active' }],
  demographicHistory: { deaths: { children: 0, actives: 0, seniors: 0 }, exodus: { children: 0, actives: 0, seniors: 0 } },
  quality: 'rich', deposits: [{ resource: 'iron', remainingT: 5, initialT: 9, dryAt: null }],
  techDna: { available: [], maxLevel: {} },
});
const then = projectPlanetIntel(3, full('Then', 1000));
const now = (tier: IntelTier) => projectPlanetIntel(tier, full('Now', 9000));
const takenAt = '2026-07-30T12:00:00.000Z';
const scan = { tier: 3 as IntelTier, takenAt, picture: then };

describe('a deep scan is a dated picture', () => {
  it('fills only the steps live sight does not reach, and says which', () => {
    const one = withScanPicture(now(1), scan)!;
    expect(one).toMatchObject({ tier: 3, name: 'Now', populationEstimate: 1000, scan: { takenAt, from: 2 } });
    const two = withScanPicture(now(2), scan)!;
    expect(two).toMatchObject({ tier: 3, populationEstimate: 9000, scan: { takenAt, from: 3 } });
    expect(two.buildings).toEqual(then.buildings);
  });
  it('gives way to live sight that reaches as far', () => {
    for (const tier of [3, 4] as const) expect(withScanPicture(now(tier), scan)).toEqual(now(tier));
  });
  it('is the whole reading out of every sight', () => {
    expect(withScanPicture(null, scan)).toEqual({ ...then, scan: { takenAt, from: 1 } });
  });
  it('never carries the fourth step', () => {
    for (const key of ['quality', 'deposits', 'techDna']) {
      expect(withScanPicture(null, scan)).not.toHaveProperty(key);
    }
  });
  it('keeps only the date of a scan made before pictures', () => {
    const old = { ...scan, picture: null };
    expect(withScanPicture(now(1), old)).toEqual({ ...now(1), scan: { takenAt, from: null } });
    expect(withScanPicture(null, old)).toBeNull();
  });
  it('changes nothing without a scan', () => {
    expect(withScanPicture(now(1), null)).toEqual(now(1));
    expect(withScanPicture(null, null)).toBeNull();
  });
});
