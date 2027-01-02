/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.243 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.115, 14.237, 14.246 | docs/ANIMATION.md §43 | docs/MANUAL_PLAN.md §10.220 | docs/AUDIO_PLAN.md §13 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.244 | docs/DESIGN_SYSTEM_APP.md §14.247 | docs/ANIMATION.md §44 | docs/MANUAL_PLAN.md §10.221 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.238 | docs/DESIGN_SYSTEM_APP.md §§14.206, 14.237 | docs/ANIMATION.md §41 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.239 | docs/DESIGN_SYSTEM_APP.md §§14.210, 14.237 | docs/ANIMATION.md §42 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.237 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 | docs/DESIGN_SYSTEM_APP.md §14.240 | docs/MANUAL_PLAN.md §10.215 */
/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.232 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.233 | docs/DESIGN_SYSTEM_APP.md §§14.181, 14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.218 | docs/DESIGN_SYSTEM_APP.md §14.229 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.219 | docs/DESIGN_SYSTEM_APP.md §14.230 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.220 | docs/DESIGN_SYSTEM_APP.md §14.231 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.211 | docs/DESIGN_SYSTEM_APP.md §14.222 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.212 | docs/DESIGN_SYSTEM_APP.md §14.223 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.213 | docs/DESIGN_SYSTEM_APP.md §14.224 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.214 | docs/DESIGN_SYSTEM_APP.md §14.225 */
/** @spec docs/BACKLOG.md#O1-122 | docs/DAT.md §14.235 | docs/DESIGN_SYSTEM_APP.md §14.237 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.204 | docs/DESIGN_SYSTEM_APP.md §14.212 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.203 | docs/DESIGN_SYSTEM_APP.md §14.211 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.200 | docs/DESIGN_SYSTEM_APP.md §14.206 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.199 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.201 | docs/DESIGN_SYSTEM_APP.md §14.207 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.197 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.187 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.181 */
/** @spec docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @verifies docs/BACKLOG.md#O1-59 | docs/DAT.md §14.96 | docs/DESIGN_SYSTEM_APP.md §14.115 */
/** @spec docs/BACKLOG.md#O1-78 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 */
import { GENERIC_MINE, ALL_RESOURCE_IDS, ALL_GEAR_KEYS, BUILDINGS, FEED_DAYS, MEDICINE_RESOURCES, RECIPES, residentNeeds, WAREHOUSE_L1_CAPACITY, WORKSHOP_CHASSIS_PER_DAY, type BuildingKey, type CrystalResource, type HullCategory, type EngineType, type ExchangeListing, type ExchangeLot, type ExchangePair, probeStartsPerDay, type FreightVehicle, type FoodId, type HullSize, type Residents, type ResourceId, type UnitKey } from '@atg/shared';
import type { FarmLineReading, GalaxyBody, PlanetBuilding, PlanetDetail, ShipView, WorkReading } from '../../../api';
import type { DayPart } from '../../../interior/homes';
import type { MarketBoard } from '../../../interior/market';
import type { LabRecipe } from '../../../interior/lab';
import { mined } from '../../../interior/mine';
import type { RefineryRecipe } from '../../../interior/refinery';
import type { ObsFacts } from '../../../interior/obs';
import type { ResearchFacts } from '../../../interior/research';
import type { ProbeFacts } from '../../../interior/probe';
import type { YardFacts } from '../../../interior/yard';
import { roomPlan, type RoomKey, type RoomPlan, type RoomState } from '../../../interior/roomPlan';
import { sitePlan, siteStep, type SiteStage } from '../../../interior/site';
import type { ChartReading, TelescopeFacts } from '../../../interior/telescope';
import { sampleSolar } from './sampleSolar';
import { portBerths } from '../../berthPlan';

const ship = (id: string, hullCategory: string, hullSize: HullSize, upgrades = {}) =>
  ({ id, hullCategory, hullSize, name: id, upgrades, accessories: [], engineType: 'cold', probeLevel: 0, status: 'docked' }) as unknown as ShipView;
const units: Record<HullSize, UnitKey[]> = { s: ['turret_light'], m: ['tank_ground', 'tank_antiair', 'tank_ground'], l: ['turret_heavy', 'tank_combined', 'cannon'] };
const trades = ['cargo', 'civil', 'combat'] as const;

/** Readings made up for a check, passed through the real plan of the room. `fill` goes from
 * 0 to 1, `turn` changes which hull stands at which berth. */
