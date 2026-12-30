/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198 */
/** @spec docs/BACKLOG.md#O6-93 | docs/DAT.md §14.1 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @verifies docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { finishWorks } from './finishWorks.js';
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 (cultured meals feed Humans by half: larger harvests) */
/** @spec docs/BACKLOG.md#O1-76 | docs/DAT.md §14.96 (both buildings that have a room, at level 3) */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 (accessories studied before the yard makes them) */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/BALANCE_LOG.md Round 46 */
/** @spec docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/DAT.md §14 | docs/OVERHAUL.md §O6.1 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/BALANCE_LOG.md Round 33 */
/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 | CLAUDE.md §15/16 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.3/§O6.10 | docs/COMBAT.md §10–10.1 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.6–§O6.7 | docs/MASTER_PLAN.md §W7 | docs/DESIGN_GUIDE.md §3/§5/§9.3/§17/§19 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O6 | docs/DIPLOMACY.md §7–§8 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/FLIGHT.md §5 | docs/DESIGN_GUIDE.md §3.2/§3.3/§3.4/§4/§5/§6/§19. */
/**
 * Local demonstration careers. These are ordinary historical players,
 * making ordinary decisions against the public owner projection. No
 * mutable SQL, test endpoints, HTTP hooks or artificial inventory. A
 * failed purchase stops the run, leaving a useful development diagnosis.
 */
import type pg from 'pg';
import {
  accessoryNode, BASE_STORAGE_ALLOWANCE_T, BUILDINGS, RECIPES, STORAGE_EDGE_FRACTIONS, TECH_NODES, TRACE_MINING_T_PER_DAY,
  isService, serviceRate,
  type Archetype, type BuildingKey, type CostBundle, type RecipeId, type ResourceBundle, type ResourceId, type TechNodeKey,
} from '@atg/shared';
import { config } from '../config.js';
import { enqueue, processDueEvents, type EventHandler, type EventKind } from '../sim/events.js';
import { baseHandlers, censusRun, survivalLow } from '../sim/handlers.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { openCareerWindow } from './careerMargin.js';
import {
  demolishBuilding, levelUpBuilding, placeBuilding, planetDetail, retoolBuilding, setBuildingSettings,
  unlockNode, type PlanetDetail,
} from '../services/planets.js';
import { fleet } from '../services/ships.js';
import { registerPlayer, type RegisterResult } from '../services/players.js';

type Profile = 'diplomacy' | 'combat' | 'commerce' | 'flight' | 'gate' | 'science';
type Site = PlanetDetail['buildings'][number];
type Facility = [BuildingKey, number?, string?];
interface Career {
  email: string;
  displayName: string;
  politics: Archetype;
  facilities: Facility[];
  reserve: ResourceBundle;
  /** Accessories the world studies before the opening. Its own DNA teaches them. */
  studies?: string[];
}

export const careers: Record<Profile, Career> = {
  diplomacy: {
    email: 'embassy-1123@atg.local', displayName: 'Meridian', politics: 'diplomatic',
    facilities: [
      ['telescope', 3], ['spaceport'], ['warehouse'], ['workshop'],
      ['market'], ['diplomatic_district'], ['faction_hq'],
    ],
    reserve: { ore: 80, carbon: 25, silicon: 25, steel_l: 40, fuel_cells: 550 },
  },
  commerce: {
    email: 'exchange-176@atg.local', displayName: 'Portmaster', politics: 'mercantile',
    facilities: [['telescope', 2], ['spaceport'], ['warehouse'], ['workshop', 2], ['market', 2]],
    reserve: { ore: 100, carbon: 100, silicon: 100, steel_l: 110, crystal_temperate: 45, fuel_cells: 120 },
    studies: ['junk_collector', 'hull_patch_kit', 'electrolysis_vat', 'kedge_winch'],
  },
  combat: {
    email: 'combat-1288@atg.local', displayName: 'Battalion', politics: 'militarist',
    facilities: [
      ['telescope', 2], ['spaceport'], ['warehouse'], ['workshop'], ['shipyard'], ['military_district'],
    ],
    reserve: { ore: 180, carbon: 40, silicon: 40, steel_l: 135, steel_h: 48, fuel_cells: 110 },
  },
  science: {
    email: 'studies-545@atg.local', displayName: 'Archivist', politics: 'scientific',
    facilities: [['telescope', 2], ['warehouse'], ['workshop'], ['lab', 1, 'med_1'], ['research_center']],
    // The visit holds the price of a light turret, then studies the spaceport and lacks a little steel.
    reserve: { ore: 60, carbon: 25, silicon: 25, steel_l: 17, fuel_cells: 80 },
  },
  gate:{
    email:'jump-17936@atg.local',displayName:'Signalman',politics:'industrialist',
    facilities:[],reserve:{},
  },
  flight: {
    email: 'flight-2628@atg.local', displayName: 'Wayfinder', politics: 'industrialist',
    facilities: [
      ['telescope', 2], ['spaceport', 2], ['warehouse'], ['shipyard'], ['workshop', 2],
      ['farm', 1, 'food_3'], ['waterworks', 1, 'water'],
    ],
    reserve: { ore: 330, carbon: 110, silicon: 115, steel_l: 235, fuel_cells: 155, crystal_temperate: 45,
      hydrogen: 50, oxygen: 25 },
  },
};
export const gatePlayer = careers.gate;
/** The sites of a career, some raised to a higher level. */
export const raised = (facilities: Facility[], levels: Partial<Record<BuildingKey, number>>): Facility[] =>
  facilities.map(([key, level, recipe]) => [key, levels[key] ?? level, recipe]);
