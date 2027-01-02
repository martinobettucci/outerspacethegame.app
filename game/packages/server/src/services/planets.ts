/** @spec docs/BACKLOG.md#O1-134 | docs/DAT.md §14.249 */
/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/SCHEMA.md §162 | docs/DAT.md §14.183 */
import {
  ARTIFICIAL_LAND, foreignPlot, isArtificialPlot, landLevelLimit, landPlots, needsNaturalGround, plotGround, schemaGain, crewMatters,
  type LandReading, type SchemaLevel,
} from '@atg/shared';
import { darkenPlots, landReading, type LandRow } from '../sim/landPower.js';
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { rescueState } from './rescueState.js';
import type { RescueState } from '@atg/shared';
import { readAgeForecast } from '../sim/ageForecast.js';
/** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140 */
/** @spec docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/GAME_BOOK.md §18 | docs/DAT.md §14.112 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O4-18 | docs/DIPLOMACY.md §5 | docs/COMBAT.md §4 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O6-27 | docs/BACKLOG.md §P2 “Fungible storage” and “Efficiency engine” | docs/DESIGN_GUIDE.md §3.3b/§3.4 | docs/DAT.md §14 | docs/DESIGN_SYSTEM_APP.md §5/§8/§14.3 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
import { FARM_KEY, farmLines, worldTable, type FoodId, type IndustryRate, type IndustryState, type ShiftInput, type WorldTable } from '@atg/shared';
import { fitFarmLine, switchFarmLine } from './farmLines.js';
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
import { abandonReturns, tradeTotal, type PacedWork, type SchoolStore } from '@atg/shared';
import { countdownEnd, followWorks, startWork, workOf, worksReadings, worksStore, type WorkReading } from './works.js';
import { resourceLedger } from './resourceLedger.js';
import { firedToday } from './garrisonAmmo.js';
import { keepRetoolMark, worldRetoolMs } from './retool.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { colonyPeoples, type ColonyPeoples } from './mixedColony.js';
import { guards, notices, type Notice } from '../messages/catalogue.js';
import { yardExits } from './hullExit.js';
import { postedHails, postedRoll } from './speciality.js';
import type { ResourceLedger, YardExits } from '@atg/shared';
/** @spec docs/BACKLOG.md#O1-88 | docs/DESIGN_SYSTEM_APP.md §14.142 */
import { demolitionAccount, dismantled, type DemolitionAccount } from './demolitionAccount.js';
import { requireWorldService,worldTimetable } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import {assertUnreservedStore} from '../custody/mobileGuard.js';
import { recordGift } from '../custody/makers.js';
import {countedPlans,readPlan,schemaCopies} from './plans.js'
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { orbitalDesk } from './orbitalWorlds.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import {engineering, fund, manufactured, settleClimate} from './civilEngineering.js';
import { privatePower } from '../sim/skyGeneration.js';
import {isProgramme, type Delivery, type Engineering, type StandbyLack} from '@atg/shared';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import {floorCents,crusaderMigrants, siteQuote,type EngineType,type StructureCondition} from '@atg/shared';
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O2 | docs/DESIGN_SYSTEM_APP.md §14.8 | docs/DESIGN_GUIDE.md §3.2-v2/§3.4 | docs/GAME_BOOK.md §9/§10 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { natalEngine, probeQuota, colonyQuote } from './flightIndustry.js';
import { loseOfficers } from '../observatory/business.js';
import { districtClock, districtPolicy, districtTeamOf } from './combatIndustry.js';
import { postHolder } from './buildingPosts.js';
import { lockGround } from './hullLocks.js';
import { assertOffSiege } from './combatRules.js';
import { assertWarehouseClosable, voidExchangeBuilding } from './exchange.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P2 “Tech tree runtime”/“Building catalog”/“Industry”; docs/GAME_BOOK.md §9/§10/§18; docs/DESIGN_GUIDE.md §3/§5/§6. */
/**
 * Lecture & commandes planète — GB §9/§18, DG §5/§6.
 * Toutes les règles d'accès sont appliquées ICI (CLAUDE.md §10) : la
 * propriété, le masque de gouvernance, l'ADN tech du seed, les tuiles,
 * les recettes/gisements et les coûts sont vérifiés côté serveur, dans
 * des transactions ; chaque commande rebase les débits de la planète.
 */
import {
  isGenerator, powerSummary, type PowerSummary,
  type AmmSlot,
  type Archetype,
  BASIC_RESOURCES,
  armourAt, GENERIC_MINE, genericMineBlock,
  constructionPace, constructionTerms, freeWorkers, assignableAdults, WORK_CREWS, workClock, workDone,
  GAME_DAY_SECONDS, PREFABRICATION, withPrefabrication, type ConstructionTerms, type FixedWork, type WorkLevel,
  type BuildingKey, type BuildingHolder, type ServiceKey, siteRate, articleRate,
  BUILDINGS,
  type Climate,
  CLIMATE_CRYSTAL,
  COLONIZER_ITEM_KEY,
  colonyGraceUntilMs,
  type CostBundle,
  DEMOLISH_HOURS,
  DOCK_DWELL_HOURS_DEFAULT,
  DOCK_DWELL_HOURS_MAX,
  DOCK_DWELL_HOURS_MIN,
  DOCK_RESERVED_SELF_DEFAULT,
  DOCK_RESERVED_SELF_MAX,
  effectiveMask,
  FOOD_RESOURCES,
  FOODS,
  type FoodStock,
  isAmmSlot,
  isInColonyGrace,
  type MarketSlot,
  type NpcRole,
  occupiesDock,
  type PlanetSize,
  ACCESSORY_NODES,
  withLearnableAccessories,
  type PlanetTechAvailability,
  populationLimit, boardingCapacity,
  type OrbitalDesk,
  type Quality,
  type RecipeId,
  recipeEngine,
  RECIPES,
  resolveCost,
  type ResourceBundle,
  type ResourceId,
  type StorageReading,
  ruleWorksMs,
  ROLE_TO_ARCHETYPE,
  spaceportDocks,
  TECH_NODES,
  type TechNodeKey,
  jobsOptimal,
} from '@atg/shared';
import type pg from 'pg';
import { groundBalances, privateVehicleSpace } from './combatStorage.js';
import { groundItemDestination, storeItem } from './itemStorage.js';
import { BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL } from './world.js';
import { config } from '../config.js';
import { evalLazy, whenReaches } from '../sim/lazy.js';
import { storageReading } from '../sim/production.js';
import { chartInstant, enqueue } from '../sim/events.js';
import { abandonOrder, awaitingPart, lockWithdrawal, switchOrder } from './orderActions.js';
import { closeProductionAt, createWorkOrder, listWorkOrders } from './workOrders.js';
// Cycle planets↔governance assumé : governance n'emprunte que
// CommandError (liaison vive, usage différé) — sûr en ESM.
import { governanceOf } from './governance.js';
import { refreshTracking } from './pursuitWatch.js';
import { postSql, rateSql } from './serviceRates.js';
import {
  loadProductionSnapshot, type ProductionSnapshot,
  recomputePlanetRates,
} from '../sim/rebase.js';
import {
  populationIndicators,
  schoolReading, schoolUse,
  supplyCalendar, survivalForecasts, worldOutlook,
  type PopulationIndicators,
  type SurvivalFamily,
  type SurvivalForecast,
} from '../sim/population.js';
import { drawnTechDna } from './worldDna.js';

export class CommandError extends Error {
  constructor(
    public readonly code:
      | 'not_found'
      | 'forbidden'
      | 'not_available'
      | 'not_unlocked'
      | 'already_unlocked'
      | 'prereq_missing'
      | 'mask_denied'
      | 'tile_invalid'
      | 'tile_taken'
      | 'max_instances'
      | 'insufficient_resources'
      | 'unbuildable'
      | 'recipe_invalid'
      | 'deposit_taken'
      | 'workforce_invalid'
      | 'max_level',
    /** The named sentence. An unnamed one could not change language on the screen. */
    public readonly refusal: Notice,
  ) {
    super(refusal.en);
  }
}

/** Archétypes gouvernant effectivement la planète (gouverneurs + vaisseau personnel). */
export async function governingArchetypes(
  client: pg.PoolClient | pg.Pool,
  bodyId: string,
  ownerId: string,
): Promise<Archetype[]> {
  const out: Archetype[] = [];
  const { rows: govs } = await client.query(
    `SELECT role FROM npcs
     WHERE bound_host_type = 'planet' AND bound_host_id = $1`,
    [bodyId],
  );
  for (const g of govs) out.push(ROLE_TO_ARCHETYPE[g.role as NpcRole]);
  const { rows: ps } = await client.query(
    `SELECT p.politics FROM ships s JOIN players p ON p.id = s.owner_id
     WHERE s.hull_category = 'personal' AND s.status = 'docked' AND s.docked_body_id = $1
       AND s.owner_id = $2`,
    [bodyId, ownerId],
  );
  if (ps[0]) out.push(ps[0].politics as Archetype);
  return out;
}

const toMs = (d: Date | string) => new Date(d).getTime();

export interface FarmLineReading {
  recipe: FoodId;
  on: boolean;
  /** Its own refit. Null when the line is fitted. */
  startedAt: string | null;
  readyAt: string | null;
  /** Null while the building itself is under works. */
  effBatchesPerDay: number | null;
  limiting: string | null;
}
function farmReading(
  building: pg.QueryResultRow, rate: IndustryRate | undefined, refit: (recipe: string) => number | undefined,
): FarmLineReading[] | null {
  const lines = farmLines(building as Parameters<typeof farmLines>[0]);
  return lines && lines.map((line, i) => ({
    recipe: line.recipe, on: line.on, readyAt: line.readyAt ?? null,
    // A crew moves the end of a refit, never its start.
    startedAt: line.readyAt && line.worksMs
      ? new Date(refit(line.recipe) ?? toMs(line.readyAt) - line.worksMs).toISOString() : null,
    effBatchesPerDay: rate?.lines?.[i] ? Math.round(rate.lines[i]!.effBatchesPerDay * 100) / 100 : null,
    ...(rate?.inputShare !== undefined && { inputShare: rate.inputShare }),
    limiting: rate?.lines?.[i]?.limiting ?? null,
  }));
}