export function sampleRoom(key: RoomKey, level: number, fill: number, { id = 'a', active = true, turn = 0, workforce = 100 } = {}): RoomPlan {
  const cap = (s: HullSize) => WAREHOUSE_L1_CAPACITY[s] * level, n = (s: HullSize) => Math.round(cap(s) * fill);
  const building = { id, key, level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100 } as RoomState['building'];
  if (key === 'depot') {
    const cap = 1000 * level, used = cap * fill, pooled = used * 0.1;
    const weights = ALL_RESOURCE_IDS.map((_, i) => 1 + (i * 13) % 17);
    const total = weights.reduce((n, w) => n + w, 0);
    const stock = Object.fromEntries(ALL_RESOURCE_IDS.map((r, i) => [r, { amount: (used - pooled) * weights[i]! / total, ratePerDay: 0 }]));
    const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
    const planet = {
      buildings: [building], stock, storageCapT: cap, storageUsedT: used, storagePooledT: pooled,
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } },
    } as unknown as RoomState['planet'];
    return roomPlan({ building, planet, craft: null, gear: null, vehicles: null });
  }
  if (key === 'waterworks') return sampleWater(level, fill, { id, active, workforce });
  if (key === 'mine') return sampleMine(level, fill, { id, active, workforce });
  if (key === 'smelter') return sampleSmelter(level, fill, { id, active, workforce });
  if (key === 'crystal_extractor') return sampleExtractor(level, fill, { id, active, workforce });
  if (key === 'farm') return sampleFarm(level, fill, { id, active, workforce });
  if (key === 'fuelcell_plant') return sampleFuelcell(level, fill, { id, active, workforce });
  if (key === 'refinery') return sampleRefinery(level, fill, { id, active, workforce });
  if (key === 'workshop') return sampleWorkshop(level, fill, { id, active, workforce });
  if (key === 'lab') return sampleLab(level, fill, { id, active, workforce });
  if (key === 'solar_field') return sampleSolar(level, { id, stop: active ? null : 'paused' });
  if (key === 'telescope') return sampleTelescope(level, { id, active, workforce, item: fill ? 'signal_mirror' : '' });
  if (key === 'clinic') return sampleClinic(level, 0.5 * fill, { id, active, workforce });
  if (key === 'market') return sampleMarket(level, busySlots(level), { id, active, workforce });
  if (key === 'research_center') return sampleResearch(level, { id, active, workforce, item: fill ? 'survey_suite' : '' });
  if (key === 'probe_pad') return sampleProbe(level, { id, active, workforce, stock: { ore: 4000 * fill, silicon: 3000 * fill }, ships: fill ? [1, 2] : [] });
  if (key === 'obs_station') return sampleObs(level, { id, active, workforce, ships: Math.round(4 * fill) });
  if (key === 'weapon_foundry') return sampleFoundry(level, { id, active, workforce, item: fill ? 'weapon_l3' : null });
  if (key === 'shipyard') return sampleYard(level, { id, active, workforce, ...(fill ? { hull: HEAVIEST[Math.min(3, level) - 1]!, done: 0.6 } : { hull: null }) });
  if (key === 'residential') return sampleHomes(level, 'evening', { id, workforce: active ? workforce : 0, food: fill, water: fill });
  const vehicles: FreightVehicle[] = [], stored: ShipView[] = [];
  for (const s of ['s', 'm', 'l'] as const) for (let i = 0; i < n(s); i++) {
    if (s === 's' && i % 6 === 3) stored.push(ship('st-' + i, 'combat', 's'));
    else if (s === 'm' && i % 8 === 6) stored.push(ship('mt-' + i, 'cargo', 'm'));
    else vehicles.push({ kind: 'unit', id: s + i, key: units[s][i % units[s].length]!, level: 1 + (i % 2), size: s, carrierId: null, escrow: false } as unknown as FreightVehicle);
  }
  const keys = ALL_GEAR_KEYS.filter((k) => !k.startsWith('plan_') && !k.endsWith('_enhanced')), kinds = keys.filter((_, i) => i % Math.ceil(keys.length / (7 + level * 5)) === 0);
  const items: { itemKey: string; count: number }[] = [];
  for (let left = Math.round(WAREHOUSE_L1_CAPACITY.items * level * fill), i = 0; left > 0; i++) {
    const k = kinds[i % kinds.length]!, c = Math.min(left, 1 + ((i * 5) % 4)), own = items.find((x) => x.itemKey === k);
    if (own) own.count += c; else items.push({ itemKey: k, count: c });
    left -= c;
  }
  const berths = portBerths(level), docked: ShipView[] = [];
  const plan = berths.map((size, index) => {
    if ((index + 1) / berths.length > fill + 1e-6) return { portId: id, index, size, guest: null };
    const visitor = (index + turn) % 4 === 2, s = ship('d' + index, trades[(index + turn) % 3]!, size, { engine: 2 });
    if (!visitor) docked.push(s);
    return { portId: id, index, size, guest: { id: s.id, size, visitor } };
  });
  return roomPlan({
    building, planet: { buildings: [building], vehicles: { stored: { s: n('s'), m: n('m'), l: n('l') }, capacity: { s: cap('s'), m: cap('m'), l: cap('l') } } } as unknown as RoomState['planet'],
    craft: { docked, stored, ports: [{ id, level, open: active }], plan: { berths: plan, overflow: [] } } as unknown as RoomState['craft'],
    gear: { items, capacity: WAREHOUSE_L1_CAPACITY.items * level, fabricating: [] }, vehicles,
  });
}