/** A medium hull only leaves the yard into a medium berth (O2.37), so the
 * captain who lays one raises the port first. Without it the new hull goes to a
 * private place, where it takes neither crew supplies nor fuel. */
export const MEDIUM_BERTH = { spaceport: 2 } as const;
export const LOCAL_CAREER_PASSWORD = 'OrbitStage-47';

export interface IndustryHost extends RegisterResult {
  bodyId: string;
  registeredAtMs: number;
  readonly nowMs: number;
  tick: (untilMs: number) => Promise<void>;
  detail: () => Promise<PlanetDetail>;
  /** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
   * Says that the story has what it needs and only waits from here, apart
   * from `fixedMs` of written steps; `sinceMs` when it joined the clock late. */
  arrived?: (fixedMs?: number, sinceMs?: number) => void;
}

async function ensureFreshLocalDatabase(pool: pg.Pool) {
  const url = new URL(pool.options.connectionString ?? config.DATABASE_URL);
  const local = ['127.0.0.1', 'localhost', '[::1]'];
  if (config.ATG_TEST_ENDPOINTS || !local.includes(url.hostname) ||
      !local.includes(pool.options.host ?? url.hostname)) {
    throw new Error('Use an isolated localhost development career with test endpoints disabled.');
  }
  const { rows } = await pool.query<{ name: string; occupied: boolean }>(
    'SELECT current_database() AS name, EXISTS (SELECT 1 FROM players) AS occupied',
  );
  if (!/^atg_dev_proof_[a-z0-9_]+$/.test(rows[0]?.name ?? '') || rows[0]?.occupied) {
    throw new Error('Career preparation requires a fresh, migrated atg_dev_proof_ database.');
  }
}

function add(target: ResourceBundle, extra: CostBundle, scale = 1) {
  for (const [key, amount] of Object.entries(extra)) {
    const resource = key === 'crystal_any' ? 'crystal_temperate' : key as ResourceId;
    target[resource] = (target[resource] ?? 0) + amount * scale;
  }
}
function amount(world: PlanetDetail, key: string) {
  return world.stock[key]?.amount ?? 0;
}
function enough(world: PlanetDetail, cost: CostBundle) {
  return Object.entries(cost).every(([key, n]) =>
    amount(world, key === 'crystal_any' ? 'crystal_temperate' : key) >= n);
}

function outputOf(site: Site): ResourceId | undefined {
  if (!site.recipe) return;
  if (site.recipe.startsWith('extract:')) return site.recipe.slice(8) as ResourceId;
  return Object.keys(RECIPES[site.recipe as RecipeId].outputs)[0] as ResourceId;
}

/** @spec docs/BACKLOG.md#O6-49 | docs/DAT.md §14.63
 * Nothing on this world makes the missing good. The caller may open a line. */
export class MissingLine extends Error {
  constructor(readonly resource: ResourceId, short: number) {
    super(`No active line for ${resource}, short ${short.toFixed(2)} T.`);
  }
}

/** Work backwards from the remaining delivered goods. Food consumes
 * water, so include its demand before scheduling hydrogen and oxygen.
 * Existing inputs count once, including at a continuous-flow boundary.
 * A story that leaves its lines alone for `minDays` plans them over that time,
 * or they draw their inputs down (O6.95, DAT §14.198). */
