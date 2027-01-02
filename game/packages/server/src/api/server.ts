/** @spec docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @spec docs/BACKLOG.md#O1-115 | docs/DAT.md §14.196 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** @spec docs/BACKLOG.md#O1-113 | docs/DAT.md §14.195 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @spec docs/BACKLOG.md#O5-38 | docs/SCHEMA.md §156 | docs/DAT.md §14.173 | docs/DESIGN_GUIDE.md §3.4.1 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/MANUAL_PLAN.md §10.134 */
/** @spec docs/BACKLOG.md#O5-33 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { calendarSql, currentClock, gameNow, setDevSpeed, withGameClock, worldAtWall } from '../sim/devClock.js';
import { chartInstant } from '../sim/events.js';
import { orderTransaction } from '../services/orderTransaction.js';
import { commandAboard } from '../services/orderActions.js';
import { tradeTargets } from '@atg/shared';
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §13 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM_APP.md §5 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DAT.md §14.84, §14.90 | docs/DESIGN_SYSTEM_APP.md §14.101 | docs/MANUAL_PLAN.md §10.84 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 | docs/GAME_BOOK.md §6, §12 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { commandProblem, refusalBody } from './problem.js';
import { validation } from '../messages/catalogue.js';
import { notices } from '../messages/catalogue.js';
import { registerBourseRoutes } from './bourse.js';
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @spec docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import {localRegistry,registerLocalRegistry} from './registry.js'
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import { readProbeJournal } from '../services/probeJournal.js';
import {startWinch,stopWinch} from '../services/nox.js'
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import {starfallReports} from '../services/stellarReports.js'
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import {registerFlightProgrammes} from './programmes.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { cradleOrder } from '../services/probeCradle.js';
import { RADAR_KINDS } from '@atg/shared';
import { radarInstruments, setRadar } from '../services/radarSettings.js';
import { chartContacts } from '../services/combatIntel.js';
import { setTransponder, transponderBeacons } from '../services/transponder.js';
import { deliverHabitat,launchHabitat } from '../services/orbitalWorlds.js';
import { moveHabitat } from '../services/orbitalDrive.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–4 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { commissionWorld } from '../services/civilEngineering.js';
import { deliverResearch } from '../services/planets.js';
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {visibleNews} from '../services/broadcast.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.1 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.11 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { orderSiteRepair } from '../services/structureRepair.js';
import { transferStores } from '../services/lifeSupport.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–5 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
import { readBoard, registerCombatRoutes } from './combat.js';
import { registerDiplomacy } from './diplomacy.js';
import { fuelLimitInput, fuelSignature, registerExchangeRoutes } from './exchange.js';
import { isExchangeResource, validExchangeQuantity } from '@atg/shared';
import { orderAtStop } from '../services/lineOrders.js';
import { postLineToll } from '../services/lineTolls.js';
/** @spec All declarations and algorithms in this file implement: docs/DAT.md §2/§4/§5; docs/BACKLOG.md §P1–§P4. */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §11.4 | docs/DAT.md §14.97 */
import { RARITY_BASELINE_BONUS, RARITY_TIER_INDEX, ROLE_STAT, STAT_ROLL_RANGE } from '@atg/shared';
import {
  AGE_KEYS, drawLook, FACES_PER_LOOK, GENDERS, otherPeoples, PEOPLES, residentsOf, STABLE_PYRAMID } from '@atg/shared';
import { setAutoTrade } from '../services/hoverTrade.js';
import {
  buildStargate,
  cancelStargateProposal,
  listStargateProposals,
  proposeStargate,
  respondStargateProposal,
  setStargateToll,
  traverseStargate,
  visibleStargates,
} from '../services/stargates.js';
import {
  cancelClaim,
  collectJunk,
  dumpCargo,
  startClaim,
  visibleDerelicts,
  visibleJunkFields,
} from '../services/junk.js';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { makeGateway, type RecordService } from './gateway.js';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import { orderUnitAboard } from '../services/crusaderWorkshops.js';
import type pg from 'pg';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ALL_RESOURCE_IDS, STAR_FUELS, type ResourceId } from '@atg/shared';
import { orderBurn } from '../services/burns.js';
import { ARCHETYPES, ALL_BUILDING_KEYS, ALL_TECH_KEYS, FOODS, MAX_AUTO_TRADE_RULES, SUPPLY_KEYS } from '@atg/shared';
import type { Archetype, BuildingKey, SupplyKey, TechNodeKey } from '@atg/shared';
import type { Config } from '../config.js';
import { extinguishPlanet } from '../sim/extinction.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import {
  registerPlayer,
  RegistrationError,
} from '../services/players.js';
import {
  createSession,
  destroySession,
  resolveSession,
  type SessionPlayer,
} from '../services/sessions.js';
import { bulletinFor, presentSkies } from '../services/weather.js';
import { verifyPassword } from '../services/passwords.js';
import {
  BASE_SKY_PC,
  bodyIntel,
  PROBE_SCAN_PC,
  SHIP_SCAN_PC,
  TELESCOPE_SCOPE_PC_PER_LEVEL,
  visibleBodies,
  sightCircles,
} from '../services/world.js';
import {
  setStarStockForTest,
  startHarvest,
  stopHarvest,
} from '../services/harvest.js';
import { disassembleGear, fabricateGear, fabricateGearAboard, installGear, listPlanetGear, loadItemCargo, uninstallGear, unloadItemCargo } from '../services/gear.js';
import { orderTrades, orderChassis, orderRecycle } from '../services/mixedColony.js';
import { setConversion } from '../services/conversions.js';
import {
  assignCrew,
  buildShip,
  buildShipAboard,
  fleet,
  landShip,
  buildProbe,
  buildProbeAboard,
  scoopProbeFuel,
  anchorTransferFuel,
  cancelAnchorTransfer,
  dockAtCrusader,
  hoverAtCrusader,
  undockFromCrusader,
  morphShield,
  setProbeFuelOrder,
  sendProbe,
  listNpcs,
  moveShip,
  pendingShipBuilds,
  provisionShip,
  refuelShip,
  relocateShipForTest,
  retrieveShip,
  setFleePolicy,
  setShipFuelForTest,
  setShipHullForTest,
  setShipSurvivalForTest,
  transferCargo,
  transferFuel,
  undockShip,
  warehouseShip,
} from '../services/ships.js';
import { readCompany } from '../services/orbitCompany.js';
import {
  colonizeShip,
  transferSettlers,
} from '../services/colonization.js';
import { latestCensus } from '../services/census.js';
import { openPod, podDay, podEligibility, podPricing } from '../services/pods.js';
import {
  ammLiquidity,
  executeAmmRoute,
  executeAmmTrade,
  executeInnateTrade,
  executeTrade,
  seedAmmPool,
  listInnateOffers,
  listMarkets,
  setInnateOffers,
  setMarketSlot,
} from '../services/market.js';
import {
  browseWarehouse,
  cancelManualOffer,
  createManualOffer,
  listMyOffers,
  listPlanetOffers,
  respondManualOffer,
} from '../services/manual.js';
import {
  installGovernor,
  previewGovernance,
} from '../services/governance.js';
import { assignBuildingPost } from '../services/buildingPosts.js';
import {
  listComms,
  listMessages,
  pingBack,
  postMessage,
  sendPing,
} from '../services/comms.js';
import {
  CommandError,
  abandonWork, commandWork,
  demolishBuilding,
  levelUpBuilding,
  restructureMine,
  placeBuilding,
  planetDetail,
  retoolBuilding,
  setFarmLine,
  setBuildingSettings,
  unlockNode,useBuildingPlan,
} from '../services/planets.js';

export interface ServerDeps {
  record?: RecordService;
  pool: pg.Pool;
  config: Config;
}

const SESSION_COOKIE = 'atg_session';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(200),
  displayName: z.string().min(2).max(40),
  politics: z.enum(ARCHETYPES as [Archetype, ...Archetype[]]),
});
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});
const unlockSchema = z.object({
  node: z.enum(ALL_TECH_KEYS as [TechNodeKey, ...TechNodeKey[]]),
  usePlan:z.literal(true).optional(),
  schemaLevel:z.union([z.literal(1),z.literal(2),z.literal(3)]).optional(),
}).strict();
const projectAmount = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const cargoLines = z.object({
  steel: projectAmount, cells: projectAmount, crystal: projectAmount, cores: projectAmount,
}).strict();
const fundSchema = z.object({
  node: z.enum(['terraformer','artificial_planet_yard']),
  revision: projectAmount, total: cargoLines, delivery: cargoLines,
}).strict();
const climateSchema = z.object({
  buildingId: z.string().uuid(), grade: z.enum(['A','B','C','D','E','F']),
}).strict();
const workers = z.number().int().nonnegative();
const buildSchema = z.object({
  workers: workers.optional(),
  building: z.enum(ALL_BUILDING_KEYS as [BuildingKey, ...BuildingKey[]]),
  tileIndex: z.number().int().nullable(),
  recipe: z.string().max(64).nullable().optional(),
}).strict();
const chartFix=z.object({x:z.number().finite(),y:z.number().finite()}).strict();
/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 */
const departure = { from: chartFix.optional(), legId: z.string().uuid().optional(),
  keepBehind: z.array(z.string().uuid().transform(value=>value.toLowerCase())).max(500).optional() };
