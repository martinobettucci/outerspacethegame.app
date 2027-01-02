/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 | docs/DAT.md §14.145 */
/** @verifies docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** The forecast of a team is the rule of the server, run on what Apply will leave. */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, ALL_BUILDING_KEYS, type BuildingKey } from './buildings.js';
import { computeRates, type IndustryState, type RatesInput, type RatesResult } from './production.js';
import { GENERIC_MINE } from './genericMine.js';
import { efficiency } from './formulas.js';
import { jobsOptimal } from './popv2.js';
import { recipesForBuilding } from './recipes.js';
import { emptyResidents } from './residents.js';
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';
import { chassisCapacity, workshopCrew } from './chassis.js';
import { articleRate, lineCrew, siteRate } from './serviceCrew.js';
import { draftShift, settleShift, suppliedRates, type ShiftInput } from './shiftRule.js';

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

describe('A character at work', () => {
  it.each(industries)('accelerates the batches of $key ($recipe.id) including its forecast, never its yield', ({ key, recipe }) => {
    const line = post(key, 1, recipeOf(recipe));
    const input = world([line]);
    const before = settleShift(input).rates.industries[0]!;
    expect(before.effBatchesPerDay).toBeGreaterThan(0);
    const held = { ...line, postBonus: 0.1 };
    const after = settleShift(world([held])).rates.industries[0]!;
    expect(after.effBatchesPerDay).toBeCloseTo(before.effBatchesPerDay * 1.1, 10);
    const draft = draftShift(world([], { assigned: line.workforce }), { buildingId: 'b', workforce: line.workforce, runPct: 100 }, held);
    expect(settleShift(draft).rates.industries[0]).toEqual(after);
  });

  it('still consumes the deposit, leaves trace alone, and stops on a pause or exhausted deposit', () => {
    const mine = { ...post('mine', 1, 'extract:ore'), postBonus: 0.12 };
    const mineRates = (deposits: { ore?: number }, runPct = 100) =>
      settleShift(world([{ ...mine, runPct }], {}, { deposits })).rates;
    const active = mineRates({ ore: 500 });
    expect(active.depositRates.ore).toBeCloseTo(-active.industries[0]!.effBatchesPerDay);
    expect(mineRates({}).industries[0]!.effBatchesPerDay).toBe(2);
    expect(mineRates({ ore: 0 }).industries[0]!.effBatchesPerDay).toBe(0);
    expect(mineRates({ ore: 500 }, 0).industries[0]!.effBatchesPerDay).toBe(0);
  });

  it('keeps the range post out of the equipment clock even with a short crew', () => {
    const input = world([], { services: [{ key: 'obs_station', id: 's', level: 1, workforce: 1, postBonus: 0.12 }] });
    const { crewed } = settleShift(input);
    const crew = crewed.crews.obs_station!.rate;
    expect(crew).toBeLessThan(1);
    expect(siteRate(crewed.rates, 'obs_station', 's')).toBeCloseTo(crew * 1.12);
    expect(articleRate(crewed.rates, 'obs_station', 's')).toBe(crew);
  });

  it('keeps the crew reading, adds only the tonnes of the held depot and charges for extra repairs', () => {
    const services = (['depot', 'clinic', 'residential', 'telescope', 'obs_station', 'workshop', 'stargate_yard',
      'artificial_planet_yard', 'terraformer', 'spaceport', 'shipyard', 'warehouse'] as const)
      .map((key) => ({ key, id: key + '-a', workforce: 10_000, postBonus: 0.1, level: 1 as const }));
    const input = world([], { storageBaseT: 100, depotBonusT: 800, services: [
      ...services, { key: 'depot', level: 3, workforce: 10_000 },
    ], repairs: [{ full: false, wear: 1, top: 10, guest: true }] });
    const { crewed } = settleShift(input);
    expect(crewed.storageCapT).toBeCloseTo(920);
    expect(crewed.repairHp[0]).toBeCloseTo(11);
    expect(crewed.repairSteelNeeds).toBeGreaterThan(settleShift({ ...input, services: [] }).crewed.repairSteelNeeds);
    for (const { key } of services) {
      expect(crewed.crews[key]?.rate).toBe(1);
      if (['spaceport', 'shipyard', 'warehouse'].includes(key)) {
        expect(crewed.rates[key] ?? 1).toBe(1);
        expect(crewed.rates.posts?.[key + '-a']).toBe(0.1);
      } else if (key !== 'depot') expect(siteRate(crewed.rates, key)).toBeCloseTo(1.1);
      expect(articleRate(crewed.rates, key, key + '-a')).toBeCloseTo(key === 'spaceport' ? 1.1 : 1);
      expect(articleRate(crewed.rates, key, key + '-b')).toBe(1);
    }
  });
});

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

