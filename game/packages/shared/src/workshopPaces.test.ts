/** @verifies docs/BACKLOG.md#O1-134 | docs/DAT.md §14.249 */
import { describe, expect, it } from 'vitest';
import { WORKSHOP_CHASSIS_PER_DAY } from './chassis.js';
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';
import { emptyResidents } from './residents.js';
import { crewNeeded } from './serviceCrew.js';
import type { ShiftInput } from './shiftRule.js';
import { REPAIR_FRACTION_PER_HOUR, REPAIR_LEVEL_MULT } from './wear.js';
import { workshopPaces } from './workshopPaces.js';

const stocks = Object.fromEntries(ALL_RESOURCE_IDS.map((r) => [r, 10_000])) as Record<ResourceId, number>;
const population = 40_000;
const world = (level: 1 | 2 | 3, workforce: number): ShiftInput => ({
  world: {
    planetMultiplier: 1, population, storageCapT: undefined as never, stocks,
    residents: { ...emptyResidents(), human: { children: 0, actives: population, seniors: 0 } },
    deposits: Object.fromEntries(ALL_RESOURCE_IDS.map((r) => [r, 1_000])),
  } as ShiftInput['world'],
  posts: [], services: [{ id: 'shop', key: 'workshop', level, workforce, staffedDays: 30 }], repairs: [],
  storageBaseT: 1_000_000, depotBonusT: 0, actives: population, assigned: workforce, attending: 0,
});
const levels = [1, 2, 3] as const;
const full = (level: 1 | 2 | 3) => crewNeeded('workshop', level, population);

describe('the paces of a workshop', () => {
  it.each(levels)('gives the whole service of level %i with a full crew', (level) => {
    const paces = workshopPaces(world(level, full(level)), 'shop')!;
    expect(paces.repair).toBeCloseTo(Math.min(1, REPAIR_FRACTION_PER_HOUR * 24 * REPAIR_LEVEL_MULT[level - 1]!), 6);
    expect(paces.forged).toBeCloseTo(WORKSHOP_CHASSIS_PER_DAY[level - 1]!, 1);
    expect(paces.article).toBeCloseTo(1, 6);
  });
  it('slows the three of them with a tenth of the crew', () => {
    const best = full(1), input = world(1, best);
    const before = workshopPaces(input, 'shop')!, after = workshopPaces(input, 'shop', Math.round(best / 10))!;
    expect(after.repair).toBeLessThan(before.repair);
    expect(after.forged).toBeLessThan(before.forged);
    expect(after.article).toBeLessThan(before.article);
  });
  it('slows the Forged alone past the best crew', () => {
    const best = full(2), input = world(2, best);
    const before = workshopPaces(input, 'shop')!, after = workshopPaces(input, 'shop', best * 2)!;
    expect(after.forged).toBeLessThan(before.forged);
    expect(after.repair).toBeCloseTo(before.repair, 6);
    expect(after.article).toBeCloseTo(before.article, 6);
  });
  it('reads the crew in place without touching the world it is given', () => {
    const best = full(3), input = world(3, best), kept = structuredClone(input);
    expect(workshopPaces(input, 'shop', best)).toEqual(workshopPaces(input, 'shop'));
    workshopPaces(input, 'shop', 1);
    expect(input).toEqual(kept);
  });
  it('knows nothing of another building', () => {
    expect(workshopPaces(world(1, 10), 'mine')).toBeNull();
  });
});