const moveSchema = z.union([
  z.object({ bodyId: z.string().uuid().transform(value=>value.toLowerCase()), ...departure,to:chartFix.optional() }).strict(),
  chartFix.extend(departure),
]).refine(dest => !(dest.legId && dest.from));
const probeSchema = z.object({ x: z.number(), y: z.number() });
const pingSchema = z.object({ bodyId: z.string().uuid() });
const messageSchema = z.object({ body: z.string().min(1).max(2000) });
const settingsSchema = z.object({
  workforce: z.number().int().min(0).optional(),
  runPct: z.number().int().min(0).max(100).optional(),
  landing: z.enum(['self', 'friends', 'neighbours', 'everyone']).optional(),
  // Bornes métier re-vérifiées dans le service (source : @atg/shared).
  dwellHours: z.number().int().optional(),
  reservedForSelf: z.number().int().optional(),
  visibility: z.enum(['public', 'private']).optional(),
});
const manualOfferSchema = z.object({
  getResource: z.string().min(1),
  getTons: z.number().positive(),
  giveResource: z.string().min(1),
  giveTons: z.number().positive(),
});
const manualRespondSchema = z.object({
  action: z.enum(['accept', 'decline']),
});
const governorSchema = z.object({ npcId: z.string().uuid() });
const farmLineIndex = z.number().int().min(0).max(FOODS.length - 1);
const retoolSchema = z.object({
  recipe: z.string().min(1).max(64), line: farmLineIndex.optional(), workers: workers.optional(),
});
const farmLineSchema = z.object({ line: farmLineIndex, on: z.boolean() });
// @spec docs/BACKLOG.md#O5-45 | docs/DAT.md §14.192
const burnSchema = z.object({
  buildingId: z.string().uuid(), resource: z.enum(ALL_RESOURCE_IDS as [ResourceId, ...ResourceId[]]), fuel: z.enum(STAR_FUELS),
  tonnes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER / 1e7),
}).strict();
// W3 : ancrage & transfert d'une sonde L3.
const anchorTransferSchema = z.object({
  toShipId: z.string().uuid(),
  units: z.number().positive(),
});
const governorPreviewSchema = z.object({
  npcIds: z.array(z.string().uuid()).min(1).max(3),
});
const cargoSchema = z.object({
  carrierId:z.string().uuid().transform(id=>id.toLowerCase()).optional(),
  resource: z.string().min(1),
  tons: z.number().positive(),
  direction: z.enum(['load', 'unload']),
});
const marketSlotSchema = z.object({
  slotIndex: z.number().int().min(0).max(2),
  give: z.string().min(1),
  get: z.string().min(1),
  rate: z.number().positive(),
  dailyLimitT: z.number().min(0).default(0),
  absoluteLimitT: z.number().min(0).default(0),
  whitelist: z.array(z.string().uuid()).max(64).default([]),
});
const tradeSchema = z.object({
  slotIndex: z.number().int().min(0).max(2),
  shipId: z.string().uuid(),
  giveT: z.number().positive(),
});
const ammSeedSchema = z.object({
  slotIndex: z.number().int().min(0).max(2),
  x: z.string().min(1),
  y: z.string().min(1),
  depositX: z.number().positive(),
  depositY: z.number().positive(),
  dailyLimitT: z.number().min(0).default(0),
  absoluteLimitT: z.number().min(0).default(0),
  whitelist: z.array(z.string().uuid()).max(64).default([]),
});
const ammLiquiditySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add'),
    slotIndex: z.number().int().min(0).max(2),
    tonsX: z.number().positive(),
  }),
  z.object({
    action: z.literal('remove'),
    slotIndex: z.number().int().min(0).max(2),
    pct: z.number().positive().max(100),
  }),
]);
const ammTradeSchema = z.object({
  slotIndex: z.number().int().min(0).max(2),
  shipId: z.string().uuid(),
  give: z.string().min(1),
  giveT: z.number().positive(),
});
const ammRouteSchema = z.object({
  shipId: z.string().uuid(),
  give: z.string().min(1),
  get: z.string().min(1),
  giveT: z.number().positive(),
});
const innateOffersSchema = z.object({
  offers: z
    .array(
      z.object({
        sell: z.string().min(1),
        want: z.string().min(1),
        price: z.number().positive(),
        keepFloorT: z.number().min(0),
      }),
    )
    .max(8),
});
const supplyLineSchema=z.object({
  shipId:z.string().uuid(),resource:z.string().min(1),tons:z.number().finite().positive(),
}).strict();
const innateTradeSchema = z.object({
  stores:z.boolean().optional(),
  expected:z.object({sell:z.string().min(1),want:z.string().min(1),maxT:z.number().finite().positive()}).strict().optional(),
  offerIndex: z.number().int().min(0).max(7),
  shipId: z.string().uuid(),
  buyT: z.number().positive(),
});
const buildShipSchema = z.object({
  yardId:z.string().uuid().optional(),
  category: z.enum(['combat', 'cargo', 'civil']),
  size: z.enum(['s', 'm', 'l']),
  name: z.string().min(2).max(40),
  // W2 : moteur figé au build (défaut serveur = étoile natale).
  engine: z.enum(['cold', 'hot', 'gas']).optional(),
});
const ageCounts = z.object({
  children: z.number().int().min(0), actives: z.number().int().min(0), seniors: z.number().int().min(0),
}).partial().strict();
const settlersSchema = z
  .object({
    children: z.number().int().min(0),
    actives: z.number().int().min(0),
    seniors: z.number().int().min(0),
    direction: z.enum(['embark', 'disembark']),
    abandon:z.string().uuid().optional(),
    // Forged and Vess among them. Without it each people leaves in its share.
    peoples: z.object({ forged: ageCounts, vess: ageCounts }).partial().strict().optional(),
  })
  .refine((value) => value.children + value.actives + value.seniors > 0);
const crewSchema = z.object({ npcId: z.string().uuid(), escortId: z.string().uuid().optional() });
const refuelSchema = z.object({ units: z.number().positive().optional() });
const podOpenSchema = z.object({
  planetId: z.string().uuid(),
  resource: z.string().min(1),
  /** The price the captain read. Without it the price of the moment applies. */
  expected: z.object({ maxT: z.number().finite().positive() }).strict().optional(),
});
const transferFuelSchema = z.object({
  toShipId: z.string().uuid(),
  units: z.number().positive(),
});

const COMMAND_HTTP: Record<CommandError['code'], number> = {
  not_found: 404,
  forbidden: 403,
  not_available: 409,
  not_unlocked: 409,
  already_unlocked: 409,
  prereq_missing: 409,
  mask_denied: 403,
  tile_invalid: 400,
  tile_taken: 409,
  max_instances: 409,
  insufficient_resources: 409,
  unbuildable: 409,
  recipe_invalid: 400,
  deposit_taken: 409,
  workforce_invalid: 400,
  max_level: 409,
};

/**
 * Construit l'instance Fastify (injectable pour les tests). Toute règle
 * d'autorisation du jeu est appliquée ici ou dans les services (CLAUDE.md
 * §10) — l'interface n'est jamais une barrière suffisante.
 */
