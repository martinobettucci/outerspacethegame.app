/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O1-102 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.92 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { gameNow } from '../sim/devClock.js';
import { type PortOrder, occupiesDock } from '@atg/shared';
import { visitorRule } from './diplomacyAccess.js';
import { collectVisit } from './portSale.js';
import { costsAtPort } from './portPrices.js';
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { followWorks } from './works.js';
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DAT.md §14.139 */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O1-79 | docs/AUDIO_PLAN.md §12.1/12.8 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 | docs/MANUAL_PLAN.md §10.84 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O1-64 | docs/GAME_BOOK.md §4 | docs/FLIGHT.md §8/21 | docs/DESIGN_SYSTEM_APP.md §14.5 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/FLIGHT.md §5 | docs/SCHEMA.md §108 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
/** @spec docs/BACKLOG.md#O2-35 | docs/FLIGHT.md §27 | docs/FLEET_INSTRUCTIONS.md §11 | docs/DAT.md §14.49 | docs/DESIGN_SYSTEM_APP.md §14.70 | docs/MANUAL_PLAN.md §10.49 */
/** @spec docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { loadFoundingSupplies } from './foundingSupplies.js';
import { orderTransaction } from './orderTransaction.js';
import { worlds } from '../messages/catalogue.js';
import { requireYardExit } from './hullExit.js';
import { shipVoices } from './voices.js';
import {assertIndependentFlight} from './fleetRoster.js';
import { fleetWorks, settleStore, type AboardReading } from './shipWorks.js';
import { readCrusaderLedger } from './crusaderLedger.js';
import { notices } from '../messages/catalogue.js';
import { attachEscort, carriesCompany, companyHulls, musterCompany, type CompanyChoice } from './orbitCompany.js';
import { merchantDeparted } from '../bourse/places.js';
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20/21 | docs/DESIGN_GUIDE.md §9.1 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
import { randomUUID } from 'node:crypto';
import { chartStops, lineHoverFuel, LINE_STOP_DAYS } from '@atg/shared';
import { lineEta, lineView, type LineCourse, type LineLaunch } from '../sim/lineCourse.js';
import { canKeepPace, legPoint, legProgress, planTrip, MIN_FLIGHT_PC, planBurn, type FlightPayment, type FlightTurn, type LegBend, type ScoopArc, type TripPace } from '@atg/shared';
import { checkCourse, settleFlownLeg } from '../sim/courseLeg.js';
import { burnRate, ownerPayment, type PaidLeg } from '../sim/paidLeg.js';
import { suspendForCourse } from './flightCustody.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–§3 | docs/MASTER_PLAN.md §W3 | docs/FLIGHT.md §2/§12–§13 | docs/DESIGN_GUIDE.md §8.1 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { requireWorldService, stoppedHere } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { holdCapacity } from './hold.js';
import { autoTradeRefusals, exchangeTransaction } from './exchangeBase.js';
import {assertMovable} from '../custody/mobileGuard.js';
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import {noxWearPerDay,type NoxWork} from '@atg/shared'
import {publicWork} from './nox.js'
import {observe} from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { stored } from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import { manualService, leaveProgramme } from './flightCustody.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
import {samePosition,type FlightDestination,type Plot} from '@atg/shared'
import {visibleBodies} from './world.js'
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { surfaceStrike } from '../sim/debrisHit.js';
import { checkDeparture } from '../sim/stoppedHazards.js';
import { onStationHp, prepareConvoy, wakeCarrier } from '../sim/convoy.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §13 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §12 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
import { requireLiveProbe,requireLiveCrew,requireFlightStores,refreshOrbit } from './lifeSupport.js';
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { evaluatedSlots,selectFuelReserve } from '../sim/shipDrain.js';
import { assertShipFree, assertOffSiege } from './combatRules.js';
import { assertShipUnlisted } from './exchange.js';
import { isPlanetAlly } from './diplomacyAccess.js';
import { requireClearLines, releaseDockRates, standingPortWorlds } from './diplomacyPorts.js';
import { planCombatPath, contactAtRest } from './combatWatch.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Ship hulls”/“Free flight”/“Hovering”/“Sondes L3”/“Vehicle warehouse”/“Survival clocks”; docs/MASTER_PLAN.md §W1–§W6; docs/GAME_BOOK.md §6/§7/§14/§21; docs/DESIGN_GUIDE.md §3.5/§7–§9. */
/**
 * Flotte & vol libre — GB §6/§14/§21, DG §8/§9.1.
 *
 * Free flight prepays the route through the current drive, draw order
 * and port stock. Crew endurance continues to run during transit.
 */
import {
  CLAIM_RADIUS_PC,
  ALL_RESOURCE_IDS,
  BUILD_FUEL_FRACTION,
  effectiveTankU,
  flightDrive, settlerTripRisk,
  ESCORT_RANGE_PC,
  isCrusader,
  paxMult,
  retrieveTimeMult,
  crewMeals, crewSize, DINERS, FINE_FOOD, foodRoom, FOODS, mealDays, packMeals, ratedDays, STAPLE_FOOD, supplyResource, supplyRoom,
  watchOf, SUPPLY_KEYS, type Supplies, type SupplyKey, type Watch,
  crusaderDocks, CRUSADER, type MachiningOrder,
  ENGINE_TYPES,
  FUEL_ORDER_DEFAULT,
  GRAVITY_SLING,
  scoopAlong, junkWearMost, shownRate,
  recipeEngine,
  totalFuelUnits,
  buildableSizes,
  containersUsed,
  containersUsedTotal,
  fittedContainers,
  FOOD_RESOURCES,
  FUEL_TRANSFER_RADIUS_PC,
  type HullCategory,
  HULLS,
  type HullSize,
  MAX_ANCHORED_PROBES,
  MAX_ANCHORED_PROBES_ADVANCED,
  PROBE,
  probeBuildCost,
  type ResourceId,
  SHIELD_KINDS,
  SHIELD_MORPH_HOURS,
  type ShieldKind,
  SHIP_BUILD_HOURS,
  SHIP_RETRIEVE_HOURS,
  shipBuildCost,
  UNIVERSE_SIZE_PC,
  type Gender,
} from '@atg/shared';
import { apportionPeoples, peopleCounts, residentsOf, type OtherPeoples, type People, type Residents } from '@atg/shared';
import type { ResourceLedger } from '@atg/shared';
import type pg from 'pg';
import { chartInstant, enqueue, lockTimeline } from '../sim/events.js';
import { carrierProbeQuotas, natalEngine, probeQuota } from './flightIndustry.js';
import { atRest, commandWorkshops, lockFlyingBerth, workshopsOf } from './crusaderWorkshops.js';
import { lockGround, lockWithCarriers } from './hullLocks.js';
import { config } from '../config.js';
import { evalLazy, crossingTime, gameDaysToRealMs } from '../sim/lazy.js';
import { loadProductionSnapshot, recomputePlanetRates } from '../sim/rebase.js';
import { evalShipFuel, settleWinch, evalShipHull, evalShipSurvival, forgedAsleep, mouthsAboard, readCrew, survivalReading, type ShipStores, rebaseShipDrain, rebaseShipSurvival, type ShipRow } from '../sim/shipDrain.js';
import { releaseHarvest } from './harvest.js';
import { holdsRig, releaseClaim } from '../sim/claimLinks.js';
import { armAutoTradeOnHover } from './hoverTrade.js';
import { type CrusaderWorkshops, type HullTicket, type ProbeLevel, type ProbeQuota } from '@atg/shared';
import { carrierWorkOrders,listWorkOrders,createWorkOrder, pickL3Factory } from './workOrders.js';
import { batchProcessRunning } from './conversions.js';
import { CommandError, worldLevelCap } from './planets.js';

import { readAboard } from './crusaderShift.js';

/** Whole residents of a mobile world by people. */
function mobileCensus(pop: Record<string, unknown>): Record<People, number> {
  const ages = { children: Number(pop.children ?? 0), actives: Number(pop.actives ?? 0), seniors: Number(pop.seniors ?? 0) };
  const whole = { children: Math.round(ages.children), actives: Math.round(ages.actives), seniors: Math.round(ages.seniors) };
  return peopleCounts(apportionPeoples(residentsOf(ages, pop.peoples as OtherPeoples), whole));
}

export interface ShipView {
  meetingAway?: boolean;
  /** Who answers for this hull. Null without an awake character aboard. */
  voice: import('@atg/shared').Voice | null;
  issuedName?: import('@atg/shared').IssuedName;
  berthName?: string;
  /** Freight and people of this hull move from this instant: the port is short of crew. */
  quayOpensAt?: string;
  visitCheckAt?: string;
  custody?:'packing'|'sealed';
  id: string;
  hullCategory: string;
  hullSize: string | null;
  name: string;
  x: number;
  y: number;
  status: string;
  dockedBodyId: string | null;
  hoverBodyId: string | null;
  cargo: Record<string, number>;
  aboard?: AboardReading;
  containers: number;
  settlers: number;
  settlerManifest: { children: number; actives: number; seniors: number };
  /** The same passengers by people. They keep it until they land. */
  settlerPeoples: Residents;
  /** Loaded at departure for the future world, aboard with the settlers. */
  foundingSupplies: Record<string, number> | null;
  settlersPax: number;
  passengerRisk: number;
  mixedOrigin: boolean;
  establishesAt: string | null;
  /** Redéploiement warehouse→quai en cours : ISO de fin, sinon null. */
  retrievesAt: string | null;
  /** The redeployment is over but no berth is free yet. */
  waitingForBerth?: boolean;
  /** Docked on a world without an active spaceport: storage is refused. */
  withoutPort?: boolean;
  /** A docked craft: whether its world has a standing spaceport, and so
   * berths. A craft aboard is named by `followShipId`.
   * @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 */
  standingPort?: boolean;
  portCollection?: boolean;
  hasPortReceipts?: boolean;
  /** Règles d'auto-trade du survol (GB §7). */
  autoTrade: import('@atg/shared').AutoTradeRule[];
  fuelLimits: import('@atg/shared').FuelLimits;
  /** W6c-b1 : items en soute (un conteneur chacun). */
  itemCargo: string[];
  vehicleContainers: number;
  /** W8c/d : hôte suivi (amarrage ou escorte d'un Crusader). */
  formation?:{id:string;name:string;size:number};
  followShipId: string | null;
  /** W8e : fiche de bord du Crusader (null pour les autres coques). */
  crusader: {
    docks: Record<HullSize,number>;
    stock: Record<string, number>;
    orders: MachiningOrder[];
    ledger: ResourceLedger;
    items: Record<string, number>;
    pop: { children: number; actives: number; seniors: number } | null;
    shift: Record<People, number> | null;
    forgedCensus: ReturnType<typeof readAboard>['forgedCensus'];
    /** Residents of the mobile world by people. */
    peoples: Record<People, number> | null;
  } & CrusaderWorkshops | null;
  /** Harvest rig monté (GB §22, DG §8.8). */
  probeLevel: number;
  atProbePad?: boolean;
  cradledProbes?: import('@atg/shared').CarriedProbe[];
  transponderOn: boolean;
  harvestRig: boolean;
  /** Étoile en cours de récolte (id), sinon null. */
  harvestingStarId: string | null;
  noxWork?:NoxWork|null;
  noxSource?:{id:string,name:string}|null;
  /** Coque : HP évalués, max, usure/jour (GB §27 — péage, plancher 1). */
  hull: { hp: number; maxHp: number; wearPerDay: number; kineticPerDay: number; paidThrough?: number };
  shields: { hot: boolean; cold: boolean; radio: boolean };
  /** W5 : morphose d'adaptation en cours (coque immobilisée). */
  morphingShield: string | null;
  morphCompletesAt: string | null;
  /** W6 : accessoires montés (items non-fongibles) et upgrades {slot: L}. */
  accessories: string[];
  upgrades: Record<string, number>;
  /** W9b : actifs de conversion en cours {itemKey: état}. */
  conversions: Record<
    string,
    { runPct: number; direction: string; batchLeftT: number | null; startedAtMs: number }
  >;
  installingItem: string | null;
  installCompletesAt: string | null;
  junkCollector: boolean;
  claimRig: boolean;
  /** Épave en cours de réclamation (id) + échéance ISO, sinon null. */
  claimingTargetId: string | null;
  claimsAt: string | null;
  /** All active and standby fuels in draw order. */
  fuelOrder:string[];
  fuel: Record<string, number>;
  fuelType: string;
  /** W2 : moteur FIGÉ au build (null : sonde multicarburant/personnelle). */
  engineType: string | null;
  /** W3 : transfert ancré en cours (sonde donneuse) — cible attaque 0. */
  transfer: {
    targetId: string;
    fuelType: string;
    unitsPlanned: number;
    endsAt: string | null;
  } | null;
  /** W3 : id de la sonde ancrée à CETTE coque (receveur), sinon null. */
  anchoredProbeId: string | null;
  /** Drain at rest, burn of the trip in flight, filling beside a star. */
  fuelRatePerDay: number;
  fuelAsOf: string | null;
  tankU: number;
  /** Provisions de survie ÉVALUÉES (food/water T), équipage et politique. */
  /** Reserves now, the people drawing on them (null when a host serves), and
   * whether the Forged have stopped. */
  survival: ShipStores & { watch: Watch | null; standby: boolean };
  /** Everyone aboard, by people. */
  crewPeople: Watch;
  crewCount: number;
  fleeArmed: boolean;
  line?: import('@atg/shared').LineJourney;
  mission: {
    flightEndsAt?: string;
    payment?: FlightPayment;
    originX: number;
    originY: number;
    destX: number;
    destY: number;
    destBodyId: string | null;
    departedAt: string;
    arrivesAt: string;
  } | null;
}

const toMs = (d: Date | string) => new Date(d).getTime();

/** Position interpolée d'un vaisseau (pure). */
export function shipPosition(
  row: {
    x: number;
    y: number;
    status: string;
    origin_x: number | null;
    origin_y: number | null;
    dest_x: number | null;
    dest_y: number | null;
    departed_at: Date | string | null;
    arrives_at: Date | string | null;
    flight_leg: { bends?: LegBend[] } | null;
  },
  nowMs: number,
): { x: number; y: number } {
  if (
    row.status !== 'transit' ||
    row.origin_x === null ||
    row.dest_x === null ||
    !row.departed_at ||
    !row.arrives_at
  ) {
    return { x: row.x, y: row.y };
  }
  const t0 = toMs(row.departed_at);
  const t1 = toMs(row.arrives_at);
  return legPoint(
    { x: row.origin_x, y: row.origin_y ?? 0 },
    { x: row.dest_x, y: row.dest_y ?? 0 },
    legProgress(t0, t1, nowMs, row.flight_leg?.bends),
  );
}

/** Validate the carrier against the locked passenger row. A ship's stored x,y
 * are only its last berth. Use the actual carrier trajectory while attached.
 * Taking on people or moving fuel requires a stationary service platform. */
async function carrierFor(
  client: pg.PoolClient, guest: pg.QueryResultRow, nowMs: number, serving: boolean,
) {
  const { rows:[host] } = await client.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [guest.follow_ship_id]);
  if (!host || !guest.owner_id || host.owner_id!==guest.owner_id ||
      !isCrusader(host.hull_category,host.hull_size) || !host.crusader_infra || host.follow_ship_id ||
      !['docked','hovering'].includes(guest.status) || guest.docked_body_id || guest.hover_body_id) {
    throw new CommandError('not_available',notices.noMatchingMobileBerthCheck);
  }
  await requirePortMovement(client,host,nowMs);
  if (host.hover_body_id) await assertOffSiege(client,host.hover_body_id);
  if (serving && !['hovering','idle'].includes(host.status)) {
    throw new CommandError('not_available',notices.waitCarrierStopResumeService);
  }
  if (serving && (host.harvesting_star_id || host.claiming_target_id)) {
    throw new CommandError('not_available',notices.carrierBusy);
  }
  await requireClearLines(client,[guest,host]);
  return host;
}

/** Where a hull that leaves its carrier now will stop. */
async function carrierPoint(client: pg.PoolClient, guestId: string, nowMs: number) {
  const { rows: [host] } = await client.query(
    'SELECT h.* FROM ships s JOIN ships h ON h.id=s.follow_ship_id WHERE s.id=$1', [guestId]);
  return host ? shipPosition(host, nowMs) : null;
}

async function dropFromCarrier(
  client: pg.PoolClient, guest: pg.QueryResultRow, nowMs: number,
) {
  const host=await carrierFor(client,guest,nowMs,false);
  if(host.status==='transit'&&guest.settlers>0)throw new CommandError('not_available',notices.settlePassengerRouteLeavingConvoy);
  const position=shipPosition(host,nowMs);
  const hp=await onStationHp(client,guest,host,nowMs,position);
  if (hp <= 0 && guest.hull_category !== 'personal')
    throw new CommandError('not_available', notices.escortLostInDebris);
  const { rows:[released] }=await client.query(
    `UPDATE ships SET status='idle',follow_ship_id=NULL,docked_at=NULL,x=$2,y=$3,hull_hp=$4,hull_wear_hp_per_day=0,hull_kinetic_hp_per_day=0,hull_as_of=$5 WHERE id=$1 RETURNING *`,
    [guest.id,position.x,position.y,hp,new Date(nowMs)],
  );
  return released;
}

