/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139 | docs/MANUAL_PLAN.md §10.122 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/DESIGN_SYSTEM_APP.md §§14.142, 14.150 */
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
/**
 * The figures of a building at each level, and what the next level changes. Each
 * figure is read from the rule that the server applies.
 */
import { LAND_UPKEEP_CELLS } from './artificialLand.js';
import { BUILDING_HP_BY_LEVEL, BUILDINGS, type BuildingKey } from './buildings.js';
import { GENERATOR_CELLS } from './skyPower.js';
import { WORKSHOP_CHASSIS_PER_DAY } from './chassis.js';
import { COMBAT } from './combat.js';
import { DIPLOMATIC_BONUS_PINGS, DIPLOMATIC_BONUS_SHARES, PINGS_PER_DAY, researchCostFactor } from './diplomacy.js';
import { spaceportDocks } from './docks.js';
import { AUCTION_MARKET_LEVEL, CASINO_HOUSE_BONUS, COMMERCE_DAILY_BONUS } from './exchange.js';
import { ammLpFeeBp } from './amm.js';
import { EFFICIENCY_MU, industryEfficiency } from './formulas.js';
import { isGenericMine } from './genericMine.js';
import { GEAR } from './items.js';
import { MARKET_SLOTS_BY_LEVEL } from './market.js';
import { CLINIC_REDUCTION, NATALITY_BY_RESIDENTIAL } from './popv2.js';
import { telescopeRangePc, WEATHER_TELESCOPE_LEVEL } from './radar.js';
import { FARM_KEY, farmLineLimit, lineRuns, type FarmLine } from './farmLines.js';
import { RECIPES, type RecipeId } from './recipes.js';
import type { ResourceId } from './resources.js';
import { crewNeeded, isService, probeStartsPerDay, SERVICE_EFFECTS } from './serviceCrew.js';
import { buildableSizes, BULK_M_DISCOUNT } from './ships.js';
import { depotStorageT } from './structures.js';
import {
  GARRISON_SLOTS_PER_TILE,
  ITEM_PRODUCTION_HOURS_BY_FOUNDRY_LEVEL,
  UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL,
  WAREHOUSE_L1_CAPACITY,
  WAREHOUSE_LEVEL_MULT,
} from './units.js';
import { REPAIR_FRACTION_PER_HOUR, REPAIR_LEVEL_MULT } from './wear.js';

export type BuildingLevel = 1 | 2 | 3;
export const BUILDING_LEVELS = [1, 2, 3] as const satisfies readonly BuildingLevel[];

export type LevelValue =
  | { kind: 'count'; n: number }
  | { kind: 'percent'; p: number }
  | { kind: 'tonnes'; t: number }
  | { kind: 'pc'; n: number }
  | { kind: 'hours'; h: number }
  | { kind: 'docks'; s: number; m: number; l: number }
  | { kind: 'rooms'; s: number; m: number; l: number; items: number }
  | { kind: 'flows'; flows: Partial<Record<ResourceId, number>> };

export type LevelRowId =
  | 'armour' | 'peakCells' | 'crew' | 'batches' | 'made' | 'used' | 'range' | 'storage' | 'docks'
  | 'places' | 'repair' | 'chassis' | 'slots' | 'fee' | 'births' | 'epidemic' | 'radius'
  | 'discount' | 'unitHours' | 'itemHours' | 'garrison' | 'unitGrade' | 'probeStarts' | 'probeLevel'
  | 'pings' | 'shares' | 'houseFee' | 'dailyLimit' | 'lines' | 'foods'
  | 'plots' | 'upkeepCells';

/** Something a level opens and the level before does not have. */
export type LevelGain =
  | { id: 'makes'; items: string[] }
  | {
      id:
        | 'machiningLine' | 'pools' | 'auctions' | 'bulkM' | 'hullL' | 'probeSight' | 'probeTanker'
        | 'readingDeeper' | 'weather' | 'scanReports' | 'sanctuary' | 'exitM' | 'exitL';
    };

export interface LevelRow {
  id: LevelRowId;
  from: LevelValue;
  to: LevelValue;
}

/** One figure at the three levels. A level that lacks it has none. */
export interface LevelLine {
  id: LevelRowId;
  values: (LevelValue | null)[];
}

export interface LevelContext {
  population: number;
  /** Chosen recipe of an industry, or nothing. */
  recipe?: string | null;
  /** The foods of a farm. Those at work share its day in equal parts. */
  lines?: readonly Pick<FarmLine, 'recipe' | 'on' | 'readyAt'>[] | null;
  /** Tiles of the world, for the places of a garrison. */
  tiles: number;
  /** Levels of the other active military districts of the world. */
  otherDistrictLevels?: number;
}

