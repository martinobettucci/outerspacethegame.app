/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 */
/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O2-39 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/OVERHAUL.md §O6.19 | docs/DESIGN_GUIDE.md §4.2 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 */
import { describe, expect, it } from 'vitest';
import { CHASSIS_COST, CHASSIS_PARTS_T, chassisCapacity, OVERHAUL_COST, serviceChassis, WEAR_PER_DAY, wearChassis, workshopDay } from './chassis.js';
import { NEW_TEAM_LOSS, nextTeamDay, teamMix, teamWork } from './mixedTeams.js';
import { jobsOptimal } from './popv2.js';
import { emptyResidents, residentTotals, type Residents } from './residents.js';
import { EFFICIENCY_MU } from './formulas.js';
import { computeRates, type IndustryState } from './production.js';
import { SeededStream } from './rng.js';

const mix = (): Residents => ({
  human: { children: 40, actives: 120, seniors: 60 },
  forged: { children: 0, actives: 100, seniors: 10 },
  vess: { children: 40, actives: 80, seniors: 30 },
});
const plenty = { steel_l: 10, silicon: 10, fuel_cells: 10 };

describe('wear and workshop of the Forged', () => {
  it('wears the chassis in service, faster without parts, and never one on standby', () => {
    expect(wearChassis(mix(), 1, 1).forged).toEqual({ children: 0, actives: 99, seniors: 11 });
    expect(wearChassis(mix(), 1, 0).forged.actives).toBeCloseTo(100 * (1 - WEAR_PER_DAY.neglected), 9);
    expect(wearChassis(mix(), 0, 0).forged).toEqual(mix().forged);
    expect(residentTotals(wearChassis(mix(), 0.5, 0.5)).seniors).toBeGreaterThan(residentTotals(mix()).seniors);
    expect(wearChassis(mix(), 1, 1).human).toEqual(mix().human);
  });

  it('needs staff, and works more at each level', () => {
    const staffed = (level: 1 | 2 | 3) => [{ level, workforce: Math.round(0.7 * jobsOptimal('workshop', level, 500)) }];
    expect(chassisCapacity([], 500)).toBe(0);
    expect(chassisCapacity([{ level: 3, workforce: 0 }], 500)).toBe(0);
    const [one, two, three] = [1, 2, 3].map((level) => chassisCapacity(staffed(level as 1), 500));
    expect(one).toBeGreaterThanOrEqual(3);
    expect(two).toBeGreaterThan(one!);
    expect(three).toBeGreaterThan(two!);
  });

  it('overhauls first, then builds, and pays for exactly that', () => {
    const day = workshopDay({ worn: 3.9, order: 50, capacity: 5, stock: plenty, room: 100 });
    expect(day).toMatchObject({ overhauled: 3.9, built: 1.1, hold: null });
    expect(day.bill.steel_l).toBeCloseTo(3.9 * OVERHAUL_COST.steel_l + 1.1 * CHASSIS_COST.steel_l, 12);
    expect(day.bill.silicon).toBeCloseTo(3.9 * OVERHAUL_COST.silicon + 1.1 * CHASSIS_COST.silicon, 12);
    expect(day.bill.fuel_cells).toBeCloseTo(1.1 * CHASSIS_COST.fuel_cells, 12);
    const after = serviceChassis(mix(), day);
    expect(after.forged.actives).toBeCloseTo(105, 12);
    expect(after.forged.seniors).toBeCloseTo(6.1, 12);
  });

  it('names what holds the next chassis', () => {
    const ask = (extra: object) => workshopDay({ worn: 0, order: 5, capacity: 10, stock: plenty, room: 100, ...extra });
    expect(ask({ stock: { ...plenty, fuel_cells: 2.2 * CHASSIS_COST.fuel_cells } })).toMatchObject({ built: 2.2, hold: 'fuel_cells' });
    expect(ask({ room: 1.5 })).toMatchObject({ built: 1.5, hold: 'room' });
    expect(ask({ capacity: 0 })).toMatchObject({ built: 0, hold: 'workshop' });
    expect(ask({ capacity: 0, order: 0 }).hold).toBeNull();
    expect(ask({})).toMatchObject({ built: 5, hold: null });
  });
});