export async function fleet(
  pool: pg.Pool,
  playerId: string,
  nowMs = gameNow(),
): Promise<ShipView[]> {
  // Ordre TOTAL et sémantique : le personnel d'abord (c'est le Souverain),
  // puis cargo/civil/combat/sondes — created_at seul est instable (même
  // transaction ⇒ même timestamp, l'ordre du tas flippait après UPDATE et
  // déplaçait les marqueurs de l'éventail).
  const { rows } = await pool.query(
    `SELECT s.*,
      CASE WHEN s.line_course->'held'->>'paid'='false' THEN (
        SELECT b.line_toll FROM bodies b WHERE b.id=coalesce(s.hover_body_id,
          (SELECT host.hover_body_id FROM ships host WHERE host.id=s.follow_ship_id))
        AND b.owner_id::text=s.line_course->'held'->>'creditor'
        AND b.config->>'annihilated' IS NULL
      ) END AS stop_price,
      CASE WHEN s.accessories ?| ARRAY['probe_cradle','probe_cradle_enhanced'] THEN EXISTS (
        SELECT FROM bodies b JOIN buildings pad ON pad.body_id=b.id
        WHERE b.id=coalesce(s.docked_body_id,s.hover_body_id) AND b.owner_id=s.owner_id
          AND pad.key='probe_pad' AND pad.status='active'
      ) END AS at_probe_pad,
      (SELECT json_build_object('id',f.id,'name',f.name,'size',
        (SELECT count(*) FROM fleet_members other WHERE other.formation_id=f.id))
       FROM fleet_members fm JOIN fleet_formations f ON f.id=fm.formation_id
       WHERE fm.ship_id=s.id AND f.owner_id=s.owner_id) AS command_formation,
      (SELECT min(e.due_at)
         FROM events e JOIN bodies b ON b.id = s.docked_body_id
        WHERE s.status = 'docked' AND s.docked_at IS NOT NULL AND b.owner_id <> s.owner_id
          AND e.kind = 'dock_eviction' AND e.processed_at IS NULL
          AND lower(e.payload->>'shipId') = s.id::text
          AND lower(e.payload->>'bodyId') = b.id::text
          AND CASE WHEN jsonb_typeof(e.payload->'landedAtMs') = 'number'
                   THEN trunc((e.payload->>'landedAtMs')::numeric) = extract(epoch FROM s.docked_at)*1000
                   ELSE false END) AS visit_check_at,
      (SELECT name FROM bodies WHERE id=s.docked_body_id AND body_type='planet' AND s.status IN ('warehoused','docked')) AS berth_name,
      EXISTS(SELECT FROM port_receipts WHERE player_id=s.owner_id AND (ship_id=s.id OR payer_id=s.id)) AS has_port_receipts,
      (SELECT ${rateSql('q','spaceport')} FROM bodies q WHERE q.id=s.docked_body_id) AS quay_rate,
      (SELECT ${openBerthSql('q','s.id')} FROM bodies q WHERE q.id=s.docked_body_id) AS quay_berth,
      (s.status='docked' AND s.docked_body_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM buildings
        WHERE body_id=s.docked_body_id AND key='spaceport' AND status='active')) AS berth_without_port,
      (SELECT phase FROM custody_receipts r WHERE r.kind='ship' AND r.subject_id=s.id AND r.owner_id=s.owner_id AND r.phase IN ('packing','sealed')) AS custody,
      (SELECT name FROM bodies WHERE id=s.hover_body_id AND body_type='planet' AND climate='poison' AND (config->>'annihilated') IS DISTINCT FROM 'true') AS nox_name FROM ships s WHERE s.owner_id = $1
     ORDER BY CASE hull_category
        WHEN 'personal' THEN 0 WHEN 'cargo' THEN 1 WHEN 'civil' THEN 2
        WHEN 'combat' THEN 3 ELSE 4 END,
       created_at, id`,
    [playerId],
  );
  // Only a docked craft needs it: every other state names its place itself.
  const standing = await standingPortWorlds(pool,
    rows.filter((r) => r.status === 'docked' && r.docked_body_id).map((r) => r.docked_body_id));
  const occupancy = new Map<string, Record<HullSize,number>>();
  for (const guest of rows) {
    if (!guest.follow_ship_id || guest.status!=='docked') continue;
    const berths=occupancy.get(guest.follow_ship_id)??{s:0,m:0,l:0};
    berths[guest.hull_size as HullSize]++;
    occupancy.set(guest.follow_ship_id,berths);
  }
  // Comptes à rebours d'établissement des coques en 'colonizing'.
  const { rows: establishing } = await pool.query(
    `SELECT payload->>'shipId' AS ship_id, due_at FROM events
     WHERE kind = 'colony_established' AND processed_at IS NULL`,
  );
  const establishesBy = new Map(
    establishing.map((e) => [e.ship_id, new Date(e.due_at).toISOString()]),
  );
  // Comptes à rebours de redéploiement des coques 'warehoused' (chunk AD).
  const { rows: retrieving } = await pool.query(
    `SELECT lower(payload->>'shipId') AS ship_id, due_at,
            payload->>'waitingForBerth'='true' AS waiting FROM events
     WHERE kind = 'ship_retrieved' AND processed_at IS NULL`,
  );
  const waitingBerth = new Set(retrieving.filter(e=>e.waiting).map(e=>e.ship_id));
  const retrievesBy = new Map(
    retrieving.map((e) => [e.ship_id, new Date(e.due_at).toISOString()]),
  );
  const { rows: claiming } = await pool.query(
    `SELECT s.id AS ship_id, e.due_at FROM events e JOIN ships s
       ON lower(e.payload->>'shipId')=s.id::text AND lower(e.payload->>'targetId')=s.claiming_target_id::text
     WHERE e.kind = 'salvage_claimed' AND e.processed_at IS NULL AND s.owner_id=$1`,
    [playerId],
  );
  const claimsBy = new Map(
    claiming.map((e) => [e.ship_id, new Date(e.due_at).toISOString()]),
  );
  // W3 : échéances des transferts ancrés (bords non traités).
  const { rows: transferring } = await pool.query(
    `SELECT payload->>'probeId' AS ship_id, due_at FROM events
     WHERE kind = 'fuel_transfer_complete' AND processed_at IS NULL`,
  );
  const transferEndsBy = new Map(
    transferring.map((e) => [e.ship_id, new Date(e.due_at).toISOString()]),
  );
  // W6 : échéances des installations d'items (bords non traités).
  const { rows: installing } = await pool.query(
    `SELECT payload->>'shipId' AS ship_id, due_at FROM events
     WHERE kind IN ('item_installed','item_uninstalled') AND processed_at IS NULL`,
  );
  const installEndsBy = new Map(
    installing.map((e) => [e.ship_id, new Date(e.due_at).toISOString()]),
  );
  // W5 : échéances des morphoses d'adaptation (bords non traités).
  const { rows: morphing } = await pool.query(
    `SELECT payload->>'shipId' AS ship_id, due_at FROM events
     WHERE kind = 'shield_morph_complete' AND processed_at IS NULL`,
  );
  const morphEndsBy = new Map(
    morphing.map((e) => [e.ship_id, new Date(e.due_at).toISOString()]),
  );
  // W3 : sonde ancrée par receveur (flag dérivé côté receveur).
  const anchoredBy = new Map(
    rows
      .filter((r) => r.transfer_target_id)
      .map((r) => [String(r.transfer_target_id), String(r.id)]),
  );
  const { rows: crewCounts } = await pool.query(
    `SELECT bound_host_id AS ship_id,array_agg(people) AS peoples,
       json_agg(json_build_object('people',people,
         'reduction',COALESCE((stat_rolls->>'settler_risk_reduction')::float8,0)))
         FILTER(WHERE role='pilot') AS pilots
     FROM npcs WHERE bound_host_type='ship' AND bound_host_id=ANY($1::uuid[]) GROUP BY bound_host_id`,
    [rows.map(r=>r.id)],
  );
  const crewBy = new Map(crewCounts.map((c)=>[c.ship_id,c]));
  const positions = new Map(rows.map(row=>[row.id, shipPosition(row,nowMs)]));
  const carriers=rows.filter(r=>r.crusader_infra).map(r=>r.id);
  const aboard = await fleetWorks(pool, playerId, rows, nowMs);
  const orders=await carrierWorkOrders(pool,playerId,carriers,
    new Map([...aboard.values()].flatMap(({ works }) => works.map((work) => [work.id, work]))));
  const workshops=await workshopsOf(pool,playerId,carriers,nowMs);
  // `rows` are the hulls of the player: no other captain receives a ledger.
  const ledgers=new Map<string,ResourceLedger>();
  for (const r of rows) if (r.crusader_infra) ledgers.set(r.id, await readCrusaderLedger(pool, r, nowMs));
  const voices=await shipVoices(pool,rows,nowMs);
  return rows.map((r) => {
    const pos = positions.get(r.follow_ship_id) ?? positions.get(r.id)!;
    const opensAt = quayOpensAt(r, r.quay_rate ?? 1, nowMs);
    const tank = evalShipFuel(r, nowMs);
    const tankWork = aboard.get(r.id)?.tank;
    const engine = ('fuel_' + tank.type) as ResourceId;
    const fuel = evaluatedSlots(r, nowMs);
    if (tankWork) fuel[tank.type] = tankWork.stock[engine] ?? 0;
    const taking = aboard.get(r.id)?.works.reduce((sum, w) =>
      w.subject?.store === 'tank' && w.state === 'running' && w.doneMs < w.totalMs
        ? sum + (w.perDay[engine] ?? 0) : sum, 0) ?? 0;
    const crewPeople = watchOf(crewBy.get(r.id)?.peoples ?? []);
    const asleep = forgedAsleep(r, nowMs);
    const pilots: { people: string; reduction: number }[] = crewBy.get(r.id)?.pilots ?? [];
    return {
      id: r.id,
      hullCategory: r.hull_category,
      hullSize: r.hull_size,
      name: r.name,
      ...(r.issued_name && { issuedName: r.issued_name }),
      x: pos.x,
      y: pos.y,
      status: r.status,
      ...(r.berth_name?{berthName:r.berth_name}:{}),
      ...(r.berth_without_port && { withoutPort: true }),
      ...(r.status === 'docked' && r.docked_body_id && { standingPort: standing.has(r.docked_body_id) }),
      ...(r.port_collection && { portCollection: true }),
      ...(r.has_port_receipts && { hasPortReceipts: true }),
      ...(r.visit_check_at ? { visitCheckAt: new Date(r.visit_check_at).toISOString() } : {}),
      ...(opensAt !== null && { quayOpensAt: new Date(opensAt).toISOString() }),
      ...(r.custody?{custody:r.custody}:{}),
      ...(r.meeting_id && r.hull_category === 'personal' && { meetingAway: true }),
      dockedBodyId: r.docked_body_id,
      hoverBodyId: r.hover_body_id,
      cargo: aboard.get(r.id)?.cargo.stock ?? r.cargo ?? {},
      aboard: aboard.get(r.id),
      containers: holdCapacity(r),
      settlers: r.settlers ?? 0,
      settlerManifest: {
        children: r.settlers_children ?? 0,
        actives: r.settlers_actives ?? r.settlers ?? 0,
        seniors: r.settlers_seniors ?? 0,
      },
      foundingSupplies: r.founding_supplies ?? null,
      settlerPeoples: residentsOf({ children: r.settlers_children ?? 0, actives: r.settlers_actives ?? r.settlers ?? 0,
        seniors: r.settlers_seniors ?? 0 }, r.settlers_peoples),
      settlersPax: Math.floor(
        (HULLS[
          `${r.hull_category}_${r.hull_size}` as `${HullCategory}_${HullSize}`
        ]?.pax ?? 0) *
          paxMult(Array.isArray(r.accessories) ? r.accessories : []),
      ),
      establishesAt: establishesBy.get(r.id) ?? null,
      retrievesAt: retrievesBy.get(r.id) ?? null,
      ...(waitingBerth.has(r.id) && { waitingForBerth: true }),
      autoTrade: r.auto_trade ?? [],
      fuelLimits: r.fuel_limits ?? {},
      autoTradeRefusals: autoTradeRefusals(r),
      probeLevel: Number(r.probe_level ?? 1),
      harvestRig: !!r.harvest_rig,
      harvestingStarId: r.harvesting_star_id ?? null,
      ...(r.at_probe_pad ? { atProbePad: true } : {}),
      ...(r.cradled_probes?.length ? { cradledProbes: r.cradled_probes.map(
        ({ id, name, level, hp, fuelUnits }: import('@atg/shared').CarriedProbe) => ({ id, name, level, hp, fuelUnits }),
      ) } : {}),
      transponderOn: !!r.transponder_on,
      noxWork:publicWork(r.nox_work),
      noxSource:r.status==='hovering'&&r.nox_name?{id:r.hover_body_id,name:r.nox_name}:null,
      hull: (() => {
        const h = evalShipHull(r, nowMs);
        const kineticPerDay = h.kinetic;
        const toxic = r.nox_work && nowMs < r.nox_work.due ? noxWearPerDay(h.maxHp, !!r.shield_radio) : 0;
        const perDay = shownRate(h.hp, h.net - toxic, kineticPerDay, junkWearMost(r.accessories ?? []));
        return {
          hp: Math.round(h.hp * 10) / 10,
          maxHp: h.maxHp,
          kineticPerDay,
          ...(r.hazard_as_of && { paidThrough: new Date(r.hazard_as_of).getTime() }),
          // @spec docs/BACKLOG.md#O4-20 | docs/DESIGN_GUIDE.md §8.7. A full hull that
          // the workshop holds is not under repair, even while the debris thins.
          wearPerDay: h.hp >= h.maxHp ? Math.max(0, -perDay) : -perDay || 0,
        };
      })(),
      shields: {
        hot: !!r.shield_hot,
        cold: !!r.shield_cold,
        radio: !!r.shield_radio,
      },
      morphingShield: r.morphing_shield ?? null,
      morphCompletesAt: morphEndsBy.get(String(r.id)) ?? null,
      accessories: Array.isArray(r.accessories) ? r.accessories : [],
      upgrades: r.upgrades ?? {},
      conversions: r.conversions ?? {},
      installingItem: r.installing_item ?? null,
      installCompletesAt: installEndsBy.get(String(r.id)) ?? null,
      junkCollector: !!r.junk_collector,
      claimRig: !!r.claim_rig,
      claimingTargetId: r.claiming_target_id ?? null,
      claimsAt: r.claiming_target_id ? claimsBy.get(r.id) ?? null : null,
      survival: survivalReading(r,nowMs),
      crewPeople,
      crewCount: crewSize(crewPeople),
      voice: voices.get(r.id) ?? null,
      passengerRisk: settlerTripRisk(pilots.filter((p) => !(asleep && p.people === 'forged')).map((p) => p.reduction)),
      mixedOrigin: r.settlers > 0 && !!r.docked_body_id && r.settlers_origin_body_id !== r.docked_body_id,
      fleeArmed: !!r.flee_armed,
      fuel,
      fuelType: tank.type,
      fuelOrder:r.hull_category==='probe'
        ?[...new Set<string>([...(r.fuel_order??[]),...FUEL_ORDER_DEFAULT])]
        :[tank.type],
      engineType: r.engine_type ?? null,
      transfer: r.transfer_target_id
        ? {
            targetId: String(r.transfer_target_id),
            fuelType: String(r.transfer_fuel_type ?? ''),
            unitsPlanned: Number(r.transfer_units ?? 0),
            endsAt: transferEndsBy.get(String(r.id)) ?? null,
          }
        : null,
      anchoredProbeId: anchoredBy.get(String(r.id)) ?? null,
      fuelRatePerDay: r.status === 'transit'
        ? -burnRate(r, nowMs) * gameDaysToRealMs(1, config.TIME_SCALE) : Number(r.fuel_rate_u_per_day ?? 0) - taking,
      fuelAsOf: r.fuel_as_of ? new Date(r.fuel_as_of).toISOString() : null,
      tankU:
        r.hull_category === 'probe' ? PROBE.tankU : r.hull_category === 'personal'
          ? 0
          : effectiveTankU(
              HULLS[
                `${r.hull_category}_${r.hull_size}` as `${HullCategory}_${HullSize}`
              ]?.tankU ?? 0,
              r.upgrades,
            ),
      vehicleContainers: Number(r.vehicle_containers ?? 0),
      itemCargo: Array.isArray(r.item_cargo) ? (r.item_cargo as string[]) : [],
      ...(r.command_formation&&{formation:r.command_formation}),
      followShipId: r.follow_ship_id ?? null,
      // W8e : fiche de bord du Crusader (stock, balance d'items, pop).
      crusader: r.crusader_infra
        ? {
            docks:occupancy.get(r.id)??{s:0,m:0,l:0},
            orders:orders.get(r.id)??[],
            ...workshops.get(r.id)!,
            ledger: ledgers.get(r.id)!,
            stock: aboard.get(r.id)?.colony?.stock ?? r.crusader_stock ?? {},
            items: (r.crusader_items ?? {}) as Record<string, number>,
            ...readAboard(r.crusader_pop, r.crusader_stock),
            peoples: r.crusader_pop ? mobileCensus(r.crusader_pop) : null,
            pop: r.crusader_pop
              ? {
                  children: Number(
                    (r.crusader_pop as Record<string, unknown>).children ?? 0,
                  ),
                  actives: Number(
                    (r.crusader_pop as Record<string, unknown>).actives ?? 0,
                  ),
                  seniors: Number(
                    (r.crusader_pop as Record<string, unknown>).seniors ?? 0,
                  ),
                }
              : null,
          }
        : null,
      ...(r.line_course && { line: lineView(r.line_course, r.stop_price, nowMs) }),
      mission:
        r.status === 'transit' && r.departed_at
          ? {
              payment: ownerPayment(r, nowMs),
              originX: r.origin_x,
              originY: r.origin_y,
              destX: r.dest_x,
              destY: r.dest_y,
              destBodyId: r.dest_body_id,
              departedAt: new Date(r.departed_at).toISOString(),
              ...(r.line_course?.arrival && r.line_course.arrival !== new Date(r.arrives_at).getTime() &&
                { flightEndsAt: new Date(r.arrives_at).toISOString() }),
              arrivesAt: new Date(r.line_course?.arrival ?? r.arrives_at).toISOString(),
            }
          : null,
    };
  });
}

interface FlightResult {
  arrivesAt: Date;
  fuelBurned: number;
  distancePc: number;
  turn?: FlightTurn;
}

/** Dates of a departure flown through successive paces. The fleet review
 * and the departure itself read the same trip. */
export function scheduleTrip(pc: number, paces: readonly TripPace[], nowMs: number, timeScale: number) {
  const { days, bends } = planTrip(pc, paces);
  return {
    arrivesAt: crossingTime(nowMs + gameDaysToRealMs(days, timeScale), nowMs),
    bends: bends.map((b): LegBend => ({ atMs: nowMs + gameDaysToRealMs(b.days, timeScale), share: b.share })),
  };
}

/** Stars on this captain's chart right now. A departure answers at once, in
 * fuel, wear and arrival time: weighing an undiscovered star there would
 * tell where it is. The same reading runs whether or not one is near.
 * @spec docs/BACKLOG.md#O1-64 | docs/GAME_BOOK.md §4 | docs/FLIGHT.md §8/21 */
export async function knownStars(client:pg.PoolClient,playerId:string) {
  return (await visibleBodies(client,playerId)).filter(b=>b.bodyType==='star');
}

export type KnownStars=Awaited<ReturnType<typeof knownStars>>;

/** Read-only propulsion snapshot, shared with the departure review.
 * The ship and any berth or attached craft are locked by the caller. */
export async function effectiveDrive(client:pg.PoolClient,ship:ShipRow,origin:Plot,nowMs:number,timeScale:number,stars?:KnownStars,paidSling = 1) {
  const moveAccessories: string[]=Array.isArray(ship.accessories)?ship.accessories:[];
  const moveConvs = (ship.conversions??{}) as Record<string,{runPct?:number;boostUntilMs?:number}>;
  const slingKey=moveAccessories.includes('gravity_sling_enhanced')?'gravity_sling_enhanced':'gravity_sling';
  // Only a star this captain can see assists the launch, as the review says.
  const inStarWindow=(moveConvs[slingKey]?.runPct??0)>0
    && (stars??await knownStars(client,ship.owner_id)).some(star=>Math.hypot(star.x-origin.x,star.y-origin.y)<=GRAVITY_SLING.windowPc);
  const stats=flightDrive({
    hullCategory:ship.hull_category,hullSize:ship.hull_size,engineType:ship.engine_type??null,upgrades:ship.upgrades??{},
    used:containersUsedTotal(ship.cargo??{},ship.item_cargo,Number(ship.vehicle_containers??0)),
    containers:fittedContainers(HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS],moveAccessories,ship.upgrades),
    accessories:moveAccessories,conversions:moveConvs,
  },nowMs,inStarWindow,gameDaysToRealMs(1,timeScale));
  if(!stats)throw new CommandError('not_found',notices.unknownAirframe);
  if (paidSling > 1) {
    stats.speed *= paidSling;
    stats.paces = stats.paces.map(pace => ({ ...pace, speed: pace.speed * paidSling }));
  }
  return {moveAccessories,moveConvs,stats}
}
export interface WingDeparture {
  line?: LineLaunch
  maxLoad?:number
  /** Successive speeds of the group, set by its slowest hull. */
  paces:readonly TripPace[]
  shortApproach:boolean
  checkOnly:boolean
  eventId?:string
  reserve:number
  take?:number
  /** One chart at launch for the whole fleet, independent of dispatch order. */
  stars?:KnownStars
  company?:CompanyChoice
}

