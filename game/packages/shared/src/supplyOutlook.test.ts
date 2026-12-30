/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS, type BuildingKey } from './buildings.js';
import { HOME_RESERVE_WARNING_DAYS, homeAfterLaunch } from './founding.js';
import { worldTable } from './production.js';
import { emptyResidents } from './residents.js';
import type { IndustryState } from './production.js';
import type { ResourceBundle } from './resources.js';
import { settleShift, type ShiftInput } from './shiftRule.js';
import { SUPPLY_FORECAST_DAYS, supplyEnd, supplyOutlook } from './supplyOutlook.js';

function maker(key: BuildingKey, recipe: string, runPct: number): IndustryState {
  return { buildingId: recipe, key, recipe, level: 1, workforce: 35, runPct,
    baseBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel![0]! };
}

const pump = maker('waterworks', 'water', 20), farm = maker('farm', 'food_2', 10);
const stores = { water: 4, hydrogen: 100, oxygen: 4, food_2: 3, carbon: 100, sulfur: 100 };
function world(stocks: ResourceBundle, posts: IndustryState[] = [pump, farm], forged = false): ShiftInput {
  const residents = emptyResidents();
  residents[forged ? 'forged' : 'human'].actives = 1000;
  return { world: { stocks, deposits: {}, planetMultiplier: 1, residents, population: 1000 },
    posts, services: [], repairs: [], assigned: posts.length * 35, attending: 0, actives: 1000,
    storageBaseT: 2000, depotBonusT: 0 };
}