describe('An industry needs a team (O5.38)', () => {
  it.each(industries)('takes the last hand off $key ($recipe.id) and brings one back', ({ key, recipe }) => {
    for (const level of [1, 2, 3] as const) {
      const input = world([{ ...post(key, level, recipeOf(recipe)), postBonus: 0.1 }]);
      const draft = (workforce: number) => settleShift(draftShift(input, { buildingId: 'b', workforce, runPct: 100 })).rates;
      const off = draft(0);
      expect(off.industries[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0, workforceU: 0 });
      const entries = off.flows.filter(f => f.source.kind === 'building');
      expect(entries.some(f => f.made)).toBe(true);
      expect(entries.every(f => f.tPerDay === 0)).toBe(true);
      expect(Object.values(off.depositRates).every(n => n === 0)).toBe(true);
      for (const count of [1, 30, 5000]) {
        const working = draft(count).industries[0]!;
        const bell = efficiency(count / jobsOptimal(key, level, input.world.population));
        expect(working.effBatchesPerDay).toBeCloseTo(input.posts[0]!.baseBatchesPerDay * 1.1 * bell, 10);
      }
    }
  });

  it('does not staff a saved post with residents who have all retired', () => {
    const input = world([{ ...post('waterworks', 3, 'water'), workforce: 1 }], { actives: 0 }, {
      population: 10, residents: { ...emptyResidents(), human: { children: 0, actives: 0, seniors: 10 } },
    });
    const off = settleShift(input);
    expect(off.hands).toBe(0);
    expect(off.rates.industries[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
  });

  it('uses presence at work, keeps the service floor and preserves a fractional shift', () => {
    const input = world([post('waterworks', 3, 'water')], {
      services: [{ key: 'spaceport', level: 1, workforce: 0 }], attending: 100,
    });
    const lesson = settleShift(input);
    expect(lesson.crewed.rates.spaceport).toBeCloseTo(efficiency(0));
    expect(lesson.rates.industries[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    const part = settleShift({ ...input, attending: 99.9 }).rates.industries[0]!;
    expect(part.workforceU).toBeLessThan(0.0005);
    expect(part.effBatchesPerDay).toBeGreaterThan(0);
    const forged = { ...emptyResidents(), forged: { children: 0, actives: 100, seniors: 0 } };
    const away = world([post('waterworks', 3, 'water')], { actives: 100 }, {
      population: 100, residents: forged, stocks: { ...plenty, fuel_cells: 0 },
    });
    const sleep = settleShift(away);
    expect(sleep.hands).toBe(0);
    expect(sleep.rates.industries[0]).toMatchObject({ limiting: 'no_team', effBatchesPerDay: 0 });
    expect(settleShift({ ...away, world: { ...away.world, stocks: plenty } }).rates.industries[0]!.effBatchesPerDay).toBeGreaterThan(0);
  });

  it('keeps military orders and repairs at the bottom of their curve, separately from chassis', () => {
    const shop = { key: 'workshop' as const, level: 1 as const, workforce: 28 };
    const away = settleShift(world([], { services: [shop], assigned: 28, attending: 28 }));
    const { team, rates } = away.crewed;
    for (const key of ['military_district', 'weapon_foundry'] as const) {
      expect(lineCrew({ ...shop, key }, team).rate).toBe(efficiency(0));
    }
    expect(siteRate(rates, 'workshop')).toBe(efficiency(0));
    expect(chassisCapacity([{ ...shop, workforce: shop.workforce * away.hands }], team.population)).toBe(0);
    expect(workshopCrew([shop], team.population, away.hands)).toMatchObject({ state: 'empty', crew: 28 });
  });

  it('keeps a second, empty smelter from taking a share of scarce ore in transit', () => {
    const feed = { ...post('mine', 1, 'extract:ore'), buildingId: 'seam', runPct: 10 };
    const staff = post('smelter', 3, 'steel_l');
    const empty = { ...staff, buildingId: 'other', workforce: 0 };
    const run = (posts: IndustryState[]) => settleShift(world(posts, {}, { stocks: { carbon: 100 } })).rates;
    const solo = run([feed, staff]);
    expect(solo.industries[1]!.effBatchesPerDay).toBeGreaterThan(0);
    expect(solo.industries[1]!.limiting).toBe('input:ore');
    for (const next of [run([feed, staff, empty]), run([empty, feed, staff])]) {
      expect(next.stockRates).toEqual(solo.stockRates);
      expect(next.industries.find(i => i.buildingId === staff.buildingId)).toEqual(solo.industries[1]);
      expect(next.industries.find(i => i.buildingId === empty.buildingId)).toMatchObject({
        limiting: 'no_team', effBatchesPerDay: 0,
      });
    }
  });

  it('stops every running food, keeping the choice of lines and both sides of their ledger', () => {
    const field = post('farm', 3, 'food_1');
    field.lines = [{ recipe: 'food_1', on: true }, { recipe: 'food_2', on: true }, { recipe: 'food_3', on: false }];
    const input = world([field], { attending: 100 });
    const result = settleShift(input).rates;
    expect(result.industries[0]!.lines!.map(l => [l.effBatchesPerDay, l.limiting]))
      .toEqual([[0, 'no_team'], [0, 'no_team'], [0, 'stopped']]);
    const entries = result.flows.filter(f => f.source.kind === 'building');
    expect(entries.map(f => f.resource).sort()).toEqual(['carbon', 'food_1', 'food_2', 'phosphor', 'sulfur', 'water']);
    expect(entries.every(f => f.tPerDay === 0)).toBe(true);
    const lines = settleShift({ ...input, attending: 0 }).rates.industries[0]!.lines!;
    expect(lines.map(l => l.effBatchesPerDay > 0)).toEqual([true, true, false]);
  });
});

/** @verifies docs/BACKLOG.md#O5-47 | docs/DESIGN_SYSTEM_APP.md §14.216 */
describe('What an order is worth once supplied (§14.216)', () => {
  const crewed = (line: IndustryState, workforce = 35, runPct = 90) => ({ ...line, workforce, runPct });
  const farm = (more: Partial<IndustryState> = {}): IndustryState => ({ ...crewed(post('farm', 1, 'food_2')), ...more });
  /** A world that lacks these goods: none in store, none arriving. */
  const lacking = (goods: ResourceId[]) => ({ stocks: { ...plenty, ...Object.fromEntries(goods.map((r) => [r, 0])) }, deposits: {} });
  const of = (rates: RatesResult, resource: ResourceId, id = 'b') => rates.flows
    .filter((f) => f.resource === resource && f.source.kind === 'building' && f.source.id === id)
    .reduce((sum, f) => sum + f.tPerDay, 0);
  /** The same order on a world that lacks nothing. */
  const full = (line: IndustryState) => settleShift(world([line])).rates;

  it.each([[35, 90], [50, 100], [5, 5]])('gives what %i hands at %i %% make of a good that is missing', (workforce, runPct) => {
    const line = farm({ workforce, runPct });
    const input = world([line], {}, lacking(['sulfur']));
    expect(of(settleShift(input).rates, 'food_2')).toBe(0);
    const supplied = suppliedRates(input, 'b');
    for (const good of ['food_2', 'sulfur', 'carbon', 'water'] as const)
      expect(of(supplied, good)).toBeCloseTo(of(full(line), good), 9);
  });

  it('supplies every missing good, of every line that runs, and of no stopped line', () => {
    const two = post('farm', 2, 'food_1');
    const lines = [{ recipe: 'food_1' as const, on: true }, { recipe: 'food_2' as const, on: true }];
    const line = { ...two, lines };
    const input = world([line], {}, lacking(['sulfur', 'phosphor', 'carbon']));
    const supplied = suppliedRates(input, 'b');
    expect(of(supplied, 'food_1')).toBeGreaterThan(0);
    expect(of(supplied, 'food_2')).toBeCloseTo(of(supplied, 'food_1'), 9);
    const half = { ...line, lines: [lines[0]!, { ...lines[1]!, on: false }] };
    const stopped = suppliedRates(world([half], {}, lacking(['sulfur', 'phosphor'])), 'b');
    expect(of(stopped, 'food_2')).toBe(0);
    expect(of(stopped, 'sulfur')).toBe(0);
    expect(of(stopped, 'food_1')).toBeCloseTo(of(full(half), 'food_1'), 9);
  });

  it.each([[1], [0.9]])('has room for what it makes in a store filled to %f', (share) => {
    const line = crewed(post('smelter', 1, 'steel_l'), 50, 100);
    const input = world([line], { storageBaseT: 100 }, { stocks: { ore: 50 * share, carbon: 50 * share } });
    expect(of(settleShift(input).rates, 'steel_l')).toBeLessThan(of(full(line), 'steel_l'));
    expect(of(suppliedRates(input, 'b'), 'steel_l')).toBeCloseTo(of(full(line), 'steel_l'), 9);
    const ring = { ...post('mine', 3, GENERIC_MINE.recipe), workforce: 0 };
    expect(suppliedRates(world([ring], { storageBaseT: 100 }, { stocks: { ore: 100 }, deposits: {} }), 'b')
      .industries[0]!.effBatchesPerDay).toBe(GENERIC_MINE.totalPerDay);
  });

  it('changes nothing of what an order or the ground holds itself', () => {
    const none = (line: IndustryState, deposits = {}) =>
      suppliedRates(world([line], {}, { ...lacking(['sulfur']), deposits }), 'b').industries[0]!;
    expect(none(farm({ workforce: 0 }))).toMatchObject({ effBatchesPerDay: 0, limiting: 'no_team' });
    expect(none(farm({ runPct: 0 }))).toMatchObject({ effBatchesPerDay: 0 });
    expect(none(post('mine', 1, 'extract:ore'), { ore: 0 })).toMatchObject({ effBatchesPerDay: 0, limiting: 'deposit_dry' });
    expect(suppliedRates(world([]), 'b').industries).toEqual([]);
  });

  it('leaves the hands, the spare parts of the Forged and the given world as they are', () => {
    const forged = { ...residents, forged: { ...residents.forged, actives: 40_000 }, human: { children: 0, actives: 0, seniors: 0 } };
    const line = crewed(post('farm', 1, 'food_3'), 50, 100);
    const input = world([line], {}, { ...lacking(['silicon']), residents: forged });
    const before = structuredClone(input);
    const real = settleShift(input);
    expect(real.maintained).toBeLessThan(1);
    const expected = computeRates({ ...real.rateInput, stocks: plenty, storageCapT: Infinity });
    expect(suppliedRates(input, 'b').industries[0]!.effBatchesPerDay).toBeCloseTo(expected.industries[0]!.effBatchesPerDay, 9);
    expect(input).toEqual(before);
  });
});