export async function moveShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  dest: FlightDestination,
  opts: { nowMs?: number; timeScale?: number; keepBehind?: readonly string[] } = {},
): Promise<FlightResult> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  return orderTransaction(pool, async (client) => {
    // Match the worker's lock order before replacing its pending events.
    await lockTimeline(client, 'order');
    const result = await dispatchFlight(client, playerId, shipId, dest, opts.nowMs, timeScale,
      'console', undefined, undefined, opts.keepBehind);
    await suspendForCourse(client, shipId, !!result.turn);
    return result;
  });
}

/** One order path for the console and for the autonomous survival alarm.
 * The caller owns the transaction, including all side effects on refusal. */
export async function dispatchFlight(
  client: pg.PoolClient, playerId: string, shipId: string,
  dest: FlightDestination,
  atMs: number | undefined, timeScale: number,
  mode: 'console' | 'programme' | 'survival' = 'console',
  protectedStock?: { resource:string; floor:number },
  wing?:WingDeparture,
  keepBehind:readonly string[]=[],
): Promise<FlightResult> {
  // Use the same world -> hull order as a moving berth and gate access.
  // Read only links belonging to this captain, then recheck under the hull lock.
  const targetId='bodyId' in dest ? dest.bodyId.toLowerCase() : null
  await lockGround(client,{hulls:()=>companyHulls(client,playerId,[shipId]),worlds:[targetId],owner:playerId,port:true,
    moved:notices.berthChangedReviewDepartureAgain});
  const {rows:worlds}=await client.query<Plot & {id:string; name:string; owner_id:string|null;body_type:string;mobile:boolean;origin:boolean}>(
    `SELECT b.id,b.name,b.x,b.y,b.owner_id,b.body_type,
            b.config @> '{"artificial":true}' AS mobile,
            b.id=coalesce(h.docked_body_id,h.hover_body_id) AS origin
     FROM ships h JOIN bodies b ON b.id=coalesce(h.docked_body_id,h.hover_body_id) OR b.id=$3::uuid
     WHERE h.id=$1 AND h.owner_id=$2 ORDER BY b.id FOR UPDATE OF b`,[shipId,playerId,targetId])
  const source=worlds.find(world=>world.origin)
  const target=worlds.find(world=>world.id===targetId)
  // Already held with its carrier, unless it belongs to another captain.
  const { rows: [ship] } = await client.query('SELECT * FROM ships WHERE id=$1', [shipId]);
  if (!ship) throw new CommandError('not_found', notices.shipNotFound);
  if (ship.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.doNotCommandShip);
  }
  if (ship.meeting_id && ship.hull_category === 'personal')
    throw new CommandError('not_available', notices.meetingAway);
  // A queued order must use the fix after the lock, not the request timestamp.
  const nowMs = atMs ?? gameNow();
  // Every intermediate write of the turn belongs to this fix, including
  // a departure in an automatic order or a historical demonstration.
  await chartInstant(client, nowMs);
  const launch = wing?.line;
  const continued = launch?.continued;
  if (ship.line_course?.held && !launch?.leaving) throw new CommandError('not_available', notices.lineHeld);
  const turning = !wing && checkCourse(ship, dest, nowMs, mode === 'console');
  if (!turning && !['docked', 'hovering', 'idle'].includes(ship.status)) {
    throw new CommandError('not_available', notices.departureState(ship.status));
  }
  if(!wing&&mode==='console')await assertIndependentFlight(client,shipId);
  if(wing && (ship.follow_ship_id||ship.harvesting_star_id||ship.claiming_target_id))
    throw new CommandError('not_available',notices.fleetBusy(ship.name))
  await assertShipFree(client, shipId);
  await assertShipUnlisted(client, shipId);
  if ((source?.id??null)!==(ship.docked_body_id??ship.hover_body_id??null))
    throw new CommandError('not_available',notices.berthChangedReviewDepartureAgain);
  if (targetId && (!target || (!launch?.leaving && target.mobile && !(await visibleBodies(client,playerId,{bodyId:targetId})).length)))
    throw new CommandError('not_found',notices.destinationNotFoundSelectContact);
  if (mode!=='survival' && !launch?.leaving){
    const to='bodyId' in dest?dest.to:undefined;
    if(target && (to ? !samePosition(target,to) : target.mobile))
      throw new CommandError('not_available',notices.destinationMovedSelectAgainChart);
    if(!ship.follow_ship_id && (dest.from ? !samePosition(ship as Plot,dest.from) : source?.mobile))
      throw new CommandError('not_available',notices.departurePositionChangedReviewDeparture);
  }
  const inFreeSpace=(turning || ship.status==='idle')&&!ship.follow_ship_id&&!ship.docked_body_id&&!ship.hover_body_id;
  if (ship.docked_body_id) await assertOffSiege(client, ship.docked_body_id);
  await requireLaunchCrew(client, ship, nowMs);
  await requireFlightStores(client,ship,nowMs);
  // W8c/W8d : partir du bord ou de l'escorte = appareillage direct.
  if (ship.follow_ship_id) {
    Object.assign(ship, await dropFromCarrier(client, ship, nowMs));
  }
  // W9-batch : un procédé BATCH immobilise la coque jusqu'au terme.
  // W9e : EXCEPTION cryo L2 (enhanced) — l'AUTOPILOTE cryostatique
  // voyage en stase (équipage gelé, irréveillable).
  const runningBatch = batchProcessRunning(ship, nowMs);
  if (runningBatch && runningBatch !== 'cryo_stasis_pod_enhanced') {
    throw new CommandError(
      'not_available',
      notices.pendingBatch(runningBatch),
    );
  }
  // W8e : un chantier d'item (installation/démontage à bord d'un
  // Crusader — au sol la coque est entreposée, déjà immobile).
  if (ship.installing_item) {
    throw new CommandError(
      'not_available',
      notices.waitRefitFinishDeparture,
    );
  }
  // W5 : coque immobilisée pendant sa MORPHOSE d'adaptation.
  if (ship.nox_work && mode!=='survival') throw new CommandError('not_available',notices.raiseNoxWinchFirst);
  if (ship.morphing_shield) {
    throw new CommandError(
      'not_available',
      notices.waitHullFinishMorphingDeparture,
    );
  }
  // W3 : une coque ENGAGÉE dans un transfert ancré ne bouge pas — ni
  // la sonde donneuse, ni le receveur (annuler d'abord).
  if (ship.transfer_target_id) {
    throw new CommandError(
      'not_available',
      notices.cancelAnchoredFuelTransferDeparture,
    );
  }
  const { rows: anchored } = await client.query(
    `SELECT 1 FROM ships WHERE transfer_target_id = $1 LIMIT 1`,
    [shipId],
  );
  if (anchored[0]) {
    throw new CommandError(
      'not_available',
      notices.probeAnchoredShipCancelTransfer,
    );
  }
  // Départ = fin de récolte (le gréement se replie — GB §22) : réservoir
  // matérialisé, l'étoile récupère ce rendement.
  if (ship.harvesting_star_id) {
    await releaseHarvest(client, ship, nowMs);
    // Harvest may have stopped at a capacity edge well before this order.
    Object.assign(ship,(await client.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE',[ship.id])).rows[0]);
    await requireFlightStores(client,ship,nowMs);
  }
  // Départ = réclamation abandonnée (la proximité canon est rompue).
  if (ship.claiming_target_id) {
    await releaseClaim(client, ship);
    ship.claiming_target_id = null;
  }

  if(!turning)await checkDeparture(client,ship,nowMs);
  if (ship.status === 'docked' && ship.docked_body_id && !wing?.checkOnly) await surfaceStrike(client, ship, 'takeoff', nowMs);
  /** @spec docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.84 */
  const choice:CompanyChoice=wing?.company??{keepBehind:new Set(keepBehind)};
  if(carriesCompany(ship) && !wing?.checkOnly && !launch?.leaving) await musterCompany(client,ship,nowMs,{...choice,
    planetBound:'bodyId' in dest && target?.body_type==='planet',
    release:hull=>keepAtDeparture(client,playerId,hull,ship,nowMs)});
  // A review changes nothing, so it leaves the kept escorts out by hand.
  const followers=(await prepareConvoy(client,ship,nowMs,false,wing?.checkOnly))
    .filter(g=>!wing?.checkOnly||!choice.keepBehind.has(g.id));
  const origin = continued ? legPoint(continued.from, continued.to, continued.share) : shipPosition(ship, nowMs);
  const carriesSettlers=ship.settlers>0||followers.some(g=>g.settlers>0);
  // Résolution de la destination.
  let destX: number;
  let destY: number;
  let destBodyId: string | null = null;
  let closeApproach=false;
  if ('bodyId' in dest) {
    if (!target) throw new CommandError('not_found',notices.destinationNotFoundSelectContact);
    if (carriesSettlers && target.body_type !== 'planet') {
      throw new CommandError('not_available', notices.shipCarryingSettlersTravelPlanet);
    }
    closeApproach=inFreeSpace && (target.mobile || (
      Math.hypot(target.x-origin.x,target.y-origin.y)<MIN_FLIGHT_PC &&
      !!(await client.query("SELECT 1 FROM stargates WHERE status='active' AND $1 IN (a_body_id,b_body_id) LIMIT 1",[targetId])).rowCount &&
      !!(await visibleBodies(client,playerId,{bodyId:targetId!})).length
    ));
    destX = target.x;
    destY = target.y;
    destBodyId = target.id;
    if (ship.hull_category === 'personal' && target.owner_id !== playerId &&
        !(await isPlanetAlly(client, target.id, playerId))) {
      // Canon §21 : le vaisseau personnel ne va que sur vos mondes (alliés P4).
      throw new CommandError('forbidden', notices.personalCraftNeedsFriendlyPort);
    }
  } else {
    if (ship.hull_category === 'personal') {
      throw new CommandError('forbidden', notices.personalCraftNeedsFriendlyPort);
    }
    if (carriesSettlers && !launch?.leaving) {
      // v1 [décision annoncée] : des settlers à bord imposent une
      // destination planétaire — pas de cohorte abandonnée dans le vide.
      throw new CommandError(
        'not_available',
        notices.choosePlanetAsDestinationWhile,
      );
    }
    destX = dest.x;
    destY = dest.y;
    if (
      !Number.isFinite(destX) ||
      !Number.isFinite(destY) ||
      destX < 0 ||
      destY < 0 ||
      destX >= UNIVERSE_SIZE_PC ||
      destY >= UNIVERSE_SIZE_PC
    ) {
      throw new CommandError('not_available', notices.theseCoordinatesAreOutsideUniverse);
    }
  }

  const distance = Math.hypot(destX - origin.x, destY - origin.y);
  if (distance <= 1e-9 || (distance < MIN_FLIGHT_PC && !closeApproach && !wing?.shortApproach)) {
    throw new CommandError('not_available', notices.destinationTooCloseChoosePoint);
  }

  // The settlers take the supplies of their future world with them. A leg
  // to one of the captain's own worlds founds nothing.
  if (!turning && !launch?.leaving && source?.owner_id === playerId && target && target.owner_id !== playerId)
    await loadFoundingSupplies(client, source.id, [ship, ...followers], nowMs, wing?.checkOnly ? 'check' : 'take');
  const turn = turning ? await settleFlownLeg(client, ship, origin, nowMs) : undefined;
  const payment: PaidLeg = { id: randomUUID(), draws: [] };
  const {moveAccessories,moveConvs,stats}=await effectiveDrive(client,ship,origin,nowMs,timeScale,wing?.stars,continued?.sling);
  const paces = wing?.paces ?? stats.paces;
  const trip=scheduleTrip(distance,paces,nowMs,timeScale);
  if(wing){
    if(!canKeepPace(stats.paces,wing.paces))throw new CommandError('not_available',notices.fleetCheck)
    if(wing.checkOnly)return {arrivesAt:trip.arrivesAt,fuelBurned:distance*stats.burnPerPc,distancePc:distance}
  }
  const line: LineCourse | null = ship.hull_category === 'personal' ? null : {
    wave: launch?.wave ?? payment.id,
    from: continued?.from ?? { x: origin.x, y: origin.y, ...(!turning && source && { id: source.id, name: source.name }) },
    to: continued?.to ?? { x: destX, y: destY, ...(target && { id: target.id, name: target.name }) },
    known: launch?.known ?? chartStops(origin, { x: destX, y: destY }, await visibleBodies(client, playerId, { atMs: nowMs })),
    share: continued?.share ?? 0, served: continued?.served ?? [],
    ...(paces.length > 1 && { paces }),
    ...(stats.slingWear > 0 || continued?.sling ? { sling: stats.paces.at(-1)!.speed / stats.ordinarySpeed } : {}),
    dayMs: gameDaysToRealMs(1, timeScale), arrival: trip.arrivesAt.getTime(),
    reserve: wing?.reserve ?? 0, free: !!launch?.free,
    ...(continued?.receipt && { receipt: continued.receipt }),
  };
  if (line) line.arrival = lineEta(line, line.arrival);
  let extraWearHp=continued ? 0 : stats.slingWear;
  // W9e ram_scoop : STANCE — la traversée des champs stellaires du
  // TYPE MOTEUR récolte du carburant ∝ runPct contre une usure de
  // traversée (réglée AU DÉPART — interp
  // annoncée, JOURNAL).
  let scoopFuel = 0;
  const arcs: ScoopArc[] = [];
  const scoopKey = moveAccessories.includes('ram_scoop_enhanced')
    ? 'ram_scoop_enhanced'
    : 'ram_scoop';
  const scoopPct = moveConvs[scoopKey]?.runPct ?? 0;
  if (continued?.held?.scoop) {
    scoopFuel = continued.held.scoop.credited;
    arcs.push(...continued.held.scoop.arcs);
  } else if (!continued && scoopPct > 0 && ship.engine_type) {
    const fieldStars = wing?.stars ?? await knownStars(client, playerId);
    const scoop = scoopAlong(origin, { x: destX, y: destY }, fieldStars, {
      engineType: ship.engine_type, runPct: scoopPct, enhanced: scoopKey.endsWith('_enhanced'),
    });
    arcs.push(...scoop.arcs);
    scoopFuel = scoop.fuel;
    extraWearHp += scoop.wear;
  }
  // W9e sling/scoop : les dégâts de manœuvre s'appliquent au départ
  // (plancher canon 1 HP — un péage, jamais une mort).
  if (extraWearHp > 0) {
    const hull = evalShipHull(ship as ShipRow, nowMs);
    if (hull.maxHp > 0) {
      const newHp = Math.max(Math.min(1, hull.hp), hull.hp - extraWearHp);
      ship.hull_hp = newHp;
      ship.hull_as_of = new Date(nowMs).toISOString();
      await client.query(
        `UPDATE ships SET hull_hp = $2,
            hull_as_of = to_timestamp($3 / 1000.0)
         WHERE id = $1`,
        [shipId, newHp, nowMs],
      );
    }
  }
  const expenses:Record<string,number>={}
  let fuelBurned = 0;
  if (stats.burnPerPc > 0) {
    const needed = distance * stats.burnPerPc; // matrice 1.0 [TUNE-v1]
    const fuelObj=evaluatedSlots(ship,nowMs);
    const fuelType=evalShipFuel(ship,nowMs).type;
    // W2 : une coque à moteur TYPÉ ne vole que sur SON carburant — un
    // résidu d'un autre type (héritage) ne finance pas le trajet.
    const typedEngine = !!ship.engine_type;
    let inTank = typedEngine ? (fuelObj[fuelType] ?? 0) : totalFuelUnits(fuelObj);
    // Auto-chargement au départ d'un monde possédé (v1 documentée) :
    // PLEIN réservoir — charger juste le trajet échouerait la coque dès
    // l'arrivée (le loitering consomme, GB §7).
    if (inTank < stats.tank && ship.docked_body_id) {
      const { rows: owned } = await client.query(
        'SELECT 1 FROM bodies WHERE id = $1 AND owner_id = $2',
        [ship.docked_body_id, playerId],
      );
      if (owned[0] && !await stoppedHere(client,ship.docked_body_id)) {
        await followWorks(client, ship.docked_body_id, nowMs);
        const resource = `fuel_${fuelType}`;
        const { rows: stockRows } = await client.query(
          `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
           WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
          [ship.docked_body_id, resource],
        );
        const available = stockRows[0]
          ? evalLazy(
              {
                amount: stockRows[0].amount_t,
                ratePerDay: stockRows[0].rate_t_per_day,
                asOfMs: toMs(stockRows[0].as_of),
              },
              nowMs,
              config.TIME_SCALE,
              { min: 0 },
            )
          : 0;
        const keep=protectedStock?.resource===resource?protectedStock.floor:0;
        const load = Math.min(wing?.maxLoad??Infinity,stats.tank - inTank, Math.max(0,available-keep));
        if (load > 0) {
          if(wing)wing.take=load;
          await client.query(
            `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
             WHERE body_id = $1 AND resource = $2`,
            [ship.docked_body_id, resource, available - load, nowMs],
          );
          inTank += load;
          // W1 : créditer le SLOT (le tirage ordonné lit fuelObj).
          fuelObj[fuelType] = (fuelObj[fuelType] ?? 0) + load;

        }
      }
    }
    const hover = line ? lineHoverFuel({ hullCategory: ship.hull_category, hullSize: ship.hull_size,
      probeLevel: ship.probe_level, accessories: ship.accessories }) * LINE_STOP_DAYS *
      line.known.filter(w => !line.served.includes(w.id)).length : 0;
    if (wing&&inTank+1e-9<needed+wing.reserve+hover) throw new CommandError('insufficient_resources',notices.fleetFuel(ship.name));
    if (!wing && hover > 0 && inTank + 1e-9 < needed + hover)
      throw new CommandError('insufficient_resources', notices.flightRange(Math.floor(inTank), Math.ceil(needed + hover), fuelType));
    const paid = planBurn(fuelObj, ship.engine_type, ship.fuel_order, needed);
    if (!paid) {
      throw new CommandError(
        'insufficient_resources',
        notices.flightRange(Math.floor(inTank), Math.ceil(needed), fuelType),
      );
    }
    fuelBurned = needed;
    payment.draws = paid.draws;
    for (const draw of paid.draws) expenses['fuel_' + draw.grade] = draw.units;
    if (scoopFuel > 0) {
      const remaining = paid.fuel[fuelType] ?? 0;
      const credited = Math.min(scoopFuel, Math.max(0, stats.tank - remaining));
      paid.fuel[fuelType] = remaining + credited;
      if (credited > 0) payment.scoop = { grade: fuelType, credited, limit: Math.max(stats.tank, inTank), arcs };
    }
    // In flight the column holds the tank at the arrival (O2.52, SCHEMA §095).
    // What is really aboard follows the distance flown (sim/paidLeg.ts).
    await client.query(
      `UPDATE ships SET fuel = $2, fuel_rate_u_per_day = 0,
          fuel_as_of = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [shipId, JSON.stringify(paid.fuel), nowMs],
    );
  }

  const { arrivesAt } = trip;
  if (trip.bends.length) payment.bends = trip.bends;
  const wasHoverOwnBodyId = ship.status === 'hovering' ? ship.hover_body_id : null;
  await client.query(
    `UPDATE ships SET status = 'transit', docked_body_id = NULL,
       hover_body_id = NULL, docked_at = NULL,
       origin_x = $2, origin_y = $3, dest_x = $4, dest_y = $5,
       dest_body_id = $6, departed_at = to_timestamp($7 / 1000.0),
       arrives_at = $8, flight_leg = $9, line_course = $10, hazard_as_of = to_timestamp($7 / 1000.0),
       meeting_id = CASE WHEN $11 THEN meeting_id END, meeting_arrived_at = NULL
     WHERE id = $1`,
    [shipId, origin.x, origin.y, destX, destY, destBodyId, nowMs, arrivesAt, payment, line, !!continued],
  );
  // The departure trigger normally records the berth we just left. A
  // compulsory hover cannot buy new neighbour rights for the same leg.
  if (continued) await client.query('UPDATE ships SET flight_origin_id=$2 WHERE id=$1',
    [shipId, ship.flight_origin_id]);
  if (ship.hull_category === 'personal' && ship.docked_body_id) {
    await merchantDeparted(client, ship.docked_body_id, nowMs);
  }
  await releaseDockRates(client, ship, nowMs);
  await planCombatPath(client, shipId, nowMs);
  // Le départ désarme le drain de loitering : purge du bord obsolète, et
  // rebase des mondes dont le stock ou la charge de survol a changé
  // (auto-chargement, fin d'un survol possédé servi par la planète).
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL
       AND kind = 'ship_fuel_out' AND payload->>'shipId' = $1`,
    [shipId],
  );
  const toRebase = new Set(
    [wasHoverOwnBodyId].filter((v): v is string => !!v),
  );
  for (const bodyId of toRebase) {
    const { rows: owned } = await client.query(
      `SELECT 1 FROM bodies WHERE id = $1 AND owner_id = $2`,
      [bodyId, playerId],
    );
    if (owned[0]) await recomputePlanetRates(client, bodyId, nowMs);
  }
  // Horloge de survie : l'équipage mange AUSSI en transit (GB §6 — le
  // vol a une horloge de mort).
  const moving = { ...ship, status: 'transit', flight_leg: payment, line_course: line };
  const stores=await rebaseShipSurvival(client, moving, nowMs);
  const receipt=await enqueue(client, 'ship_arrival', arrivesAt, { shipId, legId: payment.id });
  if(wing)wing.eventId=receipt;
  // Same alarm for empty space and unknown worlds. The worker surveys after the order.
  if (line && (!launch || launch.first))
    await enqueue(client, 'line_watch', new Date(nowMs), { wave: line.wave });
  if(!continued && !['personal','probe'].includes(ship.hull_category)){
   await observe(client,'voyage','depart:'+receipt,nowMs,{kind:'depart',ship:shipId,owner:playerId,trip:String(receipt),
    from:ship.docked_body_id??ship.hover_body_id??null,to:destBodyId,
    spent:expenses,stores,escorts:followers.length})
  }
  if (mode === 'survival') await leaveProgramme(client, shipId);
  return { arrivesAt: line ? new Date(line.arrival) : arrivesAt, fuelBurned, distancePc: distance, ...(turn && { turn }) };
}

/** Cap de sondes : 5/jour/pad actif [TUNE, DG §8.1]. */
/**
 * Refonte sondes (décision responsable 2026-07-20, JOURNAL) : build et
 * envoi DÉCOUPLÉS. `buildProbe` construit une sonde qui reste en SURVOL
 * de son monde d'origine (aucune limite de flotte — seul le cap de
 * production 5/j/pad demeure) ; `sendProbe` expédie la PREMIÈRE sonde
 * disponible en survol de ce monde. Les trois niveaux paient le survol
 * (DG §8.1-v3). Les niveaux 2 et 3 consomment moitié moins. La sonde
 * de niveau 3 peut aussi ravitailler une coque à l’arrêt (W3).
 */
export async function buildProbe(
  pool: pg.Pool,
  playerId: string,
  planetId: string,
  opts: { nowMs?: number; level?: 1 | 2 | 3; timeScale?: number } = {},
): Promise<{ probeId: string; level: 1 | 2 | 3 }> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await chartInstant(client, nowMs);
    const { rows: planet } = await client.query(
      `SELECT id, x, y, owner_id, climate FROM bodies
       WHERE id = $1 AND body_type = 'planet' FOR UPDATE`,
      [planetId],
    );
    if (!planet[0]) throw new CommandError('not_found', notices.planetNotFound);
    if (planet[0].owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }
    await assertOffSiege(client, planetId);
    await requireWorldService(client,planetId,'production',true);
    const fuelType = await natalEngine(client, planet[0]);
    await followWorks(client, planetId, nowMs);
    const { probeId, level } = await assembleProbe(client, {
      quota: await probeQuota(client, planetId, nowMs, opts.timeScale),
      async draw(resource, tons, whole) {
        const { rows: [row] } = await client.query(
          `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
           WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
          [planetId, resource],
        );
        const available = row
          ? evalLazy(
              { amount: row.amount_t, ratePerDay: row.rate_t_per_day, asOfMs: toMs(row.as_of) },
              nowMs, config.TIME_SCALE, { min: 0 },
            )
          : 0;
        const drawn = drawable(available, tons, whole);
        if (drawn > 0) {
          await client.query(
            `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
             WHERE body_id = $1 AND resource = $2`,
            [planetId, resource, available - drawn, nowMs],
          );
        }
        return drawn;
      },
      // Plein de naissance au type de l'étoile natale (règle des coques) :
      // PARTIEL si le stock est court.
      fuels: [fuelType],
      // La sonde née SURVOLE son monde d'origine — et CONSOMME (v3) : le
      // rebase planétaire arme son drain (monde possédé = le stock paie).
      at: { x: planet[0].x, y: planet[0].y, status: 'hovering', bodyId: planetId, shipId: null },
    }, playerId, opts.level, nowMs);
    await recomputePlanetRates(client, planetId, nowMs);
    return { probeId, level };
  }, worlds.pending);
}