export function industryShifts(world: PlanetDetail, goals: ResourceBundle, maxDays: number, aheadT = Infinity, minDays = .5) {
  const needs = { ...goals };
  const lines = world.buildings.filter((b) => b.status === 'active' && b.recipe);
  for (const recipe of ['food_1', 'food_3', 'water', 'steel_l', 'steel_h', 'cells_from_temperate'] as const) {
    if (!lines.some((line) => line.recipe === recipe)) continue;
    const { inputs, outputs } = RECIPES[recipe];
    const [key, each] = Object.entries(outputs)[0]!;
    const short = Math.max(0, (needs[key as ResourceId] ?? 0) - amount(world, key));
    add(needs, inputs, short / each);
  }

  const capacities: ResourceBundle = {};
  const traces = new Set<string>();
  for (const line of lines) {
    const key = outputOf(line)!;
    const trace = line.key === 'mine' && !world.deposits.some((d) => d.resource === key);
    if (trace) traces.add(line.id);
    const batches = BUILDINGS[line.key].batchesPerDayByLevel![line.level - 1]!;
    const units = line.recipe!.startsWith('extract:') ? 1 :
      RECIPES[line.recipe as RecipeId].outputs[key]!;
    capacities[key] = (capacities[key] ?? 0) + (trace ? TRACE_MINING_T_PER_DAY : batches * units);
  }

  const duty: ResourceBundle = {};
  let days = minDays;
  for (const [resource, wanted] of Object.entries(needs)) {
    const key = resource as ResourceId;
    const short = wanted - amount(world, key);
    if (short <= 0) continue;
    const rate = capacities[key];
    if (!rate) throw new MissingLine(key, short);
    duty[key] = short / rate;
    days = Math.min(maxDays, Math.max(days, Math.ceil(short / rate * 2) / 2));
  }
  const plan = world.buildings.filter((b) => b.status === 'active').map((site) => {
    const key = outputOf(site);
    const run = key ? (duty[key] ?? 0) : 0;
    const runPct = key ? run ? Math.min(100, Math.max(12, Math.ceil(100 * run / days) + 2)) : 0 : site.runPct;
    return {
      site, runPct, workforce: 0,
      producing: !!run && !traces.has(site.id),
      // @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198. A mine on traces
      // gives its flat rate with one hand, nothing with none, and no more with
      // a full team (DG §§3.3, 3.4.1).
      ideal: traces.has(site.id) ? +!!run : Math.round(.7 * site.workforceOptimal),
    };
  });

  // One hand on every mine of traces that runs, before anyone else: a mine
  // without it brings nothing. Then the homes, because births follow their
  // staff, with the few hands that keep the depots large enough for the goods to
  // come. Then the running lines, then the services, then the idle lines.
  // Round down before distributing residual seats. No assignment can
  // exceed the real number of employed-age residents.
  // A site under construction may already hold its crew.
  const elsewhere = world.buildings.reduce((n, b) => n + (b.status === 'active' ? 0 : b.workforce), 0);
  let free = Math.max(0, world.workforceAssignable - elsewhere - 1);
  const shared = plan.filter((p) => !traces.has(p.site.id));
  for (const p of plan.filter((p) => traces.has(p.site.id))) {
    p.workforce = Math.min(free, p.ideal);
    free -= p.workforce;
  }
  const depots = plan.filter((p) => p.site.key === 'depot');
  // A story with a long list keeps its hands on the lines: it crews the depots
  // for the stores and the next `aheadT` tonnes only (O6.95, DAT §14.198).
  const coming = Math.min(aheadT,
    Object.entries(needs).reduce((n, [key, t]) => n + Math.max(0, t - amount(world, key)), 0));
  const base = BASE_STORAGE_ALLOWANCE_T[world.size];
  const room = depots.reduce((n, p) => n + 200 * p.site.level, 0);
  const share = ((world.storageUsedT + coming) / STORAGE_EDGE_FRACTIONS[0] - base) / Math.max(1, room);
  let crew = 0;
  while (crew < 1 && serviceRate(crew, 1) < share) crew += .05;
  for (const p of depots) p.ideal = Math.ceil(p.ideal * Math.min(1, crew));
  const rank = (p: (typeof plan)[number]) => p.site.key === 'residential' || p.site.key === 'depot' ? 0
    : p.producing ? 1 : isService(p.site.key) ? 2 : 3;
  for (const turn of [0, 1, 2, 3]) {
    const jobs = shared.filter((p) => rank(p) === turn);
    const total = jobs.reduce((n, p) => n + p.ideal, 0);
    const fraction = Math.min(1, free / Math.max(1, total));
    for (const p of jobs) {
      p.workforce = Math.floor(p.ideal * fraction);
      free -= p.workforce;
    }
  }
  for (const fraction of [.8, .9, 1]) {
    for (const p of shared.filter((p) => !p.producing)) {
      const extras = Math.max(0, Math.min(free, Math.floor(fraction * p.site.workforceOptimal) - p.workforce));
      p.workforce += extras;
      free -= extras;
    }
  }
  // Release workers before assigning them to a new line.
  plan.sort((a, b) => (a.workforce - a.site.workforce) - (b.workforce - b.site.workforce));
  return { days, plan };
}

/** A yard, a port or a workshop gets its crew for the order that needs it, taken
 * from the largest lines. The next shift shares the hands again. */
export async function crewService(pool: pg.Pool, owner: IndustryHost, key: BuildingKey) {
  const world = await owner.detail();
  const site = world.buildings.find((b) => b.key === key && b.status === 'active');
  if (!site) return;
  // A tenth more: a team of three peoples that has just changed works slower.
  const wanted = Math.ceil((0.7 * site.workforceOptimal) / 0.9);
  let missing = wanted - site.workforce - (world.workforceAssignable - world.workforceAssigned);
  const set = (id: string, workforce: number) =>
    setBuildingSettings(pool, owner.playerId, owner.bodyId, id, { workforce }, owner.nowMs);
  for (const line of world.buildings.filter((b) => b.status === 'active' && b.recipe).sort((a, b) => b.workforce - a.workforce)) {
    if (missing <= 0) break;
    const taken = Math.min(missing, line.workforce);
    await set(line.id, line.workforce - taken);
    missing -= taken;
  }
  if (site.workforce < wanted) await set(site.id, wanted - Math.max(0, missing));
}

