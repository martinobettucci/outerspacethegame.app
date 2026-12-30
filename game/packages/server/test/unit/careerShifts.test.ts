/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 */
/** @verifies docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 */
import { describe, expect, it } from 'vitest';
import type { PlanetDetail } from '../../src/services/planets.js';
import { industryShifts } from '../../src/db/proofIndustry.js';

type Site = [id: string, key: string, recipe: string | null, posts: number];

/** The reading of a world, limited to what the shift plan looks at. */
function world(sites: Site[], adults: number, stock: Record<string, number> = {}) {
  return {
    size: 'm', population: adults * 2, workforceAssignable: adults, storageUsedT: 0,
    deposits: [{ resource: 'ore' }],
    stock: Object.fromEntries(Object.entries(stock).map(([key, amount]) => [key, { amount }])),
    buildings: sites.map(([id, key, recipe, posts]) => ({
      id, key, recipe, status: 'active', level: 1, workforce: 0, runPct: 100, workforceOptimal: posts,
    })),
  } as unknown as PlanetDetail;
}

const foundry: Site[] = [
  ['ore', 'mine', 'extract:ore', 200],
  ['smelter', 'smelter', 'steel_h', 200],
  ['seam-a', 'mine', 'extract:uranium', 100],
  ['seam-b', 'mine', 'extract:uranium', 100],
  ['seam-c', 'mine', 'extract:carbon', 100],
];
const crewOf = (plan: ReturnType<typeof industryShifts>['plan']) =>
  Object.fromEntries(plan.map((p) => [p.site.id, p.workforce]));

describe('the shift plan of a prepared career', () => {
  it('puts one hand on every mine of traces it runs, before the lines take the town', () => {
    const { plan } = industryShifts(world(foundry, 150), { steel_h: 100 }, 5);
    const crew = crewOf(plan);
    expect(crew['seam-a']).toBe(1);
    expect(crew['seam-b']).toBe(1);
    // The lines take every other hand.
    expect(crew.ore! + crew.smelter!).toBeGreaterThanOrEqual(146);
    expect(Object.values(crew).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(150);
  });

  it('leaves no hand on a mine of traces it stops, even with adults to spare', () => {
    const { plan } = industryShifts(world(foundry, 900), { steel_h: 100 }, 5);
    const rows = Object.fromEntries(plan.map((p) => [p.site.id, p]));
    expect(rows['seam-c']).toMatchObject({ runPct: 0, workforce: 0 });
    expect(rows['seam-a']!.workforce).toBe(1);
  });

  it('crews the depots for the whole list, unless a story looks only so far ahead', () => {
    const stored: Site[] = [...foundry, ['store', 'depot', null, 100]];
    const goals = { steel_h: 2000 };
    expect(crewOf(industryShifts(world(stored, 150), goals, 5).plan).store).toBeGreaterThanOrEqual(70);
    const near = crewOf(industryShifts(world(stored, 150), goals, 5, 100).plan);
    // The depot only takes the odd hand the lines leave.
    expect(near.store).toBeLessThanOrEqual(1);
    expect(near.ore! + near.smelter!).toBeGreaterThanOrEqual(146);
  });
});