/** @spec docs/BACKLOG.md#O2-46 | docs/DESIGN_GUIDE.md §8.1 | docs/GAME_BOOK.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** A world or a stopped Crusader: its daily limit, its stores and the place
 * where the probe starts. */
interface ProbeSite {
  quota: ProbeQuota;
  /** Take up to `tons`. With `whole`, all of it or nothing. */
  draw: (resource: string, tons: number, whole: boolean) => Promise<number>;
  /** Birth fuels in order of preference. */
  fuels: readonly string[];
  /** À bord seulement : tous ces carburants réunis dans les réserves. */
  fuelAboard?: number;
  at: { x: number; y: number; status: 'hovering' | 'idle'; bodyId: string | null; shipId: string | null };
}

const drawable = (available: number, tons: number, whole: boolean) =>
  available >= tons ? tons : whole ? 0 : Math.max(0, available);

/** The one way a probe is built. The caller owns the lock of the site. */
async function assembleProbe(
  client: pg.PoolClient, site: ProbeSite, owner: string, wanted: ProbeLevel | undefined, nowMs: number,
): Promise<{ probeId: string; level: ProbeLevel; hull: ShipRow }> {
  const { quota, at } = site;
  if (!quota.maxLevel) throw new CommandError('not_available', notices.buildOrActivateProbePad);
  const level = wanted ?? quota.maxLevel;
  if (![1, 2, 3].includes(level) || level > quota.maxLevel) {
    // The pads of a Crusader are its own: only a world has a DNA to stop them.
    const capped = !site.at.shipId && !!site.at.bodyId && await worldLevelCap(client, site.at.bodyId, 'probe_pad') < level;
    throw new CommandError('not_available',
      capped ? notices.probePadBeyondWorld(level, level) : notices.probePadLevel(level, level));
  }
  if (quota.built >= quota.capacity) {
    throw new CommandError('not_available', notices.dailyProbeSlotsSpent);
  }
  // Naissance à 25 % de plein (2026-07-20).
  let needed = PROBE.tankU * BUILD_FUEL_FRACTION;
  // En espace libre, personne ne porte la sonde : le plein de naissance entier.
  if (site.fuelAboard !== undefined && site.fuelAboard < needed - 1e-9) {
    throw new CommandError('insufficient_resources', notices.probeNeedsFuelAboard);
  }
  for (const [resource, amount] of Object.entries(probeBuildCost(level, quota.materialDiscount))) {
    if (await site.draw(resource, amount, true) < amount) {
      throw new CommandError('insufficient_resources', notices.missingFuelResource(resource));
    }
  }
  const fuel: Record<string, number> = {};
  for (const type of site.fuels) {
    const drawn = needed > 1e-9 ? await site.draw(`fuel_${type}`, needed, false) : 0;
    if (drawn > 0) fuel[type] = drawn;
    needed -= drawn;
  }
  if (!Object.keys(fuel).length) fuel[site.fuels[0]!] = 0;
  const { rows: [hull] } = await client.query(
    `INSERT INTO ships (owner_id, hull_category, name, x, y, status,
                        hover_body_id, probe_level, fuel, created_at)
     VALUES ($1, 'probe', 'Probe', $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [owner, at.x, at.y, at.status, at.bodyId, level, JSON.stringify(fuel), new Date(nowMs)],
  );
  await client.query('INSERT INTO probe_builds(probe_id, body_id, ship_id, built_at) VALUES($1,$2,$3,$4)',
    [hull.id, at.bodyId, at.shipId, new Date(nowMs)]);
  return { probeId: hull.id, level, hull };
}

/** Built aboard a stopped Crusader. The probe leaves its rack at once and
 * waits beside the ship on its own tank, like a hull after an ordinary
 * separation. It takes no berth and does not follow. */
export async function buildProbeAboard(
  pool: pg.Pool,
  playerId: string,
  crusaderId: string,
  opts: { nowMs?: number; level?: ProbeLevel; timeScale?: number } = {},
): Promise<{ probeId: string; level: ProbeLevel }> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [crusaderId], owner: playerId, port: true });
    const carrier = await commandWorkshops(client, playerId, crusaderId, notices.crusaderBuildProbesAboard);
    if (!atRest(carrier)) throw new CommandError('not_available', notices.waitFlyingColonyStop);
    if (carrier.hover_body_id) await assertOffSiege(client, carrier.hover_body_id);
    await settleStore(client, carrier, nowMs);
    const stock: Record<string, number> = { ...(carrier.crusader_stock ?? {}) };
    const engine = String(carrier.engine_type ?? 'cold');
    // A probe burns any fuel. The ship's own comes first, as for a hull.
    const fuels = [engine, ...FUEL_ORDER_DEFAULT.filter(type => type !== engine)];
    const { probeId, level, hull } = await assembleProbe(client, {
      quota: (await carrierProbeQuotas(client, [crusaderId], nowMs, opts.timeScale)).get(crusaderId)!,
      async draw(resource, tons, whole) {
        const drawn = drawable(stock[resource] ?? 0, tons, whole);
        const left = (stock[resource] ?? 0) - drawn;
        if (left > 1e-9) stock[resource] = left;
        else delete stock[resource];
        return drawn;
      },
      fuels,
      fuelAboard: fuels.reduce((sum, type) => sum + (stock[`fuel_${type}`] ?? 0), 0),
      at: { x: carrier.x, y: carrier.y, status: 'idle', bodyId: null, shipId: crusaderId },
    }, playerId, opts.level, nowMs);
    await client.query('UPDATE ships SET crusader_stock=$2 WHERE id=$1', [crusaderId, stock]);
    await settleStore(client, carrier, nowMs);
    await rebaseShipDrain(client, hull, nowMs, 'tank');
    await contactAtRest(client, probeId, nowMs);
    return { probeId, level };
  });
}

/**
 * W1 : configure l'ordre de consommation multi-fuel d'une SONDE (§10).
 */
export async function setProbeFuelOrder(
  pool: pg.Pool,
  playerId: string,
  probeId: string,
  order: string[],
  nowMs=gameNow(),
): Promise<void> {
  const valid=order.every(t=>(FUEL_ORDER_DEFAULT as readonly string[]).includes(t));
  if(!valid||order.length!==FUEL_ORDER_DEFAULT.length||new Set(order).size!==order.length){
    throw new CommandError('not_available',notices.setDrawOrderEachFuel);
  }
  return orderTransaction(pool, async (client) => {
    await lockGround(client,{hulls:[probeId],owner:playerId,port:true});
    const ship=await lockOwnedShip(client,playerId,probeId);
    if(ship.hull_category!=='probe')throw new CommandError('not_available',notices.probesCarryMixedReserves);
    if(ship.transfer_target_id)throw new CommandError('not_available',notices.completeOrCancelAnchorTransfer);
    requireLiveProbe(ship,nowMs);
    await selectFuelReserve(client,ship,order,nowMs);
    await refreshOrbit(client,ship,nowMs);
  });
}

/**
 * Scoop stellaire (décision responsable 2026-07-20) : une sonde à ≤ 8 pc
 * d'une étoile refait le PLEIN directement — au prix de sa coque
 * (10 HP par scoop [TUNE]). À 0 HP, la sonde est DÉTRUITE. Le réservoir
 * prend le type de l'étoile scoopée.
 */
export async function scoopProbeFuel(
  pool: pg.Pool,
  playerId: string,
  probeId: string,
  opts: { nowMs?: number; acceptLoss?: boolean } = {},
): Promise<{ destroyed: boolean; hp: number; fuelUnits: number }> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [probeId], owner: playerId, port: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
      [probeId],
    );
    const probe = rows[0];
    if (!probe) throw new CommandError('not_found', notices.probeNotFound);
    if (probe.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandProbe);
    }
    await assertShipFree(client, probeId);
    if (probe.hull_category !== 'probe') {
      throw new CommandError('not_available', notices.probesScoopFuelStar);
    }
    if (!['hovering', 'idle'].includes(probe.status)) {
      throw new CommandError('not_available', notices.stopProbeOrHoverScooping);
    }
    requireLiveProbe(probe,nowMs);
    await requireClearLines(client,[probe]);
    const pos = shipPosition(probe, nowMs);
    const { rows: stars } = await client.query(
      `SELECT id, star_fuel_type FROM bodies
       WHERE body_type = 'star' AND star_fuel_type IS NOT NULL
         AND (x - $1)^2 + (y - $2)^2 <= $3^2
       ORDER BY (x - $1)^2 + (y - $2)^2, id LIMIT 1`,
      [pos.x, pos.y, PROBE.scoopRangePc],
    );
    if (!stars[0]) {
      throw new CommandError(
        'not_available',
        notices.scoopRange(PROBE.scoopRangePc),
      );
    }
    const { hp } = evalShipHull(probe, nowMs);
    const newHp = hp - PROBE.scoopHullDamage;
    if (newHp <= 0) {
      // A ship near its limit can cross the loss threshold after the last poll.
      if (opts.acceptLoss !== true) {
        throw new CommandError('not_available', notices.insufficientHullConfirmLossProbe);
      }
      // Le scoop de trop : la coque cède, la sonde est perdue.
      await client.query(`DELETE FROM ships WHERE id = $1`, [probeId]);
      await refreshOrbit(client,probe,nowMs);
      return { destroyed: true, hp: 0, fuelUnits: 0 };
    }
    // W1 multi-fuel : le scoop remplit le SLOT du type de l'étoile
    // jusqu'à la capacité restante — les autres slots sont préservés.
    const slots = evaluatedSlots(probe,nowMs);
    const others = totalFuelUnits(slots) - (slots[stars[0].star_fuel_type] ?? 0);
    slots[stars[0].star_fuel_type] = Math.max(0, PROBE.tankU - others);
    await client.query(
      `UPDATE ships SET fuel = $2, fuel_rate_u_per_day = 0,
          fuel_as_of = to_timestamp($3 / 1000.0),
          hull_hp = $4, hull_as_of = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [probeId, JSON.stringify(slots), nowMs, newHp],
    );
    // Replanifie le drain de survol sur le réservoir plein.
    const { rows: fresh } = await client.query(
      `SELECT * FROM ships WHERE id = $1`,
      [probeId],
    );
    if (fresh[0] && !(await refreshOrbit(client,fresh[0],nowMs))) {
      await rebaseShipDrain(client, fresh[0], nowMs, 'tank');
    }
    return { destroyed: false, hp: newHp, fuelUnits: PROBE.tankU };
  });
}

/**
 * W3 — ancrage & transfert (MASTER_PLAN W3, JOURNAL 2026-07-21) : une
 * sonde L3 (tanker) ancrée à une coque, LES DEUX À L'ARRÊT EN OPENSPACE
 * (sonde `idle` strict ; receveur `idle`, ou `stranded` hors survol —
 * le sauvetage au vide est LE cas d'usage), à ≤ FUEL_TRANSFER_RADIUS_PC.
 * Le type donné = TYPE MOTEUR du receveur (W2). Débit 20 u/h-jeu [TUNE],
 * règlement au BORD (`fuel_transfer_complete`), annulation PRO-RATA.
 * Sonde→sonde INTERDIT ; 1 sonde ancrée par receveur (accessoire W6 → 2) ;
 * v1 entre VOS coques. Pendant le transfert : cible valide attaque 0
 * (hook P5) — flag dérivé de transfer_target_id.
 */