/** The best output needs 70 % of the jobs. On a world with many adults a line can
 * hold too many hands, and its order would come after the opening. */
export async function bestCrew(pool: pg.Pool, owner: IndustryHost, key: BuildingKey) {
  const site = (await owner.detail()).buildings.find((b) => b.key === key && b.status === 'active');
  if (!site) throw new Error(`No active ${key}.`);
  await setBuildingSettings(pool, owner.playerId, owner.bodyId, site.id,
    { workforce: Math.min(site.workforce, Math.round(.7 * site.workforceOptimal)) }, owner.nowMs);
}

/** Follow a ship until it is there. A course that passes a world is written
 * again at that world, and its last leg can end after the date first announced. */
export async function awaitArrival(pool: pg.Pool, owner: IndustryHost, shipId: string) {
  for (let leg = 0; leg < 60; leg++) {
    const { rows: [ship] } = await pool.query<{ arrives_at: Date }>(
      "SELECT arrives_at FROM ships WHERE id=$1 AND status='transit'", [shipId]);
    if (!ship) return;
    await owner.tick(Math.max(owner.nowMs, ship.arrives_at.getTime()));
  }
  throw new Error('The ship never reaches its destination.');
}

/** Wait at the quay until the port has prepared it. */
export async function awaitQuay(pool: pg.Pool, owner: IndustryHost, shipId: string) {
  const ship = (await fleet(pool, owner.playerId, owner.nowMs)).find((v) => v.id === shipId);
  if (ship?.quayOpensAt) await owner.tick(Date.parse(ship.quayOpensAt));
}

const dayMs = gameDaysToRealMs(1, config.TIME_SCALE);
const gameDays = (days: number) => Math.round(days * dayMs);
const handlers: Partial<Record<EventKind, EventHandler>> = {
  ...baseHandlers(config.TIME_SCALE),
  census_run: censusRun(dayMs / config.CENSUS_PER_DAY, event => event.dueAt.getTime()),
  survival_low: survivalLow(config.TIME_SCALE),
};

/** Repeated identical edge events at one timestamp indicate a clock
 * defect. Abort a history instead of silently consuming CPU forever. */
function supervisedEvents(): Partial<Record<EventKind, EventHandler>> {
  const seen = new Map<string, number>();
  const count = (name: EventKind): EventHandler => async (client, event) => {
    const key = [name, event.payload.bodyId, event.dueAt.getTime()].join('/');
    const times = (seen.get(key) ?? 0) + 1;
    if (times > 12) throw new Error(`The simulation repeatedly requested ${name} at ${event.dueAt.toISOString()}.`);
    seen.set(key, times);
    await handlers[name]!(client, event);
  };
  return { ...handlers, stock_edge: count('stock_edge'), deposit_dry: count('deposit_dry') };
}

/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2
 * The reserve of cultured meals before the industrial years. They feed Humans by
 * half and most residents are Humans, so the longest plans store more of them. */
const HARVEST_T: Partial<Record<Profile, number>> = { combat: 260, gate: 260 };

export class Settlement {
  /** How far ahead the depots are crewed, in tonnes to come. */
  aheadT = Infinity;

  constructor(
    readonly pool: pg.Pool, readonly host: IndustryHost, readonly career: Profile,
    readonly end: number, readonly logName: string = career,
    readonly facilities: Facility[] = careers[career].facilities,
    /** Gas to keep when the wells close, for the crews of later ships. */
    readonly bottled: ResourceBundle = {},
    readonly studies: string[] = careers[career].studies ?? [],
  ) {}
  get opts() { return { nowMs: this.host.nowMs, timeScale: config.TIME_SCALE }; }
  get world() { return this.host.detail(); }
  get age() { return (this.host.nowMs - this.host.registeredAtMs) / dayMs; }

  async mark(phase: string) {
    const s = await this.world;
    const picked = [
      'ore', 'carbon', 'silicon', 'steel_l', 'steel_h', 'uranium',
      'crystal_temperate', 'fuel_cells', 'food_1', 'food_3', 'water', 'oxygen', 'hydrogen',
    ];
    console.log(JSON.stringify({
      career: this.logName, phase, elapsedGameDays: +this.age.toFixed(2),
      residents: Math.floor(s.population), modeled:s.population, embarkable:s.embarkable, employed: s.workforceAssigned, available: s.workforceAssignable,
      birthsPerDay: +s.demographics.birthsPerDay.toFixed(2), housing: s.demographics.residentialLevel,
      maxResidents: s.popCap, illness: +s.illness.toFixed(3),
      storageT: s.storageUsedT, capacityT: s.storageCapT,
      stockT: Object.fromEntries(picked.map((key) => [key, Math.floor(amount(s, key))])),
    }));
  }

  async pass(ms: number) {
    const next = this.host.nowMs + ms;
    if (next > this.end) {
      await this.mark('history exhausted');
      throw new Error(`Exceeded the ${this.logName} preparation window at game day ${this.age.toFixed(2)}.`);
    }
    await this.host.tick(next);
  }