/** A water plant at a pace, with its stock half full. `patch` changes the site, `planet` the world. */
export function sampleWater(level: number, pace: number, { id = 'a', active = true, workforce = 100, recipe = 'water', stock = {}, outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; recipe?: 'water' | 'heavy_water'; stock?: Partial<Record<ResourceId, number>>; outside?: RoomState['outside']; patch?: object; planet?: object;
} = {}): RoomPlan {
  const building = {
    id, key: 'waterworks', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100,
    recipe, limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0, ...patch,
  } as RoomState['building'];
  const held = { hydrogen: 60 * level, oxygen: 20 * level, water: 40 * level, deuterium: 15 * level, heavy_water: 200, ...stock };
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load: pace, outside,
    planet: {
      buildings: [building], stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 700, storagePooledT: 0,
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A refinery at a pace, its stores half full. `item` is the ship accessory on its bench. */
export function sampleRefinery(level: number, pace: number, { id = 'a', active = true, workforce = 100, recipe = 'cells_from_cold', item = '', waits = false, stock = {}, outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; recipe?: RefineryRecipe; item?: string; waits?: boolean; outside?: RoomState['outside']; stock?: Partial<Record<ResourceId, number>>; patch?: object; planet?: object;
} = {}): RoomPlan {
  const building = {
    id, key: 'refinery', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100,
    recipe, limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0, ...patch,
  } as RoomState['building'];
  const held = { [recipe.replace('cells_from_', 'crystal_')]: 60 * 2 ** (level - 1), silicon: 70 * 2 ** (level - 1), fuel_cells: 200, ...stock };
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  return roomPlan({
    building, craft: null, vehicles: null, load: pace, outside,
    gear: { items: [], capacity: 50, fabricating: item ? [{ id: 'ticket', itemKey: item, hostId: id, completesAt: null, order: { status: waits ? 'queued' : 'running' } }] : [] } as unknown as RoomState['gear'],
    planet: {
      buildings: [building], stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 700, storagePooledT: 0,
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A lab at a pace, its stores half full. `item` is the ship accessory on its bench, `done` the share of its work. */
export function sampleLab(level: number, pace: number, { id = 'a', active = true, workforce = 100, recipe = 'med_1', item = '', done = 0.4, waits = false, stock = {}, outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; recipe?: LabRecipe; item?: string; done?: number; waits?: boolean; stock?: Partial<Record<ResourceId, number>>; outside?: RoomState['outside']; patch?: object; planet?: object;
} = {}): RoomPlan {
  const building = {
    id, key: 'lab', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100,
    recipe, limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0, ...patch,
  } as RoomState['building'];
  const goods = Object.keys(RECIPES[recipe].inputs) as ResourceId[], days = BUILDINGS.lab.batchesPerDayByLevel![level - 1]! * FEED_DAYS;
  const held = { ...Object.fromEntries(goods.map((r) => [r, days * RECIPES[recipe].inputs[r]! * 0.6])), [recipe]: 200, ...stock };
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  return roomPlan({
    building, craft: null, vehicles: null, load: pace, outside,
    gear: { items: [], capacity: 50, fabricating: item ? [{ id: 'ticket', itemKey: item, hostId: id, completesAt: null, order: { status: waits ? 'queued' : 'running', stepsDone: Math.round(done * 20), stepsTotal: 20 } }] : [] } as unknown as RoomState['gear'],
    planet: {
      buildings: [building], stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 700, storagePooledT: 0,
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A fuel cell plant at a pace: the goods of a refinery, in the building of its own. */
export const sampleFuelcell = (level: number, pace: number, { patch = {}, ...options }: Parameters<typeof sampleRefinery>[2] = {}): RoomPlan =>
  sampleRefinery(level, pace, { ...options, patch: { key: 'fuelcell_plant', ...patch } });

/** A mine at a pace, its known deposit down to `left`. No `left`: the world lists none. */
export function sampleMine(level: number, pace: number, { id = 'a', active = true, workforce = 100, recipe = 'extract:ore', left = 0.7, stock = 300, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; recipe?: string; left?: number; stock?: number; patch?: object; planet?: object;
} = {}): RoomPlan {
  const separator = recipe === GENERIC_MINE.recipe;
  const building = {
    id, key: 'mine', level, status: active ? 'active' : 'disabled', upgradeTo: null,
    workforce: active && !separator ? workforce : 0, workforceOptimal: separator ? 0 : 100,
    recipe, limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0,
    ...(separator && { workforceU: null, effBatchesPerDay: GENERIC_MINE.totalPerDay * pace ** 2 }), ...patch,
  } as RoomState['building'];
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 }), goods = mined(recipe);
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load: pace,
    planet: {
      buildings: [building], stock: Object.fromEntries(goods.map((r, i) => [r, { amount: goods.length > 1 ? 20 + i * 12 : stock, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 500, storagePooledT: 0,
      deposits: goods.length > 1 ? [] : [{ resource: goods[0], remainingT: 5000 * left, initialT: 5000, ratePerDay: 10, dryAt: null }],
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A smelter at a pace, its stores half full. `job` is a steel, or the stock that burns in its place: `burns` says that a steel burns too. */
export function sampleSmelter(level: number, pace: number, { id = 'a', active = true, workforce = 100, job = 'steel_l', burns = job !== 'steel_l' && job !== 'steel_h', fuel = 'fuel_cold', stock = {}, patch = {}, planet = {}, order = {} }: {
  id?: string; active?: boolean; workforce?: number; job?: ResourceId; burns?: boolean; fuel?: ResourceId; stock?: Partial<Record<ResourceId, number>>; patch?: object; planet?: object; order?: object;
} = {}): RoomPlan {
  const building = {
    id, key: 'smelter', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100,
    recipe: burns ? 'steel_l' : job, limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0, ...(burns ? { burn: { pace } } : {}), ...patch,
  } as RoomState['building'];
  const held = { ore: 90 * level, carbon: 45 * level, uranium: 40 * level, steel_l: 180, steel_h: 120, [fuel]: 30 * level, ...(burns ? { [job]: 160 * level } : {}), ...stock };
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load: pace,
    planet: {
      buildings: [building], stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 700, storagePooledT: 0,
      orders: burns ? [{ id: 'burn-1', kind: 'burn', state: 'running', subject: { hostId: id, name: job }, price: { [job]: 100, [fuel]: 10 }, waitingFor: [], ...order }] : [],
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

const CLIMATE_OF = { crystal_hot: 'hot', crystal_cold: 'cold', crystal_temperate: 'temperate', crystal_nox: 'poison' } as const satisfies Record<CrystalResource, string>;
/** A crystal extractor at a pace, on the world of its crystal, its deposit down to `left`. */
export function sampleExtractor(level: number, pace: number, { id = 'a', active = true, workforce = 100, crystal = 'crystal_cold', left = 0.7, stock = 300, outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; crystal?: CrystalResource; left?: number; stock?: number; outside?: RoomState['outside']; patch?: object; planet?: object;
} = {}): RoomPlan {
  const building = {
    id, key: 'crystal_extractor', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100,
    recipe: 'extract:' + crystal, limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0, ...patch,
  } as RoomState['building'];
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load: pace, outside,
    planet: {
      climate: CLIMATE_OF[crystal], buildings: [building], stock: { [crystal]: { amount: stock, ratePerDay: 0 } }, storageCapT: 1000, storageUsedT: 500, storagePooledT: 0,
      deposits: [{ resource: crystal, remainingT: 5000 * left, initialT: 5000, ratePerDay: 10, dryAt: null }],
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

const FOODS_IN_ORDER = ['food_1', 'food_2', 'food_3'] as const satisfies readonly FoodId[];
/** A farm at a pace, its stores half full. `foods` are its lines, `lines` what the server says of one of them. */
export function sampleFarm(level: number, pace: number, { id = 'a', active = true, workforce = 100, foods = FOODS_IN_ORDER.slice(0, level), lines = {}, stock = {}, outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; outside?: RoomState['outside']; foods?: readonly FoodId[]; lines?: Partial<Record<FoodId, Partial<FarmLineReading>>>; stock?: Partial<Record<ResourceId, number>>; patch?: object; planet?: object;
} = {}): RoomPlan {
  const rate = (10 * 2 ** (level - 1) * pace) / foods.length;
  const building = {
    id, key: 'farm', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100,
    recipe: foods[0], limiting: pace ? 'ok' : 'paused', runPct: pace ? 100 : 0,
    lines: foods.map((recipe) => ({ recipe, on: true, startedAt: null, readyAt: null, effBatchesPerDay: rate, limiting: pace ? 'ok' : 'paused', ...lines[recipe] })), ...patch,
  } as RoomState['building'];
  const held = { carbon: 30 * level, water: 40 * level, phosphor: 20 * level, sulfur: 25 * level, silicon: 15 * level, food_1: 200, food_2: 120, food_3: 60, ...stock };
  const workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load: pace, outside,
    planet: {
      buildings: [building], stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 700, storagePooledT: 0,
      peoples: { counts: { human: workers(300), forged: workers(300), vess: workers(200) }, forged: { awake: 300 } }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A usual hour and height of the sun for each part of the day. */
const SKY: Record<DayPart, { hour: number; height: number }> = { morning: { hour: 6.8, height: 0.16 }, work: { hour: 12, height: 0.9 }, evening: { hour: 19, height: 0.04 }, night: { hour: 1, height: -0.6 } };
const folk = ([children, actives, seniors]: readonly [number, number, number]) => ({ children, actives, seniors });
/** Homes at one part of the day. `counts` are the residents of the world: Humans, the Forged at work and worn, the Vess. */
export function sampleHomes(level: number, part: DayPart, { id = 'a', workforce = 100, food = 1, water = 1, human = [70, 110, 40], forged = [40, 8], vess = [20, 40, 12], births = 2, employment = 0.8, patch = {}, planet = {} }: {
  id?: string; workforce?: number; food?: number; water?: number; human?: readonly [number, number, number]; forged?: readonly [number, number]; vess?: readonly [number, number, number]; births?: number; employment?: number; patch?: object; planet?: object;
} = {}): RoomPlan {
  const counts: Residents = { human: folk(human), forged: folk([0, ...forged]), vess: folk(vess) }, needs = residentNeeds(counts, false, 0);
  const building = { id, key: 'residential', level, status: 'active', upgradeTo: null, workforce, workforceOptimal: 100, ...patch } as RoomState['building'];
  const flow = (amount: number) => ({ amount, ratePerDay: 0 }), short = (share: number, name: string) => (share <= 0 ? { [name]: '2300-01-01T00:00:00Z' } : {});
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, sky: SKY[part],
    planet: {
      buildings: [building], population: Object.values(counts).reduce((n, p) => n + p.children + p.actives + p.seniors, 0), popCap: 600,
      peoples: { counts, needs, table: { served: needs.meals, eaten: { human: {}, vess: {} } }, forged: { awake: forged[0], standby: 0 } },
      demographics: { employmentRate: employment, birthsPerDay: births }, clockDeadlines: { ...short(food, 'food'), ...short(water, 'water') },
      stock: { food_1: flow(needs.food * FEED_DAYS * food), water: flow(needs.water * FEED_DAYS * water) }, ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A workshop at a pace, with its three jobs of the day and an article on each bench. `items` are these articles in their order. */
export function sampleWorkshop(level: number, pace: number, { id = 'a', active = true, workforce = 100, items = ['harvest_rig', 'repair_cassette', 'electrolyzer_enhanced'], status = 'running', shop = {}, worn = 0, stock = {}, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; items?: readonly string[]; status?: string; shop?: object; worn?: number; stock?: Partial<Record<ResourceId, number>>; patch?: object; planet?: object;
} = {}): RoomPlan {
  const building = { id, key: 'workshop', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: active ? workforce : 0, workforceOptimal: 100, ...patch } as RoomState['building'];
  const held = { steel_l: 0.8 * level, silicon: 0.3 * level, fuel_cells: 0.4 * level, ...stock }, capacity = WORKSHOP_CHASSIS_PER_DAY[Math.min(3, level) - 1]!;
  const workers = (actives: number, seniors = 0) => ({ children: 0, actives, seniors });
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load: pace,
    planet: {
      buildings: [building], stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])), storageCapT: 1000, storageUsedT: 700, storagePooledT: 0,
      peoples: {
        counts: { human: workers(300), forged: workers(300, worn), vess: workers(200) }, forged: { awake: 300 },
        workshop: { capacity, order: 2, overhauls: level > 2 ? 2 : 0, hold: null, recycle: { order: level > 1 ? 1 : 0, today: { worn: level > 1 ? 1 : 0, inService: 0 }, posts: 0 }, ...shop },
      },
      machining: level > 1 ? items.slice(0, level).map((name, i) => ({ id: 'item-' + i, kind: 'item', hostId: id, name, status })) : [], ...planet,
    } as unknown as RoomState['planet'],
  });
}

/** A clinic on a world with this illness, from 0 to 1. `days` is what its three medicines last, `rate` its service. */
export function sampleClinic(level: number, illness: number, { id = 'a', active = true, workforce = 100, rate = 1, days = [4, 2.5, 1.5], human = [70, 110, 40], vess = [20, 40, 12], forged = 40, patch = {}, planet = {}, outside }: {
  id?: string; active?: boolean; workforce?: number; rate?: number; days?: readonly number[]; human?: readonly [number, number, number]; vess?: readonly [number, number, number]; forged?: number; patch?: object; planet?: object; outside?: RoomState['outside'];
} = {}): RoomPlan {
  const counts: Residents = { human: folk(human), forged: folk([0, forged, 0]), vess: folk(vess) }, needs = residentNeeds(counts, false, 0.001);
  const crew = active ? workforce : 0, building = { id, key: 'clinic', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: crew, workforceOptimal: 100, service: { rate, present: crew, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, outside,
    planet: {
      buildings: [building], illness, population: Object.values(counts).reduce((n, p) => n + p.children + p.actives + p.seniors, 0), popCap: 600,
      peoples: { counts, needs, forged: { awake: forged, standby: 0 } }, ledger: {},
      stock: Object.fromEntries(MEDICINE_RESOURCES.map((r, i) => [r, { amount: needs.medicine * days[i]!, ratePerDay: 0 }])), ...planet,
    } as unknown as RoomState['planet'],
  });
}
/** One slot of a sampled market: a pair with what it traded today, a pool, or a sale. */
export type SampleSlot = null
  | { give: ResourceId; get: ResourceId; dailyT?: number; dailyLimitT?: number; absoluteLimitT?: number; lifetimeT?: number }
  | { x: ResourceId; y: ResourceId; rx: number; ry: number; dailyT?: number; dailyLimitT?: number }
  | { lot: ExchangeLot; endsAt?: string };
export const sampleLots = {
  item: { kind: 'item', id: 'i1', key: ALL_GEAR_KEYS[0], name: ALL_GEAR_KEYS[0] },
  unit: { kind: 'unit', id: 'u1', key: 'turret_light', name: 'turret_light', level: 1, size: 's' },
  ship: { kind: 'ship', id: 's1', key: 'cargo', name: 'Aube', size: 'm', hull: { hullCategory: 'cargo', hullSize: 'm', engineType: 'hot', probeLevel: 0, upgrades: {}, accessories: [] } },
  planet: { kind: 'planet', id: 'p1', key: 'planet', name: 'Ketra' },
  npc: { kind: 'npc', id: 'n1', key: 'trader', name: 'Ilan' },
} as unknown as Record<ExchangeLot['kind'], ExchangeLot>;
/** A market with these slots. `hulls` are docked here, own or not. `stock` is empty for a good that is not named. */
export function sampleMarket(level: number, slots: readonly SampleSlot[], { id = 'a', active = true, workforce = 100, hulls = ['m', 's'], stock, workers = [120, 60, 60], board = true, patch = {}, unread, outside }: {
  id?: string; active?: boolean; workforce?: number; hulls?: readonly HullSize[]; stock?: Partial<Record<ResourceId, number>>; workers?: readonly [number, number, number]; board?: boolean; patch?: object; unread?: boolean; outside?: RoomState['outside'];
} = {}): RoomPlan {
  const terms = (s: object) => ({ dailyLimitT: 100, absoluteLimitT: 0, whitelist: [], dailyT: 0, lifetimeT: 0, ...s }), crew = active ? workforce : 0;
  const raw = slots.map((s) => (!s || 'lot' in s ? null : 'x' in s ? { mode: 'amm', pool: { x: s.x, y: s.y, rx: s.rx, ry: s.ry, seededAtMs: 0 }, ...terms({}) } : { give: s.give, get: s.get, rate: 1, rateUpdatedAtMs: 0, ...terms({}) }));
  const building = { id, key: 'market', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: crew, workforceOptimal: 100, marketSlots: raw, ...patch } as unknown as RoomState['building'];
  const market: MarketBoard = {
    dailyMultiplier: 1,
    markets: [{ id, name: 'Market', level, slots: slots.map((s, index) => (!s ? null : 'lot' in s ? { mode: 'listing', index } : { ...terms(s), index, available: true, ...('x' in s ? { mode: 'amm' } : { mode: 'fixed', rate: 1, stockT: 1 }) } as unknown as ExchangePair)) }],
    listings: slots.flatMap((s, slotIndex) => (s && 'lot' in s ? [{ id: 'l' + slotIndex, marketId: id, slotIndex, lot: s.lot, endsAt: s.endsAt ?? null, status: 'open' } as unknown as ExchangeListing] : [])),
  };
  const goods = slots.flatMap((s) => (s && 'give' in s ? [s.give, s.get] : []));
  const berths = hulls.map((size, index) => ({ portId: 'port', index, size, guest: { id: 'h' + index, size, visitor: index % 2 === 1 } }));
  return roomPlan({
    building, gear: null, vehicles: null, market: board ? market : null, unread, outside,
    craft: { docked: [], ground: [], stored: [], ports: [], plan: { berths, overflow: [] } } as unknown as RoomState['craft'],
    planet: {
      buildings: [building], population: 500,
      peoples: { counts: { human: folk([0, workers[0], 0]), forged: folk([0, workers[1], 0]), vess: folk([0, workers[2], 0]) }, forged: { awake: workers[1], standby: 0 } },
      stock: Object.fromEntries(Object.entries(stock ?? Object.fromEntries(goods.map((r) => [r, 500]))).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])),
    } as unknown as RoomState['planet'],
  });
}
/** The slots that show the most: a pair that trades, a pool and an auction, as many as the level has. */
export const busySlots = (level: number): SampleSlot[] => ([{ give: 'water', get: 'steel_l', dailyT: 60 }, { lot: sampleLots.item, endsAt: '2030-01-01T00:00:00Z' }, { x: 'gold', y: 'fuel_hot', rx: 90, ry: 60, dailyT: 40 }] as SampleSlot[]).slice(0, level);

/** A body of the chart, `x` and `y` parsecs away from the world of the telescope. */
export const charted = (id: string, x: number, y: number, over: Partial<GalaxyBody> = {}): GalaxyBody => ({
  id, bodyType: 'planet', name: id, x: 400 + x, y: 300 + y, size: 'm', climate: 'temperate', quality: null, ownerId: null, ownerName: null, isStarter: false,
  starClass: null, starFuelType: null, flaring: false, annihilated: false, starFieldPc: null, owned: false, ...over,
});
const star = (id: string, x: number, y: number, over: Partial<GalaxyBody> = {}) => charted(id, x, y, { bodyType: 'star', size: null, climate: null, starClass: 'm', starFuelType: 'cold', ...over });
/** A chart around the world `w`: the nearest neighbour is 34 pc away and the furthest 640. */
export const sampleChart = (over: Partial<ChartReading> = {}): ChartReading => ({
  bodies: [
    charted('w', 0, 0, { name: 'Ostara', owned: true, ownerId: 'me' }), star('s1', 30, -16, { name: 'Vael' }), charted('p1', -92, 48, { name: 'Brume', size: 's', climate: 'cold', weatherAccess: 'open' }),
    charted('p2', 128, 70, { name: 'Cinder Reach', climate: 'hot', size: 'l' }), charted('p3', -150, -120, { name: 'Malva', climate: 'poison' }), star('s2', -210, 60, { name: 'Ruby Lantern', starFuelType: 'hot', starClass: 's' }),
    charted('p4', 70, -250, { name: 'Tarn', climate: 'cold', weatherAccess: 'open' }), charted('p5', 330, -60, { name: 'Halcyon', size: 'l' }), charted('h1', -380, -40, { bodyType: 'black_hole', size: null, climate: null, name: 'The Well' }),
    star('s3', 260, 330, { name: 'Old Copper', starClass: 'l' }), charted('p6', -300, 420, { name: 'Sable', climate: 'hot' }), charted('p7', 520, 360, { name: 'Farther', size: 's' }),
  ],
  hulls: [
    { id: 'h', name: 'Long Haul', x: 400 + 60, y: 300 + 40, own: true, heading: 0.6 }, { id: 'g', name: 'Stranger', x: 400 - 170, y: 300 + 150, own: false }, { id: 'f', name: 'Distant', x: 400 + 400, y: 300, own: false, heading: 3 },
  ],
  skies: Object.fromEntries((['p1', 'p2', 'p4'] as const).map((id, i) => [id, { hour: 12, weather: (['snowfall', 'heat_haze', 'clear'] as const)[i]!, parts: [], sun: { x: 0, y: 1, z: 0, height: 1 }, ground: { wet: 0, snow: 0 }, wind: { speed: 0, heading: 0 } }])),
  ...over,
});
/** A telescope and what the chart shows around it. `rate` is its service, `item` the article on its bench. */
export function sampleTelescope(level: number, { id = 'a', active = true, workforce = 100, rate = 1, item = 'signal_mirror', order = 'running', chart = sampleChart(), outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; rate?: number; item?: string; order?: string; chart?: ChartReading | null; outside?: TelescopeFacts['outside']; patch?: object; planet?: object;
} = {}): RoomPlan {
  const crew = active ? workforce : 0, workers = (actives: number) => ({ children: 0, actives, seniors: 0 });
  const building = { id, key: 'telescope', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: crew, workforceOptimal: 100, service: { rate, present: crew, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  return roomPlan({
    building, craft: null, vehicles: null, chart, outside,
    gear: { items: [], capacity: 50, fabricating: item ? [{ id: 'ticket', itemKey: item, hostId: id, completesAt: null, order: { status: order } }] : [] } as unknown as RoomState['gear'],
    planet: { id: 'w', buildings: [building], peoples: { counts: { human: workers(300), forged: workers(200), vess: workers(300) }, forged: { awake: 200 } }, ...planet } as unknown as RoomState['planet'],
  });
}

/** An observation station on the world `here`. `ships` own hulls fly in range, `hostile` gives the offset of an
 * enemy in parsecs, `battle` makes it a true fight, `shot` names its last exchange. */
export function sampleObs(level: number, { id = 'a', active = true, workforce = 100, rate = 1, garrison = ['turret_light', 'turret_heavy', 'tank_antiair'], ships = 2, hostile, battle = false, shot = '', item = '', done = 0.4, running = true, sky, contacts = [], own = [], patch = {}, planet = {}, board = {} }: {
  id?: string; active?: boolean; workforce?: number; rate?: number; garrison?: readonly UnitKey[]; ships?: number; hostile?: readonly [number, number]; battle?: boolean; shot?: string;
  item?: string; done?: number; running?: boolean; sky?: RoomState['sky']; contacts?: object[]; own?: object[]; patch?: object; planet?: object; board?: object;
} = {}): RoomPlan & { obs: ObsFacts } {
  const here = { x: 40, y: 25 }, crew = active ? workforce : 0;
  const building = { id, key: 'obs_station', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: crew, workforceOptimal: 100, service: { rate, present: crew, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  const units = garrison.map((key, i) => ({ id: 'unit-' + i, key, level: 1 + (i % 3), powered: true }));
  const flying = Array.from({ length: ships }, (_, i) => ({
    id: 'own-' + i, name: 'Lark ' + (i + 1), x: here.x + Math.cos(i * 2.1 + 0.4) * (1.6 + i * 0.8), y: here.y + Math.sin(i * 2.1 + 0.4) * (1.6 + i * 0.8),
    category: i % 2 ? 'cargo' : 'combat', size: i % 2 ? 'm' : 's', status: 'flying', stats: { externalObs: i % 2 === 0 },
  }));
  const enemy = hostile && { id: 'foe', name: 'Grey Tern', x: here.x + hostile[0], y: here.y + hostile[1], category: 'combat', size: 'm', status: 'hovering', protected: false, tier: 1, ownerName: 'Other', ...(!battle && { hostile: { sightingId: 's', observedAt: 1, victim: 'x' } }) };
  const last = shot && { id: shot, round: 1, kind: 'raid', hits: [{ source: 'G1', target: 'Grey Tern', damage: 9, replay: { from: { kind: 'unit', key: units[0]?.key, level: 1, ownId: units[0]?.id }, to: { kind: 'ship', category: 'combat', size: 'm' }, returnDamage: 0, sourceLost: false, targetLost: false } }] };
  return roomPlan({
    building, craft: null, vehicles: null, sky,
    gear: { items: [], capacity: 50, fabricating: item ? [{ id: 'ticket', itemKey: item, hostId: id, completesAt: null, order: { status: running ? 'running' : 'queued', stepsDone: done * 1000, stepsTotal: 1000 } }] : [] } as unknown as RoomState['gear'],
    planet: {
      id: 'here', buildings: [building], groundUnits: units, population: 300,
      peoples: { counts: { human: folk([70, 110, 40]), forged: folk([0, 90, 0]), vess: folk([20, 60, 12]) }, forged: { awake: 90, standby: 0 } }, ...planet,
    } as unknown as RoomState['planet'],
    board: {
      nowMs: 0, worlds: [{ id: 'here', name: 'Here', own: true, siege: battle, ...here }], ships: [...flying, ...own], contacts: [...(enemy ? [enemy] : []), ...contacts],
      battles: battle ? [{ id: 'battle', mode: 'raid', side: 'defense', round: 1, nextAt: 0, world: { id: 'here', name: 'Here' }, ships: [], contacts: enemy ? ['foe'] : [], targets: [], ground: units.map((u) => ({ ...u, hp: 100, ready: true })), ...(last && { last }) }] : [], ...board,
    } as unknown as RoomState['board'],
  }) as RoomPlan & { obs: ObsFacts };
}

/** A research center. `rate` is its service, `item` the article on its bench, `host` the building that makes it. */
export function sampleResearch(level: number, { id = 'a', active = true, workforce = 100, rate = 1, item = '', done = 0.4, running = true, host = id, sky, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; rate?: number; item?: string; done?: number; running?: boolean; host?: string; sky?: RoomState['sky']; patch?: object; planet?: object;
} = {}): RoomPlan & { research: ResearchFacts } {
  const crew = active ? workforce : 0;
  const building = { id, key: 'research_center', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: crew, workforceOptimal: 100, service: { rate, present: crew, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  return roomPlan({
    building, craft: null, vehicles: null, sky,
    gear: { items: [], capacity: 50, fabricating: item ? [{ id: 'ticket', itemKey: item, hostId: host, completesAt: null, order: { status: running ? 'running' : 'queued', stepsDone: done * 1000, stepsTotal: 1000 } }] : [] } as unknown as RoomState['gear'],
    planet: {
      id: 'here', buildings: [building], population: 300,
      peoples: { counts: { human: folk([70, 110, 40]), forged: folk([0, 90, 0]), vess: folk([20, 60, 12]) }, forged: { awake: 90, standby: 0 } }, ...planet,
    } as unknown as RoomState['planet'],
  }) as RoomPlan & { research: ResearchFacts };
}
/** A probe pad. `ships`: the kinds of the captain's probes over this world, in the order of the fleet. */
export function sampleProbe(level: number, { id = 'a', active = true, workforce = 100, rate = 1, built = 0, stock = { ore: 4000, silicon: 3000 }, ships = [1], item = '', done = 0.4, running = true, runPct = 100, sky, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; rate?: number; built?: number; stock?: { ore?: number; silicon?: number }; ships?: readonly number[];
  item?: string; done?: number; running?: boolean; runPct?: number; sky?: RoomState['sky']; patch?: object; planet?: object;
} = {}): RoomPlan & { probe: ProbeFacts } {
  const crew = active ? workforce : 0;
  const building = { id, key: 'probe_pad', level, status: active ? 'active' : 'disabled', upgradeTo: null, runPct, workforce: crew, workforceOptimal: 100, service: { rate, present: crew, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  const hulls = ships.map((probeLevel, i) => ({ id: 'probe-' + i, name: 'Probe ' + (i + 1), hullCategory: 'probe', hullSize: 's', probeLevel, status: 'hovering', hoverBodyId: 'here', upgrades: {}, accessories: [], engineType: 'cold' }) as unknown as ShipView);
  return roomPlan({
    building, vehicles: null, sky, craft: { roster: [{ place: 'orbit', craft: hulls }] } as unknown as RoomState['craft'],
    gear: { items: [], capacity: 50, fabricating: item ? [{ id: 'ticket', itemKey: item, hostId: id, completesAt: null, order: { status: running ? 'running' : 'queued', stepsDone: done * 1000, stepsTotal: 1000 } }] : [] } as unknown as RoomState['gear'],
    planet: {
      id: 'here', buildings: [building], population: 300, planetEfficiency: 1,
      stock: Object.fromEntries(Object.entries(stock).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])),
      probes: { built, capacity: probeStartsPerDay(level as 1 | 2 | 3, rate), nextAt: null, maxLevel: active ? level : 0 },
      peoples: { counts: { human: folk([70, 110, 40]), forged: folk([0, 90, 0]), vess: folk([20, 60, 12]) }, forged: { awake: 90, standby: 0 } }, ...planet,
    } as unknown as RoomState['planet'],
  }) as RoomPlan & { probe: ProbeFacts };
}

/** Works of ten hours that began at the hour zero. The hour of a stage is well inside it. */
export const SITE_HOUR = 3_600_000, SITE_AT = 1_800_000_000_000;
const stageAt: Record<SiteStage, number> = { grounds: 1.25, structure: 4.25, semi: 8 };
export interface SampleSite {
  id?: string; level?: number; recipe?: string | null; /** Hours done, out of ten. */ done?: number; workers?: number; works?: Partial<WorkReading>;
  outside?: TelescopeFacts['outside']; patch?: object; planet?: object;
}
/** A building at its first works, as its owner reads it. */
export function sampleWorks(key: BuildingKey, { id = 'a', level = 1, recipe = null, done = stageAt.structure, workers = 20, works = {}, patch = {}, planet = {} }: SampleSite = {}) {
  const price = Object.fromEntries(Object.entries(BUILDINGS[key].placementCost).map(([good, tons]) => [good === 'crystal_any' ? 'crystal_red' : good, tons]));
  const people = (actives: number) => ({ children: 0, actives, seniors: 0 });
  const building = {
    id, key, level, status: 'constructing', upgradeTo: null, workforce: 0, workforceOptimal: 20, recipe, startedAt: new Date(SITE_AT - done * SITE_HOUR).toISOString(), completesAt: new Date(SITE_AT + (10 - done) * SITE_HOUR).toISOString(),
    works: { id: 'w', kind: 'build', state: 'running', prepaid: false, totalMs: 10 * SITE_HOUR, doneMs: done * SITE_HOUR, asOf: new Date(SITE_AT).toISOString(), price, taken: {}, perDay: {}, waitingFor: [], stop: null, endsAt: null, returns: {}, workers, ...works },
    ...patch,
  } as unknown as PlanetBuilding;
  return { building, planet: { id: 'w', climate: 'temperate', buildings: [building], peoples: { counts: { human: people(300), forged: people(200), vess: people(300) }, forged: { awake: 200 } }, ...planet } as unknown as PlanetDetail };
}
/** The same site through its real plan, `hours` after the reading. */
export function sampleSite(key: BuildingKey, stage: SiteStage, { outside, ...options }: SampleSite = {}, hours = 0): RoomPlan {
  const read = sampleWorks(key, { done: stageAt[stage], ...options });
  return sitePlan({ ...read, outside }, siteStep(read.building, read.planet, SITE_AT + hours * SITE_HOUR));
}
/** The same place whatever its key: the 32 buildings, then the gas well of a mine. */
export const ALL_SITES: readonly (readonly [name: string, key: BuildingKey, recipe: string | null])[] = [...(Object.keys(BUILDINGS) as BuildingKey[]).map((key) => [key, key, null] as const), ['gas well', 'mine', 'extract:hydrogen']];

/** The hull with the most shapes that each level can build. */
export const HEAVIEST = ['combat m', 'combat m', 'combat l'] as const;
/** A yard with this hull on its slip, this much of it done, and this accessory on its bench. */
export function sampleYard(level: number, { id = 'a', active = true, workforce = 100, rate = 1, hull = 'cargo m', done = 0.6, status = 'running', waitingFor = [], engine = 'cold', item = '', itemDone = 0.4, itemStatus = 'running', itemWaits = [], stock = {}, load, outside, patch = {}, planet = {} }: {
  id?: string; active?: boolean; workforce?: number; rate?: number; hull?: `${HullCategory} ${HullSize}` | null; done?: number; status?: string; waitingFor?: readonly ResourceId[]; engine?: EngineType;
  item?: string; itemDone?: number; itemStatus?: string; itemWaits?: readonly ResourceId[]; stock?: Partial<Record<ResourceId, number>>; load?: number; outside?: RoomState['outside']; patch?: object; planet?: object;
} = {}): RoomPlan & { yard: YardFacts } {
  const crew = active ? workforce : 0, asOf = '2026-12-31T00:00:00.000Z', now = Date.parse(asOf);
  const building = { id, key: 'shipyard', level, status: active ? 'active' : 'disabled', upgradeTo: null, workforce: crew, workforceOptimal: 100, runPct: 100, recipe: 'engine_' + engine, service: { rate, effective: rate, articleRate: rate, present: crew, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  const [category, size] = (hull ?? '').split(' '), order = (kind: 'ship' | 'item', name: string, share: number, state: string, waits: readonly ResourceId[], more: object = {}) => ({
    id: 'w-' + kind, kind, subject: { name, hostId: id, store: 'world', ...more }, prepaid: true, price: {}, taken: {}, perDay: {}, returns: {}, waitingFor: [...waits], stop: null, endsAt: null, state, asOf, doneMs: share * 1e9, totalMs: 1e9,
  });
  const orders = [...(hull ? [order('ship', 'Lark', done, status, waitingFor, { category, size })] : []), ...(item ? [order('item', item, itemDone, itemStatus, itemWaits)] : [])];
  const held = { steel_l: 100, steel_h: level > 2 ? 300 : 20, fuel_cells: level > 2 ? 150 : 30, ...stock };
  return roomPlan({
    building, craft: null, gear: null, vehicles: null, load, outside,
    planet: {
      id: 'here', buildings: [building], population: 800, planetEfficiency: 1, serverNowMs: now, natalEngine: 'cold', orders, machining: [],
      stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])),
      peoples: { counts: { human: folk([70, 110, 40]), forged: folk([0, 90, 0]), vess: folk([20, 60, 12]) }, forged: { awake: 90, standby: 0 } }, ...planet,
    } as unknown as RoomState['planet'],
  }) as RoomPlan & { yard: YardFacts };
}

/** One order on the single line. This goes through the same admission to
 * the room and the same clock as the reading of a world. */
export function sampleFoundry(level: number, { id = 'a', active = true, workforce = 100, item = 'weapon_l3', done = 0.8,
  rate = workforce / 100, status = 'running', waitingFor = [], stock = {}, outside, patch = {}, planet = {}, full = false, queue = false }: {
  id?: string; active?: boolean; workforce?: number; item?: string | null; done?: number; rate?: number; status?: string;
  waitingFor?: ResourceId[]; stock?: Partial<Record<ResourceId, number>>; outside?: RoomState['outside']; patch?: object;
  planet?: object; full?: boolean; queue?: boolean;
} = {}) {
  const people = active ? workforce : 0;
  const building = { id, key: 'weapon_foundry', level, status: active ? 'active' : 'disabled', upgradeTo: null,
    workforce: people, workforceOptimal: 100, runPct: 100, condition: { hp: 100, maxHp: 100 },
    service: { rate, effective: rate, present: people, needed: 100, standby: 0, lacks: [] }, ...patch } as unknown as RoomState['building'];
  const order = { id: 'tool', kind: 'item', subject: { name: item, hostId: id, store: 'world' }, state: status, waitingFor,
    stop: null, asOf: new Date(0).toISOString(), doneMs: done * 1e9, totalMs: 1e9 };
  const orders = item ? [order] : [];
  if (queue) orders.push({ ...order, id: 'next', state: 'waiting', doneMs: 0 });
  const held = { steel_l: 52, steel_h: 70, fuel_cells: 22, silicon: 10, ...stock };
  return roomPlan({ building, craft: null, gear: { privateFree: full ? 0 : 1, items: [], capacity: 1, fabricating: [] }, vehicles: null, outside,
    planet: { id: 'forge', buildings: [building], population: 800, serverNowMs: 0, orders, machining: [],
      stock: Object.fromEntries(Object.entries(held).map(([r, amount]) => [r, { amount, ratePerDay: 0 }])),
      peoples: { counts: { human: folk([70, 110, 40]), forged: folk([0, 90, 0]), vess: folk([20, 60, 12]) }, forged: { awake: 90, standby: 0 } }, ...planet,
    } as unknown as RoomState['planet'] });
}