export async function anchorTransferFuel(
  pool: pg.Pool,
  playerId: string,
  probeId: string,
  opts: { toShipId: string; units: number; nowMs?: number; timeScale?: number },
): Promise<{ endsAt: Date; unitsPlanned: number; fuelType: string }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  if (probeId === opts.toShipId) {
    throw new CommandError('not_available', notices.probeCannotRefuelItself);
  }
  if (!(opts.units > 0)) {
    throw new CommandError('not_available', notices.positiveFuelRequired);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [probeId, opts.toShipId], owner: playerId, port: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE`,
      [[probeId, opts.toShipId]],
    );
    const probe = rows.find((r) => r.id === probeId);
    const target = rows.find((r) => r.id === opts.toShipId);
    if (!probe || !target) throw new CommandError('not_found', notices.shipNotFound);
    if (probe.owner_id !== playerId || target.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.commandBothShipsTransferFuel);
    }
    await assertShipFree(client, probe.id);
    await assertShipFree(client, target.id);
    if (probe.hull_category !== 'probe' || Number(probe.probe_level ?? 1) < 3) {
      throw new CommandError('not_available', notices.level3TankerProbeAnchor);
    }
    requireLiveProbe(probe,nowMs);
    if(target.nox_work||target.harvesting_star_id||target.follow_ship_id){
      throw new CommandError('not_available',notices.stopStellarCollectionOrRelease);
    }
    if (probe.status !== 'idle') {
      throw new CommandError(
        'not_available',
        notices.stopTankerProbeOpenSpace,
      );
    }
    if (probe.transfer_target_id) {
      throw new CommandError('not_available', notices.probeAlreadyTransferringFuel);
    }
    if (target.hull_category === 'probe') {
      throw new CommandError('not_available', notices.tankerProbeCannotRefuelAnother);
    }
    if (target.hull_category === 'personal') {
      throw new CommandError('not_available', notices.hullNoFuelTank);
    }
    const strandedInVoid = target.status === 'stranded' && !target.hover_body_id;
    if (target.status !== 'idle' && !strandedInVoid) {
      throw new CommandError(
        'not_available',
        notices.receivingShipBeStationaryOpen,
      );
    }
    const a = shipPosition(probe, nowMs);
    const b = shipPosition(target, nowMs);
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (distance > FUEL_TRANSFER_RADIUS_PC + 1e-9) {
      throw new CommandError(
        'not_available',
        notices.anchorDistance(distance.toFixed(2), FUEL_TRANSFER_RADIUS_PC),
      );
    }
    const { rows: anchored } = await client.query(
      `SELECT count(*)::int AS n FROM ships WHERE transfer_target_id = $1`,
      [target.id],
    );
    // W6 : le « système de ravitaillement avancé » double les ancrages.
    const targetAccessories: string[] = Array.isArray(target.accessories)
      ? target.accessories
      : [];
    const maxAnchored = targetAccessories.includes('advanced_refueling_system')
      ? MAX_ANCHORED_PROBES_ADVANCED
      : MAX_ANCHORED_PROBES;
    if (anchored[0].n >= maxAnchored) {
      throw new CommandError(
        'not_available',
        notices.anchorLimit(maxAnchored),
      );
    }
    // Type donné = MOTEUR du receveur (W2) ; les coques héritées non
    // typées retombent sur leur slot actif (annoncé).
    const fuelType = String(target.engine_type ?? evalShipFuel(target, nowMs).type);
    const probeSlots = evaluatedSlots(probe,nowMs);
    const donorAvail = Math.max(0, probeSlots[fuelType] ?? 0);
    if (donorAvail <= 1e-9) {
      throw new CommandError(
        'insufficient_resources',
        notices.tankerFuelMissing(fuelType),
      );
    }
    const targetTankU = effectiveTankU(
      HULLS[`${target.hull_category}_${target.hull_size}` as `${HullCategory}_${HullSize}`]
        ?.tankU ?? 0,
      target.upgrades,
    );
    await settleWinch(client, target, nowMs);
    const targetTank = evalShipFuel(target, nowMs);
    const capLeft = Math.max(0, targetTankU - targetTank.units);
    if (capLeft <= 1e-9) {
      throw new CommandError('not_available', notices.receivingTankAlreadyFull);
    }
    // Montant PLANIFIÉ borné au départ (donneur/capacité) — le règlement
    // refait les min au bord (le drain de la sonde court pendant le pompage).
    const unitsPlanned = Math.min(opts.units, donorAvail, capLeft);
    const gameHours = unitsPlanned / PROBE.transferUPerHour;
    const endsAt = crossingTime(nowMs + (gameHours * 3_600_000) / timeScale,nowMs);
    await client.query(
      `UPDATE ships
         SET transfer_target_id = $2, transfer_fuel_type = $3,
             transfer_units = $4, transfer_started_at = to_timestamp($5 / 1000.0)
       WHERE id = $1`,
      [probeId, target.id, fuelType, unitsPlanned, nowMs],
    );
    await enqueue(client, 'fuel_transfer_complete', endsAt, {
      probeId,
      startedAtMs: nowMs,
    });
    return { endsAt, unitsPlanned, fuelType };
  });
}

/**
 * Règlement d'un transfert ancré (bord OU annulation pro-rata) : déplace
 * min(pompé, slot donneur, capacité receveur), libère l'ancre, purge les
 * bords non traités. S'exécute DANS la transaction appelante, sonde déjà
 * verrouillée FOR UPDATE.
 */
export async function settleAnchorTransfer(
  client: pg.PoolClient,
  probe: Record<string, unknown>,
  nowMs: number,
  pumpedUnits: number,
): Promise<{ moved: number; fuelType: string }> {
  const fuelType = String(probe.transfer_fuel_type ?? 'cold');
  const targetId = probe.transfer_target_id as string | null;
  const clearAnchor = async () => {
    await client.query(
      `UPDATE ships
         SET transfer_target_id = NULL, transfer_fuel_type = NULL,
             transfer_units = NULL, transfer_started_at = NULL
       WHERE id = $1`,
      [probe.id],
    );
    await client.query(
      `DELETE FROM events
       WHERE kind = 'fuel_transfer_complete' AND processed_at IS NULL
         AND payload->>'probeId' = $1`,
      [String(probe.id)],
    );
  };
  if (!targetId) {
    // Receveur disparu (ON DELETE SET NULL) : rien à déplacer.
    await clearAnchor();
    return { moved: 0, fuelType };
  }
  const { rows: targets } = await client.query(
    `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
    [targetId],
  );
  const target = targets[0];
  if (!target) {
    await clearAnchor();
    return { moved: 0, fuelType };
  }
  // Donneur : slots évalués (le drain de survol/idle a couru pendant le
  // pompage — règlement de tous les compartiments dans leur ordre).
  const probeSlots = evaluatedSlots(probe,nowMs);
  const donorAvail = Math.max(0, probeSlots[fuelType] ?? 0);
  const targetTankU = effectiveTankU(
    HULLS[`${target.hull_category}_${target.hull_size}` as `${HullCategory}_${HullSize}`]
      ?.tankU ?? 0,
    target.upgrades,
  );
  await settleWinch(client, target, nowMs);
  const targetTank = evalShipFuel(target, nowMs);
  // Preserve the interruption even if the pump beats the fuel alarm.
  if (target.claiming_target_id && !holdsRig(target, targetTank.units)) await releaseClaim(client, target);
  const targetSlots = { ...((target.fuel ?? {}) as Record<string, number>) };
  targetSlots[targetTank.type] = targetTank.units;
  const capLeft = Math.max(0, targetTankU - targetTank.units);
  const moved = Math.max(0, Math.min(pumpedUnits, donorAvail, capLeft));

  probeSlots[fuelType] = donorAvail - moved;
  await client.query(
    `UPDATE ships SET fuel = $2, fuel_rate_u_per_day = 0,
        fuel_as_of = to_timestamp($3 / 1000.0)
     WHERE id = $1`,
    [probe.id, JSON.stringify(probeSlots), nowMs],
  );
  await clearAnchor();

  targetSlots[fuelType] = (targetSlots[fuelType] ?? 0) + moved;
  // Receveur échoué au vide servi : il repart à l'arrêt (idle).
  const targetStatus =
    target.status === 'stranded' && moved > 1e-9 ? 'idle' : target.status;
  await client.query(
    `UPDATE ships SET fuel = $2, fuel_rate_u_per_day = 0,
        fuel_as_of = to_timestamp($3 / 1000.0), status = $4
     WHERE id = $1`,
    [target.id, JSON.stringify(targetSlots), nowMs, targetStatus],
  );
  // Re-armement des drains sur l'état réel (openspace : le réservoir paie).
  for (const id of [String(probe.id), String(target.id)]) {
    const { rows: fresh } = await client.query(
      `SELECT * FROM ships WHERE id = $1`,
      [id],
    );
    if (fresh[0] && ['hovering', 'idle'].includes(fresh[0].status)) {
      await rebaseShipDrain(client, fresh[0], nowMs, 'tank');
    }
  }
  return { moved, fuelType };
}

/** The caller holds the donor lock. Voluntary and combat interruptions
 * both pay for the elapsed game time in the existing transaction. */
export function interruptAnchorTransfer(
  client: pg.PoolClient, probe: ShipRow, nowMs: number, timeScale = config.TIME_SCALE,
) {
  const startedMs = new Date(probe.transfer_started_at).getTime();
  const gameHours = (Math.max(0, nowMs - startedMs) / 3_600_000) * timeScale;
  const pumped = Math.min(Number(probe.transfer_units ?? 0), gameHours * PROBE.transferUPerHour);
  return settleAnchorTransfer(client, probe, nowMs, pumped);
}

/**
 * W3 — annulation d'un transfert ancré par le propriétaire : règlement
 * PRO-RATA (écoulé × débit, bornés donneur/capacité) — l'abandon ne perd
 * pas le carburant déjà pompé.
 */
export async function cancelAnchorTransfer(
  pool: pg.Pool,
  playerId: string,
  probeId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ moved: number; fuelType: string }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [probeId], owner: playerId, fleet: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
      [probeId],
    );
    const probe = rows[0];
    if (!probe) throw new CommandError('not_found', notices.probeNotFound);
    if (probe.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.doNotCommandProbe);
    }
    if (!probe.transfer_target_id && !probe.transfer_started_at) {
      throw new CommandError('not_available', notices.noFuelTransferProgress);
    }
    const r = await interruptAnchorTransfer(client, probe, nowMs, timeScale);
    return r;
  });
}

/**
 * W5 — coque MORPHIQUE (MASTER_PLAN W5, JOURNAL 2026-07-21) : le
 * bouclier climatique n'est plus un accessoire. L'adaptation est une
 * réécriture moléculaire SUR PLACE : TEMPS SEUL (24 h-jeu [TUNE]),
 * aucun coût, aucun atelier, n'importe quel statut à l'ARRÊT. UNE
 * adaptation active à la fois (la fin de morphose écrit {kind} seul) ;
 * les coques multi-boucliers héritées sont conservées jusqu'à leur
 * première morphose (grandfather annoncé). Coque immobilisée pendant la
 * morphose. Sondes exclues (aucun bouclier).
 */
export async function morphShield(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  kind: ShieldKind,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  if (!(SHIELD_KINDS as readonly string[]).includes(kind)) {
    throw new CommandError('not_available', notices.unknownHullAdaptation);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (ship.hull_category === 'probe') {
      throw new CommandError('not_available', notices.probesCannotCarryShields);
    }
    // W9a : la morphose EXIGE la coque métamorphose (accessoire d'office,
    // démontable — décision responsable 2026-07-22).
    const morphAccessories: string[] = Array.isArray(ship.accessories)
      ? ship.accessories
      : [];
    if (!morphAccessories.includes('metamorphic_hull')) {
      throw new CommandError(
        'not_available',
        notices.installMetamorphicHullTryingMorph,
      );
    }
    if (!['docked', 'hovering', 'idle', 'stranded'].includes(ship.status)) {
      throw new CommandError(
        'not_available',
        notices.morphState(ship.status),
      );
    }
    if (ship.nox_work) throw new CommandError('not_available',notices.raiseNoxWinchFirst);
    if (ship.morphing_shield) {
      throw new CommandError('not_available', notices.hullMorphAlreadyProgress);
    }
    if (ship[`shield_${kind}`]) {
      throw new CommandError('not_available', notices.adaptationAlreadyActive);
    }
    const completesAt = new Date(
      nowMs + (SHIELD_MORPH_HOURS * 3_600_000) / timeScale,
    );
    await client.query(
      `UPDATE ships
         SET morphing_shield = $2, morph_started_at = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [shipId, kind, nowMs],
    );
    await enqueue(client, 'shield_morph_complete', completesAt, {
      shipId,
      startedAtMs: nowMs,
    });
    return { completesAt };
  });
}


/**
 * W8c — docks VOLANTS : une coque s'amarre au CRUSADER (3 spaceports L3
 * figés → 6 S / 6 M / 6 L), les deux À L'ARRÊT à ≤ 1 pc. À bord :
 * réservoir GELÉ et équipage nourri par l'hôte (« comme au sol » — les
 * équipages invités pèsent sur le stock du bord via crusader_daily).
 * Sondes/personnel/Crusader exclus ; v1 entre VOS coques.
 */
export async function dockAtCrusader(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  crusaderId: string,
  opts: { nowMs?: number } = {},
): Promise<{ docked: true }> {
  if (shipId === crusaderId) {
    throw new CommandError('not_available', notices.cannotDockWithSelf);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [shipId, crusaderId], owner: playerId, port: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE`,
      [[shipId, crusaderId]],
    );
    const guest = rows.find((r) => r.id === shipId);
    const host = rows.find((r) => r.id === crusaderId);
    if (!guest || !host) throw new CommandError('not_found', notices.shipNotFound);
    if (guest.owner_id !== playerId || host.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.commandBothShipsDockCrusader);
    }
    if (guest.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
    if (guest.follow_ship_id) throw new CommandError('not_available',notices.leaveCarrierFirst);
    await requirePortMovement(client,guest,nowMs);
    await requirePortMovement(client,host,nowMs);
    await requireClearLines(client,[guest,host]);
    if (guest.nox_work || guest.claiming_target_id || guest.harvesting_star_id) {
      throw new CommandError('not_available',notices.stopCurrentOperationJoiningCarrier);
    }
    await requireLaunchCrew(client, guest);
    if (!isCrusader(host.hull_category, host.hull_size) || !host.crusader_infra) {
      throw new CommandError('not_available', notices.selectCrusaderAsCarrier);
    }
    if (['probe', 'personal'].includes(guest.hull_category)) {
      throw new CommandError('not_available', notices.hullCannotDockCrusader);
    }
    if (isCrusader(guest.hull_category, guest.hull_size)) {
      throw new CommandError('not_available', notices.crusaderCannotDockAnotherCrusader);
    }
    if (!['idle', 'hovering'].includes(guest.status)) {
      throw new CommandError('not_available', notices.boardingState(guest.status));
    }
    if (!['idle', 'hovering'].includes(host.status)) {
      throw new CommandError('not_available', notices.waitCrusaderStopOrHover);
    }
    const d = Math.hypot(guest.x - host.x, guest.y - host.y);
    if (d > 1 + 1e-9) {
      throw new CommandError('not_available', notices.boardingDistance(d.toFixed(2)));
    }
    // Capacité par taille (balances séparées, canon warehouse).
    const docks = crusaderDocks();
    const { rows: aboard } = await client.query(
      `SELECT hull_size, count(*)::int AS n FROM ships
       WHERE follow_ship_id = $1 AND status = 'docked'
       GROUP BY hull_size`,
      [crusaderId],
    );
    const used: Record<string, number> = { s: 0, m: 0, l: 0 };
    for (const a of aboard) used[a.hull_size] = a.n;
    const size = String(guest.hull_size) as 's' | 'm' | 'l';
    if ((used[size] ?? 0) + 1 > docks[size]) {
      throw new CommandError(
        'not_available',
        notices.boardingDocks(size.toUpperCase(), used[size], docks[size]),
      );
    }
    await client.query(
      `UPDATE ships
         SET status = 'docked', docked_body_id = NULL, docked_at = NULL,
             hover_body_id = NULL, follow_ship_id = $2,
             x = $3, y = $4
       WHERE id = $1`,
      [shipId, crusaderId, host.x, host.y],
    );
    // À bord : réservoir GELÉ, équipage nourri par l'hôte.
    const { rows: fresh } = await client.query(`SELECT * FROM ships WHERE id = $1`, [shipId]);
    await rebaseShipDrain(client, fresh[0], nowMs, 'none', { survivalServed: true });
    await wakeCarrier(client,host.id,nowMs);
    await refreshOrbit(client,guest,nowMs);
    await leaveProgramme(client, shipId);
    return { docked: true };
  });
}


/**
 * W8d — flotte-suiveuse : une coque se met EN SURVOL du Crusader
 * (≤ 1 pc, les deux à l'arrêt) — elle consomme « comme au sol » sur SES
 * ressources (réservoir gelé, le bord paie le survol via crusader_daily
 * [TUNE-v1 : déduction quotidienne partielle si le stock manque,
 * annoncée]) et SUIT ses déplacements (positions synchronisées aux
 * arrivées — philosophie lazy, annoncé). Sondes exclues du service ;
 * v1 entre VOS coques.
 */
