/** @verifies docs/BACKLOG.md#O1-72 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.99 | docs/DAT.md §14.82 | docs/DESIGN_GUIDE.md §2.2b */
import { describe, expect, it } from 'vitest';
import { projectPlanetIntel, type PlanetIntelFull } from '@atg/shared';
import { hasRuins, settlementLook } from './settlement';
import { ruinedWorld } from './RuinSurface';

const world = (over: Partial<Parameters<typeof settlementLook>[0]> = {}) => ({
  tiles: 6,
  population: 0,
  colonizedAt: null,
  buildings: [],
  ...over,
});
const ruin = { condition: { abandoned: true } as never };

describe('look of the settlement dome', () => {
  it('is living as soon as someone lives there, even with no building', () => {
    expect(settlementLook(world({ population: 1, colonizedAt: '2026-12-01' }))).toBe('living');
    expect(settlementLook(world({ population: 0.4 }))).toBe('living');
  });
  it('is derelict on a world its people left or lost, and among ruins', () => {
    expect(settlementLook(world({ colonizedAt: '2026-12-01' }))).toBe('derelict');
    expect(settlementLook(world({ buildings: [ruin] }))).toBe('derelict');
    expect(settlementLook(world({ ruins: true }))).toBe('derelict');
  });
  it('is living again after a resettlement, whatever ruins remain around', () => {
    expect(settlementLook(world({ population: 200, colonizedAt: '2026-12-20', buildings: [ruin, ruin] }))).toBe('living');
  });
  it('shows none on a world nobody ever settled, nor on a destroyed one', () => {
    expect(settlementLook(world())).toBeNull();
    expect(settlementLook(world({ buildings: [{ condition: undefined }] }))).toBeNull();
    expect(settlementLook(world({ tiles: 0, colonizedAt: '2026-12-01' }))).toBeNull();
  });
});

describe('ruins in a survey', () => {
  const nobody = { children: 0, actives: 0, seniors: 0 };
  const full: PlanetIntelFull = {
    id: 'far', bodyType: 'planet', name: 'Far', x: 0, y: 0, size: 's', climate: 'cold', ownerId: null, ownerName: null,
    isStarter: false, tiles: 5, tilesUsed: 2, population: 0, spaceportOpen: null, marketPairs: [], innateOffers: [],
    buildings: [{ key: 'mine', level: 2, status: 'active' }, { key: 'farm', level: 1, status: 'active' }],
    demographicHistory: { deaths: nobody, exodus: nobody }, quality: 'B', deposits: [],
    techDna: { available: [], maxLevel: {} },
  };
  it('needs the survey level that already lists the buildings', () => {
    expect([1, 2, 3, 4].map((tier) => hasRuins(projectPlanetIntel(tier as 1, full)))).toEqual([false, false, true, true]);
  });
  it('reads past residents when no building is left, and nothing on a wild world', () => {
    const bare = { ...full, buildings: [], tilesUsed: 0 };
    expect(hasRuins(projectPlanetIntel(4, bare))).toBe(false);
    for (const past of ['deaths', 'exodus'] as const)
      expect(hasRuins(projectPlanetIntel(3, { ...bare, demographicHistory: { ...full.demographicHistory, [past]: { ...nobody, seniors: 3 } } }))).toBe(true);
  });
  it('never applies to an owned or a destroyed world', () => {
    expect(hasRuins(projectPlanetIntel(4, { ...full, ownerId: 'someone' }))).toBe(false);
    expect(hasRuins(projectPlanetIntel(4, { ...full, tiles: 0 }))).toBe(false);
  });
  it('draws a still surface that claims no exact place', () => {
    const drawn = ruinedWorld(projectPlanetIntel(3, full));
    expect(settlementLook(drawn)).toBe('derelict');
    expect(drawn.buildings.map((b) => [b.key, b.level, b.tileIndex, b.workforce])).toEqual([['mine', 2, 0, 0], ['farm', 1, 1, 0]]);
    expect(drawn.population).toBe(0);
  });
});