describe('teams', () => {
  it('counts a difference for the hands that have it', () => {
    const team = teamMix(mix(), 1);
    expect(team).toEqual({ forged: 100 / 300, vess: 80 / 300 });
    expect(teamMix(mix(), 0)).toEqual({ forged: 0, vess: 80 / 200 });
    expect(teamMix(emptyResidents(), 1)).toEqual({ forged: 0, vess: 0 });
    expect(teamWork(team, 0, 1).output).toBeCloseTo(1 - NEW_TEAM_LOSS * 0.6, 12);
    expect(teamWork(team, 2, 1)).toEqual({ output: 1 + 0.04 / 3, inputs: 1 });
    expect(teamWork(team, 9, 0).output).toBe(1);
    expect(teamWork(team, 9, 1).inputs).toBeCloseTo(1 - 0.06 * (80 / 300), 12);
  });
  it('changes nothing for humans, whatever the day', () => {
    for (const day of [0, 0.5, 1, 4, Infinity]) expect(teamWork({ forged: 0, vess: 0 }, day, 1)).toEqual({ output: 1, inputs: 1 });
  });
  it('announces its next change once', () => {
    expect([0, 1, 3.9, 4, 50].map(nextTeamDay)).toEqual([1, 4, 4, null, null]);
  });
});

