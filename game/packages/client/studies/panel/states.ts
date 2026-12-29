/** @spec docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** @verifies docs/BACKLOG.md#O1-110 | docs/DESIGN_SYSTEM_APP.md §14.196 */
/** Every building of the catalogue in the five states that its panel can take,
 * from fixed data. Each figure is different, so that a fact written twice is
 * seen. The study page draws them, the guard test reads them. */
import {
  ALL_RESOURCE_IDS, ALL_TECH_KEYS, ARTIFICIAL_LAND, BUILDINGS, buildHours, emptyResidents, isGenerator, isService,
  powerSummary, runsAlone, settleShift, siteQuote,
  type BuildingKey, type IndustryState, type PowerForecast, type ResourceBundle, type ShiftInput,
} from '@atg/shared';
import type { PlanetBuilding, PlanetDetail, WorkReading } from '../../src/api';
import type { SiteReading } from '../../src/scenes/three/worksite/site';

export const STATES = ['work', 'stopped', 'retool', 'building', 'limit'] as const;
export type PanelState = (typeof STATES)[number];
export const KEYS = Object.keys(BUILDINGS) as BuildingKey[];

export const NOW = Date.UTC(2035, 1, 4, 9, 30);
const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString();
const nothing = async () => {};

const RECIPES: Partial<Record<BuildingKey, [string, string]>> = {
  mine: ['extract:ore', 'extract:silicon'], farm: ['food_1', 'food_1'], waterworks: ['water', 'heavy_water'], smelter: ['steel_l', 'steel_h'],
  crystal_extractor: ['extract:crystal_hot', 'extract:crystal_cold'], refinery: ['cells_from_hot', 'cells_from_cold'], fuelcell_plant: ['cells_from_hot', 'cells_from_nox'],
  shipyard: ['engine_cold', 'engine_hot'],
};

/** The best crew of each building here: figures that no other fact uses. */
const bestOf = (key: BuildingKey) => runsAlone(key) ? 0 : 61 + 3 * KEYS.indexOf(key);

function industry(site: PlanetBuilding): IndustryState {
  return { buildingId: site.id, key: site.key, level: site.level as 1 | 2 | 3, recipe: site.recipe!,
    baseBatchesPerDay: BUILDINGS[site.key].batchesPerDayByLevel![site.level - 1]!, workforce: site.workforce, runPct: site.runPct, staffedDays: 40,
    lines: site.lines?.map((line) => ({ recipe: line.recipe, on: line.on })) ?? null } as IndustryState;
}

function work(key: BuildingKey, state: PanelState, level: number): WorkReading {
  const hours = buildHours(key, level as 1 | 2 | 3), totalMs = hours * 3_600_000;
  const price: ResourceBundle = { ore: 43, steel_l: 17 };
  return {
    id: 'work-' + key, kind: state === 'retool' ? 'retool' : level > 1 ? 'level' : 'build', state: 'running', totalMs, doneMs: Math.round(totalMs * 0.37),
    asOf: iso(NOW), stop: null, prepaid: false, price, taken: { ore: 15.91, steel_l: 6.29 }, perDay: { ore: 5.3, steel_l: 2.1 },
    waitingFor: [], endsAt: iso(NOW + totalMs * 0.63), returns: { ore: 7.955, steel_l: 3.145 },
    workers: 23, requestedWorkers: 23, level: level as 1 | 2 | 3, terms: { industry: 1, engineer: 0, trade: 0, rank: 0 },
    ...(state === 'retool' ? { subject: { hostId: key, store: 'world', name: RECIPES[key]?.[1] } } : {}),
  } as unknown as WorkReading;
}

export interface Specimen { site: SiteReading; building: PlanetBuilding; world: PlanetDetail; extra: ReturnType<typeof extras>; cap: number }

function extras(key: BuildingKey, world: PlanetDetail) {
  const steel = { ore: 27, steel_l: 12 };
  return {
    docks: key === 'spaceport' ? world.docks : null,
    launchWorld: key === 'shipyard' ? world : undefined,
    gear: {
      items: [{ itemKey: 'harvest_rig', count: 2 }, { itemKey: 'colonizer', count: 1 }], capacity: 38, privateFree: 35,
      fabricating: [],
    },
    colony: { researched: true, cost: steel, issued: true, stored: 1, port: true },
  };
}