  /** A queue estimate assumes no wait behind another build. Observe the
   * same queue as the player before upgrading or staffing a site. */
  async settleLine(){
    if(this.career!=='gate')return;
    for(let i=0;i<60;i++){
      const orders=(await this.world).machining;
      if(!orders.length)return;
      if(orders.some(o=>o.status==='starved'||o.status==='no_line'))throw Error('Missing input or machining line.');
      await this.pass(gameDays(.2));
    }
    throw Error('A pending delivery failed to clear.');
  }

  /** Waits for the open sites, as a player does before using them. */
  finished() {
    return finishWorks(() => this.world, (at) => this.pass(at - this.host.nowMs));
  }

  /** Queue free tiles at the same instant, settle the longest build. */
  build(...facilities: Facility[]) {
    return this.raise(facilities, 'running');
  }

  /** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
   * A line can be placed stopped: it then draws nothing on the stores while
   * the other works rise. */
  private async raise(facilities: Facility[], lines: 'running' | 'stopped') {
    const world = await this.world;
    const known = new Set(world.tech.unlocked);
    const free = Array.from({ length: world.tiles }, (_v, i) => i)
      .filter((slot) => !world.buildings.some((site) => site.tileIndex === slot));
    const { playerId, bodyId, nowMs } = this.host;
    for (const [key, , recipe] of facilities) {
      if (!known.has(key)) {
        await unlockNode(this.pool, playerId, bodyId, key, nowMs);
        known.add(key);
      }
      const tile = free.shift();
      if (tile === undefined) throw new Error(`No free tile to build ${key}.`);
      const { buildingId } = await placeBuilding(this.pool, playerId, bodyId, key, tile, { ...this.opts, recipe });
      if (recipe && lines === 'stopped') {
        await setBuildingSettings(this.pool, playerId, bodyId, buildingId, { runPct: 0 }, nowMs);
      }
    }
    await this.finished();
    await this.settleLine();
    for (let grade = 2; grade <= 3; grade++) {
      const keys = facilities.filter(([, target]) => (target ?? 1) >= grade).map(([key]) => key);
      if (keys.length) await this.upgrade((s) => keys.includes(s.key) && s.level === grade - 1);
    }
  }

  /** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
   * The long bills of the works are mostly ore. The third level of the ore
   * mine is stocked first, then built. */
  async raiseOreMine() {
    await this.produce(BUILDINGS.mine.levelUpCost[1]);
    await this.upgrade((b) => b.recipe === 'extract:ore' && b.level === 2);
  }

  /** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
   * A foundry gives twice the steel at its second level. The ore and uranium of
   * the works are stocked first. */
  async raiseFoundry() {
    await this.produce(BUILDINGS.smelter.levelUpCost[0]!);
    await this.upgrade((b) => b.key === 'smelter' && b.level === 1);
  }

  async upgrade(match: (site: Site) => boolean) {
    const { playerId, bodyId } = this.host;
    for (const s of (await this.world).buildings.filter(match)) {
      await levelUpBuilding(this.pool, playerId, bodyId, s.id, this.opts);
    }
    await this.finished();
    await this.settleLine();
  }

  async close(match: (site: Site) => boolean) {
    const { playerId, bodyId, nowMs } = this.host;
    let done = nowMs;
    for (const b of (await this.world).buildings.filter(match)) {
      const op = await demolishBuilding(this.pool, playerId, bodyId, b.id, this.opts);
      done = Math.max(done, op.completesAt.getTime());
    }
    if (done > nowMs) await this.pass(done - nowMs);
  }

  async run(world: PlanetDetail, goals: ResourceBundle, maxDays: number, minDays?: number) {
    const { days, plan } = industryShifts(world, goals, maxDays, this.aheadT, minDays);
    for (const { site, workforce, runPct } of plan) {
      if (workforce === site.workforce && runPct === site.runPct) continue;
      await setBuildingSettings(this.pool, this.host.playerId, this.host.bodyId, site.id,
        { workforce, runPct }, this.host.nowMs);
    }
    return days;
  }