export interface PlanetDetail extends StorageReading {
  rescue?: RescueState;
  serverNowMs: number;
  nextInstantRetoolMs: number | null;
  hibernation?:{mode:'packing'|'sealed';orderedMs:number;dueMs:number;sealedMs:number|null;calendar: {total:number;nextMs:number|null;groups:{key:'people'|'sites'|'factory'|'defence'|'world'|'other';count:number;nextMs:number}[]}};
  civil: Engineering;
  orbital: OrbitalDesk | null;
  carrierMigration: ReturnType<typeof crusaderMigrants>;
  /** Engine fitted by a yard that was never retooled. */
  natalEngine: EngineType;
  id: string;
  name: string;
  x: number;
  y: number;
  size: PlanetSize;
  climate: Climate;
  quality: Quality;
  tiles: number;
  /** Null on a world that cannot have artificial land. */
  land: LandReading | null;
  isStarter: boolean;
  power: PowerSummary;
  awaitingFounders:boolean;
  foundingStock?:{water:number;foods:FoodStock;oxygen:number;orbitOxygen:number;cells:number;parts:number};
  orders: WorkReading[];
  machining: Awaited<ReturnType<typeof listWorkOrders>>;
  probes: Awaited<ReturnType<typeof probeQuota>>;
  colony: Awaited<ReturnType<typeof colonyQuote>>;
  population: number;
  embarkable: ReturnType<typeof boardingCapacity>;
  /** Pyramide v2 (DG §3.2-v2 a) — population = total. */
  pyramid: { children: number; actives: number; seniors: number };
  /** The same residents by people, with their needs and orders (O2.39). */
  peoples: ColonyPeoples;
  /** What the count of the food in days reads (`mealDays`). */
  table: WorldTable;
  /** Horloges de mort en cours (échéance ISO par famille de survie). */
  clockDeadlines: Partial<Record<'water' | 'food', string>>;
  popCap: number;
  illness: number;
  /** Facteurs démographiques calculés par le même code que pop_daily. */
  demographics: PopulationIndicators;
  ageForecast: import('@atg/shared').AgeForecast;
  /** Projections serveur des stocks de survie (oxygen null en tempéré). */
  survivalForecasts: Record<SurvivalFamily, SurvivalForecast | null>;
  supplyCalendar?: import('@atg/shared').SupplyCalendar;
  planetEfficiency: number;
  repairBlocked: boolean;
  workforceAssigned: number;
  workforceAssignable: number;
  stock: Record<string, { amount: number; ratePerDay: number }>;
  /** What makes and what uses each resource: the parts of `ratePerDay`. */
  ledger: ResourceLedger;
  /** @spec docs/BACKLOG.md#O1-86 | docs/DESIGN_SYSTEM_APP.md §14.140. What the
   * rates were settled from, and the industries under works: the panel of a team
   * forecasts with the same rule. Owner only, like the whole of this view. */
  shift: ShiftInput | null;
  idle: IndustryState[];
  /** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143. What the review of a new
   * work needs to forecast it with the rule of the server. */
  worksStore: SchoolStore & { freeWorkers: number };
  deposits: {
    resource: string;
    remainingT: number;
    initialT: number;
    ratePerDay: number;
    dryAt: string | null;
  }[];
  buildings: {
    id: string;
    holder: BuildingHolder | null;
    condition: StructureCondition;
    upgradeTo:number|null;
    key: BuildingKey;
    level: number;
    tileIndex: number | null;
    status: string;
    /** When the works under way began. Null when nothing is under way. */
    startedAt: string | null;
    completesAt: string | null;
    /** Built share when a demolition began, 0 to 1. Null outside a demolition. */
    worksFrom: number | null;
    /** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143. The construction or
     * the level under way: what it has taken, awaits and will still take. */
    works: WorkReading | null;
    recipe: string | null;
    /** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1. The foods of a
     * farm. Null for any other building. */
    lines: FarmLineReading[] | null;
    workforce: number;
    runPct: number;
    effBatchesPerDay: number | null;
    /** @spec docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192. A smelter with a
     * burning open: the share of its level's burning rate that runs now, none
     * while it waits. Its recipe makes nothing meanwhile. */
    burn: { pace: number } | null;
    workforceOptimal: number;
    /** What was paid for the building and what a demolition would give back. */
    demolition: DemolitionAccount;
    workforceU: number | null;
    limiting: string | null;
    /** The crew of a building without a recipe and what it leaves of its service. */
    service: { rate: number; effective: number; articleRate: number; lineHours?: number; present: number; needed: number; standby: number; lacks: StandbyLack[] } | null;
    landing: LandingMode | null;
    dwellHours: number | null;
    reservedForSelf: number | null;
    visibility: 'public' | 'private' | null;
    marketSlots: (MarketSlot | AmmSlot | null)[] | null;
  }[];
  /** Nudge triade (DG §11.2) : true si ce monde a un marché ACTIF mais
   * qu'AUCUNE paire FOOD (fixe ou AMM) n'existe dans la portée télescope
   * du propriétaire ; null si le monde n'a pas de marché actif. */
  triadNudge: boolean | null;
  /** Docks agrégés des spaceports ACTIFS (null si aucun). */
  yardExits: YardExits;
  docks: {
    total: { s: number; m: number; l: number };
    occupied: { s: number; m: number; l: number };
    visitors: number;
    reservedForSelf: number;
    dwellHours: number;
  } | null;
  /** Entrepôt de véhicules (GB §9) : balances par taille — Σ warehouses
   * actifs × mult(niveau) + tampon au sol 2M/2S (jamais de L sans
   * warehouse). Détail propriétaire uniquement (comme le reste). */
  groundUnits: { id: string; key: import('@atg/shared').UnitKey; level: number; powered: boolean }[];
  vehicles: {
    capacity: { s: number; m: number; l: number };
    stored: { s: number; m: number; l: number };
    privateFree: { s: number; m: number; l: number };
  };
  /** Gouvernance (GB §11) : exigence, sièges, G, vaisseau parqué. */
  bestHails?: number;
  governance: {
    required: number;
    max: number;
    governors: {
      id: string;
      role: NpcRole;
      rarity: string;
      people: string;
      archetype: Archetype;
    }[];
    personalShipParked: boolean;
    meetingAway?: boolean;
    g: number;
    fullyGoverned: boolean;
  };
  colonizedAt: string | null;
  graceUntil: string | null;
  tech: {
    plans:Partial<Record<BuildingKey,number>>;
    available: TechNodeKey[];
    /** Copies in store, by design then by the last level that they allow. */
    schemas: Awaited<ReturnType<typeof schemaCopies>>;
    /** Designs that this DNA lacks, with the last level read on a schema. */
    foreign: Partial<Record<TechNodeKey, SchemaLevel>>;
    maxLevel: Record<string, number>;
    unlocked: TechNodeKey[];
    maskAllowed: TechNodeKey[];
    governingArchetypes: Archetype[];
    researchCostFactor: number;
    /** Share of the catalogue hours that works last on this world. */
    worksFactor: number;
    construction: ConstructionTerms;
  };
}

/** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142 | docs/SCHEMA.md §004
 * A work keeps its original start through every change of pace and pause.
 * Timed orders without a row follow the end. Legacy orders lacking a
 * duration take the rule of duration and never begin after the present. */
export function worksStart(b: pg.QueryResultRow, nowMs: number, startedAtMs?: number): string | null {
  const kept = Number(b.config?.worksMs);
  if (kept > 0 && startedAtMs != null) return new Date(startedAtMs).toISOString();
  if (!b.completes_at) return null;
  const end = new Date(b.completes_at).getTime();
  const start = kept > 0 ? end - kept : Math.min(nowMs, end - ruleWorksMs(
    { key: b.key, status: b.status, level: b.level, upgradeTo: b.config?.upgradeTo }, config.TIME_SCALE));
  return new Date(start).toISOString();
}