describe('silicon sharing at an empty store', () => {
  const world = (arrivals: number, forged = 1000, farm = 2, cells = 5, several = false, storedCells = 100) => {
    const residents = emptyResidents();
    residents.forged.actives = forged;
    residents.vess.actives = 1000;
    // Fix each effective shift at the peak so these tests isolate the silicon allocation.
    const industry = (key: string, recipe: string, batches: number, level: 1 | 3 = 1): IndustryState => ({
      buildingId: key, key, recipe, level, baseBatchesPerDay: batches,
      workforce: jobsOptimal(key, level, forged + 1000) * EFFICIENCY_MU, runPct: 100,
    });
    const field = industry('farm', 'food_3', farm, several ? 3 : 1);
    if (several) {
      field.lines = [{ recipe: 'food_3', on: true }, { recipe: 'food_1', on: true }, { recipe: 'food_2', on: true }];
    }
    return computeRates({
      residents, population: forged + 1000, planetMultiplier: 1, storageCapT: 1e6,
      stocks: { water: 100, carbon: 100, fuel_cells: storedCells, crystal_hot: 100, phosphor: 100, sulfur: 100 },
      deposits: { silicon: 1e6 },
      industries: [industry('mine', 'extract:silicon', arrivals), field, industry('refinery', 'cells_from_hot', cells)],
    });
  };

  it('serves parts first and gives the farm and cell plant the same fraction of their requests', () => {
    const r = world(1000 * CHASSIS_PARTS_T + 3.5);
    expect(r.maintained).toBeCloseTo(1, 12);
    expect(r.popConsumption.parts).toBeCloseTo(r.popNeeds.parts, 12);
    expect(r.industries[1]!.effBatchesPerDay).toBeCloseTo(1, 12);
    expect(r.industries[2]!.effBatchesPerDay).toBeCloseTo(2.5, 12);
    expect(r.industries[2]!.limiting).toBe('input:silicon');
  });

  it('keeps the full parts allowance even when the industry shortage is below one part per million', () => {
    const r = world(1000 * CHASSIS_PARTS_T + 7 - 1e-6);
    expect(r.maintained).toBeCloseTo(1, 12);
    expect(r.stockRates.silicon).toBeCloseTo(0, 12);
  });

  it('gives every arrival to parts when even those run short', () => {
    const r = world(250 * CHASSIS_PARTS_T);
    expect(r.maintained).toBeCloseTo(0.25, 12);
    expect(r.popConsumption.parts).toBeCloseTo(250 * CHASSIS_PARTS_T, 12);
    expect(r.industries.slice(1).map((i) => i.effBatchesPerDay)).toEqual([0, 0]);
    expect(r.stockRates.silicon).toBeCloseTo(0, 12);
  });

  it('credits even a trickle below the usual flow tolerance to the parts exactly once', () => {
    const r = world(5e-10);
    expect(r.popConsumption.parts).toBeCloseTo(5e-10, 15);
    expect(r.maintained).toBeCloseTo(5e-10 / r.popNeeds.parts, 15);
    expect(r.stockRates.silicon).toBeCloseTo(0, 15);
  });

  it('shares all arrivals proportionally without Forged, even when Vess live here', () => {
    const r = world(3.5, 0);
    expect(r.popConsumption.parts).toBe(0);
    expect(r.maintained).toBe(1);
    expect(r.industries[1]!.effBatchesPerDay).toBeCloseTo(1, 12);
    expect(r.industries[2]!.effBatchesPerDay).toBeCloseTo(2.5, 12);
  });

  it('lets the other two foods take over when just the cultured line lacks silicon', () => {
    const r = world(1000 * CHASSIS_PARTS_T + 2, 1000, 6, 2, true);
    const farm = r.industries[1]!;
    expect(farm.lines![0]!.limiting).toBe('input:silicon');
    for (const [i, expected] of [1, 2.5, 2.5].entries())
      expect(farm.lines![i]!.effBatchesPerDay).toBeCloseTo(expected, 12);
    expect(farm.effBatchesPerDay).toBeCloseTo(6, 12);
    expect(r.industries[2]!.effBatchesPerDay).toBeCloseTo(1, 12);
    expect(r.stockRates.silicon).toBeCloseTo(0, 12);
  });

  it('leaves no parts idle while the Forged are on standby', () => {
    const r = world(1, 1000, 2, 0, false, 0);
    expect(r.forgedAwake).toBe(0);
    expect(r.popConsumption.parts).toBe(0);
    expect(r.industries[1]!.effBatchesPerDay).toBeCloseTo(1, 12);
    expect(r.stockRates.silicon).toBeCloseTo(0, 12);
  });

  it('supplies just the chassis that the cell plant can keep in service', () => {
    const r = world(0.2, 1000, 2, 2, false, 0);
    expect(r.forgedAwake).toBeGreaterThan(0);
    expect(r.forgedAwake).toBeLessThan(1);
    expect(r.maintained).toBeCloseTo(1, 9);
    expect(r.popConsumption.parts).toBeCloseTo(r.popNeeds.parts * r.forgedAwake, 9);
    expect(r.industries[1]!.effBatchesPerDay).toBeCloseTo(r.industries[2]!.effBatchesPerDay, 9);
    expect(r.stockRates.silicon).toBeCloseTo(0, 9);
  });

  it('accounts for every tonne in parts, batches or the store over seeded worlds', () => {
    const random = new SeededStream('O5.33', 'silicon');
    for (let i = 0; i < 256; i++) {
      const forged = random.int(0, 5000), farm = random.uniform(0, 8), cells = random.uniform(0, 12);
      const need = forged * CHASSIS_PARTS_T, arrivals = random.uniform(0, 1.5 * (need + farm + cells));
      const r = world(arrivals, forged, farm, cells);
      const parts = Math.min(need, arrivals), fraction = Math.min(1, (arrivals - parts) / (farm + cells));
      expect(r.popConsumption.parts).toBeCloseTo(parts, 10);
      expect(r.maintained).toBeCloseTo(need ? parts / need : 1, 10);
      expect(r.industries[1]!.effBatchesPerDay).toBeCloseTo(farm * fraction, 10);
      expect(r.industries[2]!.effBatchesPerDay).toBeCloseTo(cells * fraction, 10);
      const used = r.flows.filter((f) => f.resource === 'silicon' && !f.made).reduce((sum, f) => sum + f.tPerDay, 0);
      expect(used).toBeCloseTo(parts + (farm + cells) * fraction, 10);
      expect(used + r.stockRates.silicon!).toBeCloseTo(arrivals, 10);
    }
  });
});