  /** Research as soon as both the stock and prerequisite chain allow.
   * This frees depot space before accumulating the next construction bill.
   * A long production leaves time for the town to change: `everyShift` lets the
   * story look after it before each shift (O6.95, DAT §14.198). */
  async produce(reserve: ResourceBundle, research: TechNodeKey[] = [], everyShift?: () => Promise<void>) {
    const outstanding = new Set(research);
    for (let shift = 0; shift < 100; shift++) {
      await everyShift?.();
      let world = await this.world;
      for (const key of outstanding) {
        const card = TECH_NODES[key];
        if (!world.tech.unlocked.includes(key)) {
          if (!card.prerequisites.every((k) => world.tech.unlocked.includes(k)) ||
              !enough(world, card.unlockCost)) continue;
          await unlockNode(this.pool, this.host.playerId, this.host.bodyId, key, this.host.nowMs);
          world = await this.world;
        }
        outstanding.delete(key);
      }
      if (!outstanding.size && enough(world, reserve)) {
        await this.run(world, {}, 1);
        return;
      }
      const goals = { ...reserve };
      for (const key of outstanding) add(goals, TECH_NODES[key].unlockCost);
      if (world.storageU >= 1 || Object.keys(world.clockDeadlines).length) {
        throw new Error(`Production interrupted at day ${this.age.toFixed(2)}. Storage ${world.storageUsedT}/${world.storageCapT} T, clocks ${JSON.stringify(world.clockDeadlines)}.`);
      }
      const maxDays = world.population < 300 ? 3 : 5;
      // Include crew and resident consumption during a shift. Ordering
      // just the missing fraction creates a moving target at the end.
      for (const key of ['water', 'food_3'] as const) {
        if (goals[key]) goals[key] += 1 + Math.ceil(world.population * maxDays / 1000);
      }
      // The Forged eat fuel cells, so a target within a day of rations would move.
      if ((goals.fuel_cells ?? 0) > amount(world, 'fuel_cells')) goals.fuel_cells! += 1 + Math.ceil(world.population * maxDays / 1000);
      const days = await this.run(world, goals, maxDays);
      if (shift && shift % 7 === 0) await this.mark('industry in progress');
      await this.pass(gameDays(days));
    }
    throw new Error(`Unmet production target ${JSON.stringify(reserve)}.`);
  }

  async start() {
    // An ore mine, a carbon seam and uranium traces are enough to pay for
    // the first light steel. Work the other deposits while the traces fill.
    await this.build(
      ['mine', 1, 'extract:ore'], ['mine', 1, 'extract:carbon'],
      ['mine', 1, 'extract:uranium'], ['mine', 1, 'extract:lithium'],
      ['mine', 1, 'extract:gold'], ['mine', 1, 'extract:silicon'],
      ['mine', 1, 'extract:hydrogen'], ['mine', 1, 'extract:oxygen'],
      ['depot'], ['depot'],
    );
    await this.produce({
      ore: 45, carbon: 65, uranium: 9, lithium: 12, gold: 12, silicon: 60, hydrogen: 62, oxygen: 62,
    });
    await this.upgrade((b) => b.recipe === 'extract:ore');
    await this.mark('first ore expansion and trace catalyst');
    await this.produce({
      ore: 160, carbon: 100, uranium: 10, lithium: 42, gold: 44, silicon: 100,
      hydrogen: 160, oxygen: 105,
    });
    await this.build(['smelter', 1, 'steel_l'], ['residential']);
    await this.close((b) => ['extract:uranium', 'extract:lithium', 'extract:gold'].includes(b.recipe ?? ''));
    await this.build(['depot']);
    await this.upgrade((b) => b.recipe === 'extract:hydrogen');
    await this.mark('light steel line');

    // Expand storage before the large bills. Normal L3 depots carry
    // both the food reserve and the materials for long projects.
    await this.produce({
      ore: 335, steel_l: 145, carbon: 95, silicon: 100, hydrogen: 165, oxygen: 105,
    });
    await this.upgrade((b) => b.key === 'depot');
    await this.upgrade((b) => b.key === 'depot');
    await this.mark('three level-three depots');

    // Keep housing active through the first harvest. Alternate stocks of
    // fresh water with farm work. Using the full water supply in the
    // fields at once would leave no drinking water for the population.
    await this.build(['waterworks', 1, 'water'], ['farm', 1, 'food_3']);
    await this.produce({ water: 130, ore: 230, steel_l: 75 });
    await this.produce({ water: 20, food_3: 100, silicon: 60, carbon: 50 });
    await this.mark('first harvest');
    // Abundant local production accelerates births sharply. Pause
    // expansion after the first harvest until industry can absorb
    // this generation. Rebuild before the industrial phase.
    const pause = (await this.world).population > 500;
    if (pause) await this.close((b) => b.key === 'residential');
    await this.produce({ water: 150, silicon: 105, carbon: 105 });
    await this.produce({ water: 15, food_3: HARVEST_T[this.career] ?? 200 });
    await this.produce({
      water: 200, ore: 285, steel_l: 80, carbon: 100, silicon: 120,
      // The flight career reopens these works on the finished world.
      // Keep the placement bill and fresh inputs before retiring the mines.
      ...(['gate','flight'].includes(this.career) && { hydrogen: 62, oxygen: 30 }),
      // Fuel is insufficient for an independent sortie. Preserve bottled air too.
      ...(this.career==='combat' && {oxygen:12}),
      ...this.bottled,
    });
    await this.mark('provisions reserved');
    await this.close((b) => b.key === 'farm' || b.key === 'waterworks' ||
      b.recipe === 'extract:hydrogen' || b.recipe === 'extract:oxygen');
    if (pause) await this.build(['residential']);
    await this.build(
      ['crystal_extractor', 1, 'extract:crystal_temperate'],
      ['refinery', 1, 'cells_from_temperate'],
    );
  }