export async function planetDetail(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  nowMs = gameNow(),
): Promise<PlanetDetail> {
  const client = await pool.connect();
  try {
    // Authorize and project exactly one revision, even if ownership changes mid-read.
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const { rows } = await client.query(
      `SELECT id, name, x, y, seed, size, climate, quality, tiles, owner_id,
              is_starter, population, illness, colonized_at, config, terraformed_at, awaiting_founders, rescue_loss,
              (SELECT rescue_at FROM players p WHERE p.id=bodies.owner_id
                AND (bodies.rescue_loss OR p.rescue_body_id=bodies.id)) AS last_rescue
       FROM bodies WHERE id = $1 AND body_type = 'planet'`,
      [bodyId],
    );
    const body = rows[0];
    if (!body) throw new CommandError('not_found', notices.planetNotFound);
    // Autorisation : le détail complet est réservé au propriétaire (le
    // niveau d'intel télescope pour les tiers arrive en P3).
    if (body.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }

    const snap = await loadProductionSnapshot(client, bodyId, nowMs);
    if (!snap) throw new CommandError('not_found', notices.planetNotFound);
    const {rows:[seal]}=await client.query(
      "SELECT id,phase,ordered_ms,due_ms,sealed_ms FROM custody_receipts WHERE subject_id=$1 AND owner_id=$2 AND kind='world' AND phase IN ('packing','sealed')",
      [bodyId,playerId])
    const hibernation: PlanetDetail['hibernation']=seal?{mode:seal.phase,orderedMs:Number(seal.ordered_ms),
      dueMs:Number(seal.due_ms),sealedMs:seal.sealed_ms==null?null:Number(seal.sealed_ms),
      calendar:await worldTimetable(client,seal.id)}:undefined
    const demographics = populationIndicators(snap);
    if (snap.sealedMs != null) demographics.meanEfficiency = 0;
    const school = schoolReading(snap, nowMs);

    const { rows: buildingRows } = await client.query(
      `SELECT id, key, level, tile_index, status, completes_at, recipe, lines,
              workforce, run_pct, staffed_at, config,combat_hp,incident_at,abandoned_at,repair_due_at,condition_revision
       FROM buildings WHERE body_id = $1 ORDER BY created_at, id`,
      [bodyId],
    );
    // The rows can be behind the last cell used by the artificial land.
    if (snap.land) darkenPlots(buildingRows, body.tiles, snap.land.powered);
    // This transaction is read-only. When the delivery event is still in
    // the queue, match its projected shift, including the demolition bill.
    if (snap.deliveredMine) {
      const mine = buildingRows.find(b => b.id === snap.deliveredMine!.buildingId)!;
      mine.status = 'active';
      mine.recipe = GENERIC_MINE.recipe;
      mine.workforce = 0;
      mine.staffed_at = null;
      mine.completes_at = null;
      mine.condition_revision++;
    }
    const rateByBuilding = new Map(
      snap.rates.industries.map((i) => [i.buildingId, i]),
    );

    const { rows: unlockRows } = await client.query<LearnedNode>(
      'SELECT node_key, level_cap FROM tech_unlocks WHERE body_id = $1',
      [bodyId],
    );
    const availability = await worldTechAvailability(
      client,
      body,
      buildingRows.filter((b) => !isArtificialPlot(b.tile_index, body.tiles)).map((b) => ({ key: b.key, level: b.level })),
      unlockRows,
    );
    const landLimit = landLevelLimit({ size: snap.size, climate: body.climate, artificial: snap.artificial });
    if (landLimit) availability.maxLevel.set(ARTIFICIAL_LAND, landLimit);
    else availability.available.delete(ARTIFICIAL_LAND);
    const archetypes = await governingArchetypes(client, bodyId, playerId);
    const mask = effectiveMask(archetypes);
    const governance = await governanceOf(client, bodyId, snap.size, playerId);
    const military = districtPolicy(archetypes, governance);
    const districtTeam = districtTeamOf(snap, nowMs);

    // Docks des spaceports actifs (DG §5.1) : capacité cumulée, coques à
    // quai par taille (les exemptions n'occupent pas), visiteurs, dwell le
    // plus généreux et docks réservés (mêmes règles que landShip).
    const activePorts = buildingRows.filter(
      (b) => b.key === 'spaceport' && b.status === 'active',
    );
    let docks: PlanetDetail['docks'] = null;
    if (activePorts.length > 0) {
      const total = { s: 0, m: 0, l: 0 };
      let reservedForSelf = 0;
      for (const p of activePorts) {
        const d = spaceportDocks(Number(p.level));
        total.s += d.s;
        total.m += d.m;
        total.l += d.l;
        reservedForSelf += Math.max(
          0,
          Math.min(
            DOCK_RESERVED_SELF_MAX,
            Number(p.config?.reservedForSelf ?? DOCK_RESERVED_SELF_DEFAULT),
          ),
        );
      }
      const { rows: dockedRows } = await client.query(
        `SELECT hull_category, hull_size, owner_id FROM ships s
         WHERE docked_body_id = $1 AND status = 'docked'
         AND NOT EXISTS(SELECT 1 FROM combat_operations o WHERE o.actor_id=s.id AND o.kind='occupy' AND NOT o.interrupted)`,
        [bodyId],
      );
      const occ = dockedRows.filter((o) =>
        occupiesDock(o.hull_category, o.hull_size),
      );
      const occupied = { s: 0, m: 0, l: 0 };
      for (const o of occ) {
        occupied[o.hull_size as 's' | 'm' | 'l'] += 1;
      }
      docks = {
        total,
        occupied,
        visitors: occ.filter((o) => o.owner_id !== body.owner_id).length,
        reservedForSelf,
        dwellHours: Math.max(
          ...activePorts.map((p) =>
            Number(p.config?.dwellHours ?? DOCK_DWELL_HOURS_DEFAULT),
          ),
        ),
      };
    }

    const balances = await groundBalances(client, bodyId);
    const exits = await yardExits(client, bodyId, playerId);
    const { rows: groundUnits } = await client.query(
      `SELECT id, unit_key AS key, level, powered, service_at IS NOT NULL AS serviced FROM ground_units
       WHERE body_id = $1 AND status IN ('installed','impounded','returning') ORDER BY id`,
      [bodyId],
    );
    // Nudge triade (DG §11.2) : les hubs veulent food/cells + water/cells
    // + fuel/cells — on alerte quand AUCUNE paire FOOD n'existe dans la
    // portée TÉLESCOPE du propriétaire (canon : « within telescope range »
    // — la vision des coques n'entre pas ; l'hospitalité innée n'est pas
    // une paire de marché [interp, JOURNAL]).
    let triadNudge: boolean | null = null;
    if (
      buildingRows.some((b) => b.key === 'market' && b.status === 'active')
    ) {
      const { rows: marketCfgs } = await client.query(
        `WITH scopes AS (
           SELECT b.x, b.y,
                  $2::float + COALESCE((
                    SELECT max($3::float * t.level) FROM buildings t
                    WHERE t.body_id = b.id AND t.key = 'telescope'
                      AND t.status = 'active'
                  ), 0) * ${rateSql('b','telescope')} AS radius
           FROM bodies b WHERE b.owner_id = $1
         )
         SELECT m.config FROM buildings m
         JOIN bodies b ON b.id = m.body_id
         WHERE m.key = 'market' AND m.status = 'active'
           AND EXISTS (
             SELECT 1 FROM scopes s
             WHERE (b.x - s.x)^2 + (b.y - s.y)^2 <= s.radius^2
           )`,
        [playerId, BASE_SKY_PC, TELESCOPE_SCOPE_PC_PER_LEVEL],
      );
      const foods = new Set<string>(FOOD_RESOURCES as readonly string[]);
      const hasFoodPair = marketCfgs.some((m) => {
        const slots = Array.isArray(m.config?.slots) ? m.config.slots : [];
        return slots.some((slot: unknown) => {
          if (!slot) return false;
          if (isAmmSlot(slot)) {
            return foods.has(slot.pool.x) || foods.has(slot.pool.y);
          }
          const fixed = slot as { give?: string; get?: string };
          return (
            (!!fixed.give && foods.has(fixed.give)) ||
            (!!fixed.get && foods.has(fixed.get))
          );
        });
      });
      triadNudge = !hasFoodPair;
    }

    const cap = populationLimit(snap.size, snap.quality, snap.artificial);
    const workforceAssigned = demographics.employedActives;

    const stock: PlanetDetail['stock'] = {};
    const allRes = new Set<string>([
      ...Object.keys(snap.stocks),
      ...Object.keys(snap.rates.stockRates),
    ]);
    for (const res of allRes) {
      stock[res] = {
        amount:
          floorCents(snap.stocks[res as ResourceId] ?? 0),
        ratePerDay:
          Math.round(((snap.rates.stockRates[res as ResourceId] ?? 0) as number) * 100) /
          100,
      };
    }

    const construction = await currentTerms(client, snap, playerId, archetypes, unlockRows.map(r => r.node_key));
    const worksOf = worksReadings(snap.works, snap.stocks, snap.sealedMs ?? nowMs);
    const researchCostFactor = await localResearchPrice(client, bodyId, archetypes);
    const { illnessDecay } = governancePrivileges(archetypes);
    const calendar = supplyCalendar(snap, nowMs, config.TIME_SCALE, illnessDecay);
    const outlook = worldOutlook(snap, school, calendar);
    const survival = survivalForecasts(snap, nowMs, config.TIME_SCALE, school, outlook);
    const ages = readAgeForecast(snap, nowMs, config.TIME_SCALE, illnessDecay, demographics);
    demographics.births = { human: ages.movements.human.born, vess: ages.movements.vess.born };
    demographics.birthsPerDay = demographics.births.human + demographics.births.vess;
    const power = powerSummary(privatePower({ ...body, artificial: snap.artificial }, snap, nowMs, config));
    const rescue = await rescueState(client, body, snap.residents, body.last_rescue, wallAt(nowMs), !!seal);
    const count = snap.sealedMs != null ? undefined : (await client.query<{ due_at: Date }>(
      `SELECT due_at FROM events WHERE processed_at IS NULL AND kind = 'pop_daily'
         AND lower(payload->>'bodyId') = lower($1) ORDER BY due_at LIMIT 1`,
      [bodyId],
    )).rows[0];
    const detail:PlanetDetail={
      ...(rescue && { rescue }),
      serverNowMs: nowMs,
      nextInstantRetoolMs: governancePrivileges(archetypes).instantRetool
        ? worldRetoolMs(body.config, buildingRows, config.TIME_SCALE, nowMs) : null,
      ...(hibernation?{hibernation}:{}),
      civil: await engineering(client, body, researchCostFactor),
      orbital: snap.artificial||buildingRows.some(b=>b.key==='artificial_planet_yard') ? await orbitalDesk(client,snap) : null,
      id: body.id,
      name: body.name,
      x: body.x,
      y: body.y,
      size: snap.size,
      climate: body.climate,
      quality: snap.quality,
      tiles: body.tiles,
      land: landReading(snap, buildingRows, body.tiles, landLimit, nowMs),
      isStarter: body.is_starter,
      awaitingFounders:body.awaiting_founders,
      foundingStock:body.awaiting_founders?{
        water:snap.stocks.water??0,oxygen:snap.stocks.oxygen??0,orbitOxygen:snap.hoverOxygenT??0,
        cells:snap.stocks.fuel_cells??0,parts:snap.stocks.silicon??0,
        foods:Object.fromEntries(FOODS.map((food)=>[food,snap.stocks[food]??0]))
      }:undefined,
      population: snap.population,
      embarkable:boardingCapacity(snap.pyramid),
      carrierMigration:crusaderMigrants(snap.pyramid),
      natalEngine: await natalEngine(client, body),
      pyramid: {
        children: Math.round(snap.pyramid.children),
        actives: tradeSeats(snap.pyramid.actives),
        seniors: tradeSeats(snap.pyramid.seniors),
      },
      peoples: colonyPeoples(snap, survival, cap, nowMs, school, outlook, count?.due_at.toISOString() ?? null),
      table: { ...worldTable(snap.rates), training: schoolUse(snap, school) },
      clockDeadlines: snap.clockDeadlines,
      popCap: cap,
      illness: snap.illness,
      demographics,
      ageForecast: ages,
      survivalForecasts: survival,
      supplyCalendar: calendar,
      // v2 : Ē staff-pondéré des bâtiments actifs (E_planet supprimé).
      planetEfficiency: demographics.meanEfficiency,
      repairBlocked: buildingRows.some((b)=>b.combat_hp!==null||b.abandoned_at!==null) && !!(await client.query(
        `SELECT 1 WHERE EXISTS(SELECT 1 FROM combat_engagements WHERE body_id=$1)
           OR EXISTS(SELECT 1 FROM combat_operations WHERE kind='occupy' AND body_id=$1 AND NOT interrupted)`,
        [bodyId],
      )).rowCount,
      ...storageReading(snap, nowMs, config.TIME_SCALE),
      workforceAssigned,
      workforceAssignable: assignableAdults(snap.pyramid.actives, snap.workforce, demographics.onWorks),
      shift: snap.shift,
      power,
      idle: snap.idle,
      worksStore: { ...worksStore(snap.works, snap.stocks), freeWorkers: spareHands(snap) },
      colonizedAt: body.colonized_at
        ? new Date(body.colonized_at).toISOString()
        : null,
      graceUntil:
        body.colonized_at &&
        isInColonyGrace(
          new Date(body.colonized_at).getTime(),
          nowMs,
          config.TIME_SCALE,
        )
          ? new Date(
              colonyGraceUntilMs(
                new Date(body.colonized_at).getTime(),
                config.TIME_SCALE,
              ),
            ).toISOString()
          : null,
      stock,
      ledger: resourceLedger(snap, cap, groundUnits.filter((u) => u.serviced).length,
        await firedToday(client, playerId, bodyId, nowMs)),
      orders: [...worksOf.values()].filter(w => !!w.subject),
      machining: await listWorkOrders(client, bodyId, undefined, worksOf),
      probes: await probeQuota(client, bodyId, nowMs),
      colony: await colonyQuote(client, bodyId, snap.depositInitial),
      triadNudge,
      docks,
      yardExits: exits,
      groundUnits: groundUnits.map(({ id, key, level, powered }) => ({ id, key, level, powered })),
      vehicles: { capacity: balances.capacity, stored: balances.stored, privateFree: privateVehicleSpace(balances) },
      ...(buildingRows.some((b) => b.key === 'diplomatic_district') && { bestHails: await postedHails(client, playerId) }),
      governance,
      deposits: Object.entries(snap.deposits)
        .map(([resource, remaining]) => {
          const rate = snap.rates.depositRates[resource as ResourceId] ?? 0;
          const dryMs =
            rate < -1e-9
              ? whenReaches(
                  { amount: remaining ?? 0, ratePerDay: rate, asOfMs: nowMs },
                  0,
                  config.TIME_SCALE,
                )
              : null;
          return {
            resource,
            remainingT: floorCents(remaining ?? 0),
            initialT: snap.depositInitial[resource as ResourceId] ?? 0,
            ratePerDay: Math.round(rate * 100) / 100,
            dryAt: dryMs ? new Date(dryMs).toISOString() : null,
          };
        })
        .sort((a, b) => a.resource.localeCompare(b.resource)),
      buildings: buildingRows.map((b) => {
        const site = snap.works.works.find(w => w.buildingId === b.id);
        // A retool is an order of its host, not a site of its own.
        const refitStart = (line?: string) => snap.works.works.find(w =>
          w.kind === 'retool' && w.order?.hostId === b.id && w.order?.payload.line === line)?.startedAtMs;
        const r = rateByBuilding.get(b.id);
        const burn = snap.works.works.find(w => w.kind === 'burn' && w.order?.hostId === b.id && !workDone(w));
        const lineMs = b.status === 'active' && (b.key === 'weapon_foundry' || b.key === 'military_district')
          ? districtClock(b, snap.population, military, districtTeam).durationMs : null;
        const generator = power.sites.find(site => site.buildingId === b.id);
        const optimal = jobsOptimal(
          b.key,
          b.level as 1 | 2 | 3,
          snap.population,
          b.recipe,
        );
        const workforceU =
          b.status === 'active' && optimal > 0
            ? Number(b.workforce ?? 0) / optimal
            : null;
        return {
          id: b.id,
          key: b.key,
          level: b.level,
          upgradeTo:b.status==='constructing'?b.config?.upgradeTo??null:null,
          holder: snap.holders[b.id] ?? null,
          condition: {
            ...siteQuote(b.level,b.combat_hp,b.abandoned_at!==null),
            revision:b.condition_revision,
            abandoned:b.abandoned_at!==null,
            incidentAt:b.incident_at===null?null:toMs(b.incident_at),
            repairDueAt:b.repair_due_at===null?null:toMs(b.repair_due_at),
          },
          tileIndex: b.tile_index,
          status: b.status,
          startedAt: worksStart(b, snap.sealedMs ?? nowMs, site?.startedAtMs ?? refitStart()),
          completesAt: worksOf.has(b.id)
            ? countdownEnd(worksOf.get(b.id)!)
            : b.completes_at ? new Date(b.completes_at).toISOString() : null,
          works: worksOf.get(b.id) ?? null,
          worksFrom: b.status === 'demolishing' ? Number(b.config?.worksFrom ?? 1) : null,
          recipe: b.recipe,
          lines: farmReading(b, r, refitStart),
          workforce: b.workforce,
          runPct: b.run_pct,
          effBatchesPerDay: r && !burn ? Math.round(r.effBatchesPerDay * 100) / 100 : null,
          burn: burn ? { pace: burn.state === 'running' ? r?.burnPace ?? 0 : 0 } : null,
          workforceOptimal: Math.round(optimal * 10) / 10,
          // The owner reads what was paid and what would come back (§14.142).
          demolition: demolitionAccount(body.climate as Climate, b.key as BuildingKey, b.level, b.config,
            snap.deliveredMine?.buildingId === b.id ? snap.deliveredMine : site),
          // Keep the paid shift and the assigned posts separate. Rounding
          // a small positive shift here would turn it off on the screen.
          workforceU: optimal > 0 ? r?.workforceU ?? workforceU : null,
          service: snap.serviceCrews[b.id] ? { ...snap.serviceCrews[b.id]!,
            ...(lineMs && { lineHours: lineMs * config.TIME_SCALE / 3_600_000 }),
            articleRate: articleRate(snap.serviceRates, b.key, b.id),
            effective: siteRate(snap.serviceRates, b.key as ServiceKey, b.id, snap.serviceCrews[b.id]!.rate),
            standby: b.workforce * snap.standby.share, lacks: snap.standby.lacks } : null,
          limiting: r
            ? r.limiting
            : b.status === 'active'
              ? generator?.stop === 'storage_full'
                ? 'storage_full'
                : b.run_pct === 0 && (generator || BUILDINGS[b.key as BuildingKey].batchesPerDayByLevel)
                ? 'paused'
                : workforceU !== null && workforceU < 0.35 && crewMatters(b.key)
                ? 'understaffed'
                : 'ok'
              : null,
          landing: b.key === 'spaceport' ? b.config?.landing ?? 'self' : null,
          dwellHours:
            b.key === 'spaceport'
              ? Number(b.config?.dwellHours ?? DOCK_DWELL_HOURS_DEFAULT)
              : null,
          reservedForSelf:
            b.key === 'spaceport'
              ? Number(b.config?.reservedForSelf ?? DOCK_RESERVED_SELF_DEFAULT)
              : null,
          // Défaut PRIVÉ [TUNE-v1, JOURNAL] : jamais de fuite accidentelle.
          visibility:
            b.key === 'warehouse'
              ? b.config?.visibility === 'public'
                ? ('public' as const)
                : ('private' as const)
              : null,
          marketSlots:
            b.key === 'market'
              ? Array.isArray(b.config?.slots)
                ? (b.config.slots as (MarketSlot | AmmSlot | null)[])
                : []
              : null,
        };
      }),
      tech: {
        plans:await countedPlans(client,bodyId),
        schemas:await schemaCopies(client,bodyId),
        foreign:Object.fromEntries(availability.foreign),
        available: [...availability.available],
        maxLevel: Object.fromEntries(availability.maxLevel),
        unlocked: unlockRows.map((r) => r.node_key),
        maskAllowed: [...mask],
        governingArchetypes: archetypes,
        researchCostFactor,
        worksFactor: construction.industry * (1 - construction.engineer),
        construction,
      },
    };
    await client.query('COMMIT');
    return detail;
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Paie un coût depuis le stock de la planète (transaction appelante).
 * Tout-ou-rien : lève insufficient_resources si un poste manque.
 */
export async function payCost(
  client: pg.PoolClient,
  bodyId: string,
  climate: Climate,
  cost: CostBundle,
  nowMs: number,
): Promise<void> {
  const resolved: ResourceBundle = resolveCost(cost, climate);
  await followWorks(client, bodyId, nowMs);
  for (const [resource, amount] of Object.entries(resolved)) {
    if (!amount) continue;
    const { rows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [bodyId, resource],
    );
    const current = rows[0]
      ? evalLazy(
          {
            amount: rows[0].amount_t,
            ratePerDay: rows[0].rate_t_per_day,
            asOfMs: toMs(rows[0].as_of),
          },
          nowMs,
          config.TIME_SCALE,
          { min: 0 },
        )
      : 0;
    if (current < amount) {
      throw new CommandError(
        'insufficient_resources',
        notices.missingStock(resource, Math.floor(current), amount),
      );
    }
    await client.query(
      `UPDATE planet_stock
       SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [bodyId, resource, current - amount, nowMs],
    );
  }
}

export async function loadOwnedPlanet(
  client: pg.PoolClient,
  playerId: string,
  bodyId: string,
): Promise<{
  seed: string;
  x:number;
  y:number;
  climate: Climate;
  size: PlanetSize;
  tiles: number;
  population: number;
  config: unknown;
  quality: Quality;
  terraformed_at: Date | null;
}> {
  const { rows } = await client.query(
    `SELECT seed, x, y, climate, size, tiles, owner_id, population, config, quality, terraformed_at, awaiting_founders
     FROM bodies
     WHERE id = $1 AND body_type = 'planet' FOR UPDATE`,
    [bodyId],
  );
  if (!rows[0]) throw new CommandError('not_found', notices.planetNotFound);
  if (rows[0].owner_id !== playerId) {
    throw new CommandError('forbidden', notices.planetNotYours);
  }
  await requireWorldService(client,bodyId,'production',true);
  if (rows[0].awaiting_founders) throw new CommandError('not_available', notices.firstDisembarkFoundingResidentsAboard);
  return rows[0];
}

/**
 * ADN tech EFFECTIF d'un monde (§2.2b) : le roll pur (seed + richesse
 * bonus) UNION les clés des bâtiments déjà debout — une ruine héritée ou
 * un bâtiment du kit de colonisation est un savoir de fait : il apparaît
 * dans l'ADN et son plafond couvre au moins son niveau atteint.
 * Un accessoire tiré par la graine s'apprend dès que son bâtiment hôte est
 * dans cet ADN, et un accessoire déjà connu y figure toujours (O2.41).
 */
interface LearnedNode { node_key: TechNodeKey; level_cap: SchemaLevel | null }
export interface WorldTech extends PlanetTechAvailability {
  /** Designs learned from a schema that the DNA lacks, with their last level. */
  foreign: Map<TechNodeKey, SchemaLevel>;
}
export async function worldTechAvailability(
  client: pg.PoolClient,
  body: { id: string; seed: string; config?: unknown },
  prefetched?: { key: string; level: number }[],
  learned?: LearnedNode[],
): Promise<WorldTech> {
  const foreign: WorldTech['foreign'] = new Map();
  const availability = { ...drawnTechDna(body), foreign };
  const standing =
    prefetched ??
    (
      await client.query<{ key: string; level: number }>(
        `SELECT b.key, max(b.level)::int AS level FROM buildings b JOIN bodies w ON w.id = b.body_id
         WHERE w.id = $1 AND (b.tile_index IS NULL OR b.tile_index < w.tiles) GROUP BY b.key`,
        [body.id],
      )
    ).rows;
  for (const row of standing) {
    const key = row.key as TechNodeKey;
    if (!TECH_NODES[key]) continue;
    availability.available.add(key);
    const cap = availability.maxLevel.get(key) ?? 1;
    availability.maxLevel.set(
      key,
      Math.max(cap, Math.min(3, Number(row.level))) as 1 | 2 | 3,
    );
  }
  const nodes = learned ?? (await client.query<LearnedNode>(
    'SELECT node_key, level_cap FROM tech_unlocks WHERE body_id = $1', [body.id],
  )).rows;
  const known: string[] = nodes.filter((row) => row.level_cap === null).map((row) => row.node_key);
  if (known.includes('smelter') && !availability.available.has('smelter')) {
    availability.available.add('smelter');
    availability.maxLevel.set('smelter', 1);
  }
  withLearnableAccessories(availability);
  withPrefabrication(availability);
  for (const key of ACCESSORY_NODES.filter((node) => known.includes(node))) {
    availability.available.add(key);
    availability.maxLevel.set(key, 1);
  }
  // Read on a schema that this DNA lacks: only on artificial land (DG §6.4).
  for (const { node_key: key, level_cap: cap } of nodes) {
    if (cap === null || availability.available.has(key)) continue;
    availability.available.add(key);
    availability.maxLevel.set(key, cap);
    foreign.set(key, cap);
  }
  return availability;
}

/** How far the DNA of a world lets a building go, standing ones included. Read
 * on the way to a refusal, which then says that this world cannot go higher. */
export async function worldLevelCap(client: pg.PoolClient, bodyId: string, key: TechNodeKey): Promise<number> {
  const { rows: [body] } = await client.query<{ id: string; seed: string; config: unknown }>(
    'SELECT id,seed,config FROM bodies WHERE id=$1', [bodyId],
  );
  return (await worldTechAvailability(client, body!)).maxLevel.get(key) ?? 0;
}

/**
 * Réforme colonisation anti-soft-lock (décision responsable 2026-07-24,
 * GB §19.3, DG §6/§12). Offre le PREMIER colonisateur d'un monde — une fois
 * pour toutes — dès qu'il réunit les deux conditions : un spaceport L1 ACTIF
 * (jamais-masqué → toujours posable) ET `colony_program` déverrouillé. Le
 * drapeau `bodies.free_colonizer_granted` est persisté et SUIT la propriété
 * (un monde conquis l'ayant déjà consommé n'en reçoit jamais d'autre).
 *
 * Idempotent et sûr aux courses (verrou FOR UPDATE). Appelé aux trois points
 * où les conditions peuvent basculer : fin de construction d'un spaceport,
 * déverrouillage de `colony_program`, établissement d'une colonie. Le don
 * contourne volontairement le plafond d'items (amorçage garanti). Retourne
 * true si le don a eu lieu.
 */
export async function maybeGrantFreeColonizer(
  client: pg.PoolClient,
  bodyId: string,
): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT owner_id, free_colonizer_granted FROM bodies WHERE id = $1 FOR UPDATE`,
    [bodyId],
  );
  const body = rows[0];
  if (!body || !body.owner_id || body.free_colonizer_granted) return false;
  const { rows: prog } = await client.query(
    `SELECT 1 FROM tech_unlocks WHERE body_id = $1 AND node_key = 'colony_program'`,
    [bodyId],
  );
  if (!prog[0]) return false;
  const { rows: port } = await client.query(
    `SELECT 1 FROM buildings
     WHERE body_id = $1 AND key = 'spaceport' AND status = 'active' AND level >= 1`,
    [bodyId],
  );
  if (!port[0]) return false;
  // The guaranteed first kit stays private even if no ordinary place is free.
  const { place } = await groundItemDestination(client, bodyId);
  const gift = await storeItem(client, bodyId, COLONIZER_ITEM_KEY, place?.id ?? null);
  await recordGift(client, 'item', gift, gameNow());
  await client.query(
    `UPDATE bodies SET free_colonizer_granted = true WHERE id = $1`,
    [bodyId],
  );
  return true;
}

/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §4.1/§5.1. */
import {
  discountedUnlockCost, governancePrivileges, LANDING_MODES, type LandingMode,
  researchCostFactor,
} from '@atg/shared';

export async function localResearchPrice(client: pg.PoolClient | pg.Pool, bodyId: string, archetypes: Archetype[]) {
  const { rows } = await client.query(
    `SELECT owner_id, ${postSql('bodies', 'studies')} AS specialist, (SELECT max(level) FROM buildings
        WHERE body_id=$1 AND status='active' AND key='research_center') * ${rateSql('bodies','research_center')} AS centre
       FROM bodies WHERE id=$1`,
    [bodyId],
  );
  const world = rows[0];
  const scientist = world?.owner_id ? await postedRoll(client, 'scientist', bodyId, world.owner_id) : 0;
  return researchCostFactor(archetypes, Number(world?.centre ?? 0), Math.max(scientist, world?.specialist ?? 0));
}

/** The bundle this world pays for a study. The same figure is shown in the
 * research tree and in Defense, compared with the stock, then debited. */
export function studyCost(node: TechNodeKey, factor: number): CostBundle {
  return discountedUnlockCost(TECH_NODES[node].unlockCost, factor);
}

/** Déverrouille un nœud tech (une fois par planète) — GB §18 phase 1. */
export async function unlockNode(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  nodeKey: TechNodeKey,
  nowMs?: number,
): Promise<void> {
  await settleResearch(pool, playerId, bodyId, nodeKey, nowMs);
}

/** Without a chosen copy, a design of the DNA takes the lowest and a foreign one the highest. */
export function useBuildingPlan(pool:pg.Pool,playerId:string,bodyId:string,node:TechNodeKey,clock?:number,level?:SchemaLevel){
  return settleResearch(pool,playerId,bodyId,node,clock,undefined,{level})
}

export function deliverResearch(pool: pg.Pool, playerId: string, bodyId: string, offer: Delivery, at?: number) {
  if(!isProgramme(offer.node)) throw new CommandError('not_available',notices.selectFundingProject);
  return settleResearch(pool,playerId,bodyId,offer.node,at,offer);
}

const landWorld = (planet: { size: PlanetSize; climate: Climate; config: unknown }) =>
  ({ size: planet.size, climate: planet.climate, artificial: manufactured(planet.config) });

async function heldSchema(client: pg.PoolClient, bodyId: string, node: TechNodeKey, inDna: boolean): Promise<SchemaLevel> {
  const levels = Object.keys((await schemaCopies(client, bodyId))[node as BuildingKey] ?? {}).map(Number);
  return (levels.length ? (inDna ? Math.min : Math.max)(...levels) : 1) as SchemaLevel;
}

async function settleResearch(
  pool:pg.Pool,playerId:string,bodyId:string,nodeKey:TechNodeKey,clock?:number,offer?:Delivery,fromPlan?:{level?:SchemaLevel},
): Promise<{unlocked:boolean}> {
  const node = TECH_NODES[nodeKey];
  if (!node) throw new CommandError('not_found', notices.unknownTechnology(nodeKey));
  return orderTransaction(pool, async (client) => {
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    if (nodeKey === 'wind_turbine' && manufactured(planet.config))
      throw new CommandError('not_available', notices.turbineNeedsWind);
    const availability = await worldTechAvailability(client, {
      id: bodyId,
      seed: planet.seed,
      config: planet.config,
    });
    if (nodeKey === ARTIFICIAL_LAND && !landLevelLimit(landWorld(planet)))
      throw new CommandError('not_available', notices.artificialLandNotHere);
    if (!availability.available.has(nodeKey) && !fromPlan) {
      throw new CommandError(
        'not_available',
        notices.technologyMissingPlanetTechDna,
      );
    }
    const { rows: unlocked } = await client.query(
      'SELECT node_key FROM tech_unlocks WHERE body_id = $1',
      [bodyId],
    );
    const unlockedSet = new Set(unlocked.map((r) => r.node_key));
    const cap = availability.foreign.get(nodeKey) ?? null;
    const known = unlockedSet.has(nodeKey);
    // Knowledge from before the schemas had a level counts as that of the DNA.
    const inDna = known ? cap === null : availability.available.has(nodeKey);
    const level = fromPlan && (fromPlan.level ?? await heldSchema(client, bodyId, nodeKey, inDna));
    if (known && !(level && schemaGain({ inDna, known, cap }, level)))
      throw new CommandError('already_unlocked', fromPlan ? notices.schemaTeachesNothing : notices.technologyAlreadyUnlocked);
    for (const p of node.prerequisites) {
      if (!unlockedSet.has(p)) {
        throw new CommandError('prereq_missing', notices.missingPrerequisite(p));
      }
    }
    const archetypes = await governingArchetypes(client, bodyId, playerId);
    if (!effectiveMask(archetypes).has(nodeKey)) {
      throw new CommandError(
        'mask_denied',
        notices.planetGovernanceMaskBlocksTechnology,
      );
    }
    const discount = await localResearchPrice(client, bodyId, archetypes);
    const nowMs = clock ?? gameNow();
    if(level){
      await readPlan(client,bodyId,nodeKey,level,nowMs)
    }else if(isProgramme(nodeKey)){
      const complete = await fund(client,bodyId,planet,nodeKey,discount,nowMs,offer);
      if(!complete){
        await recomputePlanetRates(client,bodyId,nowMs);
        return {unlocked:false};
      }
    } else {
      await payCost(client, bodyId, planet.climate, studyCost(nodeKey, discount), nowMs);
    }
    await client.query(
      `INSERT INTO tech_unlocks (body_id, node_key, level_cap) VALUES ($1, $2, $3)
       ON CONFLICT (body_id, node_key) DO UPDATE SET level_cap = excluded.level_cap`,
      [bodyId, nodeKey, level && !inDna ? level : null],
    );
    // Réforme colonisation 2026-07-24 (GB §19.3) : déverrouiller colony_program
    // peut compléter la condition du colonisateur offert (si un spaceport L1 est
    // déjà actif). Idempotent — ne donne rien tant que les deux ne coexistent pas.
    if (nodeKey === 'colony_program') {
      await maybeGrantFreeColonizer(client, bodyId);
    }
    await recomputePlanetRates(client, bodyId, nowMs);
    return {unlocked:true};
  }, worlds.pending);
}

/** Valide la recette demandée pour un bâtiment-industrie. */
async function validateRecipe(
  client: pg.PoolClient,
  bodyId: string,
  buildingKey: BuildingKey,
  recipe: string | null,
  opts: { excludeBuildingId?: string } = {},
): Promise<string | null> {
  const def = BUILDINGS[buildingKey];
  if (!def.batchesPerDayByLevel) {
    if (recipe) {
      throw new CommandError('recipe_invalid', notices.buildingDoesNotUseRecipe);
    }
    return null;
  }
  if (!recipe) {
    throw new CommandError(
      'recipe_invalid',
      notices.chooseSingleRecipeFacilityBuilding,
    );
  }
  if (recipe.startsWith('extract:')) {
    if ((await client.query("SELECT FROM bodies WHERE id=$1 AND config @> '{\"artificial\":true}'",[bodyId])).rowCount)
      throw new CommandError('recipe_invalid',notices.noDepositsOrTraceExtraction);
    if (buildingKey !== 'mine' && buildingKey !== 'crystal_extractor') {
      throw new CommandError('recipe_invalid', notices.minesCrystalExtractorsExtractResources);
    }
    const resource = recipe.slice('extract:'.length) as ResourceId;
    const isBasic = (BASIC_RESOURCES as readonly string[]).includes(resource);
    const isCrystal = Object.values(CLIMATE_CRYSTAL).includes(
      resource as (typeof CLIMATE_CRYSTAL)[Climate],
    );
    if (buildingKey === 'mine' && !isBasic) {
      throw new CommandError('recipe_invalid', notices.chooseBasicResourceMine);
    }
    if (buildingKey === 'crystal_extractor' && !isCrystal) {
      throw new CommandError('recipe_invalid', notices.chooseCrystalCrystalExtractor);
    }
    const { rows: dep } = await client.query(
      'SELECT amount_t FROM deposits WHERE body_id = $1 AND resource = $2',
      [bodyId, resource],
    );
    if (buildingKey === 'crystal_extractor' && !dep[0]) {
      throw new CommandError(
        'recipe_invalid',
        notices.noDepositCrystalHereCrystals,
      );
    }
    if (dep[0]) {
      // Max 1 extracteur par gisement (DG §3.3) — toute instance non démolie.
      const { rows: taken } = await client.query(
        `SELECT 1 FROM buildings
         WHERE body_id = $1 AND recipe = $2 AND status <> 'demolishing'
           AND ($3::uuid IS NULL OR id <> $3) LIMIT 1`,
        [bodyId, recipe, opts.excludeBuildingId ?? null],
      );
      if (taken[0]) {
        throw new CommandError(
          'deposit_taken',
          notices.depositAlreadyExtractorChooseAnother,
        );
      }
    }
    return recipe;
  }
  const r = RECIPES[recipe as RecipeId];
  if (!r || r.extraction || !r.buildings.includes(buildingKey)) {
    throw new CommandError('recipe_invalid', notices.facilityRecipe(buildingKey));
  }
  return recipe;
}

/** Only unposted, awake adults. Use the same budget for preview, opening
 * and replacement. A waiting site keeps its reservation, and the pupils
 * of a class that waits for food keep theirs. */
function spareHands(snap: ProductionSnapshot) {
  if (!snap.shift) return 0;
  const onWorks = snap.works.works.reduce((sum, w) => sum + (w.workers ?? 0), 0);
  return freeWorkers(snap.workforce, snap.shift.assigned, tradeTotal(snap.trades.training), onWorks);
}

export function checkCrew(level: WorkLevel, wanted: number, spare: number) {
  const max = Math.min(WORK_CREWS[level - 1]!, spare);
  if (!Number.isInteger(wanted) || wanted < 0 || wanted > max)
    throw new CommandError('workforce_invalid', notices.worksCrewAvailable(max));
}

async function currentTerms(
  client: pg.PoolClient, snap: ProductionSnapshot, playerId: string, archetypes: Archetype[], learned: string[],
) {
  const engineer = await postedRoll(client, 'engineer', snap.bodyId, playerId);
  return constructionTerms(governancePrivileges(archetypes).industrialDuration, engineer,
    snap.trades.active?.engineer ?? 0, snap.pyramid.actives, learned);
}

/** One quote for every work that takes a crew: the normal time follows `key`,
 * the full crew follows `level`. */
async function quoteConstruction(
  client: pg.PoolClient, playerId: string, bodyId: string, nowMs: number, timeScale: number,
  archetypes: Archetype[], key: BuildingKey | FixedWork, level: WorkLevel, workers: number,
) {
  const snap = await loadProductionSnapshot(client, bodyId, nowMs);
  if (!snap) throw new CommandError('not_found', notices.planetNotFound);
  const available = spareHands(snap);
  checkCrew(level, workers, available);
  const { rows } = await client.query<{ node_key: string }>(
    'SELECT node_key FROM tech_unlocks WHERE body_id=$1 AND node_key=ANY($2::text[])', [bodyId, PREFABRICATION]);
  const terms = await currentTerms(client, snap, playerId, archetypes, rows.map(r => r.node_key));
  const day = GAME_DAY_SECONDS * 1000 / Math.max(timeScale, 1e-9);
  const signed = { key, level, dayMs: day, industry: terms.industry, engineer: terms.engineer };
  const { totalMs } = constructionPace(level, terms, workers, day, key);
  return { totalMs, signed, workers, available: available - workers };
}

/** The plots that the artificial land of this world offers now. */
async function openPlots(client: pg.PoolClient, bodyId: string): Promise<number> {
  const { rows: [land] } = await client.query<LandRow>(
    'SELECT id, level, status, config FROM buildings WHERE body_id = $1 AND key = $2', [bodyId, ARTIFICIAL_LAND]);
  return landPlots(land && { ...land, upgradeTo: land.config?.upgradeTo });
}

/** Place un bâtiment (GB §18 phase 2) : coût + tuile + chantier + événement. */
export async function placeBuilding(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  buildingKey: BuildingKey,
  tileIndex: number | null,
  opts: { nowMs?: number; timeScale?: number; recipe?: string | null; workers?: number } = {},
): Promise<{ buildingId: string; completesAt: Date | null }> {
  const timeScale = opts.timeScale ?? 1;
  const def = BUILDINGS[buildingKey];
  if (!def) throw new CommandError('not_found', notices.unknownBuilding(buildingKey));
  return orderTransaction(pool, async (client) => {
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    const nowMs = opts.nowMs ?? gameNow();
    await chartInstant(client, nowMs);
    if (buildingKey === 'wind_turbine' && manufactured(planet.config))
      throw new CommandError('unbuildable', notices.turbineNeedsWind);
    if (buildingKey === ARTIFICIAL_LAND && !landLevelLimit(landWorld(planet)))
      throw new CommandError('unbuildable', notices.artificialLandNotHere);
    if (planet.tiles === 0) {
      throw new CommandError(
        'unbuildable',
        notices.poisonWorldsNoBuildableTiles,
      );
    }
    const { rows: unlocked } = await client.query<LearnedNode>(
      'SELECT node_key, level_cap FROM tech_unlocks WHERE body_id = $1 AND node_key = $2',
      [bodyId, buildingKey],
    );
    if (!unlocked[0]) {
      throw new CommandError('not_unlocked', notices.unlockConstructionCardPlanetFirst);
    }
    const archetypes = await governingArchetypes(client, bodyId, playerId);
    if (!effectiveMask(archetypes).has(buildingKey)) {
      throw new CommandError('mask_denied', notices.planetGovernanceMaskBlocksBuilding);
    }
    // Le plafond est indépendant de la tuile proposée et constitue le refus
    // le plus fort : une UI doit pouvoir annoncer « max 1 » même sur un monde
    // également plein, sans laisser croire qu'une tuile libérée suffirait.
    if (def.maxInstances) {
      const { rows: count } = await client.query(
        'SELECT count(*)::int AS n FROM buildings WHERE body_id = $1 AND key = $2',
        [bodyId, buildingKey],
      );
      if (count[0].n >= def.maxInstances) {
        throw new CommandError('max_instances', notices.buildingCap(def.maxInstances));
      }
    }
    // A design read on a foreign schema has one place: artificial land.
    const foreign = unlocked[0].level_cap !== null &&
      (await worldTechAvailability(client, { id: bodyId, seed: planet.seed, config: planet.config })).foreign.has(buildingKey);
    if (foreign && !foreignPlot(buildingKey)) throw new CommandError('unbuildable', notices.designNeverBuiltHere);
    if (def.usesTile) {
      const ground = tileIndex === null ? null : plotGround(tileIndex, planet.tiles, await openPlots(client, bodyId));
      if (!ground) throw new CommandError('tile_invalid', notices.chooseValidTilePlanet);
      if (ground === 'natural' && foreign) throw new CommandError('tile_invalid', notices.onlyOnArtificialLand);
      if (ground === 'artificial' && needsNaturalGround(buildingKey))
        throw new CommandError('tile_invalid', notices.buildingNeedsNaturalGround);
      const { rows: taken } = await client.query(
        'SELECT 1 FROM buildings WHERE body_id = $1 AND tile_index = $2',
        [bodyId, tileIndex],
      );
      if (taken[0]) throw new CommandError('tile_taken', notices.tileOccupiedChooseFreeTile);
    } else if (tileIndex !== null) {
      throw new CommandError('tile_invalid', notices.buildInfrastructureWithoutSelectingTile);
    }
    if (buildingKey === 'mine') await followWorks(client, bodyId, nowMs);
    const recipe = await validateRecipe(client, bodyId, buildingKey, opts.recipe ?? null);

    // Crew first, then the future building's ordinary 0.7 shift from the remainder.
    const workers = opts.workers ?? 0;
    const { totalMs, signed, available } = await quoteConstruction(
      client, playerId, bodyId, nowMs, timeScale, archetypes, buildingKey, 1, workers);
    const workforce = Math.min(available, Math.round(0.7 * jobsOptimal(buildingKey, 1, Number(planet.population))));
    const { rows: created } = await client.query<{ id: string }>(
      `INSERT INTO buildings (body_id, key, level, tile_index, status, recipe, workforce, config)
       VALUES ($1, $2, 1, $3, 'constructing', $4, $5, $6::jsonb)
       RETURNING id`,
      // investedPaid: the finished stages. What this work takes is on its row,
      // and joins them at its end. Ruins and founding buildings record {}.
      [bodyId, buildingKey, tileIndex, recipe, workforce, JSON.stringify({ worksMs: totalMs, investedPaid: {} })],
    );
    const buildingId = created[0]!.id;
    await startWork(client, {
      bodyId, buildingId, kind: 'build', climate: planet.climate, cost: def.placementCost, totalMs, nowMs, signed, workers,
    });
    await recomputePlanetRates(client, bodyId, nowMs);
    return { buildingId, completesAt: await endOfWorks(client, buildingId) };
  }, worlds.pending);
}

/** End announced to the player. Null while the works wait for a good. */
async function endOfWorks(client: pg.PoolClient, buildingId: string): Promise<Date | null> {
  const { rows } = await client.query<{ completes_at: Date | null }>('SELECT completes_at FROM buildings WHERE id=$1', [buildingId]);
  return rows[0]?.completes_at ?? null;
}

/** One world lock covers every change of recipe, farm line and yard engine.
 * A timed change stops only the affected production until retool_complete. */
export async function retoolBuilding(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  buildingId: string,
  recipe: string,
  opts: { nowMs?: number; timeScale?: number; line?: number; workers?: number } = {},
): Promise<{ instant: boolean; completesAt: Date | null }> {
  const timeScale = Math.max(opts.timeScale ?? config.TIME_SCALE, 1e-9);
  return orderTransaction(pool, async (client) => {
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    const nowMs = opts.nowMs ?? gameNow();
    if (recipe.startsWith('extract:')) await followWorks(client, bodyId, nowMs);
    const { rows } = await client.query(
      `SELECT id, body_id, key, level, status, recipe, lines, config, repair_due_at FROM buildings
       WHERE id = $1 AND body_id = $2 FOR UPDATE`,
      [buildingId, bodyId],
    );
    const b = rows[0];
    if (b?.repair_due_at) throw new CommandError('not_available', notices.repairsAreProgress);
    if (!b) throw new CommandError('not_found', notices.buildingNotFound);
    if (b.recipe === GENERIC_MINE.recipe) throw new CommandError('not_available', notices.alreadyGenericMine);
    const def = BUILDINGS[b.key as BuildingKey];
    // W2 : le CHANTIER NAVAL s'outille pour un type moteur via le même
    // patron (recipe `engine_<type>`, retool 24 h, instantané
    // toute-Industrialist) — recipe NULL = accordé à l'étoile natale.
    const isYard = b.key === 'shipyard';
    if (!def?.batchesPerDayByLevel && !isYard) {
      throw new CommandError('not_available', notices.productionBuildingsShipyardsBeRetooled);
    }
    if (b.status === 'unpowered') throw new CommandError('not_available', notices.plotWithoutPower);
    if (b.status !== 'active') {
      throw new CommandError(
        'not_available',
        notices.waitUntilBuildingActiveRetooling,
      );
    }
    // Chemin instantané : gouvernance TOUTE Industrialist, fenêtre libre. Il
    // n'a pas de chantier, donc pas d'équipe.
    const refit = async () => {
      const archetypes = await governingArchetypes(client, bodyId, playerId);
      const { instantRetool } = governancePrivileges(archetypes);
      if (instantRetool) {
        const { rows: marks } = await client.query(
          "SELECT config FROM buildings WHERE body_id = $1 AND config ? 'lastInstantRetoolMs'", [bodyId]);
        if (worldRetoolMs(planet.config, marks, timeScale, nowMs) <= nowMs) {
          await keepRetoolMark(client, bodyId, nowMs);
          return null;
        }
      }
      return quoteConstruction(client, playerId, bodyId, nowMs, timeScale, archetypes,
        'retool', b.level, opts.workers ?? 0);
    };
    if (b.key === FARM_KEY) {
      const fitted = await fitFarmLine(client, b, opts.line ?? 0, recipe, nowMs, refit);
      await recomputePlanetRates(client, bodyId, nowMs);
      return fitted;
    }
    if (opts.line) throw new CommandError('not_available', notices.farmLinesOnly);
    if (b.recipe === recipe) {
      throw new CommandError('recipe_invalid', notices.buildingAlreadyUsesRecipe);
    }
    if (isYard) {
      if (!recipeEngine(recipe)) {
        throw new CommandError(
          'recipe_invalid',
          notices.chooseColdHotOrGas,
        );
      }
    } else {
      await validateRecipe(client, bodyId, b.key as BuildingKey, recipe, {
        excludeBuildingId: buildingId,
      });
    }

    const crew = await refit();
    if (!crew) {
      await client.query('UPDATE buildings SET recipe = $2 WHERE id = $1', [buildingId, recipe]);
      await recomputePlanetRates(client, bodyId, nowMs);
      return { instant: true, completesAt: null };
    }

    const completesAt = new Date(nowMs + crew.totalMs);
    await client.query(
      `UPDATE buildings
         SET status = 'retooling', recipe = $2, completes_at = $3,
             config = coalesce(config,'{}'::jsonb) || jsonb_build_object('worksMs',$4::bigint)
       WHERE id = $1`,
      [buildingId, recipe, completesAt, completesAt.getTime() - nowMs],
    );
    await createWorkOrder(client, {
      bodyId, hostId: buildingId, kind: 'retool', totalMs: crew.totalMs, cost: {}, nowMs,
      signed: crew.signed, workers: crew.workers,
      payload: { bodyId, buildingId, previous: b.recipe, recipe, site: b.key },
    });
    return { instant: false, completesAt };
  }, worlds.pending);
}

/** Stop one line of a farm, or start it again (GB §9, DG §5.1). */
export async function setFarmLine(
  pool: pg.Pool, playerId: string, bodyId: string, buildingId: string,
  order: { line: number; on: boolean }, nowMs = gameNow(),
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    await loadOwnedPlanet(client, playerId, bodyId);
    const { rows: [farm] } = await client.query(
      'SELECT id, key, level, recipe, lines FROM buildings WHERE id = $1 AND body_id = $2 FOR UPDATE', [buildingId, bodyId]);
    if (!farm) throw new CommandError('not_found', notices.buildingNotFound);
    await switchFarmLine(client, farm, order.line, order.on);
    await recomputePlanetRates(client, bodyId, nowMs);
  }, worlds.pending);
}

/** Réglages d'un bâtiment : workforce et % de cadence (GB §9/§10). */
export async function setBuildingSettings(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  buildingId: string,
  settings: {
    workforce?: number;
    runPct?: number;
    landing?: string;
    dwellHours?: number;
    reservedForSelf?: number;
    visibility?: string;
  },
  nowMs = gameNow(),
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    // Materialise a due conversion before changing its former run setting.
    if (settings.runPct !== undefined || settings.workforce !== undefined) await followWorks(client, bodyId, nowMs);
    const { rows } = await client.query(
      `SELECT id, key, level, recipe, config, workforce, run_pct FROM buildings
       WHERE id = $1 AND body_id = $2 FOR UPDATE`,
      [buildingId, bodyId],
    );
    if (!rows[0]) throw new CommandError('not_found', notices.buildingNotFound);

    if (rows[0].recipe === GENERIC_MINE.recipe && (settings.workforce ?? 0) > 0)
      throw new CommandError('workforce_invalid', notices.autonomousMine);
    if (rows[0].config?.genericMine && settings.workforce !== undefined && settings.workforce !== rows[0].workforce)
      throw new CommandError('workforce_invalid', notices.mineCrewReserved);

    // Same four admission policies here and in the Comms access dossier.
    if (settings.landing !== undefined) {
      if (rows[0].key !== 'spaceport') {
        throw new CommandError(
          'not_available',
          notices.setLandingPolicySpaceport,
        );
      }
      if (!LANDING_MODES.includes(settings.landing as LandingMode)) {
        throw new CommandError('workforce_invalid', notices.chooseValidLandingPolicy);
      }
      await client.query(
        `UPDATE buildings
           SET config = config || jsonb_build_object('landing', $2::text)
         WHERE id = $1`,
        [buildingId, settings.landing],
      );
    }

    // Visibilité du warehouse (GB §9 : public = browsable à quai ET fuite ;
    // privé = réserve stratégique cachée). Warehouse uniquement.
    if (settings.visibility !== undefined) {
      if (rows[0].key !== 'warehouse') {
        throw new CommandError(
          'not_available',
          notices.setStorageVisibilityWarehouse,
        );
      }
      if (!['public', 'private'].includes(settings.visibility)) {
        throw new CommandError('workforce_invalid', notices.choosePrivateOrPublicWarehouse);
      }
      await assertUnreservedStore(client,buildingId);
      if (settings.visibility === 'private') await assertWarehouseClosable(client, buildingId);
      await client.query(
        `UPDATE buildings
           SET config = config || jsonb_build_object('visibility', $2::text)
         WHERE id = $1`,
        [buildingId, settings.visibility],
      );
    }

    // Séjour au sol max avant éviction (docks, DG §8.6) — spaceport only.
    if (settings.dwellHours !== undefined) {
      if (rows[0].key !== 'spaceport') {
        throw new CommandError(
          'not_available',
          notices.setVisitorStayLimitSpaceport,
        );
      }
      if (
        !Number.isInteger(settings.dwellHours) ||
        settings.dwellHours < DOCK_DWELL_HOURS_MIN ||
        settings.dwellHours > DOCK_DWELL_HOURS_MAX
      ) {
        throw new CommandError(
          'workforce_invalid',
          notices.stayRange(DOCK_DWELL_HOURS_MIN, DOCK_DWELL_HOURS_MAX),
        );
      }
      await client.query(
        `UPDATE buildings
           SET config = config || jsonb_build_object('dwellHours', $2::int)
         WHERE id = $1`,
        [buildingId, settings.dwellHours],
      );
    }

    // Docks réservés pour soi (« ready to depart », GB §9) — spaceport only.
    if (settings.reservedForSelf !== undefined) {
      if (rows[0].key !== 'spaceport') {
        throw new CommandError(
          'not_available',
          notices.reserveDocksSpaceport,
        );
      }
      if (
        !Number.isInteger(settings.reservedForSelf) ||
        settings.reservedForSelf < 0 ||
        settings.reservedForSelf > DOCK_RESERVED_SELF_MAX ||
        settings.reservedForSelf + Number(rows[0].config?.reservedForAllies ?? 0) > rows[0].level * 2
      ) {
        throw new CommandError(
          'workforce_invalid',
          notices.dockRange(DOCK_RESERVED_SELF_MAX),
        );
      }
      await client.query(
        `UPDATE buildings
           SET config = config || jsonb_build_object('reservedForSelf', $2::int)
         WHERE id = $1`,
        [buildingId, settings.reservedForSelf],
      );
    }

    const workforce = settings.workforce ?? rows[0].workforce;
    const runPct = settings.runPct ?? rows[0].run_pct;
    if (isGenerator(rows[0].key) && (workforce !== 0 || (runPct !== 0 && runPct !== 100)))
      throw new CommandError('workforce_invalid', notices.automaticGenerator);
    if (rows[0].key === ARTIFICIAL_LAND && (workforce !== 0 || runPct !== 100))
      throw new CommandError('workforce_invalid', notices.landRunsAlone);
    if (
      !Number.isInteger(workforce) ||
      workforce < 0 ||
      !Number.isInteger(runPct) ||
      runPct < 0 ||
      runPct > 100
    ) {
      throw new CommandError('workforce_invalid', notices.useWholeNumbersSetWorkers);
    }
    // Existing reductions always remain possible, even after a departure.
    // The shift may not borrow the workers of any open or waiting site.
    if (workforce > rows[0].workforce) {
      const snap = await loadProductionSnapshot(client, bodyId, nowMs);
      if (!snap) throw new CommandError('not_found', notices.planetNotFound);
      const others = (snap.shift?.assigned ?? 0) - rows[0].workforce;
      const posted = snap.works.works.reduce((sum, w) => sum + (w.workers ?? 0), 0);
      const limit = Math.max(0, assignableAdults(snap.pyramid.actives, snap.workforce, posted) - others - posted);
      if (workforce > limit) throw new CommandError('workforce_invalid', notices.crewAvailable(limit));
    }
    await client.query(
      `UPDATE buildings SET workforce = $2, run_pct = $3,
         staffed_at = CASE WHEN workforce = $2 THEN staffed_at ELSE to_timestamp($4 / 1000.0) END
       WHERE id = $1`,
      [buildingId, workforce, runPct, nowMs],
    );
    await recomputePlanetRates(client, bodyId, nowMs);
    // @spec docs/BACKLOG.md#O5-23. The range of the telescope moved: whoever
    // follows a contact with it looks again now, as when it is destroyed.
    if (rows[0].key === 'telescope' && workforce !== rows[0].workforce) {
      const { rows: watchers } = await client.query(
        'SELECT guest_id AS player FROM planet_shares WHERE telescope_id=$1 UNION SELECT $2::uuid', [buildingId, playerId]);
      for (const { player } of watchers) await refreshTracking(client, player, nowMs);
    }
  }, worlds.pending);
}