export async function buildServer(deps: ServerDeps): Promise<FastifyInstance> {
  const app = makeGateway(deps.record);
  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof CommandError) {
      return reply.status(COMMAND_HTTP[error.code]).send(commandProblem(reply, error));
    }
    const status = (error as { statusCode?: number } | null)?.statusCode;
    if (status === 401) return reply.status(401).send(refusalBody(reply, 'unauthorized', validation.identity));
    if (status === 403) return reply.status(403).send({ error: 'forbidden' });
    if (status === 400 || status === 413 || status === 415) {
      return reply.status(status).send({ error: 'invalid_input' });
    }
    return reply.status(500).send({ error: 'internal_error' });
  });

  await app.register(cors, {
    origin: deps.config.CLIENT_ORIGIN,
    credentials: true,
    exposedHeaders: ['x-request-id'],
  });
  await app.register(cookie, { secret: deps.config.SESSION_SECRET });

  app.get('/health', async () => ({ status: 'ok' }));

  app.get('/ready', async (_req, reply) => {
    try {
      await deps.pool.query('SELECT 1');
      return { status: 'ready', db: 'ok' };
    } catch {
      return reply.status(503).send({ status: 'not-ready', db: 'down' });
    }
  });

  const sessionToken = (req: FastifyRequest): string | undefined =>
    req.cookies[SESSION_COOKIE];

  const requirePlayer = async (req: FastifyRequest): Promise<SessionPlayer> => {
    const player = await resolveSession(deps.pool, sessionToken(req));
    if (!player) {
      throw Object.assign(new Error('Log in to continue.'), { statusCode: 401 });
    }
    return player;
  };

  const setSessionCookie = (
    reply: { setCookie: (name: string, value: string, opts: object) => unknown },
    token: string,
    expiresAt: Date,
  ) =>
    reply.setCookie(SESSION_COOKIE, token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      expires: expiresAt,
    });

  app.post('/dev-clock', async (req, reply) => {
    if (!deps.config.ATG_DEV_CLOCK) return reply.status(403).send({ error: 'forbidden' });
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const order = z.object({
      speed: z.number().int().safe().nonnegative(),
      revision: z.number().int().safe().positive(),
    }).strict().safeParse(req.body);
    if (!order.success) return reply.status(400).send({ error: 'invalid_input' });
    return withGameClock(deps.pool, deps.config, async () => {
      const result = await setDevSpeed(order.data.speed, order.data.revision);
      if (result === 'invalid') return reply.status(400).send({ error: 'invalid_input' });
      if (result === 'stale') return reply.status(409).send({ error: 'stale_clock', devClock: currentClock() });
      return result;
    });
  });

  // One instant for all services called by a route, including the other
  // route modules below. Health checks and the session cookie stay real.
  if (deps.config.ATG_DEV_CLOCK) {
    app.addHook('onRoute', route => {
      const handle = route.handler;
      route.handler = function (request, reply) {
        return withGameClock(deps.pool, deps.config, async () => handle.call(this, request, reply));
      };
    });
  }

  app.post('/auth/register', async (req, reply) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    try {
      const result = await registerPlayer(deps.pool, {
        ...parsed.data,
        universeSeed: deps.config.UNIVERSE_SEED,
        luckPepper: deps.config.LUCK_PEPPER,
      });
      const session = await createSession(deps.pool, result.playerId);
      setSessionCookie(reply, session.token, session.expiresAt);
      return reply.status(201).send({
        playerId: result.playerId,
        starterPlanetId: result.spawn.starterPlanetId,
      });
    } catch (err) {
      if (err instanceof RegistrationError) {
        return reply
          .status(err.code === 'email_taken' ? 409 : err.code === 'universe_saturated' ? 503 : 400)
          .send(refusalBody(reply, err.code, err.refusal));
      }
      throw err;
    }
  });

  app.post('/auth/login', async (req, reply) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    const { rows } = await deps.pool.query(
      'SELECT id, password_hash FROM players WHERE email = $1',
      [parsed.data.email.toLowerCase()],
    );
    // Réponse identique e-mail inconnu / mauvais mot de passe (pas d'oracle).
    if (
      !rows[0] ||
      !(await verifyPassword(parsed.data.password, rows[0].password_hash))
    ) {
      return reply.status(401).send({ error: 'bad_credentials' });
    }
    const session = await createSession(deps.pool, rows[0].id);
    setSessionCookie(reply, session.token, session.expiresAt);
    return { playerId: rows[0].id };
  });

  app.post('/auth/logout', async (req, reply) => {
    await destroySession(deps.pool, sessionToken(req));
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/me', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    // Keep the crossing in Reports. Only its random incident key lights
    // the bridge for one real minute, at any game speed.
    const now = gameNow();
    const lit = worldAtWall((currentClock()?.wallMs ?? now) - 60_000);
    const { rows: [bell] } = await deps.pool.query(
      `SELECT incident_id FROM combat_reports WHERE player_id=$1 AND radar IS NOT NULL
       AND event_at BETWEEN $2 AND $3 ORDER BY event_at DESC,id DESC LIMIT 1`,
      [player.id, new Date(lit), new Date(now)],
    );
    const { rows } = await deps.pool.query(
      `SELECT id, name, awaiting_founders AS "awaitingFounders", climate='poison' AS orbital,
              uncrewed_industries AS "uncrewedIndustries",
              EXISTS (SELECT FROM sleeping_worlds w WHERE w.body_id = bodies.id) AS sealed
         FROM bodies WHERE owner_id = $1 ORDER BY awaiting_founders, (starter_primary AND starter_owner_id=$1) DESC NULLS LAST, created_at,id`,
      [player.id],
    );
    return {
      player: {
        id: player.id,
        displayName: player.displayName,
        politics: player.politics,
      },
      // Only a sealed world carries the mark: its services refuse every order.
      planets: rows.map(({ sealed, ...planet }) => ({ ...planet, ...(sealed && { sealed }) })),
      ...(bell && { radarBell: bell.incident_id }),
      localRegistry:localRegistry(deps.config),
      ...(deps.config.ATG_DEV_CLOCK ? { devClock: currentClock() } : {}),
      timeScale: deps.config.TIME_SCALE,
    };
  });

  app.get('/news', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    // Another tab may have replaced the session cookie mid-programme.
    const expected = req.headers['x-atg-viewer'];
    if (expected !== undefined && expected !== player.id) {
      return reply.code(403).send({ error: 'session_changed' });
    }
    return visibleNews(deps.pool, player.id, deps.config.TIME_SCALE);
  });

  /** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/DAT.md §14.104 */
  app.get('/galaxy/sight', async (req,reply) => {
    reply.header('Cache-Control','private, no-store');
    const player = await requirePlayer(req);
    return { circles: await sightCircles(deps.pool, player.id) };
  });

  app.get('/galaxy/sky', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const parsed = z.object({ bodyId: z.string().uuid().optional() }).strict().safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    return presentSkies(deps.pool, player.id, deps.config, parsed.data.bodyId);
  });

  app.get('/planets/:id/weather', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const parsed = z.object({ id: z.string().uuid() }).safeParse(req.params);
    const bulletin = parsed.success ? await bulletinFor(deps.pool, player.id, parsed.data.id, deps.config) : null;
    return bulletin ?? reply.code(404).send({ error: 'not_found' });
  });

  app.get('/probes/:id/journal', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const parsed = z.object({ id: z.string().uuid() }).safeParse(req.params);
    const journal = parsed.success ? await readProbeJournal(deps.pool, player.id, parsed.data.id) : null;
    return journal ?? reply.code(404).send({ error: 'not_found' });
  });

  const instrument = z.object({ kind: z.enum(RADAR_KINDS), id: z.string().uuid() }).strict();
  const radarOrder = z.union([
    instrument.extend({ on: z.boolean() }),
    z.object({ all: z.enum(RADAR_KINDS), on: z.boolean() }).strict(),
  ]);
  app.get('/galaxy/radar', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const parsed = z.union([instrument, z.object({}).strict()]).safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_input' });
    const key = 'id' in parsed.data ? parsed.data : undefined;
    const rows = await radarInstruments(deps.pool, player.id, key);
    return key && !rows.length ? reply.code(404).send({ error: 'not_found' }) : rows;
  });
  app.post('/galaxy/radar', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const parsed = radarOrder.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_body' });
    return wrap(reply, async () => (await setRadar(deps.pool, player.id, parsed.data))
      ?? reply.code(404).send({ error: 'not_found' }));
  });

  app.get('/galaxy', async (req,reply) => {
    reply.header('Cache-Control','private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const survey = await readBoard(deps.pool, async c => {
      const now = gameNow();
      const bodies = await visibleBodies(c, player.id, { atMs: now });
      return {
        bodies,
        contacts: await chartContacts(c, player.id, now),
        // @spec docs/BACKLOG.md#O2-50 | docs/DAT.md §14.135
        beacons: await transponderBeacons(c, player.id, bodies, now),
      };
    });
    return {
      ...survey,
      starfall:await starfallReports(deps.pool,player.id),
      junkFields: await visibleJunkFields(deps.pool, player.id, {
        baseSkyPc: BASE_SKY_PC,
        telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL,
        probePc: PROBE_SCAN_PC,
        shipPc: SHIP_SCAN_PC,
      }),
      derelicts: await visibleDerelicts(deps.pool, player.id, {
        baseSkyPc: BASE_SKY_PC,
        telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL,
        probePc: PROBE_SCAN_PC,
        shipPc: SHIP_SCAN_PC,
      }),
      stargates: await visibleStargates(deps.pool, player.id, {
        baseSkyPc: BASE_SKY_PC,
        telescopePcPerLevel: TELESCOPE_SCOPE_PC_PER_LEVEL,
        probePc: PROBE_SCAN_PC,
        shipPc: SHIP_SCAN_PC,
      }),
    };
  });

  app.get('/planets/:id', async (req, reply) => {
    reply.header('Cache-Control', 'private, no-store');
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const { id } = req.params as { id: string };
    try {
      return await planetDetail(deps.pool, player.id, id);
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  app.post('/planets/:id/unlock', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = unlockSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    try {
      if(parsed.data.usePlan)await useBuildingPlan(deps.pool,player.id,id,parsed.data.node,undefined,parsed.data.schemaLevel)
      else await unlockNode(deps.pool, player.id, id, parsed.data.node);
      return { ok: true };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  app.post('/planets/:id/research-delivery', async (req,reply) => {
    const player = await requirePlayer(req);
    const params = z.object({id:z.string().uuid()}).safeParse(req.params);
    const input = fundSchema.safeParse(req.body);
    if(!params.success || !input.success)return reply.status(400).send({error:'invalid_input'});
    try {
      return await deliverResearch(deps.pool, player.id, params.data.id, input.data);
    } catch (err) {
      if(err instanceof CommandError)return reply.status(COMMAND_HTTP[err.code]).send(commandProblem(reply, err));
      throw err;
    }
  });

  const orbitalCommand = <T>(path:string, schema:z.ZodType<T>, operation:(pool:typeof deps.pool,player:string,world:string,data:T)=>Promise<unknown>)=>{
    app.post('/planets/:id/'+path, async(req,reply)=>{
      const player=await requirePlayer(req)
      const params=z.object({id:z.string().uuid()}).safeParse(req.params)
      const input=schema.safeParse(req.body)
      if(!params.success||!input.success)return reply.status(400).send({error:'invalid_input'})
      try { return await operation(deps.pool,player.id,params.data.id,input.data) }
      catch(err){
        if(err instanceof CommandError)return reply.status(COMMAND_HTTP[err.code]).send(commandProblem(reply, err))
        throw err
      }
    })
  }
  const point=z.object({x:z.number().finite(),y:z.number().finite()}).strict()
  orbitalCommand('orbital-delivery',fundSchema.omit({node:true}).extend({
    id:z.string().uuid().nullable(),buildingId:z.string().uuid(),
  }).strict(),deliverHabitat)
  orbitalCommand('orbital-launch',point.extend({
    id:z.string().uuid(),buildingId:z.string().uuid(),name:z.string().trim().min(1).max(32),
    residents:z.object({children:projectAmount,actives:projectAmount,seniors:projectAmount}).strict()
  }).strict(),launchHabitat)
  orbitalCommand('orbital-course',point.extend({from:point,cells:z.number().finite().positive()}).strict(),moveHabitat)

  app.post('/planets/:id/terraform', async (req,reply) => {
    const player = await requirePlayer(req);
    const params = z.object({id:z.string().uuid()}).safeParse(req.params);
    const input = climateSchema.safeParse(req.body);
    if(!params.success || !input.success)return reply.status(400).send({error:'invalid_input'});
    try {
      return await commissionWorld(deps.pool,player.id,params.data.id,input.data.buildingId,input.data.grade);
    } catch (err) {
      if(err instanceof CommandError)return reply.status(COMMAND_HTTP[err.code]).send(commandProblem(reply, err));
      throw err;
    }
  });

  app.post('/planets/:id/build', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = buildSchema.safeParse(req.body);
    if (!parsed.success || !z.string().uuid().safeParse(id).success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    try {
      const result = await placeBuilding(
        deps.pool,
        player.id,
        id,
        parsed.data.building,
        parsed.data.tileIndex,
        { timeScale: deps.config.TIME_SCALE, recipe: parsed.data.recipe ?? null, workers: parsed.data.workers },
      );
      return {
        buildingId: result.buildingId,
        completesAt: result.completesAt?.toISOString() ?? null,
      };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  app.post('/planets/:id/buildings/:buildingId/repair', async (req,reply)=>{
    const player=await requirePlayer(req);
    const params=z.object({id:z.string().uuid(),buildingId:z.string().uuid()}).safeParse(req.params);
    const quote=z.object({revision:z.number().int().nonnegative(),ore:z.number().int().positive()}).strict().safeParse(req.body);
    if(!params.success || !quote.success)return reply.status(400).send({error:'invalid_input'});
    const {id,buildingId}=params.data;
    try {
      return await orderSiteRepair(deps.pool,player.id,id,buildingId,quote.data);
    } catch (err) {
      if(err instanceof CommandError)return reply.status(COMMAND_HTTP[err.code]).send(commandProblem(reply, err));
      throw err;
    }
  });

  app.post('/planets/:id/trades', async (req,reply)=>{
    const player=await requirePlayer(req);
    const {id}=req.params as {id:string};
    const target=req.body;
    if(!z.string().uuid().safeParse(id).success || !tradeTargets(target))
      return reply.status(400).send({error:'invalid_input'});
    return wrap(reply,async()=>{
      await orderTrades(deps.pool,player.id,id,target);
      return {ok:true};
    });
  });

  app.post('/planets/:id/chassis-order', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ count: z.number().int() }).strict().safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      await orderChassis(deps.pool, player.id, id, parsed.data.count);
      return { ok: true };
    });
  });

  /** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191. The owner only: the
   * service checks the title under its lock. */
  app.post('/planets/:id/chassis-recycle', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ count: z.number().int() }).strict().safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      await orderRecycle(deps.pool, player.id, id, parsed.data.count);
      return { ok: true };
    });
  });

  app.post('/planets/:id/buildings/:buildingId/generic-mine', async (req, reply) => {
    const player = await requirePlayer(req);
    const target = z.object({ id: z.string().uuid(), buildingId: z.string().uuid() }).safeParse(req.params);
    const input = z.object({ workers: workers.optional() }).strict().optional().safeParse(req.body);
    if (!target.success || !input.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => restructureMine(deps.pool, player.id, target.data.id, target.data.buildingId, {
      timeScale: deps.config.TIME_SCALE, workers: input.data?.workers,
    }));
  });

  app.post('/planets/:id/buildings/:buildingId/levelup', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, buildingId } = req.params as { id: string; buildingId: string };
    const input = z.object({ workers: workers.optional() }).strict().optional().safeParse(req.body);
    if (!input.success || !z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(buildingId).success)
      return reply.status(400).send({ error: 'invalid_input' });
    try {
      const r = await levelUpBuilding(deps.pool, player.id, id, buildingId, {
        timeScale: deps.config.TIME_SCALE, workers: input.data?.workers,
      });
      return { newLevel: r.newLevel, completesAt: r.completesAt?.toISOString() ?? null };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  for (const action of ['suspend', 'resume', 'abandon'] as const) {
    app.post(`/ships/:id/works/:workId/${action}`, async (req, reply) => {
      const player = await requirePlayer(req);
      const target = z.object({ id: z.string().uuid(), workId: z.string().uuid() }).safeParse(req.params);
      if (!target.success || !z.object({}).strict().optional().safeParse(req.body).success)
        return reply.status(400).send({ error: 'invalid_input' });
      const { id, workId } = target.data;
      return wrap(reply, () => commandAboard(deps.pool, player.id, id, workId, action));
    });
  }

  for (const action of ['workers', 'suspend', 'resume'] as const) {
    app.post(`/planets/:id/works/:workId/${action}`, async (req, reply) => {
      const player = await requirePlayer(req);
      const target = z.object({ id: z.string().uuid(), workId: z.string().uuid() }).safeParse(req.params);
      if (!target.success) return reply.status(400).send({ error: 'invalid_input' });
      const { id, workId } = target.data;
      if (action === 'workers') {
        const input = z.object({ workers }).strict().safeParse(req.body);
        if (!input.success) return reply.status(400).send({ error: 'invalid_input' });
        return wrap(reply, () => commandWork(deps.pool, player.id, id, workId, { action, workers: input.data.workers }));
      }
      if (!z.object({}).strict().optional().safeParse(req.body).success)
        return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, () => commandWork(deps.pool, player.id, id, workId, { action }));
    });
  }

  /** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
  app.post('/planets/:id/burns', async (req, reply) => {
    const player = await requirePlayer(req);
    const target = z.object({ id: z.string().uuid() }).safeParse(req.params);
    const input = burnSchema.safeParse(req.body);
    if (!target.success || !input.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => orderBurn(deps.pool, player.id, target.data.id, input.data));
  });

  /** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
  app.post('/planets/:id/works/:workId/abandon', async (req, reply) => {
    const player = await requirePlayer(req);
    const target = z.object({ id: z.string().uuid(), workId: z.string().uuid() }).safeParse(req.params);
    if (!target.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => abandonWork(deps.pool, player.id, target.data.id, target.data.workId, {
      timeScale: deps.config.TIME_SCALE,
    }));
  });

  app.post('/planets/:id/buildings/:buildingId/post', async (req, reply) => {
    const player = await requirePlayer(req);
    const target = z.object({ id: z.string().uuid(), buildingId: z.string().uuid() }).safeParse(req.params);
    const hand = governorSchema.strict().safeParse(req.body);
    if (!target.success || !hand.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      assignBuildingPost(deps.pool, player.id, target.data.id, target.data.buildingId, hand.data.npcId));
  });

  app.post('/planets/:id/buildings/:buildingId/demolish', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, buildingId } = req.params as { id: string; buildingId: string };
    const review = z.object({ holderId: z.string().uuid().nullish() }).strict().safeParse(req.body ?? {});
    if (!review.success) return reply.status(400).send({ error: 'invalid_input' });
    try {
      const r = await demolishBuilding(deps.pool, player.id, id, buildingId, {
        holderId: review.data.holderId ?? null,
        timeScale: deps.config.TIME_SCALE,
      });
      return { refunded: r.refunded, completesAt: r.completesAt.toISOString() };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  app.get('/fleet', async (req) => {
    const player = await requirePlayer(req);
    return { ships: await fleet(deps.pool, player.id) };
  });

  // Check a public destination before locking its berth. A guessed identifier
  // outside sight receives exactly the answer of a missing identifier.
  const requireContact = async (playerId: string, dest: z.infer<typeof moveSchema>) => {
    if ('bodyId' in dest && !(await visibleBodies(deps.pool, playerId, { bodyId: dest.bodyId })).length)
      throw new CommandError('not_found', notices.destinationNotFoundSelectContact);
  };

  app.post('/ships/:id/move', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = moveSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    try {
      await requireContact(player.id, parsed.data);
      const r = await moveShip(deps.pool, player.id, id, parsed.data, {
        timeScale: deps.config.TIME_SCALE,
        keepBehind: parsed.data.keepBehind,
      });
      return {
        arrivesAt: r.arrivesAt.toISOString(),
        fuelBurned: Math.round(r.fuelBurned * 100) / 100,
        distancePc: Math.round(r.distancePc * 10) / 10,
        ...(r.turn && { turn: r.turn }),
      };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  /** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 */
  app.get('/ships/:id/company', async (req, reply) => {
    const player = await requirePlayer(req);
    const id = z.string().uuid().safeParse((req.params as { id: string }).id);
    /** @spec docs/BACKLOG.md#O6-72 | docs/DAT.md §14.88 */
    const query = z.object({
      planet: z.enum(['0', '1']).default('0'),
      to: z.string().uuid().optional(),
      keep: z.string().transform((v) => v.toLowerCase().split(','))
        .pipe(z.array(z.string().uuid()).max(500)).optional(),
    }).safeParse(req.query);
    if (!id.success || !query.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => readCompany(deps.pool, player.id, id.data, {
      planetBound: query.data.planet === '1', timeScale: deps.config.TIME_SCALE,
      to: query.data.to, keepBehind: new Set(query.data.keep),
    }));
  });

  // Refonte sondes (2026-07-20) : build et envoi DÉCOUPLÉS.
  // POST /planets/:id/probes (sans corps) = construire, la sonde survole
  // son monde ; POST /planets/:id/probes/send {x,y} = expédier la
  // PREMIÈRE sonde disponible.
  app.post('/planets/:id/probes', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const probe = z.object({ level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional() }).strict()
      .safeParse(req.body ?? {});
    if (!probe.success) return reply.status(400).send({ error: 'invalid_input' });
    try {
      return await buildProbe(deps.pool, player.id, id, probe.data);
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  // W1 : ordre de consommation multi-fuel d'une sonde.
  app.post('/ships/:id/fuel-order', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ order: z.array(z.string()).min(1).max(3) })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    try {
      await setProbeFuelOrder(deps.pool, player.id, id, parsed.data.order);
      return { ok: true };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  // Scoop stellaire d'une sonde (2026-07-20) : plein direct à l'étoile,
  // au prix de la coque — à 0 HP la sonde est détruite.
  app.post('/ships/:id/scoop', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    try {
      const acceptLoss = (req.body as { acceptLoss?: unknown } | undefined)?.acceptLoss === true;
      return await scoopProbeFuel(deps.pool, player.id, id, { acceptLoss });
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  // W6 : items — fabrication sur un monde, inventaire, installation sur
  // une coque ENTREPOSÉE.
  app.post('/planets/:id/items', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ itemKey: z.string().min(1).max(64), hostId: z.string().uuid().optional() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      fabricateGear(deps.pool, player.id, id, parsed.data.itemKey, {
        hostId: parsed.data.hostId,
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.get('/planets/:id/items', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () => listPlanetGear(deps.pool, player.id, id));
  });

  app.post('/ships/:id/install', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ itemKey: z.string().min(1).max(64) })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      installGear(deps.pool, player.id, id, parsed.data.itemKey, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  /** @spec docs/BACKLOG.md#O2-50 | docs/DAT.md §14.135 */
  app.post('/ships/:id/transponder', async (req, reply) => {
    const player = await requirePlayer(req);
    const params = z.object({ id: z.string().uuid() }).safeParse(req.params);
    const parsed = z.object({ on: z.boolean() }).strict().safeParse(req.body);
    if (!params.success || !parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () => setTransponder(deps.pool, player.id, params.data.id, parsed.data.on));
  });

  /** @spec docs/BACKLOG.md#O2-50 | docs/DAT.md §14.139 */
  app.post('/ships/:id/cradle', async (req, reply) => {
    const player = await requirePlayer(req);
    const uuid = z.string().uuid().transform(id => id.toLowerCase());
    const params = z.object({ id: uuid }).safeParse(req.params);
    const parsed = z.union([
      z.object({ action: z.enum(['load', 'unload']), probeId: uuid, carrierId: uuid.optional() }).strict(),
      z.object({ action: z.literal('launch'), probeId: uuid, destination: moveSchema }).strict(),
    ]).safeParse(req.body);
    if (!params.success || !parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, async () => {
      if (parsed.data.action === 'launch') await requireContact(player.id, parsed.data.destination);
      return cradleOrder(deps.pool, player.id, params.data.id, parsed.data, deps.config.TIME_SCALE);
    });
  });

  // W8c : docks volants du Crusader.
  app.post('/ships/:id/dock-crusader', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ crusaderId: z.string().uuid() }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      dockAtCrusader(deps.pool, player.id, id, parsed.data.crusaderId),
    );
  });
  app.post('/ships/:id/hover-crusader', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ crusaderId: z.string().uuid() }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      hoverAtCrusader(deps.pool, player.id, id, parsed.data.crusaderId),
    );
  });
  app.post('/ships/:id/undock-crusader', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const uuid = z.string().uuid().transform(value=>value.toLowerCase());
    const parsed=z.union([z.object({crusaderId:uuid,orbitBodyId:uuid}).strict(), z.object({}).strict()]).safeParse(req.body??{});
    if (!parsed.success) return reply.status(400).send({error:'invalid_body'});
    return wrap(reply, () => undockFromCrusader(deps.pool, player.id, id, parsed.data));
  });

  // W8e : fabrication À BORD du Crusader (items — usinage partiel
  // d'office, stock de bord) et construction de coques à bord.
  app.post('/ships/:id/fabricate', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ itemKey: z.string().min(1).max(64) })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      fabricateGearAboard(deps.pool, player.id, id, parsed.data.itemKey, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });
  app.post('/ships/:id/probes', async (req, reply) => {
    const player = await requirePlayer(req);
    const id = z.string().uuid().safeParse((req.params as { id: string }).id);
    const probe = z.object({ level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional() }).strict()
      .safeParse(req.body ?? {});
    if (!id.success || !probe.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => buildProbeAboard(deps.pool, player.id, id.data, probe.data));
  });
  app.post('/ships/:id/units', async (req, reply) => {
    const player = await requirePlayer(req);
    const id = z.string().uuid().safeParse((req.params as { id: string }).id);
    const unit = z.object({ unit: z.string().min(1).max(32), level: z.number().int().min(1).max(3) }).strict()
      .safeParse(req.body);
    if (!id.success || !unit.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => orderUnitAboard(deps.pool, player.id, id.data, unit.data,
      { timeScale: deps.config.TIME_SCALE }));
  });
  app.post('/ships/:id/build-ship', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        category: z.string().min(1).max(16),
        size: z.string().min(1).max(4),
        name: z.string().min(2).max(40),
        engine: z.string().min(1).max(16).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      buildShipAboard(deps.pool, player.id, id, parsed.data, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  // W6c-b1 : fret d'ITEMS — charge/décharge à quai (monde possédé ou
  // Crusader). Un item = un conteneur [TUNE-v1].
  app.post('/ships/:id/item-cargo', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        itemKey: z.string().min(1).max(64),
        direction: z.enum(['load', 'unload']),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      (parsed.data.direction === 'load' ? loadItemCargo : unloadItemCargo)(
        deps.pool,
        player.id,
        id,
        parsed.data.itemKey,
      ),
    );
  });

  // W9b : actifs de conversion — réglage/lancement (pas de 5 %).
  app.post('/ships/:id/conversion', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        itemKey: z.string().min(1).max(64),
        runPct: z.number().int().min(0).max(100),
        direction: z.enum(['forward', 'reverse']).optional(),
        // W9e : charge du jump_primer / durée de stase cryo L2 (h-jeu).
        hours: z.number().positive().max(10_000).optional(),
        // W9e kedge_winch : cible du halage.
        target: z
          .object({ x: z.number(), y: z.number() })
          .optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      setConversion(deps.pool, player.id, id, parsed.data, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  // W9a : démontage d'un accessoire / désassemblage d'un item.
  app.post('/ships/:id/uninstall', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ itemKey: z.string().min(1).max(64) }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      uninstallGear(deps.pool, player.id, id, parsed.data.itemKey, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });
  app.post('/planets/:id/items/disassemble', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ itemKey: z.string().min(1).max(64) }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
    return wrap(reply, () =>
      disassembleGear(deps.pool, player.id, id, parsed.data.itemKey),
    );
  });

  // W3 : ancrage & transfert d'une sonde L3 (règlement au bord).
  app.post('/ships/:id/anchor-transfer', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = anchorTransferSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_body' });
    }
    try {
      return await anchorTransferFuel(deps.pool, player.id, id, {
        ...parsed.data,
        timeScale: deps.config.TIME_SCALE,
      });
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  // W3 : annulation pro-rata d'un transfert ancré.
  app.post('/ships/:id/anchor-cancel', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    try {
      return await cancelAnchorTransfer(deps.pool, player.id, id, {
        timeScale: deps.config.TIME_SCALE,
      });
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  app.post('/planets/:id/probes/send', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = probeSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    try {
      const r = await sendProbe(deps.pool, player.id, id, parsed.data, {
        timeScale: deps.config.TIME_SCALE,
      });
      return { probeId: r.probeId, arrivesAt: r.arrivesAt.toISOString() };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  const wrap = async (
    reply: FastifyReply,
    fn: () => Promise<unknown>,
  ) => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  };

  registerLocalRegistry(app,deps.config,deps.pool,requirePlayer,wrap)
  registerFlightProgrammes(app, deps.pool, requirePlayer, wrap);
  registerDiplomacy(app, deps.pool, requirePlayer, wrap);
  registerCombatRoutes(app, deps.pool, requirePlayer, wrap);
  registerExchangeRoutes(app, deps.pool, requirePlayer, wrap);
  registerBourseRoutes(app, deps.pool, requirePlayer, wrap);

  app.get('/comms', async (req) => {
    const player = await requirePlayer(req);
    return listComms(deps.pool, player.id);
  });

  app.post('/ships/:id/land', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () =>
      landShip(deps.pool, player.id, id, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.post('/ships/:id/undock', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () => undockShip(deps.pool, player.id, id));
  });

  app.post('/ships/:id/warehouse', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () => warehouseShip(deps.pool, player.id, id));
  });

  app.post('/ships/:id/retrieve', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () =>
      retrieveShip(deps.pool, player.id, id, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.post('/ships/:id/cargo', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = cargoSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => transferCargo(deps.pool, player.id, id, parsed.data));
  });

  app.post('/planets/:id/buildings/:bid/market-slot', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, bid } = req.params as { id: string; bid: string };
    const parsed = marketSlotSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    const { slotIndex, ...slot } = parsed.data;
    return wrap(reply, () =>
      setMarketSlot(deps.pool, player.id, id, bid, slotIndex, {
        ...slot,
        give: slot.give as never,
        get: slot.get as never,
      }),
    );
  });

  // ——— AMM L2+ (GB §13, DG §11.2) : seed, liquidité, échange.
  app.post('/planets/:id/buildings/:bid/amm', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, bid } = req.params as { id: string; bid: string };
    const parsed = ammSeedSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    const { slotIndex, ...seed } = parsed.data;
    return wrap(reply, () =>
      seedAmmPool(deps.pool, player.id, id, bid, slotIndex, seed),
    );
  });

  app.post('/planets/:id/buildings/:bid/amm-liquidity', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, bid } = req.params as { id: string; bid: string };
    const parsed = ammLiquiditySchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    const { slotIndex, ...rest } = parsed.data;
    return wrap(reply, () =>
      ammLiquidity(deps.pool, player.id, id, bid, slotIndex, rest),
    );
  });

  app.post('/markets/:bid/amm-trade', async (req, reply) => {
    const player = await requirePlayer(req);
    const { bid } = req.params as { bid: string };
    const parsed = ammTradeSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      executeAmmTrade(
        deps.pool,
        player.id,
        bid,
        parsed.data.slotIndex,
        parsed.data.shipId,
        parsed.data.give,
        parsed.data.giveT,
      ),
    );
  });

  app.post('/planets/:id/amm-route', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = ammRouteSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      executeAmmRoute(
        deps.pool,
        player.id,
        id,
        parsed.data.shipId,
        parsed.data.give,
        parsed.data.get,
        parsed.data.giveT,
      ),
    );
  });

  app.get('/bodies/:id/markets', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => ({
      markets: await listMarkets(deps.pool, player.id, id),
    }));
  });

  // Instrumentation de TEST (§15) — grants de ressources, propriétaire
  // seulement, et UNIQUEMENT si ATG_TEST_ENDPOINTS=1 (jamais en prod).
  if (deps.config.ATG_TEST_ENDPOINTS) {
    // These fixture writes also fire the chart triggers. Give them the same
    // transaction-local date as a live order when the dial is enabled.
    function fixtureWrite<Row extends pg.QueryResultRow>(sql: string, values: unknown[]) {
      return deps.config.ATG_DEV_CLOCK
        ? orderTransaction(deps.pool, client => client.query<Row>(sql, values))
        : deps.pool.query<Row>(sql, values);
    }
    // §15 v2 : mûrir la population d'un monde possédé (la natalité réelle
    // prendrait ~J+40 — chemin déterministe de test, jamais en prod).
    app.post('/test/grant-population', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({
          planetId: z.string().uuid(),
          total: z.number().min(0).max(100_000),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      const { planetId, total } = parsed.data;
      return wrap(reply, async () => {
        const client = await deps.pool.connect();
        try {
          await client.query('BEGIN');
          const nowMs = gameNow();
          if (deps.config.ATG_DEV_CLOCK) await chartInstant(client, nowMs);
          const { rows: owned } = await client.query(
            `SELECT owner_id FROM bodies
             WHERE id = $1 AND body_type = 'planet' FOR UPDATE`,
            [planetId],
          );
          if (!owned[0] || owned[0].owner_id !== player.id) {
            throw new CommandError('forbidden', notices.planetNotYours);
          }
          const snap = await recomputePlanetRates(client, planetId, nowMs);
          if (!snap) throw new CommandError('not_found', notices.planetNotFound);
          if (total === 0) {
            await extinguishPlanet(client, snap, nowMs);
          } else {
            const children = Math.round(total * STABLE_PYRAMID.children);
            const seniors = Math.round(total * STABLE_PYRAMID.seniors);
            // The mix of the world, class by class.
            const ages = { children, actives: total - children - seniors, seniors };
            const shares = residentsOf(ages, null);
            for (const age of AGE_KEYS) for (const people of PEOPLES) {
              shares[people][age] = snap.pyramid[age] > 0
                ? (ages[age] * snap.residents[people][age]) / snap.pyramid[age] : people === 'human' ? ages[age] : 0;
            }
            await client.query(
              `UPDATE bodies SET population = $2, pop_children = $3,
                  pop_seniors = $4, pop_as_of = ${calendarSql()}, peoples = $5, trades = '{}' WHERE id = $1`,
              [planetId, total, children, seniors, otherPeoples(shares)],
            );
            await recomputePlanetRates(client, planetId, nowMs);
          }
          await client.query('COMMIT');
          return { ok: true };
        } catch (err) {
          await client.query('ROLLBACK').catch(() => undefined);
          throw err;
        } finally {
          client.release();
        }
      });
    });

    app.post('/test/grant', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({
          planetId: z.string().uuid(),
          resource: z.string().min(1),
          // Un nombre négatif retire du stock, jamais sous zéro (O6.49).
          tons: z.number().min(-100_000).max(100_000).refine((tons) => tons !== 0),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      const { planetId, resource, tons } = parsed.data;
      const { rows } = await deps.pool.query(
        `SELECT 1 FROM bodies WHERE id = $1 AND owner_id = $2`,
        [planetId, player.id],
      );
      if (!rows[0]) return reply.status(403).send({ error: 'forbidden' });
      await deps.pool.query(
        `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
         VALUES ($1, $2, GREATEST(0, $3::numeric), ${calendarSql()})
         ON CONFLICT (body_id, resource)
         DO UPDATE SET amount_t = GREATEST(0, planet_stock.amount_t + $3::numeric), as_of = ${calendarSql()}`,
        [planetId, resource, tons],
      );
      return { ok: true };
    });

    // Vieillit le COMPTE COURANT (jamais celui d'autrui) — la règle
    // canon « < 45 jours : pas de pods » se teste sans attendre 45 jours.
    app.post('/test/age-account', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({ days: z.number().int().min(1).max(3650) })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      await fixtureWrite(
        `UPDATE players SET created_at = created_at - make_interval(days => $2)
         WHERE id = $1`,
        [player.id, parsed.data.days],
      );
      return { ok: true };
    });

    // Fixe le réservoir d'une coque au u près (propriétaire seulement) —
    // rend l'échouage E2E déterministe sans attendre des jours réels.
    app.post('/test/ship-fuel', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({
          shipId: z.string().uuid(),
          units: z.number().min(0).max(10_000),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        await setShipFuelForTest(deps.pool, player.id, parsed.data.shipId, {
          units: parsed.data.units,
        });
        return { ok: true };
      });
    });

    // W6/erratum rigs : granter un ITEM en entrepôt (l'acquisition par
    // pipeline est couverte par gear.test/gear.spec — ici on outille les
    // parcours AVAL de façon déterministe).
    app.post('/test/grant-item', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({ planetId: z.string().uuid(), itemKey: z.string().min(1) })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_body' });
      const { rows } = await deps.pool.query(
        `SELECT owner_id FROM bodies WHERE id = $1`,
        [parsed.data.planetId],
      );
      if (rows[0]?.owner_id !== player.id) {
        return reply.status(403).send({ error: 'forbidden' });
      }
      await deps.pool.query(
        `INSERT INTO planet_items (body_id, item_key) VALUES ($1, $2)`,
        [parsed.data.planetId, parsed.data.itemKey],
      );
      return { granted: parsed.data.itemKey };
    });

    app.post('/test/grant-npc', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({
          role: z.enum([
            'pilot',
            'engineer',
            'merchant',
            'diplomat',
            'soldier',
            'scientist',
          ]),
          rarity: z.enum(['common', 'uncommon', 'rare', 'epic', 'legendary']),
          people: z.enum(['human', 'forged', 'vess']).default('human'),
          /** Luck of the draw, a multiple of the baseline of the rarity.
           * Omitted: a person without a statistic, for the specs that predate O2.40. */
          luck: z.number().min(STAT_ROLL_RANGE[0]).max(STAT_ROLL_RANGE[1]).optional(),
          /** The look asked for. Omitted: drawn like any other (O1.68). */
          gender: z.enum(GENDERS).optional(),
          face: z.number().int().min(1).max(FACES_PER_LOOK).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        const { role, rarity, luck, people } = parsed.data;
        const drawn = drawLook(deps.config.UNIVERSE_SEED, `grant:${randomUUID()}`);
        const { gender = drawn.gender, face = drawn.face } = parsed.data;
        const rolls = luck === undefined ? {} : {
          [ROLE_STAT[role]]: Math.round(RARITY_BASELINE_BONUS * RARITY_TIER_INDEX[rarity] * luck * 1e6) / 1e6,
        };
        // Instrumentation §15 : un PNJ non hébergé pour le compte COURANT
        // (les rolls de pods sont seedés par playerId — non précomputables
        // dans un spec E2E). Champs identiques au vrai flux d'ouverture.
        const { rows } = await fixtureWrite<{ id: string }>(
          `INSERT INTO npcs (owner_id, people, role, rarity, stat_rolls, gender, face)
           VALUES ($1, $5, $2, $3, $4, $6, $7) RETURNING id`,
          [player.id, role, rarity, JSON.stringify(rolls), people, gender, face],
        );
        return { npcId: rows[0]!.id };
      });
    });

    app.post('/test/ship-hull', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({
          shipId: z.string().uuid(),
          hp: z.number().min(0).max(100_000),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        await setShipHullForTest(
          deps.pool,
          player.id,
          parsed.data.shipId,
          parsed.data.hp,
        );
        return { ok: true };
      });
    });

    app.post('/test/star-stock', async (req, reply) => {
      await requirePlayer(req);
      const parsed = z
        .object({
          starId: z.string().uuid(),
          stockU: z.number().min(0).max(1e9),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        await setStarStockForTest(deps.pool, parsed.data.starId, parsed.data.stockU);
        return { ok: true };
      });
    });

    app.post('/test/ship-survival', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({
          shipId: z.string().uuid(),
          stores: z.object(Object.fromEntries(
            SUPPLY_KEYS.map((key) => [key, z.number().min(0).max(10_000).optional()]),
          ) as Record<SupplyKey, z.ZodOptional<z.ZodNumber>>).strict(),
        })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        await setShipSurvivalForTest(deps.pool, player.id, parsed.data.shipId, parsed.data.stores);
        return { ok: true };
      });
    });

    // W8e : fixture déterministe — un Crusader garni près d'un monde
    // (E2E §15 ; la naissance réelle est couverte par crusader.test).
    app.post('/test/spawn-crusader', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({ planetId: z.string().uuid(), name: z.string().min(2).max(40) })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        const { rows: planet } = await deps.pool.query(
          `SELECT x, y, owner_id FROM bodies WHERE id = $1`,
          [parsed.data.planetId],
        );
        if (!planet[0] || planet[0].owner_id !== player.id) {
          throw new CommandError('forbidden', notices.chooseOwnedWorld);
        }
        const { rows } = await fixtureWrite<{ id: string }>(
          `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
              status, fuel, engine_type, crusader_stock, crusader_pop,
              crusader_infra, cargo, accessories${currentClock() ? ', created_at' : ''})
           VALUES ($1, 'combat', 'l', $2, $3, $4, 'idle',
              '{"cold": 400}', 'cold',
              '{"steel_l": 300, "ore": 120, "silicon": 120, "gold": 40, "fuel_cells": 60, "fuel_cold": 120}',
              '{"children": 100, "actives": 300, "seniors": 100}',
              '{"residential": 3, "factoriesL3": true}', '{}', '[]'${currentClock() ? ', ' + calendarSql() : ''})
           RETURNING id`,
          [player.id, parsed.data.name, planet[0].x, planet[0].y],
        );
        return { crusaderId: rows[0]!.id };
      });
    });
    app.post('/test/relocate-ship', async (req, reply) => {
      const player = await requirePlayer(req);
      const parsed = z
        .object({ shipId: z.string().uuid(), bodyId: z.string().uuid() })
        .safeParse(req.body);
      if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
      return wrap(reply, async () => {
        await relocateShipForTest(
          deps.pool,
          player.id,
          parsed.data.shipId,
          parsed.data.bodyId,
        );
        return { ok: true };
      });
    });
  }

  app.post('/ships/:id/flee-policy', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ armed: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      await setFleePolicy(deps.pool, player.id, id, parsed.data.armed);
      return { ok: true };
    });
  });

  app.post('/ships/:id/auto-trade', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        rules: z
          .array(
            z.object({
              resource: z.string().min(1).max(64),
              belowT: z.number().finite().min(0),
              fuelLimits: fuelLimitInput.optional(),
              buyT: z.number().positive(),
            }).strict(),
          )
          .max(MAX_AUTO_TRADE_RULES),
      }).strict()
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      setAutoTrade(
        deps.pool,
        player.id,
        id,
        parsed.data.rules as Parameters<typeof setAutoTrade>[3],
      ).then(() => ({ ok: true })),
    );
  });

  app.post('/ships/:id/dump', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ resource: z.string().min(1).max(64), tons: z.number().positive() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => dumpCargo(deps.pool, player.id, id, parsed.data));
  });

  app.post('/stargates', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = z
      .object({ fromBodyId: z.string().uuid(), toBodyId: z.string().uuid() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      buildStargate(deps.pool, player.id, parsed.data.fromBodyId, parsed.data.toBodyId, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.get('/stargate-proposals', async (req) => {
    const player = await requirePlayer(req);
    return listStargateProposals(deps.pool, player.id);
  });

  app.post('/stargate-proposals', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = z
      .object({ fromBodyId: z.string().uuid(), toBodyId: z.string().uuid() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      proposeStargate(deps.pool, player.id, parsed.data.fromBodyId, parsed.data.toBodyId),
    );
  });

  app.post('/stargate-proposals/:id/respond', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z.object({ accept: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      respondStargateProposal(deps.pool, player.id, id, parsed.data.accept, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.post('/stargate-proposals/:id/cancel', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () =>
      cancelStargateProposal(deps.pool, player.id, id).then(() => ({ ok: true })),
    );
  });

  const stopId = z.object({ id: z.string().uuid().transform(id => id.toLowerCase()) });
  const price = z.object({
    resource: z.string().refine(isExchangeResource), tons: z.number().refine(validExchangeQuantity),
  }).strict();
  app.post('/planets/:id/line-toll', async (req, reply) => {
    const player = await requirePlayer(req);
    const target = stopId.safeParse(req.params);
    const input = z.object({ price: price.nullable() }).strict().safeParse(req.body);
    if (!target.success || !input.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => postLineToll(deps.pool, player.id, target.data.id, input.data.price));
  });

  app.post('/ships/:id/stop', async (req, reply) => {
    const player = await requirePlayer(req);
    const target = stopId.safeParse(req.params);
    const ticket = z.string().uuid();
    const input = z.union([
      z.object({ action: z.literal('pay'), ticket, price, fuel: fuelSignature.optional() }).strict(),
      z.object({ action: z.enum(['wait', 'continue', 'return', 'release']), ticket }).strict(),
    ]).safeParse(req.body);
    if (!target.success || !input.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => orderAtStop(deps.pool, player.id, target.data.id, input.data));
  });

  app.post('/stargates/:id/toll', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        resource: z.string().min(1).max(64).nullable(),
        amount: z.number().min(0),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      setStargateToll(deps.pool, player.id, id, parsed.data).then(() => ({
        ok: true,
      })),
    );
  });

  app.post('/ships/:id/traverse', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ gateId: z.string().uuid(), fuel: fuelSignature.optional() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      traverseStargate(deps.pool, player.id, id, parsed.data.gateId, {
        fuel: parsed.data.fuel,
        tickMs: deps.config.TICK_MS,
      }),
    );
  });

  app.post('/ships/:id/claim', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ targetId: z.string().uuid() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      startClaim(deps.pool, player.id, id, parsed.data.targetId, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.post('/ships/:id/claim/cancel', async (req, reply) => {
    const player = await requirePlayer(req);
    const ship = z.object({ id: z.string().uuid() }).safeParse(req.params);
    const order = z.object({ targetId: z.string().uuid(), claimsAt: z.string().datetime() }).strict().safeParse(req.body);
    if (!ship.success || !order.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      cancelClaim(deps.pool, player.id, ship.data.id, order.data).then(() => ({ ok: true })),
    );
  });

  app.post('/ships/:id/collect-junk', async (req, reply) => {
    const player = await requirePlayer(req);
    const viewer = req.headers['x-atg-viewer'];
    if (viewer !== undefined && viewer !== player.id) return reply.code(403).send({ error: 'session_changed' });
    const ship = z.object({ id: z.string().uuid() }).safeParse(req.params);
    const order = z.union([
      z.object({}).strict(),
      z.object({
        fieldId: z.string().uuid(),
        resource: z.enum(ALL_RESOURCE_IDS as [ResourceId, ...ResourceId[]]),
        tons: z.number().finite().positive().optional(),
      }).strict(),
    ]).safeParse(req.body === undefined ? {} : req.body);
    if (!ship.success || !order.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      collectJunk(deps.pool, player.id, ship.data.id, {
        timeScale: deps.config.TIME_SCALE,
        pick: 'resource' in order.data ? order.data : undefined,
      }),
    );
  });

  // W5 : coque MORPHIQUE — l'adaptation climatique est une morphose sur
  // place, temps seul (plus un accessoire d'atelier).
  app.post('/ships/:id/shield', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ kind: z.enum(['hot', 'cold', 'radio']) })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      morphShield(deps.pool, player.id, id, parsed.data.kind, {
        timeScale: deps.config.TIME_SCALE,
      }),
    );
  });

  app.post('/ships/:id/nox',async(req,reply)=>{
    const player=await requirePlayer(req)
    const id=z.string().uuid().safeParse((req.params as {id:string}).id)
    const input=z.discriminatedUnion('action',[
     z.object({action:z.literal('lower'),world:z.string().uuid(),target:z.number().positive().finite()}).strict(),
     z.object({action:z.literal('raise'),run:z.string().uuid()}).strict()
    ]).safeParse(req.body)
    if(!id.success||!input.success)return reply.status(400).send({error:'invalid_input'})
    const cmd=input.data
    if(cmd.action==='raise')return wrap(reply,()=>stopWinch(deps.pool,player.id,id.data,cmd.run))
    return wrap(reply,()=>startWinch(deps.pool,player.id,id.data,cmd.world,cmd.target))
  })

  app.post('/ships/:id/harvest', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ starId: z.string().uuid() })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      startHarvest(deps.pool, player.id, id, parsed.data.starId),
    );
  });

  app.post('/ships/:id/harvest/stop', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () =>
      stopHarvest(deps.pool, player.id, id).then(() => ({ ok: true })),
    );
  });

  app.post('/ships/:id/stores',async(req,reply)=>{
    const player=await requirePlayer(req);
    const parsed=supplyLineSchema.safeParse(req.body);
    const id=z.string().uuid().safeParse((req.params as {id:string}).id);
    if(!parsed.success||!id.success)return reply.status(400).send({error:'invalid_input'});
    return wrap(reply,()=>transferStores(deps.pool,player.id,id.data,parsed.data));
  });

  app.post('/ships/:id/provision', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () => provisionShip(deps.pool, player.id, id));
  });

  app.post('/ships/:id/refuel', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = refuelSchema.safeParse(req.body ?? {});
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      refuelShip(deps.pool, player.id, id, { units: parsed.data.units }),
    );
  });

  app.post('/ships/:id/transfer-fuel', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = transferFuelSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => transferFuel(deps.pool, player.id, id, parsed.data));
  });

  app.get('/npcs', async (req) => {
    const player = await requirePlayer(req);
    return { npcs: await listNpcs(deps.pool, player.id) };
  });

  // Intel planétaire par paliers (GB §20) : palier 0 = 404, jamais 403
  // (pas d'oracle d'existence) ; la projection par liste blanche vit
  // côté partagé, le calcul du palier côté serveur.
  app.get('/bodies/:id/intel', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => ({
      intel: await bodyIntel(deps.pool, player.id, id, gameNow()),
    }));
  });

  // Pods de recrutement (GB §12/§13, DG §11.4) : barème du dernier
  // recensement, ouverture payée depuis un monde possédé — règles d'âge
  // et de cap côté serveur.
  app.get('/pods/prices', async (req, reply) => {
    const player = await requirePlayer(req);
    return wrap(reply, async () => {
      const nowMs = gameNow();
      return {
        ...(await podPricing(deps.pool)),
        serverNowMs: nowMs,
        day: await podDay(deps.pool, player.id, nowMs),
        eligibility: await podEligibility(deps.pool, player.id, nowMs),
      };
    });
  });

  app.post('/pods/open', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = podOpenSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      openPod(deps.pool, player.id, parsed.data, {
        universeSeed: deps.config.UNIVERSE_SEED,
      }),
    );
  });

  // Census global (GB §13, DG §11.5) : totaux GLOBAUX par ressource
  // uniquement — jamais de ventilation par planète/entrepôt/source.
  app.get('/census/latest', async (req) => {
    await requirePlayer(req);
    return {
      census: await latestCensus(deps.pool),
      perDay: deps.config.CENSUS_PER_DAY,
    };
  });

  app.post('/ships/:id/crew', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = crewSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      await assignCrew(deps.pool, player.id, id, parsed.data.npcId,
        parsed.data.escortId ? { escortId: parsed.data.escortId } : {});
      return { ok: true };
    });
  });

  app.post('/ships/:id/settlers', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = settlersSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      transferSettlers(deps.pool, player.id, id, parsed.data),
    );
  });

  app.post('/ships/:id/colonize', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => {
      const r = await colonizeShip(deps.pool, player.id, id, {
        timeScale: deps.config.TIME_SCALE,
      });
      return { completesAt: r.completesAt.toISOString(), bodyId: r.bodyId };
    });
  });

  app.post('/planets/:id/ships', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = buildShipSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      const r = await buildShip(deps.pool, player.id, id, parsed.data, {
        timeScale: deps.config.TIME_SCALE,
      });
      return { completesAt: r.completesAt.toISOString(), cost: r.cost };
    });
  });

  app.get('/planets/:id/ship-builds', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => ({
      builds: await pendingShipBuilds(deps.pool, player.id, id),
    }));
  });

  app.post('/planets/:id/innate-offers', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = innateOffersSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      setInnateOffers(
        deps.pool,
        player.id,
        id,
        parsed.data.offers as never,
      ),
    );
  });

  app.get('/bodies/:id/innate-offers', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => ({
      offers: await listInnateOffers(deps.pool, player.id, id),
    }));
  });

  app.post('/bodies/:id/innate-trade', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = innateTradeSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      executeInnateTrade(
        deps.pool,
        player.id,
        id,
        parsed.data.offerIndex,
        parsed.data.shipId,
        parsed.data.buyT,
        {stores:parsed.data.stores,expected:parsed.data.expected},
      ),
    );
  });

  // ——— Gouvernance (GB §11, DG §4.1) : installation permanente + préview.
  app.post('/planets/:id/governors', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = governorSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      installGovernor(deps.pool, player.id, id, parsed.data.npcId),
    );
  });

  app.post('/planets/:id/governors/preview', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = governorPreviewSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      previewGovernance(deps.pool, player.id, id, parsed.data.npcIds),
    );
  });

  // ——— Canal manuel (GB §9, DG §6) : browse à quai, offres, résolution.
  app.get('/planets/:id/warehouse', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () => browseWarehouse(deps.pool, player.id, id));
  });

  app.post('/planets/:id/manual-offers', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = manualOfferSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      createManualOffer(deps.pool, player.id, id, parsed.data),
    );
  });

  app.get('/planets/:id/manual-offers', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => ({
      offers: await listPlanetOffers(deps.pool, player.id, id),
    }));
  });

  app.get('/manual-offers', async (req, reply) => {
    const player = await requirePlayer(req);
    return wrap(reply, async () => ({
      offers: await listMyOffers(deps.pool, player.id),
    }));
  });

  app.post('/manual-offers/:id/respond', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = manualRespondSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      respondManualOffer(deps.pool, player.id, id, parsed.data.action),
    );
  });

  app.post('/manual-offers/:id/cancel', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => {
      await cancelManualOffer(deps.pool, player.id, id);
      return { ok: true };
    });
  });

  app.post('/markets/:bid/trade', async (req, reply) => {
    const player = await requirePlayer(req);
    const { bid } = req.params as { bid: string };
    const parsed = tradeSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      executeTrade(
        deps.pool,
        player.id,
        bid,
        parsed.data.slotIndex,
        parsed.data.shipId,
        parsed.data.giveT,
      ),
    );
  });

  app.post('/pings', async (req, reply) => {
    const player = await requirePlayer(req);
    const parsed = pingSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () => sendPing(deps.pool, player.id, parsed.data.bodyId));
  });

  app.post('/pings/:id/pingback', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, () => pingBack(deps.pool, player.id, id));
  });

  app.get('/channels/:id/messages', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    return wrap(reply, async () => ({
      messages: await listMessages(deps.pool, player.id, id),
    }));
  });

  app.post('/channels/:id/messages', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id } = req.params as { id: string };
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      await postMessage(deps.pool, player.id, id, parsed.data.body);
      return { ok: true };
    });
  });

  app.post('/planets/:id/buildings/:bid/retool', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, bid } = req.params as { id: string; bid: string };
    const parsed = retoolSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, () =>
      retoolBuilding(deps.pool, player.id, id, bid, parsed.data.recipe, {
        timeScale: deps.config.TIME_SCALE, line: parsed.data.line, workers: parsed.data.workers,
      }),
    );
  });

  // @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §5.1 | docs/DAT.md §14.98
  app.post('/planets/:id/buildings/:bid/lines', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, bid } = req.params as { id: string; bid: string };
    const parsed = farmLineSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ error: 'invalid_input' });
    return wrap(reply, async () => {
      await setFarmLine(deps.pool, player.id, id, bid, parsed.data);
      return { ok: true };
    });
  });

  app.patch('/planets/:id/buildings/:buildingId', async (req, reply) => {
    const player = await requirePlayer(req);
    const { id, buildingId } = req.params as { id: string; buildingId: string };
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'invalid_input' });
    }
    try {
      await setBuildingSettings(deps.pool, player.id, id, buildingId, parsed.data);
      return { ok: true };
    } catch (err) {
      if (err instanceof CommandError) {
        return reply
          .status(COMMAND_HTTP[err.code])
          .send(commandProblem(reply, err));
      }
      throw err;
    }
  });

  return app;
}