  async finance(extra: ResourceBundle = {}, everyShift?: () => Promise<void>, foundry = false) {
    const {reserve}=careers[this.career], facilities=this.facilities;
    const budget = { ...reserve };
    add(budget, extra);
    // Allow room for rebuilding the residential block, seasonal duties
    // and the usual rounding on a paid delivery to the last 0.01 T. Without
    // the few tonnes of steel and cells a reserve can end short by some kilos:
    // a last refit costs steel, and Forged residents eat cells while they wait.
    add(budget, { ore: 45, carbon: 35, silicon: 15, steel_l: 5, fuel_cells: 5 });
    const learn: TechNodeKey[] = [];
    for (const [key, level = 1] of facilities) {
      const item = BUILDINGS[key];
      add(budget, item.placementCost);
      for (let grade = 2; grade <= level; grade++) add(budget, item.levelUpCost[grade - 2]!);
      learn.push(key);
    }
    for (const item of this.studies) learn.push(accessoryNode(item)!);
    if (this.career === 'combat') {
      // Two trace crews can work in parallel on a world with no uranium
      // deposit. Save the heavy steel bill for the retooled smelter.
      await this.build(['mine', 1, 'extract:uranium'], ['mine', 1, 'extract:uranium']);
      // A long plan asks for much steel: the foundry is raised first (O6.95).
      if (foundry) await this.raiseFoundry();
      await this.produce({
        ...budget, steel_h: 0, uranium: 240, ore: 410,
        fuel_cells: (budget.fuel_cells ?? 0) + 100,
      }, learn.filter((key) => key !== 'military_district'));
      await this.mark('light armament and uranium');
      const smelter = (await this.world).buildings.find((b) => b.key === 'smelter')!;
      const { completesAt } = await retoolBuilding(this.pool, this.host.playerId, this.host.bodyId,
        smelter.id, 'steel_h', this.opts);
      if (completesAt) await this.pass(completesAt.getTime() - this.host.nowMs);
      await this.produce(budget, ['military_district']);
    } else {
      await this.produce(budget, learn, everyShift);
    }
    await this.mark('research paid and construction funded');
  }

  async present() {
    const {reserve}=careers[this.career], facilities=this.facilities;
    // The last works and the opening take the final eight days.
    this.host.arrived?.(gameDays(8));
    // Hold until the common opening date. Settle the ordinary population,
    // employment and survival events throughout this period. Extra housing
    // can stop, then restart if the workforce is ageing out.
    while (this.end - this.host.nowMs > gameDays(8)) {
      let world = await this.world;
      const left = this.end - this.host.nowMs;
      const housing = world.buildings.some((b) => b.key === 'residential');
      if (housing && world.population > 575 && left > gameDays(44)) {
        await this.close((b) => b.key === 'residential');
        world = await this.world;
      } else if (!housing && (world.population < 370 || left < gameDays(38))) {
        await this.build(['residential']);
        world = await this.world;
      }
      if (Object.keys(world.clockDeadlines).length) throw new Error('Survival supplies exhausted before opening.');
      await this.run(world, {}, 1);
      const remaining = this.end - this.host.nowMs - gameDays(8);
      if (remaining > 0) await this.pass(Math.min(gameDays(5), remaining));
    }
    if (!(await this.world).buildings.some((b) => b.key === 'residential')) await this.build(['residential']);
    // The full reserve is checked a second time after demographic changes.
    // Replacing a housing block is paid, including its demolition refund.
    await this.close((site) => {
      if (site.key === 'depot' || site.key === 'residential') return false;
      if (this.career === 'flight') return site.key !== 'refinery';
      if (site.recipe === 'extract:ore') return false;
      if (this.career === 'commerce' && site.recipe === 'extract:carbon') return false;
      return this.career === 'diplomacy' || site.key !== 'smelter';
    });
    // The reserve is already bought: the lines of the last works stay stopped.
    await this.raise(facilities, 'stopped');
    const prepared = await this.world;
    await this.run(prepared, {}, 1);
    await this.pass(this.end - this.host.nowMs);
    const final = await this.world;
    await this.run(final, {}, 1);
    const missing = facilities.filter(([key, level = 1]) => !final.buildings.some(
      (site) => site.key === key && site.status === 'active' && site.level >= level));
    if (missing.length || !enough(final, reserve) || Object.keys(final.clockDeadlines).length ||
        (facilities === careers.flight.facilities && final.population < 350)) {
      const short = Object.fromEntries(Object.entries(reserve)
        .filter(([key, n]) => amount(final, key) < n).map(([key]) => [key, amount(final, key)]));
      throw new Error(`Incomplete ${this.career} career. Missing sites ${JSON.stringify(missing)}, reserve target ${JSON.stringify(reserve)}, short ${JSON.stringify(short)}, clocks ${JSON.stringify(final.clockDeadlines)}, population ${Math.floor(final.population)}.`);
    }
    await this.mark('open to players');
  }
}

/** @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198
 * The mayor of a long story: the homes close above the high size of the town
 * and open again below the low one, so births go on without outgrowing the
 * stores. */
export function keepTown(
  story: Pick<Settlement, 'world' | 'close' | 'build'>, town: () => { low: number; high: number },
) {
  return async () => {
    const { low, high } = town();
    const world = await story.world;
    const housed = world.buildings.some((b) => b.key === 'residential');
    if (housed && world.population > high) await story.close((b) => b.key === 'residential');
    if (!housed && world.population < low) await story.build(['residential']);
  };
}