/** Crédite un panier au stock (remboursements) — l'overfill est permis
 * (physique §3.3b : seules les productions s'arrêtent au cap). */
export async function creditBundle(
  client: pg.PoolClient,
  bodyId: string,
  credited: ResourceBundle,
  nowMs: number,
): Promise<ResourceBundle> {
  for (const [resource, credit] of Object.entries(credited)) {
    const { rows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [bodyId, resource],
    );
    const current = rows[0]
      ? evalLazy(
          {
            amount: rows[0].amount_t,
            ratePerDay: rows[0].rate_t_per_day,
            asOfMs: toMs(rows[0].as_of),
          },
          nowMs,
          config.TIME_SCALE,
          { min: 0 },
        )
      : 0;
    await client.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)`,
      [bodyId, resource, current + credit, nowMs],
    );
  }
  return credited;
}

/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/SCHEMA.md §147
 * Keep the original recipe through the work. On abandonment it is still
 * ours, and delivery alone releases its deposit. */
export async function restructureMine(
  pool: pg.Pool, playerId: string, bodyId: string, buildingId: string,
  opts: { nowMs?: number; timeScale?: number; workers?: number } = {},
): Promise<{ completesAt: Date | null }> {
  return orderTransaction(pool, async client => {
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    const nowMs = opts.nowMs ?? gameNow();
    const { rows: [site] } = await client.query(
      `SELECT key, level, recipe, status, combat_hp, abandoned_at, repair_due_at,
         EXISTS (SELECT FROM buildings WHERE body_id=$1 AND id<>$2
           AND (recipe=$3 OR config @> '{"genericMine":true}')) AS taken
       FROM buildings WHERE body_id=$1 AND id=$2 FOR UPDATE`, [bodyId, buildingId, GENERIC_MINE.recipe]);
    if (!site) throw new CommandError('not_found', notices.buildingNotFound);
    const reason = genericMineBlock({
      key: site.key, level: site.level, status: site.status, recipe: site.recipe,
      condition: { hp: site.combat_hp ?? armourAt(site.level), abandoned: site.abandoned_at != null, repairDueAt: site.repair_due_at },
    }, !!(planet.config as { artificial?: boolean } | null)?.artificial, site.taken);
    if (reason) throw new CommandError(reason === 'genericMineTaken' ? 'max_instances' : 'not_available', notices[reason]);

    const { totalMs, signed, workers } = await quoteConstruction(client, playerId, bodyId, nowMs,
      opts.timeScale ?? config.TIME_SCALE, await governingArchetypes(client, bodyId, playerId),
      'generic', GENERIC_MINE.level, opts.workers ?? 0);
    try {
      await client.query(
        `UPDATE buildings SET status='constructing', completes_at=NULL, condition_revision=condition_revision+1,
           config=coalesce(config,'{}'::jsonb)||jsonb_build_object('genericMine',true,'worksMs',$2::bigint)
         WHERE id=$1`, [buildingId, totalMs]);
    } catch (error) {
      if ((error as pg.DatabaseError).constraint === 'buildings_one_generic_mine')
        throw new CommandError('max_instances', notices.genericMineTaken);
      throw error;
    }
    await startWork(client, { bodyId, buildingId, kind: 'generic', climate: planet.climate,
      cost: GENERIC_MINE.cost, totalMs, nowMs, signed, workers });
    await recomputePlanetRates(client, bodyId, nowMs);
    return { completesAt: await endOfWorks(client, buildingId) };
  }, worlds.pending);
}

/**
 * Montée de niveau sur place (GB §18, DG §5.1) : coût du palier, plafond
 * de profondeur de l'ADN du seed, politique de niveau (intersection),
 * chantier aux heures du niveau cible.
 */
export async function levelUpBuilding(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  buildingId: string,
  opts: { nowMs?: number; timeScale?: number; workers?: number } = {},
): Promise<{ completesAt: Date | null; newLevel: number }> {
  const timeScale = opts.timeScale ?? 1;
  return orderTransaction(pool, async (client) => {
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    const { rows } = await client.query(
      `SELECT id, key, level, status, config, repair_due_at FROM buildings
       WHERE id = $1 AND body_id = $2 FOR UPDATE`,
      [buildingId, bodyId],
    );
    if (!rows[0]) throw new CommandError('not_found', notices.buildingNotFound);
    const nowMs = opts.nowMs ?? gameNow();
    if(rows[0].key==='terraformer')await settleClimate(client,bodyId,nowMs);
    if (rows[0].repair_due_at) throw new CommandError('not_available', notices.repairsAreProgress);
    if (rows[0].status === 'unpowered') throw new CommandError('not_available', notices.plotWithoutPower);
    if (rows[0].status !== 'active') {
      throw new CommandError('not_available', notices.waitUntilBuildingActiveUpgrading);
    }
    const key = rows[0].key as BuildingKey;
    if (key === 'warehouse') await assertUnreservedStore(client, buildingId);
    const def = BUILDINGS[key];
    const level = rows[0].level as number;
    if (level >= 3) {
      throw new CommandError('max_level', notices.buildingAlreadyMaximumLevel3);
    }
    const targetLevel = (level + 1) as WorkLevel;
    // Plafond de profondeur roulé par le seed (GB §18) — §2.2b : richesse
    // bonus + union des bâtiments debout (une ruine L3 reste montable L3).
    const availability = await worldTechAvailability(client, {
      id: bodyId,
      seed: planet.seed,
      config: planet.config,
    });
    const cap = key === ARTIFICIAL_LAND ? landLevelLimit(landWorld(planet)) : availability.maxLevel.get(key) ?? 3;
    if (targetLevel > cap) {
      throw new CommandError(
        'max_level',
        key === ARTIFICIAL_LAND ? notices.landLevelBySize(cap)
          : (availability.foreign.has(key) ? notices.schemaLevelLimit : notices.technologyCap)(key, cap),
      );
    }
    // Politique de niveau (ex. market L2+ Mercantile) : intersection —
    // TOUS les archétypes gouvernants doivent la porter.
    const archetypes = await governingArchetypes(client, bodyId, playerId);
    if (def.politicsFromLevel && targetLevel >= def.politicsFromLevel.level) {
      const required = def.politicsFromLevel.archetype;
      if (archetypes.length === 0 || !archetypes.every((a) => a === required)) {
        throw new CommandError(
          'mask_denied',
          notices.governingPrerequisite(targetLevel, key, required),
        );
      }
    }
    const stepCost = def.levelUpCost[targetLevel - 2]!;
    const workers = opts.workers ?? 0;
    const { totalMs, signed } = await quoteConstruction(
      client, playerId, bodyId, nowMs, timeScale, archetypes, key, targetLevel, workers);
    // Montée EN PLACE : la production s'interrompt pendant le chantier
    // [TUNE interp — JOURNAL session 30].
    await client.query(
      `UPDATE buildings SET status = 'constructing', completes_at = NULL,
         condition_revision = condition_revision + 1,
         config = coalesce(config, '{}'::jsonb) || jsonb_build_object('upgradeTo',$2::int,'worksMs',$3::bigint)
       WHERE id = $1`,
      [buildingId, targetLevel, totalMs],
    );
    await startWork(client, { bodyId, buildingId, kind: 'level', climate: planet.climate, cost: stepCost, totalMs, nowMs, signed, workers });
    await recomputePlanetRates(client, bodyId, nowMs);
    return { completesAt: await endOfWorks(client, buildingId), newLevel: targetLevel };
  }, worlds.pending);
}

/** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142
 * What stands of a building about to come down, 0 to 1. A building raised a
 * level is whole: only its new parts were under works. */
function standingShare(work: (PacedWork & { kind: string }) | null): number {
  if (work?.kind !== 'build') return 1;
  const { doneMs, totalMs } = workClock(work);
  return Math.round((doneMs / totalMs) * 1000) / 1000;
}

/**
 * Démolition (DG §6) : remboursement 50 % de l'investi crédité au
 * lancement, tuile libérée à l'issue (6 h), production stoppée aussitôt.
 */
export async function demolishBuilding(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  buildingId: string,
  opts: { nowMs?: number; timeScale?: number; holderId?: string | null } = {},
): Promise<{ completesAt: Date; refunded: ResourceBundle }> {
  const timeScale = opts.timeScale ?? 1;
  return orderTransaction(pool, async (client) => {
    await lockGround(client, { ports: [bodyId] });
    const planet = await loadOwnedPlanet(client, playerId, bodyId);
    const { rows } = await client.query(
      `SELECT id, key, level, status, completes_at, config, repair_due_at FROM buildings
       WHERE id = $1 AND body_id = $2 FOR UPDATE`,
      [buildingId, bodyId],
    );
    if (!rows[0]) throw new CommandError('not_found', notices.buildingNotFound);
    const nowMs = opts.nowMs ?? gameNow();
    if(rows[0].key==='terraformer')await settleClimate(client,bodyId,nowMs);
    if (rows[0].repair_due_at) throw new CommandError('not_available', notices.repairsAreProgress);
    if (rows[0].status === 'occupied') throw new CommandError('not_available', guards.groundWorkplace);
    if (rows[0].status === 'demolishing') {
      throw new CommandError('not_available', notices.demolitionAlreadyProgress);
    }
    if (await postHolder(client, buildingId) !== (opts.holderId?.toLowerCase() ?? null)) {
      throw new CommandError('not_available', notices.postChanged);
    }
    const def = BUILDINGS[rows[0].key as BuildingKey];
    await assertOffSiege(client, bodyId);
    if (def.key === 'warehouse') await assertUnreservedStore(client,buildingId);
    if (def.key === 'warehouse' || def.key === 'market') {
      await voidExchangeBuilding(client, buildingId, nowMs);
    }
    if (def.key === 'warehouse' || def.key === 'military_district') {
      const { rows: pending } = await client.query(
        `SELECT 1 FROM ground_units WHERE warehouse_id=$1 AND status IN ('installing','returning')
         UNION ALL SELECT 1 FROM unit_queue WHERE district_id=$1
         UNION ALL SELECT 1 FROM ships s WHERE warehouse_id=$1 AND
          (installing_item IS NOT NULL OR EXISTS (SELECT 1 FROM events e WHERE e.kind='ship_retrieved'
           AND e.processed_at IS NULL AND lower(e.payload->>'shipId')=s.id::text)) LIMIT 1`,
        [buildingId],
      );
      if (pending.length) throw new CommandError('not_available', notices.finishAssemblyRefittingOrDeployment);
    }
    if (def.key === ARTIFICIAL_LAND) {
      if (rows[0].config?.upgradeTo) throw new CommandError('not_available', notices.landUnderWorks);
      const { rowCount } = await client.query(
        'SELECT FROM buildings WHERE body_id = $1 AND tile_index = $2', [bodyId, planet.tiles + rows[0].level - 1]);
      if (rowCount) throw new CommandError('not_available', notices.landPlotInUse);
    }
    // The works under way reach this instant before their account is read.
    await recomputePlanetRates(client, bodyId, nowMs);
    const work = await workOf(client, buildingId);
    // A late order can have delivered the mine in the rebase above.
    if (!work && rows[0].config?.genericMine)
      rows[0].config = (await client.query('SELECT config FROM buildings WHERE id=$1', [buildingId])).rows[0].config;
    // Half of what was REALLY paid, never of the catalogue price. An inherited
    // ruin or a founding building records {} and gives nothing.
    const refunded = await creditBundle(
      client,
      bodyId,
      demolitionAccount(planet.climate, def.key, rows[0].level, rows[0].config, work).returns,
      nowMs,
    );
    const completesAt = await bringDown(client, buildingId, standingShare(work), nowMs, timeScale,
      dismantled(def.key, rows[0].level));
    await client.query('DELETE FROM works WHERE building_id=$1 AND closed_at IS NULL', [buildingId]);
    await recomputePlanetRates(client, bodyId, nowMs);
    return { completesAt, refunded };
  }, worlds.pending);
}

/** Takes a building down from the share of it that stands. Every order that it
 * carried ends here. */
async function bringDown(
  client: pg.PoolClient, buildingId: string, worksFrom: number, nowMs: number, timeScale: number, downTo = 0,
): Promise<Date> {
  const completesAt = new Date(nowMs + (DEMOLISH_HOURS * 3_600_000) / Math.max(timeScale, 1e-9));
  await client.query(
    `UPDATE buildings SET status = 'demolishing', completes_at = $2,
       config = (coalesce(config,'{}'::jsonb) - 'genericMine') ||
                jsonb_build_object('worksMs',$3::bigint,'worksFrom',$4::numeric) ||
                CASE WHEN $5::int>0 THEN jsonb_build_object('downTo',$5::int) ELSE '{}'::jsonb END
     WHERE id = $1`,
    [buildingId, completesAt, completesAt.getTime() - nowMs, worksFrom, downTo],
  );
  await loseOfficers(client, nowMs, 'building', buildingId, 'demolition');
  await closeProductionAt(client, buildingId, nowMs);
  await enqueue(client, 'demolition_complete', completesAt, { buildingId });
  return completesAt;
}

export interface AbandonReceipt {
  buildingId: string;
  kind: WorkReading['kind'];
  /** Credited to the store, in tonnes. */
  returned: ResourceBundle;
  /** The plot is free then. Null when the existing building resumes work. */
  clearedAt: string | null;
}

export type WorkOrder = { action: 'workers'; workers: number } | { action: 'suspend' | 'resume' };

/** A change of pace pays the old line first. An order names the work, so it
 * cannot be applied by accident to the next level of the same building. */
export async function commandWork(
  pool: pg.Pool, playerId: string, bodyId: string, workId: string, order: WorkOrder, clock?: number,
) {
  return orderTransaction(pool, async client => {
    await loadOwnedPlanet(client, playerId, bodyId);
    const nowMs = clock ?? gameNow();
    const snap = await recomputePlanetRates(client, bodyId, nowMs);
    if (!snap) throw new CommandError('not_found', notices.planetNotFound);
    const id = workId.toLowerCase();
    const w = snap.works.works.find(site => site.id === id);
    if (!w) {
      const closed = await client.query(
        `SELECT 1 FROM works WHERE body_id=$1 AND id=$2::uuid AND closed_at IS NOT NULL
         UNION ALL SELECT 1 FROM buildings WHERE body_id=$1 AND (config->'completedWorks') ? ($2::uuid)::text
         LIMIT 1`, [bodyId, id]);
      if (closed.rowCount) throw new CommandError('not_available', notices.worksAlreadyFinished);
      throw new CommandError('not_found', notices.worksNotFound);
    }
    if (workDone(w) && !awaitingPart(w)) throw new CommandError('not_available', notices.worksAlreadyFinished);
    if (order.action === 'workers') {
      if (!w.signed) throw new CommandError('not_available', notices.constructionOnly);
      if (w.state === 'suspended') throw new CommandError('not_available', notices.worksSuspended);
      checkCrew(w.signed.level, order.workers, spareHands(snap) + (w.workers ?? 0));
      await client.query('UPDATE works SET workers=$2, requested_workers=$2 WHERE id=$1', [id, order.workers]);
    } else {
      // @spec docs/BACKLOG.md#O5-45. A burning runs or is stopped, nothing else.
      if (w.kind === 'burn') throw new CommandError('not_available', notices.burnStopOnly);
      await switchOrder(client, w, order.action === 'suspend');
      // The crew that was ordered comes back, or as many as are free.
      if (order.action === 'resume' && w.state === 'suspended' && w.signed) {
        const spare = spareHands(snap);
        const workers = Math.min(w.requestedWorkers ?? 0, spare, WORK_CREWS[w.signed.level - 1]!);
        checkCrew(w.signed.level, workers, spare);
        await client.query('UPDATE works SET workers=$2 WHERE id=$1', [id, workers]);
      }
    }
    const after = await recomputePlanetRates(client, bodyId, nowMs);
    const next = after!.works.works.find(site => site.id === id)!;
    return { state: next.state, workers: next.workers };
  }, worlds.pending);
}

/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143
 * Gives a work up. The same order again answers the same receipt and credits
 * nothing: it names the work, which ends once. */
export async function abandonWork(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  workId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<AbandonReceipt> {
  return orderTransaction(pool, async (client) => {
    await lockWithdrawal(client, bodyId, workId);
    await loadOwnedPlanet(client, playerId, bodyId);
    const nowMs = opts.nowMs ?? gameNow();
    const { rows: [row] } = await client.query(
      'SELECT building_id,receipt FROM works WHERE id=$1 AND body_id=$2 FOR UPDATE', [workId, bodyId]);
    if (!row) throw new CommandError('not_found', notices.worksNotFound);
    if (row.receipt) return row.receipt as AbandonReceipt;
    await assertOffSiege(client, bodyId);
    await recomputePlanetRates(client, bodyId, nowMs);
    if (!row.building_id) return abandonOrder(client, bodyId, workId, nowMs);
    const work = await workOf(client, row.building_id);
    if (!work || work.doneMs >= work.totalMs) throw new CommandError('not_available', notices.worksAlreadyFinished);
    const returned = await creditBundle(client, bodyId, abandonReturns(work), nowMs);
    let clearedAt: string | null = null;
    if (work.kind === 'build') {
      clearedAt = (await bringDown(client, row.building_id, standingShare(work), nowMs, opts.timeScale ?? 1)).toISOString();
    } else {
      await client.query(
        `UPDATE buildings SET status='active', completes_at=NULL, config=config-'upgradeTo'-'worksMs'-'genericMine',
           condition_revision=condition_revision+1 WHERE id=$1`, [row.building_id]);
      await client.query(
        `DELETE FROM events WHERE processed_at IS NULL AND kind='construction_complete' AND payload->>'buildingId'=$1`,
        [row.building_id]);
    }
    const receipt: AbandonReceipt = { buildingId: row.building_id, kind: work.kind, returned, clearedAt };
    await client.query('UPDATE works SET closed_at=$2, receipt=$3, turn_at=NULL, workers=0, requested_workers=0 WHERE id=$1',
      [workId, new Date(nowMs), JSON.stringify(receipt)]);
    await recomputePlanetRates(client, bodyId, nowMs);
    return receipt;
  }, worlds.pending);
}
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { tradeSeats } from '@atg/shared';