describe('the first ingredient that actually holds a maker back', () => {
  it('can omit the display ledger without changing a single rate or meal', () => {
    for (const forged of [false, true]) {
      const shift = world({ ...stores, fuel_cells: 0.1, silicon: 2, food_3: 1 }, [pump, farm], forged);
      shift.world.hoverCrews = [{ watch: { human: 10, vess: 50, forged: 7 }, air: true }];
      for (const oxygen of [0, 0.1, 200]) {
        shift.world.stocks.oxygen = oxygen;
        const full = settleShift(shift), lean = settleShift(shift, 'table');
        expect(lean.rates.flows.length).toBeLessThan(full.rates.flows.length);
        expect(worldTable(lean.rates)).toEqual(worldTable(full.rates));
        expect({ ...lean, rates: { ...lean.rates, flows: full.rates.flows } }).toEqual(full);
      }
    }
  });

  it('walks again after loading every good, including unbreathed oxygen, without rounding the port', () => {
    const shift = world({ ...stores, oxygen: 12, water: 16, food_2: 15 });
    const home = { breathes: false, table: worldTable(settleShift(shift).rates), shift, stock: {} };
    const before = structuredClone(home);
    const cause = { resource: 'oxygen', days: 2 };
    expect(homeAfterLaunch(home, { expeditions: 1 })).toEqual([
      { key: 'food', left: 3, days: 7, cause }, { key: 'water', left: 4, days: 4, cause },
    ]);
    expect(home).toEqual(before);
    shift.world.stocks.oxygen = 8;
    expect(homeAfterLaunch(home, { expeditions: 1 }).find(w => w.key === 'water')).toMatchObject({
      days: 2, cause: { resource: 'oxygen', days: 0 },
    });
    shift.world.stocks.oxygen = 8 + 2 * (HOME_RESERVE_WARNING_DAYS - 2);
    expect(homeAfterLaunch(home, { expeditions: 1 })).toEqual([]);
  });

  it.each(['oxygen', 'hydrogen'] as const)('follows %s through water to the harvest in either order', resource => {
    const stocks = { ...stores, ...(resource === 'hydrogen' && { oxygen: 100, hydrogen: 8 }) };
    for (const posts of [[pump, farm], [farm, pump]]) {
      const shift = world(stocks, posts);
      const before = structuredClone(shift);
      expect(settleShift(shift).rates.stockRates.water).toBeCloseTo(0, 9);
      const result = supplyOutlook({ shift });
      const cause = { resource, days: 2 };
      expect(result.short).toMatchObject({ water: { days: 4, cause }, food: { days: 7, cause, hungry: ['human'] } });
      expect(result.short.oxygen).toBeUndefined();
      expect(supplyOutlook({ shift })).toEqual(result);
      expect(shift).toEqual(before);
    }
  });

  it.each([['food_1', 'phosphor'], ['food_2', 'sulfur'], ['food_3', 'silicon'], ['food_2', 'carbon']] as const)(
    'follows a %s line that runs out of %s', (recipe, resource) => {
      const shift = world({ water: 120, food_2: 6, carbon: 100, sulfur: 100, phosphor: 100, silicon: 100, [resource]: 4 },
        [maker('farm', recipe, 20)]);
      const result = supplyOutlook({ shift });
      expect(result.short.food?.days).toBeGreaterThan(2);
      expect(result.short.food?.cause).toEqual({ resource, days: 2 });
    });

  it('does not name an unrelated drain, a stopped maker or a mine that still covers demand', () => {
    const idle = world({ ...stores, oxygen: 0 }, [{ ...pump, runPct: 0 }]);
    expect(supplyOutlook({ shift: idle }).short.water).toEqual({ days: 4 });
    const extractor = maker('mine', 'extract:oxygen', 20);
    const steady = world({ ...stores, carbon: 200, oxygen: 0, med_2: 0.05, hydrogen: 200 }, [pump, farm, extractor]);
    steady.world.deposits.oxygen = 100;
    expect(supplyOutlook({ shift: steady }).short).toEqual({});
    steady.world.deposits.oxygen = 4;
    expect(supplyOutlook({ shift: steady }).short.water).toEqual({ days: 4, cause: { resource: 'oxygen', days: 2 } });
  });

  it('keeps the first real cause when a second ingredient would have ended later', () => {
    const shift = world({ ...stores, hydrogen: 9, oxygen: 4 });
    const result = supplyOutlook({ shift });
    expect(result.short.water?.cause?.resource).toBe('oxygen');
    expect(result.short.food?.cause?.resource).toBe('oxygen');
    expect(result.short.oxygen).toBeUndefined();
  });

  it('names oxygen even when hydrogen is already at zero and comes straight from a mine', () => {
    const mine = maker('mine', 'extract:hydrogen', 40);
    const shift = world({ ...stores, hydrogen: 0 }, [mine, pump, farm]);
    shift.world.deposits.hydrogen = 160;
    expect(settleShift(shift).rates.stockRates.hydrogen).toBeCloseTo(0, 9);
    const { short } = supplyOutlook({ shift });
    expect(short.water).toEqual({ days: 4, cause: { resource: 'oxygen', days: 2 } });
    expect(short.food?.cause).toEqual(short.water?.cause);
  });

  it('keeps simultaneous edges deterministic, including a farm working with an empty water tank', () => {
    const shift = world({ ...stores, water: 0, hydrogen: 8 }, [farm, pump]);
    const result = supplyOutlook({ shift });
    expect(result.short.water?.days).toBe(2);
    expect(result.short.food?.days).toBe(5);
    expect(result.short.food?.cause).toEqual(result.short.water?.cause);
  });

  it('dates the cell shortage at the actual refinery stop and never invents drinking or air', () => {
    const plant = maker('refinery', 'cells_from_temperate', 1);
    const shift = world({ water: 100, silicon: 100, fuel_cells: 0.5, crystal_temperate: 1 }, [plant], true);
    const rates = settleShift(shift).rates;
    const stop = 1 / -rates.stockRates.crystal_temperate!;
    const { short } = supplyOutlook({ shift });
    expect(short.cells?.cause?.resource).toBe('crystal_temperate');
    expect(short.cells?.cause?.days).toBeCloseTo(stop, 9);
    expect(short.cells?.days).toBeCloseTo(10, 9);
    expect(Object.keys(short)).toEqual(['cells']);
  });

  it('does not announce a later coolant shortage once all Forged stop for cells', () => {
    const shift = world({ water: 2, fuel_cells: 0.25, silicon: 100 }, [], true);
    expect(supplyOutlook({ shift }).short).toEqual({ cells: { days: 1 } });
  });

  it('preserves the distinction between an empty store and a missed ration', () => {
    const shift = world({ water: 1, food_2: 40, hydrogen: 100, oxygen: 100 }, [{ ...pump, runPct: 10 }]);
    shift.world.hoverCrews = [{ watch: { human: 1000, vess: 0, forged: 0 }, air: false }];
    const result = supplyOutlook({ shift });
    expect(result.empty.water?.days).toBe(1);
    expect(result.short.water).toBeUndefined();
    expect(supplyEnd(result, 'water')?.days).toBe(1);
  });

  it('stops at the horizon, even with no rate changes or a speck of stock', () => {
    const shift = world({ water: SUPPLY_FORECAST_DAYS + 1, food_2: 1e-8 }, []);
    expect(supplyOutlook({ shift }).short).toEqual({ food: { days: 1e-8, hungry: ['human'] } });
    shift.world.stocks.water = SUPPLY_FORECAST_DAYS;
    const edge = supplyOutlook({ shift });
    expect(edge.short.water?.days).toBe(SUPPLY_FORECAST_DAYS);
    expect(supplyEnd(edge, 'water')).toBeUndefined();
    shift.world.stocks.water -= 0.01;
    expect(supplyEnd(supplyOutlook({ shift }), 'water')?.days).toBeCloseTo(SUPPLY_FORECAST_DAYS - 0.01, 9);
  });
});