export async function hoverAtCrusader(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  crusaderId: string,
  opts: { nowMs?: number } = {},
): Promise<{ hovering: true }> {
  if (shipId === crusaderId) {
    throw new CommandError('not_available', notices.cannotEscortSelf);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    await lockGround(client, { hulls: [shipId, crusaderId], owner: playerId, port: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE`,
      [[shipId, crusaderId]],
    );
    const guest = rows.find((r) => r.id === shipId);
    const host = rows.find((r) => r.id === crusaderId);
    if (!guest || !host) throw new CommandError('not_found', notices.shipNotFound);
    if (guest.owner_id !== playerId || host.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.commandBothShipsEscortCrusader);
    }
    if (guest.follow_ship_id) throw new CommandError('not_available',notices.leaveCarrierFirst);
    await requirePortMovement(client,guest,nowMs);
    await requirePortMovement(client,host,nowMs);
    await requireClearLines(client,[guest,host]);
    if (guest.nox_work || guest.claiming_target_id || guest.harvesting_star_id) {
      throw new CommandError('not_available',notices.stopCurrentOperationJoiningCarrier);
    }
    await requireLaunchCrew(client, guest);
    if (!isCrusader(host.hull_category, host.hull_size) || !host.crusader_infra) {
      throw new CommandError('not_available', notices.selectCrusaderAsCarrier);
    }
    if (['probe', 'personal'].includes(guest.hull_category)) {
      throw new CommandError('not_available', notices.hullCannotEscortCrusader);
    }
    if (isCrusader(guest.hull_category, guest.hull_size)) {
      throw new CommandError('not_available', notices.crusaderCannotEscortAnotherCrusader);
    }
    if (!['idle', 'hovering'].includes(guest.status)) {
      throw new CommandError('not_available', notices.boardingState(guest.status));
    }
    if (!['idle', 'hovering'].includes(host.status)) {
      throw new CommandError('not_available', notices.waitCrusaderStopOrHover);
    }
    const d = Math.hypot(guest.x - host.x, guest.y - host.y);
    if (d > ESCORT_RANGE_PC + 1e-9) {
      throw new CommandError('not_available', notices.escortDistance(d.toFixed(2)));
    }
    await attachEscort(client, guest, host, nowMs);
    await contactAtRest(client, shipId, nowMs);
    await leaveProgramme(client, shipId);
    return { hovering: true };
  });
}

/** Into the orbit of an own world the carrier is stopped over, or into open
 * space. The caller has checked the right to leave. */
async function leaveCarrier(
  client: pg.PoolClient, ship: pg.QueryResultRow, nowMs: number,
  orbit?: pg.QueryResultRow,
) {
  if (ship.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
  if (orbit) {
    await client.query(
      `UPDATE ships SET status='hovering',follow_ship_id=NULL,docked_at=NULL,
        hover_body_id=$2,x=$3,y=$4 WHERE id=$1`,
      [ship.id,orbit.id,orbit.x,orbit.y],
    );
    await recomputePlanetRates(client,orbit.id,nowMs);
  } else {
    const fresh=await dropFromCarrier(client,ship,nowMs);
    await rebaseShipDrain(client, fresh, nowMs, 'tank');
  }
  await contactAtRest(client, ship.id, nowMs);
  await leaveProgramme(client, ship.id);
}

/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 | docs/DAT.md §14.84 */
/** An escort kept behind separates under the same conditions as by hand. */
async function keepAtDeparture(
  client: pg.PoolClient, playerId: string, guest: pg.QueryResultRow,
  host: pg.QueryResultRow, nowMs: number,
) {
  await requireLaunchCrew(client, guest);
  await requirePortMovement(client, guest, nowMs);
  await requireFlightStores(client, guest as ShipRow, nowMs);
  const { rows: [body] } = host.status === 'hovering' && host.hover_body_id ? await client.query(
    "SELECT id,x,y FROM bodies WHERE id=$1 AND owner_id=$2 AND body_type='planet' AND NOT (coalesce(config,'{}'::jsonb) @> '{\"annihilated\":true}'::jsonb)",
    [host.hover_body_id, playerId],
  ) : { rows: [] };
  await leaveCarrier(client, guest, nowMs, body && host.x === body.x && host.y === body.y ? body : undefined);
}

/** Ordinary separation follows the host even in flight. Orbital release
 * instead reserves a specific stationary carrier and its current home.
 * Take the world first, then both hull locks in deterministic order. */
export async function undockFromCrusader(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; orbitBodyId?: string; crusaderId?: string } = {},
): Promise<{ status: string }> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    if (!!opts.orbitBodyId !== !!opts.crusaderId) {
      throw new CommandError('not_available', notices.specifyBothCarrierWorld);
    }
    await lockGround(client, { hulls: [shipId, opts.crusaderId], ports: [opts.orbitBodyId], owner: playerId, port: true,
      near: () => carrierPoint(client, shipId, nowMs),
      moved: notices.shipNoCarrier });
    const body = opts.orbitBodyId ? (await client.query(
      "SELECT id,owner_id,x,y FROM bodies WHERE id=$1 AND body_type='planet' AND NOT (coalesce(config,'{}'::jsonb) @> '{\"annihilated\":true}'::jsonb) FOR UPDATE",
      [opts.orbitBodyId],
    )).rows[0] : null;
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!ship.follow_ship_id || !['docked', 'hovering'].includes(ship.status)) {
      throw new CommandError('not_available', notices.shipNoCarrier);
    }
    await requireLaunchCrew(client, ship, nowMs);
    await requirePortMovement(client,ship,nowMs);
    await requireFlightStores(client,ship,nowMs);
    if (opts.orbitBodyId) {
      if (!body || body.owner_id !== playerId || ship.follow_ship_id !== opts.crusaderId) {
        throw new CommandError('not_available', notices.checkCarrierHomeOrbit);
      }
      const host=await carrierFor(client,ship,nowMs,true);
      if (host.status !== 'hovering' || host.hover_body_id !== body.id ||
          host.x !== body.x || host.y !== body.y) {
        throw new CommandError('not_available', notices.carrierNoLongerOrbit);
      }
    }
    await leaveCarrier(client, ship, nowMs, opts.orbitBodyId ? body : undefined);
    return { status: opts.orbitBodyId ? 'hovering' : 'idle' };
  });
}

/**
 * Expédie la PREMIÈRE sonde disponible en survol de ce monde (ordre de
 * construction). Refus explicite s'il n'y en a aucune.
 */
export async function sendProbe(
  pool: pg.Pool,
  playerId: string,
  planetId: string,
  dest: { x: number; y: number },
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ probeId: string; arrivesAt: Date }> {
  const { rows: candidates } = await pool.query<{ id: string }>(
    `SELECT id FROM ships
     WHERE owner_id = $1 AND hull_category = 'probe'
       AND status = 'hovering' AND hover_body_id = $2
       AND line_course->'held' IS NULL
     ORDER BY created_at, id LIMIT 1`,
    [playerId, planetId],
  );
  if (!candidates[0]) {
    // 'not_available' (409) — le code dédié exigerait d'étendre l'union
    // CommandError dans planets.ts, chantier en cours du responsable.
    throw new CommandError(
      'not_available',
      notices.noProbeHoveringHereBuild,
    );
  }
  const move = await moveShip(pool, playerId, candidates[0].id, dest, opts);
  return { probeId: candidates[0].id, arrivesAt: move.arrivesAt };
}

/** Verrouille un vaisseau et vérifie sa propriété. */
async function lockOwnedShip(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<Record<string, any>> {
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) throw new CommandError('not_found', notices.shipNotFound);
  if (ship.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.doNotCommandShip);
  }
  await assertShipFree(client, shipId);
  await assertShipUnlisted(client, shipId);
  if (ship.docked_body_id) await assertOffSiege(client, ship.docked_body_id);
  return ship;
}

/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §4–§5 | docs/DESIGN_GUIDE.md §6/§8.5–§8.7. */
import { MIN_CREW } from '@atg/shared';
import {
  checkBerth, completeLanding, lockStationedShip, requireCrewForFlight as requireLaunchCrew,
  requirePortMovement, requireVesselAccess, selectWarehouse,
} from './diplomacyPorts.js';
import { privilegesAt as portPrivileges, requireWorld as requireHomePort } from './diplomacyCore.js';
import { requireOpenQuay } from './quay.js';
import { openBerthSql, quayOpensAt, rateSql, serviceRateOf } from './serviceRates.js';

/** Body → ship lock order serializes competing landings on the last dock.
 * Use current foreign policy, reserves, landing wear and visitor dwell. */
export async function landShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ bodyId: string }> {
  return manualService(pool, shipId, (client) => landOnClient(client, playerId, shipId, opts));
}

export async function landOnClient(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; timeScale?: number; sale?: PortOrder } = {},
): Promise<{ bodyId: string }> {
  const nowMs = opts.nowMs ?? gameNow();
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  await lockGround(client, { hulls: [shipId], owner: playerId, port: true });
  // La PROPRIÉTÉ se vérifie avant tout état (§10 : pas d'oracle d'état
  // sur la coque d'autrui) ; lockOwnedShip la re-vérifie sous verrou.
  const { rows: pre } = await client.query(
    `SELECT owner_id, hover_body_id FROM ships WHERE id = $1`,
    [shipId],
  );
  if (!pre[0]) throw new CommandError('not_found', notices.shipNotFound);
  if (pre[0].owner_id !== playerId) {
    throw new CommandError('forbidden', notices.doNotCommandShip);
  }
  if (!pre[0].hover_body_id) {
    throw new CommandError('not_available', notices.hoverOverPlanetLanding);
  }
  const { rows: bodies } = await client.query(
    `SELECT id, owner_id, body_type FROM bodies WHERE id = $1 FOR UPDATE`,
    [pre[0].hover_body_id],
  );
  const body = bodies[0];
  if (!body || body.body_type !== 'planet') {
    throw new CommandError('not_available', notices.landPlanet);
  }
  const ship = await lockOwnedShip(client, playerId, shipId);
  if (ship.hull_category === 'probe') {
    throw new CommandError('not_available', notices.probesCannotLand);
  }
  // W8 : le CRUSADER ne se pose JAMAIS (GB amendé, 2026-07-21).
  if (isCrusader(ship.hull_category, ship.hull_size)) {
    throw new CommandError('not_available', notices.crusaderCannotLand);
  }
  if (ship.status !== 'hovering' || ship.hover_body_id !== body.id) {
    throw new CommandError('not_available', notices.hoverOverPlanetLanding);
  }
  await requirePortMovement(client, ship, nowMs);
  if (ship.line_course?.held) throw new CommandError('not_available', notices.lineHeld);
  await completeLanding(client, ship, body.id, nowMs, timeScale, opts.sale);
  return { bodyId: body.id };
}

/** Décoller : docked → hovering au-dessus du même monde. */
export async function undockShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
): Promise<{ bodyId: string }> {
  return orderTransaction(pool, async (client) => {
    const ship = await lockStationedShip(client, playerId, shipId);
    if (ship.status !== 'docked' || !ship.docked_body_id) {
      throw new CommandError('not_available', notices.shipNotDocked);
    }
    const nowMs = gameNow();
    await requirePortMovement(client, ship, nowMs);
    await requireLaunchCrew(client, ship, nowMs);
    await surfaceStrike(client, ship, 'takeoff', nowMs);
    await client.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = docked_body_id,
         docked_body_id = NULL, docked_at = NULL
       WHERE id = $1`,
      [shipId],
    );
    if (ship.hull_category === 'personal') await merchantDeparted(client, ship.docked_body_id, nowMs);
    const { rows: over } = await client.query(
      `SELECT owner_id FROM bodies WHERE id = $1`, [ship.docked_body_id],
    );
    // Close any prepaid repair and stay. At home the same rebase
    // chooses whether hover fuel comes from local stock or tanks.
    if (over[0]?.owner_id) await recomputePlanetRates(client, ship.docked_body_id, nowMs);
    if (over[0]?.owner_id !== playerId) {
      await requireFlightStores(client,ship,nowMs);
      await rebaseShipDrain(client, {
        ...ship, status: 'hovering', hover_body_id: ship.docked_body_id, docked_body_id: null,
      }, nowMs, 'tank');
      await armAutoTradeOnHover(client, shipId, nowMs);
    }
    const { contactAtRest } = await import('./combatWatch.js');
    await contactAtRest(client, shipId, nowMs);
    await leaveProgramme(client, shipId);
    return { bodyId: ship.docked_body_id };
  });
}

/**
 * Ravitaillement depuis un monde POSSÉDÉ (GB §13) — à quai, en survol ou
 * échoué au-dessus. À l’étranger, le pilote achète du carburant à la
 * pompe du port, au marché ou par hospitalité. Un échoué ravitaillé
 * repasse en survol. Verrou corps AVANT vaisseau (convention anti-deadlock,
 * DAT §8).
 */
export async function refuelShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { units?: number; nowMs?: number } = {},
): Promise<{ loaded: number; fuelType: string; units: number }> {
  return manualService(pool, shipId, (client) => refuelOnClient(client, playerId, shipId, opts));
}

export async function refuelOnClient(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
  opts: { units?: number; nowMs?: number } = {},
): Promise<{ loaded: number; fuelType: string; units: number }> {
  const nowMs = opts.nowMs ?? gameNow();
  await lockGround(client, { hulls: [shipId], owner: playerId, port: true });
  const { rows: pre } = await client.query(
    `SELECT docked_body_id, hover_body_id FROM ships WHERE id = $1`,
    [shipId],
  );
  if (!pre[0]) throw new CommandError('not_found', notices.shipNotFound);
  const sourceBodyId = pre[0].docked_body_id ?? pre[0].hover_body_id;
  if (!sourceBodyId) {
    throw new CommandError('not_available', notices.dockOrHoverOneWorlds);
  }
  const { rows: bodies } = await client.query(
    `SELECT id, owner_id FROM bodies WHERE id = $1 FOR UPDATE`,
    [sourceBodyId],
  );
  if (!bodies[0] || bodies[0].owner_id !== playerId) {
    throw new CommandError(
      'forbidden',
      notices.refuelWorldOwn,
    );
  }
  await requireWorldService(client,sourceBodyId,'hostSupply',true);
  const ship = await lockOwnedShip(client, playerId, shipId);
  requireLiveCrew(ship,nowMs);
  if (
    (ship.docked_body_id ?? ship.hover_body_id) !== sourceBodyId ||
    !['docked', 'hovering', 'stranded'].includes(ship.status)
  ) {
    throw new CommandError('not_available', notices.refuellingState(ship.status));
  }
  if (ship.hull_category === 'probe' || ship.hull_category === 'personal') {
    throw new CommandError('not_available', notices.hullNoFuelTank);
  }
  // W6 : capacité EFFECTIVE (upgrade réservoir compris).
  const tankU = effectiveTankU(
    HULLS[`${ship.hull_category}_${ship.hull_size}` as `${HullCategory}_${HullSize}`]
      ?.tankU ?? 0,
    ship.upgrades,
  );
  const tank = evalShipFuel(ship, nowMs);
  const resource = `fuel_${tank.type}`;
  const capLeft = tankU - tank.units;
  const want = Math.min(opts.units ?? Number.POSITIVE_INFINITY, capLeft);
  if (want <= 1e-9) {
    throw new CommandError('not_available', notices.fuelTankAlreadyFull);
  }
  await followWorks(client, sourceBodyId, nowMs);
  const { rows: stockRows } = await client.query(
    `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
     WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
    [sourceBodyId, resource],
  );
  const available = stockRows[0]
    ? evalLazy(
        {
          amount: stockRows[0].amount_t,
          ratePerDay: stockRows[0].rate_t_per_day,
          asOfMs: new Date(stockRows[0].as_of).getTime(),
        },
        nowMs,
        config.TIME_SCALE,
        { min: 0 },
      )
    : 0;
  const take = Math.min(want, available);
  if (take <= 1e-9) {
    throw new CommandError(
      'insufficient_resources',
      notices.localStockMissing(resource),
    );
  }
  await client.query(
    `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
     WHERE body_id = $1 AND resource = $2`,
    [sourceBodyId, resource, available - take, nowMs],
  );
  if (ship.status === 'stranded') {
    await client.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = $2
       WHERE id = $1`,
      [shipId, sourceBodyId],
    );
  }
  // Réservoir écrit figé ; le rebase planétaire qui suit décide de la
  // vraie cible (servi par le stock, ou réservoir si le monde est à sec).
  await rebaseShipDrain(client, ship, nowMs, 'none', {
    setUnits: tank.units + take,
  });
  await recomputePlanetRates(client, sourceBodyId, nowMs);
  return { loaded: take, fuelType: tank.type, units: tank.units + take };
}

/**
 * Avitaillement de SURVIE (GB §6/§7, DG §3.5) : depuis SON monde
 * (à quai, en survol, ou échoué — miroir du ravitaillement fuel), les
 * réserves de la coque se remplissent jusqu'à sa capacité pour les peuples à
 * bord (DG §4.2) : aliments cultivés pour les Vess, vivres ordinaires pour les
 * humains, piles pour les Forged. Les jours de repas cultivés qui manquent
 * sont comblés par des vivres ordinaires et du silicium. Partiel si le stock manque ; refusé sans équipage (capacité
 * nulle) ou si tout est déjà plein.
 */
const SMALLEST_LOAD_T = 1e-9;
export async function provisionShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number } = {},
): Promise<{ loaded: Supplies; stores: ShipStores }> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const ship=await lockStationedShip(client,playerId,shipId,notices.noMatchingMobileBerthCheck);
    await requirePortMovement(client,ship,nowMs);
    await requireClearLines(client,[ship]);
    const host=ship.follow_ship_id?await carrierFor(client,ship,nowMs,true):null;
    const sourceBodyId=ship.docked_body_id??ship.hover_body_id;
    if(!host){
      if(!sourceBodyId)throw new CommandError('not_available',notices.dockOrHoverOneWorldsTake);
      const {rows:[world]}=await client.query('SELECT owner_id FROM bodies WHERE id=$1 FOR UPDATE',[sourceBodyId]);
      if(world?.owner_id!==playerId)throw new CommandError('forbidden',notices.takeProvisionsWorldOwn);
      await requireWorldService(client,sourceBodyId,'hostSupply',true);
      if(!['docked','hovering','stranded'].includes(ship.status))
        throw new CommandError('not_available',notices.provisioningState(ship.status));
    }
    if (host) await settleStore(client, host, nowMs);
    const mobileStock={...host?.crusader_stock};
    if (ship.hull_category === 'probe' || ship.hull_category === 'personal') {
      throw new CommandError('not_available', notices.hullCannotCarryProvisions);
    }
    const officers = await readCrew(client, shipId);
    const crew = mouthsAboard(ship, officers);
    const days = ratedDays({ hullCategory: ship.hull_category, hullSize: ship.hull_size,
      accessories: Array.isArray(ship.accessories) ? ship.accessories : [] });
    if (!days || crewSize(officers) <= 0) {
      throw new CommandError('not_available', notices.noCrewAboardProvision);
    }
    const sv = evalShipSurvival(ship, nowMs);
    const wanted = SUPPLY_KEYS.map(supplyResource);
    const available: Record<string, number> = {};
    if (!host) await followWorks(client, sourceBodyId, nowMs);
    if (host) for (const resource of wanted) available[resource] = Math.max(0, Number(mobileStock[resource] ?? 0));
    else {
      const { rows } = await client.query(
        `SELECT resource, amount_t, rate_t_per_day, as_of FROM planet_stock
         WHERE body_id = $1 AND resource = ANY($2::text[]) ORDER BY resource FOR UPDATE`, [sourceBodyId, wanted]);
      for (const row of rows) available[row.resource] = evalLazy(
        { amount: row.amount_t, ratePerDay: row.rate_t_per_day, asOfMs: new Date(row.as_of).getTime() },
        nowMs, config.TIME_SCALE, { min: 0 });
    }
    const loaded: Supplies = { food_1: 0, food_2: 0, food_3: 0, water: 0, oxygen: 0, cells: 0 };
    const aboard = () => Object.fromEntries(SUPPLY_KEYS.map((key) => [key, (sv[key] ?? 0) + loaded[key]])) as Supplies;
    let short = false;
    const load = async (key: SupplyKey, want: number) => {
      if (want <= SMALLEST_LOAD_T) return;
      short = true;
      const resource = supplyResource(key), take = Math.min(want, available[resource] ?? 0);
      if (take <= SMALLEST_LOAD_T) return;
      available[resource]! -= take;
      loaded[key] = take;
      if (host) mobileStock[resource] = available[resource];
      else await client.query(
        `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
         WHERE body_id = $1 AND resource = $2`, [sourceBodyId, resource, available[resource], nowMs]);
    };
    // The meals of a full reserve, chosen as at the table: the fine food of each
    // people, then staple rations, then what the other people leaves. What is
    // already aboard counts first, and the whole never passes the rated days.
    // @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2
    const meals = crewMeals(crew);
    if (mealDays(sv, meals) < days * (1 - 1e-9)) {
      short = true;
      const { draw } = packMeals(Object.fromEntries(FOODS.map((food) =>
        [food, (sv[food] ?? 0) + (available[food] ?? 0)])), meals, days);
      for (const food of [...DINERS.map((diner) => FINE_FOOD[diner]), STAPLE_FOOD])
        await load(food, Math.min((draw[food] ?? 0) - (sv[food] ?? 0), foodRoom(aboard(), meals, days, food)));
    }
    for (const key of ['water', 'oxygen', 'cells'] as const) await load(key, supplyRoom(sv, crew, days, key));
    if (!short) throw new CommandError('not_available', notices.shipAlreadyFullyProvisioned);
    if (SUPPLY_KEYS.every((key) => loaded[key] <= SMALLEST_LOAD_T))
      throw new CommandError('insufficient_resources', notices.noSuitableProvisionsRemainPort);
    // Provisions écrites figées ; le rebase planétaire qui suit décide du
    // vrai taux (servi par le stock en survol, ou horloge armée).
    const set: Partial<Supplies> = {};
    for (const key of SUPPLY_KEYS) if (loaded[key] > 0) set[key] = (sv[key] ?? 0) + loaded[key];
    const stores = await rebaseShipSurvival(client, ship, nowMs, { set });
    if (host) {
      await client.query('UPDATE ships SET crusader_stock=$2 WHERE id=$1', [host.id,mobileStock]);
      await settleStore(client, host, nowMs);
    }
    else await recomputePlanetRates(client, sourceBodyId, nowMs);
    return { loaded, stores };
  });
}

/**
 * Transfert de carburant vaisseau→vaisseau (GB §13) : v1 entre VOS coques,
 * à ≤ FUEL_TRANSFER_RADIUS_PC [TUNE-GAP], même type de carburant, cap du
 * réservoir receveur, instantané [TUNE-v1]. Un receveur échoué repart en
 * survol (ou à l'arrêt dans le vide). Verrouillage des deux coques par id
 * CROISSANT (anti-deadlock).
 */
export async function transferFuel(
  pool: pg.Pool,
  playerId: string,
  fromShipId: string,
  opts: { toShipId: string; units: number; nowMs?: number },
): Promise<{ transferred: number; fuelType: string }> {
  return manualService(pool, fromShipId, (client) => shareFuelOnClient(client, playerId, fromShipId, opts));
}