export interface LevelReading {
  rows: LevelRow[];
  gains: LevelGain[];
  /** The next level gives more only with more people at work. */
  needsStaff: boolean;
}

const count = (n: number): LevelValue => ({ kind: 'count', n });
const percent = (share: number): LevelValue => ({ kind: 'percent', p: Math.round(share * 1_000) / 10 });

/** Tonnes of one kind that a day of work takes or gives, at the recommended staff. */
function flows(key: BuildingKey, level: BuildingLevel, { recipe, lines }: LevelContext, side: 'inputs' | 'outputs') {
  // The curve of efficiency peaks at the recommended staff, not at every post.
  const batches = BUILDINGS[key].batchesPerDayByLevel![level - 1]! * industryEfficiency(EFFICIENCY_MU);
  if (!recipe) return null;
  if (recipe.startsWith('extract:'))
    return side === 'outputs' ? { [recipe.slice('extract:'.length)]: batches } : null;
  const running = lines?.filter(lineRuns).map((line) => line.recipe) ?? [];
  const recipes: readonly string[] = running.length ? running : [recipe];
  const day: Record<string, number> = {};
  for (const made of recipes)
    for (const [id, q] of Object.entries(RECIPES[made as RecipeId]?.[side] ?? {}))
      day[id] = (day[id] ?? 0) + ((q as number) * batches) / recipes.length;
  return Object.keys(day).length ? day : null;
}

/** Every figure of one level. The goods made a day say what the batches would. */
function figures(key: BuildingKey, level: BuildingLevel, context: LevelContext): Partial<Record<LevelRowId, LevelValue>> {
  const at = level - 1;
  const rows: Partial<Record<LevelRowId, LevelValue>> = { armour: count(BUILDING_HP_BY_LEVEL[at]!) };
  const industry = BUILDINGS[key].batchesPerDayByLevel;
  if (industry) {
    rows.crew = count(crewNeeded(key, level, context.population));
    const made = flows(key, level, context, 'outputs');
    const used = flows(key, level, context, 'inputs');
    if (!made) rows.batches = count(industry[at]!);
    if (key === FARM_KEY) rows.foods = count(farmLineLimit(level));
    if (made) rows.made = { kind: 'flows', flows: made };
    if (used) rows.used = { kind: 'flows', flows: used };
  }
  if (isService(key) && SERVICE_EFFECTS[key] !== 'none')
    rows.crew = count(crewNeeded(key, level, context.population));
  switch (key) {
    case 'solar_field':
    case 'wind_turbine':
      rows.peakCells = count(GENERATOR_CELLS[at]!);
      break;
    case 'artificial_land':
      rows.plots = count(level);
      rows.upkeepCells = count(level * LAND_UPKEEP_CELLS);
      break;
    case 'telescope':
      rows.range = { kind: 'pc', n: telescopeRangePc(level) };
      break;
    case 'probe_pad':
      // @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1
      rows.probeStarts = count(probeStartsPerDay(level, 1));
      rows.probeLevel = count(level);
      break;
    case 'depot':
      rows.storage = { kind: 'tonnes', t: depotStorageT(level) };
      break;
    case 'spaceport':
      rows.docks = { kind: 'docks', ...spaceportDocks(level) };
      break;
    case 'warehouse': {
      const mult = WAREHOUSE_LEVEL_MULT[at]!;
      const { s, m, l, items } = WAREHOUSE_L1_CAPACITY;
      rows.places = { kind: 'rooms', s: s * mult, m: m * mult, l: l * mult, items: items * mult };
      break;
    }
    case 'workshop':
      rows.repair = percent(REPAIR_FRACTION_PER_HOUR * 24 * REPAIR_LEVEL_MULT[at]!);
      rows.chassis = count(WORKSHOP_CHASSIS_PER_DAY[at]!);
      break;
    case 'market':
      rows.slots = count(MARKET_SLOTS_BY_LEVEL[level]);
      if (level >= AUCTION_MARKET_LEVEL) rows.fee = percent(ammLpFeeBp(level) / 10_000);
      break;
    case 'residential':
      rows.births = percent(NATALITY_BY_RESIDENTIAL[level]);
      break;
    case 'clinic':
      rows.epidemic = percent(CLINIC_REDUCTION[level]);
      break;
    case 'obs_station':
      rows.radius = { kind: 'pc', n: COMBAT.stationRadiiPc[at]! };
      break;
    case 'research_center':
      rows.discount = percent(1 - researchCostFactor([], level));
      break;
    case 'military_district':
      rows.unitHours = { kind: 'hours', h: UNIT_PRODUCTION_HOURS_BY_DISTRICT_LEVEL[at]! };
      rows.unitGrade = count(level);
      rows.garrison = count(Math.floor(context.tiles * GARRISON_SLOTS_PER_TILE *
        (1 + COMBAT.districtSlotsPerLevel * ((context.otherDistrictLevels ?? 0) + level))));
      break;
    case 'weapon_foundry':
      rows.itemHours = { kind: 'hours', h: ITEM_PRODUCTION_HOURS_BY_FOUNDRY_LEVEL[at]! };
      break;
    case 'diplomatic_district':
      rows.pings = count(PINGS_PER_DAY + DIPLOMATIC_BONUS_PINGS * level);
      rows.shares = count(DIPLOMATIC_BONUS_SHARES * (level + 1));
      break;
    case 'casino':
      rows.houseFee = percent(CASINO_HOUSE_BONUS * level);
      break;
    case 'commerce_district':
      rows.dailyLimit = percent(COMMERCE_DAILY_BONUS * level);
      break;
    case 'stargate_yard':
      rows.lines = count(level);
      break;
  }
  return rows;
}