/** One ordinary historical registration, shared by the measured opening
 * and by the prepared demonstration careers. */
export async function beginLocalCareer(
  pool: pg.Pool, career: Pick<Career, 'email' | 'displayName' | 'politics'>,
  endingMs: number, days: number,
  history: 'fresh' | 'returning-local' = 'fresh',
  demoInput = LOCAL_CAREER_PASSWORD,
): Promise<IndustryHost> {
  await ensureFreshLocalDatabase(pool);
  endingMs = Math.trunc(endingMs);
  if (!Number.isSafeInteger(endingMs) || endingMs > Date.now() ||
      !Number.isSafeInteger(days) || days < 1 || !career.email.endsWith('@atg.local')) {
    throw new Error('Local demonstration dates must be historical instants.');
  }
  const registeredAtMs = endingMs - gameDays(days);
  const identity = await registerPlayer(pool, {
    email: career.email, displayName: career.displayName, politics: career.politics,
    password: demoInput,
    universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  }, registeredAtMs, history);
  // DAT §14.1. The first historical observation supersedes the future
  // migration seed through the normal census de-duplication handler.
  await enqueue(pool, 'census_run', new Date(registeredAtMs));
  const bodyId = identity.spawn.starterPlanetId;
  let clock = registeredAtMs;
  const window = openCareerWindow(career.displayName, registeredAtMs, endingMs, dayMs);
  const host: IndustryHost = {
    ...identity, bodyId, registeredAtMs,
    get nowMs() { return clock; },
    arrived: (fixedMs, sinceMs) => window.arrived(fixedMs, sinceMs),
    async tick(untilMs) {
      if (!Number.isFinite(untilMs) || untilMs < clock || untilMs > Date.now()) {
        throw new Error('A development career can only move forward through elapsed time.');
      }
      // A completion can schedule a stock or wear edge before another
      // already-pending event. Keep chronological order during catch-up.
      const result = await processDueEvents(pool, supervisedEvents(), { nowMs: untilMs, batchSize: 48 });
      if (result.failed) throw new Error(`Unsettled events in ${career.displayName} history.`);
      window.reach(untilMs);
      clock = untilMs;
    },
    detail: () => planetDetail(pool, identity.playerId, bodyId, clock),
  };
  return host;
}

/** @spec docs/BACKLOG.md §O3.6 | docs/BACKLOG.md#O4-12 | docs/DAT.md §14.52 */
/** Several worlds on one clock. Each story yields at its next decision.
 * Advance the shared queue to the earliest such deadline, then resume
 * just that story. */
export async function takeTurns(
  clock: IndustryHost, stories: { host: IndustryHost; play: (host: IndustryHost) => Promise<void> }[],
) {
  let signal: () => void;
  let failure: unknown;
  const waiting = new Map<number, { until: number; resume: () => void }>();
  for (const [id, { host, play }] of stories.entries()) {
    const own: IndustryHost = {
      ...host, get nowMs() { return clock.nowMs; },
      tick: (until) => new Promise((resume) => { waiting.set(id, { until, resume }); signal(); }),
    };
    waiting.set(id, { until: clock.nowMs,
      resume: () => void play(own).then(() => signal(), (error) => { failure = error; signal(); }) });
  }
  while (waiting.size) {
    const [id, next] = [...waiting].sort(([a, x], [b, y]) => x.until - y.until || a - b)[0]!;
    waiting.delete(id);
    if (next.until < clock.nowMs) throw new Error('A story asked for an instant already past.');
    if (next.until > clock.nowMs) await clock.tick(next.until);
    await new Promise<void>((resolve) => { signal = resolve; next.resume(); });
    if (failure) throw failure;
  }
}

/** Real milliseconds. Allow a later story step, such as a guest's flight,
 * to run between the end of preparation and the first visible visit. */
export async function seedIndustry(
  pool: pg.Pool, profile: Profile, endingMs = Date.now(),
  history: 'fresh' | 'returning-local' = 'fresh',
  demoInput?: string,
  /** Another captain on the same plan, other studies or higher levels before the opening. */
  // @spec docs/BACKLOG.md#O6-95 | docs/DAT.md §14.198. `town`: a mayor keeps
  // this size while a long plan is financed.
  captain: Pick<Career, 'email' | 'displayName' | 'politics' | 'studies'> & Partial<Pick<Career, 'facilities'>>
    & { town?: { low: number; high: number } } = careers[profile],
): Promise<IndustryHost> {
  endingMs = Math.trunc(endingMs);
  const host = await beginLocalCareer(pool, captain, endingMs, 345, history, demoInput);
  const story = new Settlement(pool, host, profile, endingMs, undefined, captain.facilities, undefined, captain.studies);
  try {
    await story.mark('registered');
    await story.start();
    await story.finance({}, captain.town && keepTown(story, () => captain.town!));
    await story.present();
  } catch (reason) {
    await story.mark('career stopped');
    throw reason;
  }
  return host;
}