export async function shareFuelOnClient(
  client: pg.PoolClient,
  playerId: string,
  fromShipId: string,
  opts: { toShipId: string; units: number; nowMs?: number },
): Promise<{ transferred: number; fuelType: string }> {
  const nowMs = opts.nowMs ?? gameNow();
  if (fromShipId === opts.toShipId) {
    throw new CommandError('not_available', notices.shipCannotRefuelItself);
  }
  if (!(opts.units > 0)) {
    throw new CommandError('not_available', notices.enterAmountGreaterThanZero);
  }
  const rows = await lockWithCarriers(client, [fromShipId, opts.toShipId], notices.noMatchingMobileBerthCheck, { owner: playerId, port: true });
  const from = rows.find((r) => r.id === fromShipId);
  const to = rows.find((r) => r.id === opts.toShipId);
  if (!from || !to) throw new CommandError('not_found', notices.shipNotFound);
  if (from.owner_id !== playerId || to.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.commandBothShipsTransferFuel);
  }
  for (const s of [from, to]) {
    await assertShipFree(client, s.id);
    if (s.follow_ship_id) {
      const leader=await carrierFor(client,s,nowMs,true);
      Object.assign(s,shipPosition(leader,nowMs));
    }
    if (s.docked_body_id) await assertOffSiege(client, s.docked_body_id);
    if (!['docked', 'hovering', 'idle', 'stranded'].includes(s.status)) {
      throw new CommandError('not_available',
        s.status === 'transit' ? notices.fuelPromisedToTrip : notices.transferState(s.status));
    }
    if (s.hull_category === 'probe' || s.hull_category === 'personal') {
      throw new CommandError('not_available', notices.hullNoFuelTank);
    }
  }
  await requireClearLines(client,[from,to]);
  if(from.nox_work||to.nox_work){
    throw new CommandError('not_available',notices.raiseNoxWinchTransferringFuel);
  }
  if(from.harvesting_star_id||to.harvesting_star_id){
    throw new CommandError('not_available',notices.stopStellarCollectionTransferringFuel);
  }
  await settleWinch(client, from, nowMs);
  await settleWinch(client, to, nowMs);
  const fromTank = evalShipFuel(from, nowMs);
  const toTank = evalShipFuel(to, nowMs);
  // W2 : les slots actifs des coques typées SONT leur type moteur
  // (shipFuelState) — le refus couvre donc moteurs ET carburants.
  if (fromTank.type !== toTank.type) {
    throw new CommandError(
      'not_available',
      notices.transferFuelMismatch(fromTank.type, toTank.type),
    );
  }
  const a = shipPosition(from, nowMs);
  const b = shipPosition(to, nowMs);
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  if (distance > FUEL_TRANSFER_RADIUS_PC + 1e-9) {
    throw new CommandError(
      'not_available',
      notices.transferRange(distance.toFixed(2), FUEL_TRANSFER_RADIUS_PC),
    );
  }
  const toTankU = effectiveTankU(
    HULLS[`${to.hull_category}_${to.hull_size}` as `${HullCategory}_${HullSize}`]
      ?.tankU ?? 0,
    to.upgrades,
  );
  const capLeft = toTankU - toTank.units;
  const take = Math.min(opts.units, fromTank.units, capLeft);
  if (capLeft <= 1e-9) {
    throw new CommandError('not_available', notices.receivingTankAlreadyFull);
  }
  if (take <= 1e-9) {
    throw new CommandError('insufficient_resources', notices.supplyingShipTankEmpty);
  }

  // Receveur échoué : il repart (survol si un monde est dessous, sinon
  // à l'arrêt dans le vide).
  let toStatus = to.status;
  if (to.status === 'stranded' && take > 1e-9) {
    toStatus = to.hover_body_id ? 'hovering' : 'idle';
    await client.query(`UPDATE ships SET status = $2 WHERE id = $1`, [
      to.id,
      toStatus,
    ]);
  }

  // Écritures + re-armement : cible réservoir pour les coques en
  // loitering hors monde possédé ; les survols de MONDES POSSÉDÉS sont
  // rebasés par recomputePlanetRates (le stock décide).
  const ownHoverBodies = new Set<string>();
  const applyDrain = async (
    shipRow: Record<string, unknown>,
    status: string,
    units: number,
  ) => {
    const hoverBodyId = shipRow.hover_body_id as string | null;
    let overOwn = false;
    if (status === 'hovering' && hoverBodyId) {
      const { rows: over } = await client.query(
        `SELECT 1 FROM bodies WHERE id = $1 AND owner_id = $2`,
        [hoverBodyId, playerId],
      );
      overOwn = !!over[0];
      if (overOwn) ownHoverBodies.add(hoverBodyId);
    }
    const target =
      !shipRow.follow_ship_id && !overOwn && (status === 'hovering' || status === 'idle') ? 'tank' : 'none';
    await rebaseShipDrain(
      client,
      shipRow as Parameters<typeof rebaseShipDrain>[1],
      nowMs,
      target,
      { setUnits: units, survivalServed: Boolean(shipRow.follow_ship_id) },
    );
  };
  await applyDrain(from, from.status, fromTank.units - take);
  await applyDrain(to, toStatus, toTank.units + take);
  for (const bodyId of ownHoverBodies) {
    await recomputePlanetRates(client, bodyId, nowMs);
  }
  return { transferred: take, fuelType: fromTank.type };
}

/**
 * Instrumentation §15 (ATG_TEST_ENDPOINTS uniquement — la route n'existe
 * pas hors test) : fixe le réservoir au u près puis RE-ARME le drain selon
 * l'état réel — l'échouage E2E devient déterministe sans attendre des
 * jours réels de drain.
 */
/** Instrumentation E2E (§15) : fixe les HP de coque de SON vaisseau —
 * rebase complet (la réparation d'atelier s'arme aussitôt à quai). */
export async function setShipHullForTest(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  hp: number,
  nowMs = gameNow(),
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    // World before ship, as for the fuel. @spec docs/BACKLOG.md#O6-44 | docs/DAT.md §14.92.
    await lockStationedShip(client, playerId, shipId);
    const ship = await lockOwnedShip(client, playerId, shipId);
    await client.query(
      `UPDATE ships SET hull_hp = $2, hull_as_of = to_timestamp($3 / 1000.0)
       WHERE id = $1`,
      [shipId, Math.max(0, hp), nowMs],
    );
    await rebaseShipDrain(
      client,
      { ...ship, hull_hp: Math.max(0, hp), hull_as_of: new Date(nowMs) },
      nowMs,
      ship.status === 'docked' ? 'none' : 'tank',
    );
    if (ship.status === 'docked' && ship.docked_body_id) {
      await recomputePlanetRates(client, ship.docked_body_id, nowMs);
    }
  });
}

export async function setShipFuelForTest(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { units: number; nowMs?: number },
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    // World before ship, as player orders do: a world recalculation locks in
    // that order. @spec docs/BACKLOG.md#O6-44 | docs/DAT.md §14.92.
    await lockStationedShip(client, playerId, shipId);
    const ship = await lockOwnedShip(client, playerId, shipId);
    let overOwn = false;
    if (ship.status === 'hovering' && ship.hover_body_id) {
      const { rows } = await client.query(
        `SELECT 1 FROM bodies WHERE id = $1 AND owner_id = $2`,
        [ship.hover_body_id, playerId],
      );
      overOwn = !!rows[0];
    }
    if (overOwn) {
      await rebaseShipDrain(client, ship, nowMs, 'none', { setUnits: opts.units });
      await recomputePlanetRates(client, ship.hover_body_id, nowMs);
    } else {
      const target =
        ship.status === 'hovering' || ship.status === 'idle' ? 'tank' : 'none';
      await rebaseShipDrain(client, ship, nowMs, target, { setUnits: opts.units });
    }
  });
}

/**
 * Instrumentation E2E (§15, jamais en prod — route gated
 * ATG_TEST_ENDPOINTS) : téléporte SON vaisseau en survol d'un corps.
 * Les poches de spawn sont disjointes et l'autonomie v1 d'un Cargo S rend
 * le vol inter-poches non déterministe (distance roulée par le seed) —
 * l'atterrissage, lui, reste le VRAI chemin (politique + docks). L'état
 * simulé reste cohérent : drain de survol armé sur le réservoir.
 */
/** Store the hull on its owner's world or in a receiving allied
 * warehouse. Storage frees crew and stops all ship drains. */
export async function warehouseShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; warehouseId?: string } = {},
): Promise<{ bodyId: string; crewReleased: number }> {
  return orderTransaction(pool, client => warehouseOnClient(client, playerId, shipId, opts));
}

export async function warehouseOnClient(
  client: pg.PoolClient, playerId: string, shipId: string,
  opts: { nowMs?: number; warehouseId?: string; sale?: PortOrder },
) {
    const nowMs = opts.nowMs ?? gameNow();
    const ship = await lockStationedShip(client, playerId, shipId);
    // W8 : le CRUSADER ne s'entrepose pas (il ne touche jamais le sol).
    if (isCrusader(ship.hull_category, ship.hull_size)) {
      throw new CommandError('not_available', notices.crusaderCannotLandStorage);
    }
    if (['personal', 'probe'].includes(ship.hull_category)) {
      throw new CommandError('not_available', notices.hullCannotBeStoredWarehouse);
    }
    if (ship.status !== 'docked' || !ship.docked_body_id) {
      throw new CommandError('not_available', notices.dockShipStoringWarehouse);
    }
    await requirePortMovement(client, ship, nowMs);
    const { warehouseId, guest } = await selectWarehouse(
      client, ship.docked_body_id, playerId, ship.hull_size, opts.warehouseId,
    );
    if (guest || opts.sale) await collectVisit(client, ship, ship.docked_body_id,
      await visitorRule(client, ship.docked_body_id, playerId), 'parking', nowMs, opts.sale);
    // Libération d'équipage — le SEUL point de sortie du lien (GB §12).
    const { rows: released } = await client.query(
      `UPDATE npcs SET bound_host_type = NULL, bound_host_id = NULL
       WHERE bound_host_type = 'ship' AND bound_host_id = $1
       RETURNING id`,
      [shipId],
    );
    await client.query(
      `UPDATE ships SET status='warehoused', docked_at=NULL,
         warehouse_id=$2, guest_parked=$3, port_collection=false WHERE id=$1`,
      [shipId, warehouseId, guest],
    );
    await stored(client,nowMs,{vessel:shipId})
    await rebaseShipDrain(client, { ...ship, status: 'warehoused' }, nowMs, 'none');
    await recomputePlanetRates(client, ship.docked_body_id, nowMs);
    return { bodyId: ship.docked_body_id, crewReleased: released.length };
}

/**
 * Redéploiement warehouse → quai (DG §6) : exige un DOCK LIBRE au
 * lancement (capacité chunk S, côté propriétaire) et dure 1/3/6 h par
 * taille [TUNE interp du « 1–6 h » canon] ÷ timeScale — l'événement
 * ship_retrieved repose la coque à quai. Un redéploiement à la fois.
 */
export async function retrieveShip(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ readyAt: Date }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const ship = await lockStationedShip(client, playerId, shipId);
    if (ship.status !== 'warehoused' || !ship.docked_body_id) {
      throw new CommandError('not_available', notices.shipNotWarehouse);
    }
    // W6 : l'installation d'item immobilise la coque en entrepôt.
    if (ship.installing_item) {
      throw new CommandError(
        'not_available',
        notices.waitInstallationFinishRetrievingShip,
      );
    }
    const { rows: pendingRows } = await client.query(
      `SELECT 1 FROM events WHERE processed_at IS NULL
         AND kind = 'ship_retrieved' AND lower(payload->>'shipId') = $1`,
      [ship.id],
    );
    if (pendingRows[0]) {
      throw new CommandError('not_available', notices.redeploymentAlreadyProgress);
    }
    await requireVesselAccess(client, playerId, ship);
    const berth = await checkBerth(client, ship.docked_body_id, ship, true);
    const toOrbit = !berth.visitor.owner && occupiesDock(ship.hull_category, ship.hull_size) &&
      await costsAtPort(client, ship.docked_body_id, berth.visitor.ally, ['berth']);
    if (!berth.visitor.owner) {
      await requireLaunchCrew(client, ship, nowMs);
      if (toOrbit) await requireFlightStores(client, ship, nowMs);
    } else await requireWorldService(client,ship.docked_body_id,'civilLanding',true);
    // W9d mooring_winch : redéploiement accéléré [TUNE].
    const hours =
      (SHIP_RETRIEVE_HOURS[ship.hull_size as 's' | 'm' | 'l'] ?? 1) *
      retrieveTimeMult(Array.isArray(ship.accessories) ? ship.accessories : []) /
      await serviceRateOf(client, ship.docked_body_id, 'warehouse', ship.warehouse_id);
    const readyAt = new Date(nowMs + (hours * 3_600_000) / timeScale);
    await enqueue(client, 'ship_retrieved', readyAt, { shipId: ship.id, bodyId: ship.docked_body_id, ownerId: playerId, toOrbit });
    return { readyAt };
  });
}

/** Instrumentation E2E (§15) : fixe les provisions de survie de SON
 * vaisseau puis rebase l'horloge (l'échéance réelle en découle). */
export async function setShipSurvivalForTest(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  opts: Partial<Supplies> & { nowMs?: number },
): Promise<void> {
  const { nowMs = gameNow(), ...set } = opts;
  return orderTransaction(pool, async (client) => {
    await lockGround(client, { hulls: [shipId], owner: playerId });
    const ship = await lockOwnedShip(client, playerId, shipId);
    await rebaseShipSurvival(client, ship, nowMs, { set });
  });
}

/** Arme/désarme la politique auto-flee-home (DG §3.5, anti-extorsion). */
export async function setFleePolicy(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  armed: boolean,
): Promise<void> {
  await exchangeTransaction(pool, async (c) => {
    const { rows: [ship] } = await c.query(
      'SELECT id FROM ships WHERE id = $1 AND owner_id = $2 FOR UPDATE',
      [shipId, playerId],
    );
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    await assertMovable(c, 'ship', ship.id);
    await c.query('UPDATE ships SET flee_armed = $2 WHERE id = $1', [ship.id, armed]);
  }, false, notices.berthChangedCheckFleetRetrying);
}

