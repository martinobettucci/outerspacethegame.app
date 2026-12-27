/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/DAT.md §14.145 */
/** @verifies docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** The forecast of a team is the rule of the server, run on what Apply will leave. */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, ALL_BUILDING_KEYS, type BuildingKey } from './buildings.js';
import { computeRates, type IndustryState, type RatesInput } from './production.js';
import { jobsOptimal } from './popv2.js';
import { recipesForBuilding } from './recipes.js';
import { emptyResidents } from './residents.js';
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';
import { draftShift, settleShift, type ShiftInput } from './shiftRule.js';

const plenty = Object.fromEntries(ALL_RESOURCE_IDS.map((r) => [r, 10_000])) as Record<ResourceId, number>;
const residents = { ...emptyResidents(), human: { children: 0, actives: 40_000, seniors: 0 } };

const post = (key: BuildingKey, level: 1 | 2 | 3, recipe: string): IndustryState => ({
  buildingId: 'b', key, level, recipe,
  baseBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel![level - 1]!,
  workforce: 100, runPct: 100, staffedDays: 30,
});

const world = (posts: IndustryState[], more: Partial<ShiftInput> = {}, rates: Partial<ShiftInput['world']> = {}): ShiftInput => ({
  world: {
    planetMultiplier: 1, population: 40_000, residents, storageCapT: undefined as never,
    stocks: plenty, deposits: Object.fromEntries(ALL_RESOURCE_IDS.map((r) => [r, 1_000])), ...rates,
  } as ShiftInput['world'],
  posts, services: [], repairs: [], storageBaseT: 1_000_000, depotBonusT: 0,
  actives: 40_000, assigned: posts.reduce((n, p) => n + p.workforce, 0), attending: 0,
  ...more,
});

/** What the server computes for one industry whose team has just changed. */
const served = (line: IndustryState, input: ShiftInput) => computeRates({
  ...input.world, team: { forged: 0, vess: 0 }, storageCapT: input.storageBaseT, industries: [line],
} as RatesInput);

const industries = ALL_BUILDING_KEYS.filter((k) => BUILDINGS[k].batchesPerDayByLevel)
  .flatMap((key) => recipesForBuilding(key).map((recipe) => ({ key, recipe })));
const recipeOf = (recipe: { id: string; extraction?: boolean }) => (recipe.extraction ? 'extract:ore' : recipe.id);

describe('The forecast of a team (§14.140)', () => {
  it('lists every industry of the catalogue', () => {
    expect(new Set(industries.map((i) => i.key))).toEqual(
      new Set(ALL_BUILDING_KEYS.filter((k) => BUILDINGS[k].batchesPerDayByLevel)));
  });

  it.each(industries)('is the figure of the rule for every level of the $key ($recipe.id)', ({ key, recipe }) => {
    for (const level of [1, 2, 3] as const) {
      const input = world([post(key, level, recipeOf(recipe))]);
      const optimal = jobsOptimal(key, level, 40_000);
      for (const [workforce, runPct] of [[optimal, 100], [Math.round(optimal / 5), 100], [optimal, 40], [0, 100], [optimal, 0]] as const) {
        const next = draftShift(input, { buildingId: 'b', workforce, runPct });
        const line = { ...input.posts[0]!, workforce, runPct, ...(workforce !== 100 && { staffedDays: 0 }) };
        expect(settleShift(next).rates).toEqual(served(line, input));
      }
    }
  });

  it('names the limit the order will meet', () => {
    const limit = (input: ShiftInput, workforce: number, runPct = 100) =>
      settleShift(draftShift(input, { buildingId: 'b', workforce, runPct })).rates.industries[0]!.limiting;
    const smelter = world([post('smelter', 1, recipesForBuilding('smelter')[0]!.id)]);
    const full = jobsOptimal('smelter', 1, 40_000);
    expect(limit(smelter, full)).toBe('ok');
    expect(limit(smelter, Math.round(full / 5))).toBe('understaffed');
    expect(limit(smelter, full, 0)).toBe('paused');
    const [input] = Object.keys(recipesForBuilding('smelter')[0]!.inputs);
    expect(limit(world(smelter.posts, {}, { stocks: {} }), full)).toBe(`input:${input}`);
    expect(limit(world(smelter.posts, { storageBaseT: 100 }), full)).toBe('storage_full');
    const mine = world([post('mine', 1, 'extract:ore')], {}, { deposits: { ore: 0 } });
    expect(limit(mine, 100)).toBe('deposit_dry');
  });

  it('counts the hands already posted elsewhere and the training of a new team', () => {
    const line = post('smelter', 1, recipesForBuilding('smelter')[0]!.id);
    const input = world([line], { actives: 1_000, assigned: 900 });
    const next = draftShift(input, { buildingId: 'b', workforce: 300, runPct: 100 });
    expect(next.assigned).toBe(1_100);
    expect(next.posts[0]).toMatchObject({ workforce: 300, staffedDays: 0 });
    expect(settleShift(next).rates.industries[0]!.effBatchesPerDay)
      .toBeCloseTo(served({ ...line, workforce: 300 * 1_000 / 1_100, staffedDays: 0 }, input).industries[0]!.effBatchesPerDay, 8);
    expect(draftShift(input, { buildingId: 'b', workforce: 100, runPct: 40 }).posts[0]!.staffedDays).toBe(30);
  });

  it('adds a building under works to say what it will give', () => {
    const line = post('smelter', 2, recipesForBuilding('smelter')[0]!.id);
    const input = world([], { assigned: 100 });
    const next = draftShift(input, { buildingId: 'b', workforce: 100, runPct: 100 }, line);
    expect(next.posts).toHaveLength(1);
    expect(next.assigned).toBe(100);
  });
});
