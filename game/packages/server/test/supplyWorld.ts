/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** Fixed settings for the independent clock run and the cost measurement. */
import {
  BUILDINGS, emptyResidents, headcount, residentTotals, settleShift,
  type BuildingKey, type IndustryState, type RatesInput, type Residents, type ServicePost, type ShiftInput,
} from '@atg/shared';
import type { ProductionSnapshot } from '../src/sim/rebase.js';

export const start = Date.UTC(2032, 0, 1);

export function site(key: BuildingKey, recipe: string, level: 1 | 2 | 3, workforce: number, runPct: number): IndustryState {
  return { buildingId: recipe, key, recipe, level, workforce, runPct,
    baseBatchesPerDay: BUILDINGS[key].batchesPerDayByLevel![level - 1]! };
}

export function supplyWorld({
  residents = { ...emptyResidents(), human: { children: 630, actives: 920, seniors: 150 } },
  stocks = { water: 4, oxygen: 18, hydrogen: 160, food_2: 200, med_2: 30 },
  posts = [site('waterworks', 'water', 2, 84, 10)],
  services = [{ id: 'homes', key: 'residential', level: 2, workforce: 26 }],
  deposits = {}, breathesOxygen = false,
}: {
  residents?: Residents; stocks?: RatesInput['stocks']; posts?: IndustryState[];
  services?: ServicePost[]; deposits?: RatesInput['deposits']; breathesOxygen?: boolean;
} = {}): ProductionSnapshot {
  const pyramid = residentTotals(residents), population = headcount(pyramid);
  const buildings = [...posts.map(p => ({ ...p, id: p.buildingId, key: p.key as BuildingKey })),
    ...services.map(s => ({ ...s, id: s.id!, recipe: null, runPct: 100 }))]
    .map(b => ({ ...b, status: 'active', lines: null }));
  const shift: ShiftInput = {
    world: { population, residents, stocks, deposits, planetMultiplier: 1, breathesOxygen },
    services, posts, assigned: buildings.reduce((n, b) => n + b.workforce, 0),
    repairs: [], actives: pyramid.actives, attending: 0, storageBaseT: 800, depotBonusT: 0,
  };
  const { workforce, hands, rateInput, rates, crewed } = settleShift(shift);
  return {
    bodyId: 'world', ownerId: 'owner', size: 's', quality: 'B', climate: breathesOxygen ? 'hot' : 'temperate',
    population, residents, pyramid, illness: 0, colonizedAtMs: start, popAsOfMs: start, unempOverDays: 0,
    artificial: false, trades: {}, chassisOrder: 0, chassisRecycle: 0, holders: {}, shift, idle: [], land: null,
    works: { works: [], kept: {}, base: {}, nextMs: null }, clockDeadlines: {}, demoCounters: {},
    stocks, deposits, depositInitial: deposits, pooled: {}, pooledT: 0, buildings, industries: posts,
    formerPort: { rate: 1, openQuays: undefined }, formerSight: 0, serviceSettles: null,
    hoverShips: [], repairShips: [], standby: { share: 0, lacks: [] },
    workforce, hands, rateInput, rates, storageCapT: rateInput.storageCapT, serviceRates: crewed.rates, serviceCrews: {},
  };
}

/** All ten plots occupied, including a farm with three lines and both ends of a cell chain. */
export function fullWorld() {
  const residents = emptyResidents();
  residents.human = { children: 400, actives: 1200, seniors: 300 };
  residents.vess.actives = 250;
  residents.forged.actives = 150;
  return supplyWorld({
    residents,
    stocks: { oxygen: 18, hydrogen: 100, water: 4, food_1: 20, food_2: 8, food_3: 10, med_2: 15,
      sulfur: 17, phosphor: 36, silicon: 45, carbon: 30, fuel_cells: 12, crystal_temperate: 8, ore: 100, steel_l: 45 },
    deposits: { carbon: 300, hydrogen: 120, crystal_temperate: 45, silicon: 75 },
    posts: [
      site('waterworks', 'water', 2, 84, 20),
      { ...site('farm', 'food_2', 3, 175, 6), lines: [
        { recipe: 'food_1', on: true }, { recipe: 'food_2', on: true }, { recipe: 'food_3', on: true },
      ] },
      site('mine', 'extract:hydrogen', 1, 35, 100), site('mine', 'extract:carbon', 1, 35, 50),
      site('mine', 'extract:silicon', 1, 35, 50),
      site('crystal_extractor', 'extract:crystal_temperate', 1, 35, 50),
      site('refinery', 'cells_from_temperate', 1, 35, 50),
    ],
    services: [
      { id: 'homes', key: 'residential', level: 2, workforce: 26 },
      { id: 'clinic', key: 'clinic', level: 1, workforce: 21 },
      { id: 'depot', key: 'depot', level: 1, workforce: 7 },
    ],
  });
}