export async function relocateShipForTest(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  bodyId: string,
  nowMs = gameNow(),
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    await lockGround(client, { hulls: [shipId], ports: [bodyId], owner: playerId, port: true });
    const ship = await lockOwnedShip(client, playerId, shipId);
    if (!['docked', 'hovering', 'idle'].includes(ship.status)) {
      throw new CommandError('not_available', notices.departureState(ship.status));
    }
    const { rows: bodies } = await client.query(
      `SELECT id, x, y FROM bodies WHERE id = $1 AND body_type = 'planet'`,
      [bodyId],
    );
    if (!bodies[0]) throw new CommandError('not_found', notices.planetNotFound);
    const from = ship.docked_body_id ?? ship.hover_body_id;
    const { rowCount: leavingHome } = await client.query(
      `SELECT 1 FROM bodies h JOIN bodies d ON d.id=$2 AND d.owner_id IS DISTINCT FROM h.owner_id
         WHERE h.id=$1 AND h.owner_id=$3`, [from, bodyId, playerId],
    );
    if (leavingHome) await loadFoundingSupplies(client, from, [ship], nowMs);
    await client.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = $2,
         docked_body_id = NULL, docked_at = NULL, x = $3, y = $4
       WHERE id = $1`,
      [shipId, bodyId, bodies[0].x, bodies[0].y],
    );
    if (ship.hull_category === 'personal' && ship.docked_body_id) {
      await merchantDeparted(client, ship.docked_body_id, nowMs);
    }
    await rebaseShipDrain(
      client,
      {
        ...ship,
        status: 'hovering',
        hover_body_id: bodyId,
        docked_body_id: null,
        x: bodies[0].x,
        y: bodies[0].y,
      },
      nowMs,
      'tank',
    );
    // État COHÉRENT (§15) : sur un monde possédé, le recompute décide qui
    // paie (stock servi ⇒ exemptions fuel/survie) — comme les vraies
    // commandes d'entrée en survol.
    const { rows: over } = await client.query(
      `SELECT owner_id FROM bodies WHERE id = $1`,
      [bodyId],
    );
    if (over[0]?.owner_id === ship.owner_id) {
      await recomputePlanetRates(client, bodyId, nowMs);
    }
    if (ship.docked_body_id && ship.docked_body_id !== bodyId)
      await recomputePlanetRates(client, ship.docked_body_id, nowMs);
    // Survol étranger : l'auto-trade s'arme comme aux vraies entrées.
    await armAutoTradeOnHover(client, shipId, nowMs);
  });
}

/**
 * Fret (GB §13 « goods are hauled » ; DG §7) : chargement/déchargement à
 * quai sur un monde POSSÉDÉ (l'échange sur monde étranger, c'est le
 * commerce — chunk marché). 1 conteneur = 1 T d'un fongible ; les tonnes
 * partielles monopolisent leur conteneur.
 */
export async function transferCargo(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  input: { resource: string; tons: number; direction: 'load' | 'unload'; carrierId?:string },
  opts: { nowMs?: number } = {},
): Promise<{ cargo: Record<string, number> }> {
  return manualService(pool, shipId, (client) => cargoOnClient(client, playerId, shipId, input, opts), input.carrierId);
}

export async function cargoOnClient(
  client: pg.PoolClient,
  playerId: string,
  shipId: string,
  input: { resource: string; tons: number; direction: 'load' | 'unload'; carrierId?:string },
  opts: { nowMs?: number } = {},
): Promise<{ cargo: Record<string, number> }> {
  const nowMs = opts.nowMs ?? gameNow();
  const { resource, direction } = input;
  const tons = Number(input.tons);
  if (!ALL_RESOURCE_IDS.includes(resource as ResourceId)) {
    throw new CommandError('not_found', notices.unknownResource);
  }
  if (!Number.isFinite(tons) || tons <= 0) {
    throw new CommandError('not_available', notices.positiveCargoRequired);
  }
  if(input.carrierId!==undefined){
    const response=await moveFlyingFreight(client,playerId,shipId.toLowerCase(),input.carrierId.toLowerCase(),resource,tons,direction,nowMs);
    return response;
  }
  // @spec docs/BACKLOG.md#O4-20 | docs/DAT.md §6. Only the owner of the hull may hold its port.
  await lockGround(client, { hulls: [shipId], owner: playerId, port: true });
  const ship = await lockOwnedShip(client, playerId, shipId);
  if (ship.status !== 'docked' || !ship.docked_body_id) {
    throw new CommandError('not_available', notices.dockLoadingOrUnloadingCargo);
  }
  await requirePortMovement(client,ship,nowMs,true);
  const bodyId = ship.docked_body_id as string;
  await requireWorldService(client,bodyId,'hostSupply');
  const { rows: owned } = await client.query(
    `SELECT 1 FROM bodies WHERE id = $1 AND owner_id = $2`,
    [bodyId, playerId],
  );
  if (!owned[0]) {
    throw new CommandError(
      'forbidden',
      notices.foreignPortsUseTrade,
    );
  }
  await followWorks(client, bodyId, nowMs);
  await requireOpenQuay(client, ship, nowMs);
  await settleStore(client, ship, nowMs);
  const cargo: Record<string, number> = { ...(ship.cargo ?? {}) };

  if (direction === 'load') {
    const capacity = holdCapacity(ship);
    const next = { ...cargo, [resource]: (cargo[resource] ?? 0) + tons };
    if (containersUsedTotal(next, ship.item_cargo, Number(ship.vehicle_containers ?? 0)) > capacity) {
      throw new CommandError(
        'not_available',
        notices.cargoCapacity(containersUsedTotal(next, ship.item_cargo, Number(ship.vehicle_containers ?? 0)), capacity),
      );
    }
    const { rows: stockRows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [bodyId, resource],
    );
    const available = stockRows[0]
      ? evalLazy(
          {
            amount: stockRows[0].amount_t,
            ratePerDay: stockRows[0].rate_t_per_day,
            asOfMs: toMs(stockRows[0].as_of),
          },
          nowMs,
          config.TIME_SCALE,
          { min: 0 },
        )
      : 0;
    if (available + 1e-9 < tons) {
      throw new CommandError(
        'insufficient_resources',
        notices.stockRemaining(resource, available.toFixed(1)),
      );
    }
    await client.query(
      `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [bodyId, resource, available - tons, nowMs],
    );
    cargo[resource] = (cargo[resource] ?? 0) + tons;
  } else {
    if ((cargo[resource] ?? 0) + 1e-9 < tons) {
      throw new CommandError(
        'insufficient_resources',
        notices.unloadLess(resource),
      );
    }
    // Canon §3.3b (aligné chunk Y) : « swaps/deliveries may overfill
    // (physics) ; only production halts at cap » — la décharge atterrit
    // TOUJOURS (rien ne se perd) ; le frein/halt de production absorbe
    // le trop-plein, visible au census et à l'écran de stats.
    const snap = await loadProductionSnapshot(client, bodyId, nowMs, {
      forUpdate: true,
    });
    if (!snap) throw new CommandError('not_found', notices.planetNotFound);
    await client.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = $5, as_of = to_timestamp($4 / 1000.0)`,
      [
        bodyId,
        resource,
        tons,
        nowMs,
        (snap.stocks[resource as ResourceId] ?? 0) + tons,
      ],
    );
    const left = (cargo[resource] ?? 0) - tons;
    if (left <= 1e-9) delete cargo[resource];
    else cargo[resource] = left;
  }

  await client.query(`UPDATE ships SET cargo = $2 WHERE id = $1`, [
    shipId,
    JSON.stringify(cargo),
  ]);
  await settleStore(client, ship, nowMs);
  // Les bords de stockage (frein §3.3b) dépendent du niveau de stock :
  // on rebase pour garder les événements honnêtes.
  await recomputePlanetRates(client, bodyId, nowMs);
  return { cargo };
}

/**
 * Chantier naval (GB §14, DG §381) : L1 construit S+M, L2 = M à −25 %,
 * L3 construit L. Le coût suit les travaux. Le vaisseau naît À QUAI,
 * réservoirs et soute vides, à la fin du chantier (événement ship_built).
 * ÉQUIPAGE : l'enforcement MIN_CREW est DIFFÉRÉ (annoncé — cohérent avec
 * les vaisseaux du spawn ; arrive avec le lifecycle NPC, backlog P4).
 */
/** A mobile berth belongs to a particular hull. Stale orders cannot
 * silently reroute to a surface store after docking somewhere else. */
async function moveFlyingFreight(
  client: pg.PoolClient, owner:string, shipId:string, carrierId:string, resource:string,
  tons:number, direction:'load'|'unload', nowMs:number,
): Promise<{ cargo: Record<string,number> }> {
  const {ship,carrier}=await lockFlyingBerth(client,owner,shipId,carrierId,nowMs,true);
  await settleStore(client, carrier, nowMs);
  await settleStore(client, ship, nowMs);
  const stock:Record<string,number>={...(carrier.crusader_stock??{})};
  const cargo:Record<string,number>={...(ship.cargo??{})};
  const [source,dest]=direction==='load'?[stock,cargo]:[cargo,stock];
  const have=source[resource]??0;
  if(have<=0||tons>have+1e-9)throw new CommandError('insufficient_resources',notices.insufficientGoodsSelectedBerth);
  const moved=Math.min(have,tons);
  if(moved >= have)delete source[resource];
  else source[resource]=have-moved;
  dest[resource]=(dest[resource]??0)+moved;
  if(direction==='load'){
    const capacity=holdCapacity(ship);
    if(containersUsedTotal(cargo,ship.item_cargo,Number(ship.vehicle_containers??0))>capacity)
      throw new CommandError('not_available',notices.notEnoughEmptyContainersSelected);
  }else if(Object.values(stock).reduce((a,b)=>a+b,0)>CRUSADER.stockCapT+1e-9){
    throw new CommandError('not_available',notices.insufficientStorageSpaceFlyingColony);
  }
  await client.query('UPDATE ships SET crusader_stock=$2 WHERE id=$1',[carrier.id,stock]);
  await client.query('UPDATE ships SET cargo=$2 WHERE id=$1',[ship.id,cargo]);
  await settleStore(client, carrier, nowMs);
  await settleStore(client, ship, nowMs);
  return {cargo};
}

/**
 * W8e — construction À BORD du Crusader : ADN COMPLET (chantier réputé
 * L3 outillé TOUT moteur d'office), un poste à la fois sur les réserves du bord. La coque naît AMARRÉE
 * au Crusader si un dock de sa taille est libre, sinon en ESCORTE
 * (survol ≤ 1 pc) [interp annoncée]. Le Crusader ne fabrique PAS de
 * Crusader : la migration de population n'a pas de source à bord
 * (décision du responsable, 2026-12-25).
 */
export async function buildShipAboard(
  pool: pg.Pool,
  playerId: string,
  crusaderId: string,
  input: { category: string; size: string; name: string; engine?: string },
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date; cost: Record<string, number>; engine: string }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  if (!['combat', 'cargo', 'civil'].includes(input.category)) {
    throw new CommandError('not_found', notices.unknownHullCategory);
  }
  if (isCrusader(input.category, input.size)) {
    throw new CommandError(
      'not_available',
      notices.buildCrusaderPlanetaryShipyardResidents,
    );
  }
  if (
    input.engine !== undefined &&
    !(ENGINE_TYPES as readonly string[]).includes(input.engine)
  ) {
    throw new CommandError('not_available', notices.unknownEngineType);
  }
  const hull =
    HULLS[`${input.category}_${input.size}` as `${HullCategory}_${HullSize}`];
  if (!hull) throw new CommandError('not_found', notices.unknownHull);
  const name = input.name.trim();
  if (name.length < 2 || name.length > 40) {
    throw new CommandError('not_available', notices.use240CharactersShip);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const host = await commandWorkshops(client, playerId, crusaderId, notices.crusaderBuildShipsAboard);
    const engine = input.engine ?? String(host.engine_type ?? 'cold');
    const cost = shipBuildCost(hull, 3);
    const r = await createWorkOrder(client, {
      bodyId: null,
      factoryBuildingId: null,
      shipId: crusaderId,
      kind: 'ship',
      payload: {
        crusaderShipId: crusaderId,
        playerId,
        category: input.category,
        size: input.size,
        name,
        engine,
      },
      cost: cost as Record<string, number>,
      totalHours: SHIP_BUILD_HOURS[hull.size as 's' | 'm' | 'l'],
      nowMs,
      timeScale,
    });
    return {
      completesAt: r.completesAt,
      cost: cost as Record<string, number>,
      engine,
    };
  });
}

export async function buildShip(
  pool: pg.Pool,
  playerId: string,
  planetId: string,
  input: { category: string; size: string; name: string; engine?: string;yardId?:string },
  opts: { nowMs?: number; timeScale?: number } = {},
): Promise<{ completesAt: Date; cost: Record<string, number>; engine: string }> {
  const timeScale = Math.max(opts.timeScale ?? 1, 1e-9);
  if (!['combat', 'cargo', 'civil'].includes(input.category)) {
    throw new CommandError('not_found', notices.unknownHullCategory);
  }
  if (
    input.engine !== undefined &&
    !(ENGINE_TYPES as readonly string[]).includes(input.engine)
  ) {
    throw new CommandError('not_available', notices.unknownEngineType);
  }
  const hull =
    HULLS[`${input.category}_${input.size}` as `${HullCategory}_${HullSize}`];
  if (!hull) throw new CommandError('not_found', notices.unknownHull);
  const name = input.name.trim();
  if (name.length < 2 || name.length > 40) {
    throw new CommandError('not_available', notices.use240CharactersShip);
  }
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const { rows: planet } = await client.query(
      `SELECT id, owner_id, x, y FROM bodies
       WHERE id = $1 AND body_type = 'planet' FOR UPDATE`,
      [planetId],
    );
    if (!planet[0]) throw new CommandError('not_found', notices.planetNotFound);
    if (planet[0].owner_id !== playerId) {
      throw new CommandError('forbidden', notices.planetNotYours);
    }
    // W2 : moteur demandé (défaut = étoile NATALE) ; il faut un chantier
    // ACTIF dont l'outillage (recipe engine_<type>, NULL = natal) couvre
    // ce moteur ET dont le niveau couvre la taille.
    await requireWorldService(client,planetId,'production',true);
    const natalType = await natalEngine(client, planet[0]);
    const engine = input.engine ?? natalType;
    const { rows: yards } = await client.query(
      `SELECT id,level,recipe FROM buildings
       WHERE body_id=$1 AND key='shipyard' AND status='active'
       AND ($2::uuid IS NULL OR id=$2)
       ORDER BY level DESC,id FOR SHARE`,
      [planetId,input.yardId??null],
    );
    if (!yards[0]) {
      throw new CommandError('not_available', notices.buildOrSelectActiveShipyard);
    }
    const tooled = yards.filter(
      (y) => (recipeEngine(y.recipe) ?? natalType) === engine,
    );
    if (!tooled[0]) {
      throw new CommandError(
        'not_available',
        notices.retoolForEngine(engine),
      );
    }
    const hostId=tooled[0].id;
    const level = tooled[0].level as 1 | 2 | 3;
    if (!buildableSizes(level).includes(hull.size)) {
      const capped = !buildableSizes(await worldLevelCap(client, planetId, 'shipyard') as 1 | 2 | 3).includes(hull.size);
      const size = hull.size.toUpperCase();
      throw new CommandError(
        'not_available',
        capped ? notices.yardGradeBeyondWorld(level, size) : notices.yardGrade(level, size),
      );
    }
    await requireYardExit(client, planetId, playerId, { category: hull.category, size: hull.size });
    const cost = shipBuildCost(hull, level);
    const buildHours = SHIP_BUILD_HOURS[hull.size] *
      (await portPrivileges(client, planetId, playerId)).industrialDuration /
      await serviceRateOf(client, planetId, 'shipyard', hostId);
    const { completesAt } = await createWorkOrder(client, {
      bodyId: planetId, factoryBuildingId: await pickL3Factory(client, planetId), kind: 'ship',
      payload: { planetId, hostId, playerId, category: input.category, size: input.size, name, engine },
      cost, totalHours: buildHours, nowMs, timeScale,
    });
    return { completesAt, cost: cost as Record<string, number>, engine };
  }, worlds.pending);
}

/** Chantiers en cours d'une planète (événements ship_built non traités). */
export async function pendingShipBuilds(
  pool: pg.Pool,playerId:string,planetId:string,
): Promise<HullTicket[]> {
  const { rows } = await pool.query(
    `SELECT e.id,e.payload,e.due_at FROM events e
     WHERE e.kind = 'ship_built' AND e.processed_at IS NULL
       AND e.payload->>'planetId' = $1 AND NOT (e.payload ? 'workId')
       AND EXISTS (SELECT FROM bodies WHERE id=$1::uuid AND owner_id=$2)
     ORDER BY e.due_at,e.id`,
    [planetId, playerId],
  );
  const builds:HullTicket[] = rows.map(r=>({
    ...(r.payload.finishedAtMs&&{waitingForExit:true}),
    id:String(r.id),hostId:r.payload.hostId??null,category:r.payload.category,size:r.payload.size,
    name:r.payload.name,completesAt:new Date(r.due_at).toISOString(),order:null,
  }));
  for (const order of await listWorkOrders(pool,planetId,playerId)) {
    if(order.kind==='ship')builds.push({
      id:order.id,hostId:order.hostId,category:order.category!,size:order.size!,name:order.name,
      completesAt:null,order,
    });
  }
  return builds;
}

/** NPCs du joueur (main + liés), avec leurs rolls individuels (GB §12). */
export async function listNpcs(
  pool: pg.Pool,
  playerId: string,
): Promise<
  {
    id: string;
    people: string;
    role: string;
    rarity: string;
    gender: Gender;
    face: number;
    statRolls: Record<string, number>;
    boundHostType: string | null;
    boundHostId: string | null;
    post?: import('@atg/shared').PostAddress;
    accountBoundUntil: string | null;
  }[]
> {
  const { rows } = await pool.query(
    `SELECT n.id,n.people,n.role,n.rarity,n.gender,n.face,n.stat_rolls,n.bound_host_type,n.bound_host_id,
            n.account_bound_until,b.key,b.tile_index,w.id AS world,w.name,
            b.recipe='generic_mine' OR b.config @> '{"genericMine":true}' AS separator
       FROM npcs n LEFT JOIN buildings b ON b.id=n.building_id
       LEFT JOIN bodies w ON w.id=b.body_id AND w.owner_id=$1
      WHERE n.owner_id=$1 AND NOT EXISTS (SELECT 1 FROM custody_receipts r
        WHERE r.kind='npc' AND r.subject_id=n.id AND r.phase IN ('packing','sealed')) ORDER BY n.created_at,n.id`,
    [playerId],
  );
  return rows.map((r) => ({
    id: r.id,
    people: r.people,
    role: r.role,
    rarity: r.rarity,
    gender: r.gender,
    face: r.face,
    statRolls: r.stat_rolls ?? {},
    boundHostType: r.bound_host_type,
    boundHostId: r.bound_host_id,
    ...(r.world && { post: { world: r.world, name: r.name, key: r.key, tileIndex: r.tile_index, ...(r.separator && { genericMine: true }) } }),
    accountBoundUntil: r.account_bound_until
      ? new Date(r.account_bound_until).toISOString()
      : null,
  }));
}

/** The transfer concerns an unbound recruit. The escort keeps its crew.
 * Lock the pair in a stable order even if both ships request relief. */
async function reliefPair(
  client: pg.PoolClient, playerId: string, shipId: string, escortId: string, nowMs: number,
): Promise<pg.QueryResultRow> {
  await lockGround(client, { hulls: [shipId, escortId], owner: playerId, port: true });
  const { rows } = await client.query(
    'SELECT * FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [[shipId, escortId]],
  );
  const target = rows.find(row => row.id === shipId.toLowerCase());
  const escort = rows.find(row => row.id === escortId.toLowerCase());
  if (!target || !escort || target.owner_id !== playerId || escort.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.commandBothShips);
  }
  if (target.id === escort.id || !['hovering', 'idle', 'stranded'].includes(target.status) ||
      !['hovering', 'idle'].includes(escort.status) || escort.hull_category === 'probe' ||
      target.follow_ship_id || escort.follow_ship_id || target.docked_body_id || escort.docked_body_id) {
    throw new CommandError('not_available', notices.reliefRequiresTwoIndependentStationary);
  }
  for (const ship of rows) {
    await requirePortMovement(client, ship, nowMs);
    if (ship.hover_body_id) await assertOffSiege(client, ship.hover_body_id);
    if (ship.nox_work || ship.transfer_target_id || ship.claiming_target_id || ship.harvesting_star_id) {
      throw new CommandError('not_available', notices.stopCurrentOperationTransferringCrew);
    }
  }
  const { rows: attached } = await client.query(
    'SELECT 1 FROM ships WHERE transfer_target_id=ANY($1::uuid[]) LIMIT 1', [[shipId, escortId]],
  );
  if (attached.length) throw new CommandError('not_available', notices.disconnectFuelLineFirst);
  await requireLaunchCrew(client, escort);
  const a = shipPosition(target, nowMs);
  const b = shipPosition(escort, nowMs);
  if (Math.hypot(a.x - b.x, a.y - b.y) > CLAIM_RADIUS_PC) {
    throw new CommandError('not_available', notices.escortRange(CLAIM_RADIUS_PC));
  }
  return target;
}

/** Bind any free operator. Only storage can release permanent crew.
 * A Crusader must recruit above its owner's world since it cannot land. */
export async function assignCrew(
  pool: pg.Pool,
  playerId: string,
  shipId: string,
  npcId: string,
  opts: { nowMs?: number; escortId?: string } = {},
): Promise<void> {
  return orderTransaction(pool, async (client) => {
    const nowMs = opts.nowMs ?? gameNow();
    const ship = opts.escortId
      ? await reliefPair(client, playerId, shipId, opts.escortId, nowMs)
      : await lockStationedShip(client, playerId, shipId, notices.noMatchingMobileBerthCheck);
    if (ship.hull_category === 'probe') {
      throw new CommandError('not_available', notices.probesNoCrew);
    }
    if (ship.hull_category === 'personal') {
      throw new CommandError('not_available', notices.sovereignOccupiesPersonalCraft);
    }
    if (!opts.escortId) {
      await requirePortMovement(client, ship, nowMs);
      await requireClearLines(client,[ship]);
      if (ship.follow_ship_id) {
        await carrierFor(client,ship,nowMs,true);
      } else if (isCrusader(ship.hull_category, ship.hull_size)
          && ship.status === 'hovering' && ship.hover_body_id) {
        await requireHomePort(client, playerId, ship.hover_body_id);
        await requireWorldService(client,ship.hover_body_id,'staff',true);
        await requireVesselAccess(client, playerId, { ...ship, docked_body_id: ship.hover_body_id });
      } else {
        if (!['docked', 'warehoused'].includes(ship.status) || !ship.docked_body_id) {
          throw new CommandError('not_available', notices.dockShipOrStoreWarehouse);
        }
        await requireVesselAccess(client, playerId, ship);
        // A visitor must still be able to put their own pilot back at
        // the controls of a stored craft and recover it.
        if(ship.status!=='warehoused'||(await client.query(
          'SELECT id FROM bodies WHERE id=$1 AND owner_id=$2',[ship.docked_body_id,playerId]
        )).rowCount) await requireWorldService(client,ship.docked_body_id,'staff',true);
      }
    }
    const { rows: npcs } = await client.query(
      `SELECT * FROM npcs WHERE id = $1 FOR UPDATE`,
      [npcId],
    );
    const npc = npcs[0];
    if (!npc) throw new CommandError('not_found', notices.characterNotFound);
    if (npc.owner_id !== playerId) {
      throw new CommandError('forbidden', notices.chooseCharacterRoster);
    }
    await assertMovable(client,'npc',npcId);
    if (npc.bound_host_id) {
      throw new CommandError(
        'not_available',
        notices.characterAlreadyAssignedChooseAnother,
      );
    }
    const { rows: crew } = await client.query(
      `SELECT count(*)::int AS n FROM npcs
       WHERE bound_host_type = 'ship' AND bound_host_id = $1`,
      [shipId],
    );
    const berths = MIN_CREW[ship.hull_size as HullSize];
    if (!berths || crew[0].n >= berths) {
      throw new CommandError('not_available', notices.everyCrewBerthOccupied);
    }
    await client.query(
      `UPDATE npcs SET bound_host_type = 'ship', bound_host_id = $2 WHERE id = $1`,
      [npcId, shipId],
    );
    // Materialize the old crew's rate before starting the new rate. A
    // friendly world can then take over survival in this transaction.
    await rebaseShipSurvival(client, ship, nowMs,{survivalServed: Boolean(ship.follow_ship_id)});
    if (ship.hover_body_id && ship.status === 'hovering') {
      const { rows: worlds } = await client.query(
        'SELECT 1 FROM bodies WHERE id=$1 AND owner_id=$2', [ship.hover_body_id, playerId],
      );
      if (worlds[0]) await recomputePlanetRates(client, ship.hover_body_id, nowMs);
    }
  });
}