/** @spec docs/BACKLOG.md#O1-106 | docs/DESIGN_SYSTEM_APP.md §14.139
 * The table of a building: its figures at each level. The recommended staff and
 * the garrison depend on a world and are left out where none is read. */
export function levelLines(key: BuildingKey, context?: LevelContext): LevelLine[] {
  // Only an ordinary mine can be built and compared across levels.
  if (isGenericMine(key, context?.recipe)) return [];
  const levels = BUILDING_LEVELS.map((level) => figures(key, level, context ?? { population: 0, tiles: 0 }));
  const ids = new Set(levels.flatMap((level) => Object.keys(level) as LevelRowId[]));
  return [...ids]
    .filter((id) => context || (id !== 'crew' && id !== 'garrison'))
    .map((id) => ({ id, values: levels.map((level) => level[id] ?? null) }));
}

/** What a level opens and the level before does not have. */
export function levelGains(key: BuildingKey, to: 2 | 3): LevelGain[] {
  const found: LevelGain[] = [];
  const items = Object.values(GEAR)
    .filter((def) => !def.design && def.fabricator === key && (def.fabricatorMinLevel ?? 1) === to)
    .map((def) => def.key);
  if (items.length) found.push({ id: 'makes', items });
  if (to === 3 && BUILDINGS[key].batchesPerDayByLevel) found.push({ id: 'machiningLine' });
  if (key === 'market' && to === AUCTION_MARKET_LEVEL) found.push({ id: 'pools' }, { id: 'auctions' });
  if (key === 'shipyard') {
    const bigger = buildableSizes(to).filter((size) => !buildableSizes((to - 1) as 1 | 2).includes(size));
    if (bigger.includes('l')) found.push({ id: 'hullL' });
    if (to === 2 && BULK_M_DISCOUNT > 0) found.push({ id: 'bulkM' });
  }
  if (key === 'spaceport') found.push({ id: to === 2 ? 'exitM' : 'exitL' });
  if (key === 'probe_pad') found.push({ id: to === 2 ? 'probeSight' : 'probeTanker' });
  if (key === 'telescope') {
    found.push({ id: 'readingDeeper' });
    if (to === WEATHER_TELESCOPE_LEVEL) found.push({ id: 'weather' });
    if (to === 3) found.push({ id: 'scanReports' });
  }
  if (key === 'diplomatic_district' && to === 3) found.push({ id: 'sanctuary' });
  return found;
}

/** The changes from `from` to the level above it. */
export function levelChanges(key: BuildingKey, from: 1 | 2, context: LevelContext): LevelReading {
  const to = (from + 1) as 2 | 3;
  const before = figures(key, from, context);
  const after = figures(key, to, context);
  const rows: LevelRow[] = [];
  for (const id of Object.keys(after) as LevelRowId[]) {
    const old = before[id] ?? count(0);
    const next = after[id]!;
    if (JSON.stringify(old) !== JSON.stringify(next)) rows.push({ id, from: old, to: next });
  }
  return { rows, gains: levelGains(key, to), needsStaff: rows.some((row) => row.id === 'crew') };
}
