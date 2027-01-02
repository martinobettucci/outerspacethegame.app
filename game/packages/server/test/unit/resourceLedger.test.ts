/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @verifies docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 | docs/GAME_BOOK.md §§9–10 */
/** Every line that explains a rate comes from the operation that changed it. */
import { describe, expect, it } from 'vitest';
import { emptyWatch, REPAIR_STEEL_T_PER_HP, type ResourceId, type Residents } from '@atg/shared';
import { computeRates, type RatesInput, type RatesResult } from '../../src/sim/production.js';

const residents: Residents = {
  human: { children: 60, actives: 180, seniors: 50 },
  forged: { children: 0, actives: 70, seniors: 4 },
  vess: { children: 20, actives: 60, seniors: 15 },
};
const plenty: Partial<Record<ResourceId, number>> = {
  ore: 50, silicon: 40, water: 60, oxygen: 60, food_1: 40, food_2: 5, food_3: 30, med_1: 5, fuel_cells: 40,
  fuel_ion: 20, steel_l: 30, steel_h: 10, hydrogen: 40, carbon: 40, lithium: 20,
};
const crowd = (over: Partial<RatesInput> = {}): RatesInput => ({
  planetMultiplier: 1, population: 459, residents, breathesOxygen: true, storageCapT: 2_000,
  stocks: { ...plenty }, deposits: { ore: 1_000, silicon: 0 },
  industries: [
    { buildingId: 'mine', key: 'mine', level: 2, recipe: 'extract:ore', baseBatchesPerDay: 30, workforce: 20, runPct: 100 },
    { buildingId: 'dry', key: 'mine', level: 1, recipe: 'extract:silicon', baseBatchesPerDay: 30, workforce: 20, runPct: 100 },
    { buildingId: 'farm', key: 'farm', level: 1, recipe: 'food_1', baseBatchesPerDay: 6, workforce: 20, runPct: 100 },
    { buildingId: 'plant', key: 'smelter', level: 1, recipe: 'steel_l', baseBatchesPerDay: 6, workforce: 20, runPct: 100 },
  ],
  hoverFuelNeeds: { fuel_ion: 1.5 },
  hoverCrews: [{ watch: { ...emptyWatch(), human: 3, vess: 1, forged: 1 }, air: true }],
  repairSteelNeeds: 3, repairSteelVisitors: 1,
  ...over,
});
const sums = (r: RatesResult) => {
  const total: Partial<Record<ResourceId, number>> = {};
  for (const f of r.flows) {
    expect(f.tPerDay).toBeGreaterThanOrEqual(0);
    total[f.resource] = (total[f.resource] ?? 0) + (f.made ? f.tPerDay : -f.tPerDay);
  }
  return total;
};
const agrees = (r: RatesResult) => {
  const total = sums(r);
  expect(Object.keys(r.stockRates).length).toBeGreaterThan(0);
  for (const res of new Set([...Object.keys(r.stockRates), ...Object.keys(total)]) as Set<ResourceId>)
    expect(total[res] ?? 0, res).toBeCloseTo(r.stockRates[res] ?? 0, 9);
};
const of = (r: RatesResult, resource: ResourceId) => r.flows.filter((f) => f.resource === resource);

describe('the parts of a resource rate', () => {
  it('adds up to the rate for every resource, with everyone at the table', () => {
    const r = computeRates(crowd());
    agrees(r);
    const kinds = new Set(r.flows.map((f) => f.source.kind));
    expect([...kinds].sort()).toEqual(['building', 'hoverCrew', 'hoverFuel', 'people', 'repair', 'repairVisitor']);
    for (const people of ['human', 'forged', 'vess'])
      expect(r.flows.some((f) => f.source.kind === 'people' && f.source.people === people), people).toBe(true);
  });

  it('adds up when each stock runs out, one after the other, and when all do', () => {
    for (const gone of Object.keys(plenty) as ResourceId[]) agrees(computeRates(crowd({ stocks: { ...plenty, [gone]: 0 } })));
    agrees(computeRates(crowd({ stocks: {} })));
    agrees(computeRates(crowd({ stocks: { food_1: 5, silicon: 5 } })));
  });

  it('shares one draw of water between humans and Vess by their needs', () => {
    const r = computeRates(crowd({ hoverCrews: [], hoverFuelNeeds: {} }));
    const drink = (people: string) => of(r, 'water').filter((f) => f.source.kind === 'people' && f.source.people === people)
      .reduce((sum, f) => sum + f.tPerDay, 0);
    expect(drink('human') + drink('vess')).toBeCloseTo(r.popConsumption.water, 9);
    expect(drink('forged')).toBeCloseTo(r.popConsumption.coolant, 9);
    expect(drink('human')).toBeGreaterThan(drink('vess'));
  });

  it('leaves no line for a ship that could not be served', () => {
    const r = computeRates(crowd({ stocks: { ...plenty, fuel_ion: 0, water: 0 }, industries: [] }));
    agrees(r);
    expect(r.flows.filter((f) => f.source.kind === 'hoverFuel')).toEqual([]);
    expect(of(r, 'food_1').filter((f) => f.source.kind === 'hoverCrew')).toEqual([]);
  });

  it('keeps the steel of visitors apart from that of the owner', () => {
    const r = computeRates(crowd());
    const steel = (kind: string) => of(r, 'steel_l').filter((f) => f.source.kind === kind).reduce((s, f) => s + f.tPerDay, 0);
    expect(steel('repair')).toBeCloseTo(2, 9);
    expect(steel('repairVisitor')).toBeCloseTo(1, 9);
    expect(REPAIR_STEEL_T_PER_HP).toBeGreaterThan(0);
  });

  it('keeps a stopped building in the list, at zero', () => {
    const r = computeRates(crowd({ stocks: { ...plenty, ore: 2_000 } }));
    expect(of(r, 'ore').find((f) => f.source.kind === 'building' && f.source.id === 'mine')).toMatchObject({ made: true, tPerDay: 0 });
    // What a stopped factory asks for stays on the side of the uses.
    expect(of(r, 'ore').find((f) => f.source.kind === 'building' && f.source.id === 'plant')).toMatchObject({ made: false, tPerDay: 0 });
    agrees(r);
    // A deposit that is worked out gives a line and no rate.
    expect(of(computeRates(crowd()), 'silicon').find((f) => f.source.kind === 'building' && f.source.id === 'dry')?.tPerDay).toBe(0);
  });
});