/** One building in one state. The numbers of the world stay the same. */
export function specimen(key: BuildingKey, state: PanelState): Specimen {
  const cap = state === 'limit' ? 1 : 3;
  const works = state === 'building' || state === 'retool';
  const level = state === 'building' || state === 'limit' ? 1 : state === 'retool' && !RECIPES[key] ? 1 : 2;
  const best = bestOf(key), alone = runsAlone(key);
  const crew = alone || works ? 0 : state === 'stopped' ? 0 : Math.round(best * 0.6);
  const recipe = RECIPES[key]?.[0] ?? null;
  const making = !!recipe && !!BUILDINGS[key].batchesPerDayByLevel;
  // A building without a recipe has nothing to retool: a crew raises its level instead.
  const raising = state === 'retool' && !making;
  const armour = siteQuote(level, null, false);
  const status = state === 'building' || raising ? 'constructing' : state === 'retool' && making ? 'retooling' : 'active';
  const generator = isGenerator(key);
  const base = {
    id: key, key, level, tileIndex: BUILDINGS[key].usesTile ? KEYS.indexOf(key) : null, status, recipe, upgradeTo: raising ? 2 : null,
    startedAt: works ? iso(NOW - DAY) : null, completesAt: null,
    lines: key === 'farm' ? [{ recipe: 'food_1', on: state !== 'stopped', startedAt: null, readyAt: null,
      effBatchesPerDay: works ? null : crew ? 1.13 : 0, limiting: works ? null : crew ? 'ok' : 'stopped' }] : null,
    workforce: crew, workforceOptimal: best, workforceU: making && best ? crew / best : null, runPct: state === 'stopped' && generator ? 0 : 100,
    effBatchesPerDay: null, limiting: null,
    landing: key === 'spaceport' ? 'friends' : null, dwellHours: key === 'spaceport' ? 47 : null, reservedForSelf: key === 'spaceport' ? 1 : null,
    visibility: key === 'warehouse' ? 'private' : null,
    marketSlots: key === 'market' ? [
      { give: 'ore', get: 'water', rate: 0.73, dailyLimitT: 19, absoluteLimitT: 0, whitelist: [], rateUpdatedAtMs: NOW }, null] : null,
    condition: status === 'constructing' ? undefined : { ...armour, revision: 3, incidentAt: null, abandoned: false, repairDueAt: null },
    works: state === 'building' ? work(key, state, 1) : raising ? work(key, 'building', 2) : null,
    service: isService(key) && !works ? { rate: state === 'stopped' ? 0 : 0.86, present: crew, needed: Math.round(best * 0.7), standby: 0, lacks: [] } : null,
    holder: null,
  } as unknown as PlanetBuilding;

  const other = { ...base, id: 'other', key: 'lab', level: 1, tileIndex: 39, workforce: 112, workforceOptimal: 118, recipe: null, lines: null,
    condition: undefined, works: null, service: { rate: 1, present: 112, needed: 83, standby: 0, lacks: [] } } as unknown as PlanetBuilding;
  const actives = 913, assigned = crew + 112;
  const input: ShiftInput = {
    world: { planetMultiplier: 1, population: 1_487, stocks: Object.fromEntries(ALL_RESOURCE_IDS.map((good, i) => [good, 311 + 7 * i])),
      deposits: { ore: 8_000, silicon: 5_000 }, artificialAtmosphere: false,
      residents: { ...emptyResidents(), human: { children: 301, actives, seniors: 273 } } } as unknown as ShiftInput['world'],
    posts: making && status === 'active' ? [industry(base)] : [], services: [], repairs: [], storageBaseT: 40_000, depotBonusT: 0,
    actives, assigned, attending: 0,
  };
  const rates = settleShift(input).rates;
  const made = rates.industries.find((line) => line.buildingId === key);
  if (made) {
    base.effBatchesPerDay = Math.round(made.effBatchesPerDay * 100) / 100;
    base.limiting = made.limiting;
  } else if (!works && !alone) base.limiting = state === 'stopped' ? 'understaffed' : 'ok';
  const power: PowerForecast = {
    placementStop: null,
    day: [{ weather: 'clear', sunMinutes: 641, windSpeed: 0.41, fromMinute: 0, toMinute: 720 },
      { weather: 'cloudy', sunMinutes: 641, windSpeed: 0.52, fromMinute: 720, toMinute: 1440 }],
    sites: generator && status === 'active'
      ? [{ buildingId: key, key, level: level as 1 | 2 | 3, stop: state === 'stopped' ? 'paused' : null }] : [],
  };
  const stock = Object.fromEntries(ALL_RESOURCE_IDS.map((good, i) => [good, { amount: 311 + 7 * i, ratePerDay: 0.3 }]));
  const workOrder = state === 'retool' && making ? { ...work(key, state, level), subject: { hostId: key, store: 'world',
    name: RECIPES[key]?.[1] } } as unknown as WorkReading : null;
  const project = () => ({ revision: 0, paid: { steel: 11, cells: 7, crystal: 2, cores: 0 }, total: { steel: 209, cells: 107, crystal: 53, cores: 5 } });
  const world = {
    id: 'w', name: 'Ryne', size: 'm', climate: 'temperate', quality: 'C', tiles: 41, isStarter: false, population: 1_487, popCap: 2_309,
    receivedAtMs: undefined, serverNowMs: NOW, nextInstantRetoolMs: null, natalEngine: 'cold', repairBlocked: false,
    pyramid: { children: 301, actives, seniors: 273 }, buildings: [base, other], orders: workOrder ? [workOrder] : [], deposits: [],
    stock, shift: input, idle: making && status !== 'active' ? [industry({ ...base, workforce: 0 })] : [],
    ledger: {}, storageUsedT: 12_345, storageCapT: 41_000, storagePooledT: 417, storageU: 12_345 / 41_000,
    storageNext: { u: 0.9, atMs: NOW + 9 * DAY },
    worksStore: { stock: Object.fromEntries(Object.entries(stock).map(([good, line]) => [good, line.amount])), base: {}, kept: {}, queue: workOrder ? [workOrder] : [],
      dayMs: DAY, freeWorkers: Math.max(0, actives - assigned) },
    peoples: { counts: { ...emptyResidents(), human: { children: 301, actives, seniors: 201 }, forged: { children: 0, actives: 58, seniors: 14 } },
      boardable: emptyResidents(), forged: { awake: 58, standby: 0, maintained: 1 }, trades: undefined,
      workshop: { capacity: state === 'stopped' ? 0 : 1.7, order: 0, overhauls: 0.4, hold: state === 'stopped' ? 'workshop' : null,
        crew: { state: state === 'stopped' ? 'empty' : 'small', crew, best }, recycle: { order: 0, today: { worn: 0, inService: 0 }, posts: 0 } } },
    demographics: { employedActives: assigned },
    ageForecast: { movements: { human: { born: 1.72, toActives: 1, toSeniors: 1, seniorDeaths: 1 }, vess: { born: 0 }, forged: {} }, points: [] },
    governance: { governors: [], max: 3, required: 1, g: 0.95, fullyGoverned: false, personalShipParked: false },
    civil: { artificial: false, completedAt: null, cycle: null, projects: { terraformer: project(), artificial_planet_yard: project() } },
    orbital: { hull: { ...project(), id: null, startedAt: null, readyAt: null }, cabins: { residents: { children: 0, actives: 0, seniors: 0 },
      peoples: emptyResidents(), supplies: {}, issue: null }, course: null },
    power: powerSummary(power),
    probes: { built: 1, capacity: 4, maxLevel: 2, nextAt: null, startsPerDay: 1 },
    colony: { researched: true, cost: { ore: 27, steel_l: 12 }, issued: true, stored: 1, port: true },
    land: key === ARTIFICIAL_LAND ? { limit: state === 'limit' ? 1 : 3, buildingId: key, plots: 3 * level, used: 2, powered: state !== 'stopped',
      cutAt: state === 'stopped' ? iso(NOW - DAY) : null, upkeepCells: 0.37, restartCells: 1.1, outAt: null } : null,
    docks: { total: { s: 4, m: 2, l: 0 }, occupied: { s: 3, m: 1, l: 0 }, visitors: 2, reservedForSelf: 1, dwellHours: 47 },
    yardExits: { s: 'berth', m: 'berth', l: null }, vehicles: { capacity: { s: 16, m: 9, l: 5 }, stored: { s: 6, m: 3, l: 1 }, privateFree: { s: 8, m: 5, l: 3 } },
    groundUnits: [], triadNudge: null, bestHails: 0,
    carrierMigration: { total: 0, actives: 0, children: 0, seniors: 0 },
    survivalForecasts: { water: null, food: null, oxygen: null }, table: { needs: {}, arrivals: {}, guests: [], training: {} },
    tech: { unlocked: [...ALL_TECH_KEYS], available: [...ALL_TECH_KEYS], maskAllowed: [...ALL_TECH_KEYS], governingArchetypes: [], researchCostFactor: 1,
      maxLevel: Object.fromEntries(KEYS.map((name) => [name, cap])), plans: {} },
    workforceAssigned: assigned, workforceAssignable: actives,
  } as unknown as PlanetDetail;
  const site: SiteReading = { building: base, name: 'Ryne', climate: 'temperate', orbital: false, staffed: crew > 0, frozenAt: NOW, scale: 1, load: crew ? 0.6 : 0 };
  return { site, building: base, world, extra: extras(key, world), cap };
}

/** The bridge around the panel: three other worlds, one gate, no server. */
export const gates = {
  bodyId: 'w', ownerId: 'me', myPlanets: [{ id: 'w', name: 'Ryne' }, { id: 'a', name: 'Oskar' }, { id: 'b', name: 'Talia' }],
  foreignPlanets: [{ id: 'f', name: 'Verne', ownerName: 'Loutre' }],
  gates: [{ id: 'g', ownerId: 'me', aBodyId: 'w', bBodyId: 'a', status: 'active', startedAt: null, completesAt: null, admitted: true, lostBodyId: null,
    tollResource: 'ore', tollAmount: 0.9 }],
  bodyName: (id: string) => ({ w: 'Ryne', a: 'Oskar', b: 'Talia', f: 'Verne' })[id] ?? id,
  onBuild: () => {}, onPropose: () => {}, onSetToll: () => {},
};
export const orders = { choose: () => {}, switchLine: () => {} };
export const settled = nothing;
