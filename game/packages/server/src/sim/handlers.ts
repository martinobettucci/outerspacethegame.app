/** @spec docs/BACKLOG.md#O1-81 | docs/DAT.md §14.142 */
/** @spec docs/BACKLOG.md#O2-48 | docs/DAT.md §14.136 */
import { advanceTrades, censusTrades, splitTrades, type Trades } from '@atg/shared';
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.134 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O6-71 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-49 | docs/GAME_BOOK.md §22 | docs/DAT.md §14.95 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14/19 | docs/DESIGN_GUIDE.md §3.2/4.2/12 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
import {thinShifts} from './shifts.js';
import {countDeaths,losePeoples} from './residents.js';
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { burnNovaFreight } from '../bourse/places.js';
import {
  onBourseDelivery, onBourseExpiry, onBourseLoadWindow, onBourseMaturity, onBourseExercise, onBourseOptionExpiry,
} from '../bourse/deadlines.js';
/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @spec docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
import { noteQueued } from '../operations/requestLink.js';
import { isCurrentAlarm } from '../custody/hungerAlarm.js';
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
import { currentLeg } from './courseLeg.js';
/** @spec docs/BACKLOG.md#O2-23 | docs/FLIGHT.md §19.2 | docs/DESIGN_GUIDE.md §8.6 | docs/GAME_BOOK.md §14 | docs/DESIGN_SYSTEM_APP.md §14.45 | docs/MANUAL_PLAN.md §10.23 */
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { activeSubjects } from '../custody/mobileGuard.js';
import {finishPacking} from '../custody/deposit.js'
import { recordHull, recordMaker } from '../custody/makers.js';
import { randomUUID } from 'node:crypto';
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import {noxPull} from '../services/nox.js'
/** @spec docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import {DamageList} from '../services/stellarReports.js'
import {article} from '../observatory/materiel.js';
/** @spec docs/BACKLOG.md#O2-18 | docs/FLIGHT.md §16 | docs/GAME_BOOK.md §16/§21/§22 | docs/EXCHANGE.md §4–6 | docs/OBSERVATORY.md §4 | docs/MANUAL_PLAN.md §10.12 */
import {evacuateStores,foundingBoundary} from '../services/stellarLoss.js';
/** @spec docs/BACKLOG.md#O6-73 | docs/DAT.md §14.100 */
import { groupedLosses } from './lossSettlement.js';
import {stored} from '../observatory/clocks.js';
import {observe,transition} from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { loseOfficers } from '../observatory/business.js';
import {collectCensus} from '../observatory/census.js';
/** @spec docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
import {fleetInstruction} from '../services/flightProgrammes.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
/** @spec docs/BACKLOG.md#O6-14 | docs/POP_V2_PLAN.md §BD.1 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 k | docs/BALANCE_LOG.md Round 14 | docs/DESIGN_SYSTEM_APP.md §14.26 | docs/MANUAL_PLAN.md §10.4 */
import { advanceHabitat } from '../services/orbitalDrive.js';
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §1–3 | docs/GAME_BOOK.md §10/§18/§19.3 | docs/DESIGN_GUIDE.md §3.2/§5.1/§13 | docs/SCHEMA.md §076 | docs/DAT.md §14.8 | docs/DESIGN_SYSTEM_APP.md §14.23 | docs/MANUAL_PLAN.md §10.2 */
import { finishClimate } from '../services/civilEngineering.js';
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import {chronicleColony, chronicleGate} from '../services/chronicle.js';
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10–10.1 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §2–5/§9 | docs/FLIGHT.md §14 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §7 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
import { armourAt } from '@atg/shared';
import {serveGuests,leaveWreck} from './guestLedger.js';
import { drawBirthFuel, residentsAboard, serveAboard } from './aboard.js';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { beforeNova, crossersOfNova } from './legHazards.js';
import { lockFleets, lockGround } from '../services/hullLocks.js';
import { companyHulls } from '../services/orbitCompany.js';
import { debrisLoss, hazardRebase, starFlare, starThreshold } from './stoppedHazards.js';
import {formation,arriveInFormation,wakeCarrier} from './convoy.js';
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { canSettleStarter, deferSiegeEvent, gameHoursMs, shipBusy } from '../services/combatRules.js';
import { unitBuilt } from '../services/crusaderWorkshops.js';
import { convertExpedition, expeditionCrew, validExpedition } from '../services/settlement.js';
import { destroyShip,separateHull } from '../services/combatDamage.js';
import { abandonGround } from '../services/combatGround.js';
import { contactAtRest, planCombatPath } from '../services/combatWatch.js';
import { combatHandlers } from './combat.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/8.1 | docs/MASTER_PLAN.md §W9a */
import { carrierItemSpace, groundItemDestination, storeItem } from '../services/itemStorage.js';
import { addStoredItem } from '../services/exchangeManifest.js';
import { onExchangeClose, voidExchangeAtPlanet, voidExchangeBuilding } from '../services/exchange.js';
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P1 “Deterministic sim core” and implemented §P2–§P4 event-backed units; docs/MASTER_PLAN.md §W8; docs/GAME_BOOK.md §10/§15; docs/DESIGN_GUIDE.md §1/§3.2-v2. */
/**
 * Handlers d'événements de simulation. Chaque handler est idempotent
 * (at-least-once) et ne manipule que l'état passé par sa transaction.
 */
import {
  allocateSettlerDeaths,
  hasResidents,
  afterDeparture,ageResidents,apportionPeoples,bury,CLOCK_FAMILIES,CLOCK_PEOPLES,LIVING,
  chassisCapacity,serviceChassis,siliconFloor,wearChassis,workshopDay,
  otherPeoples,peopleCounts,residentsOf,residentTotals,culturedMeals,settleResidents,
  headcount,packProvisions,type ClockFamily,type OtherPeoples,type People,
  breathesFromStock,
  BUILD_FUEL_FRACTION,
  BUILDINGS,
  claimInReach,
  CLOCK_DAYS,
  clockDeaths,
  canColonizeBody,
  FOOD_RESOURCES,
  CRUSADER,
  crusaderDocks,
  crusaderMigrants,
  isCrusader,
  DISASSEMBLE_REFUND_FRACTION,
  GROWTH_EFF_NEUTRAL,
  growthModulator,
  NATALITY_BY_RESIDENTIAL,
  survivalDrainMult,
  GEAR,
  afterGearRemoval, containersUsedTotal,
  hasFullMedicineSupply,
  HULLS,
  type HullSize,
  illnessDeathsPerDay,
  SHIELD_KINDS,
  illnessDeltaV2,
  normalizeDemographicCounters,
  overcapDeathsPerDay,
  populationLimit,
  settlerLosses,
  settlerManifestTotal,
  settlerTripRisk,
  UNEMP_GRACE_DAYS,
  UNEMP_TOLERANCE,
  unemploymentDeathsPerDay,
  unemploymentRate,
  isInColonyGrace,
  type DemographicCounters,
  type Pyramid,
  type SettlerManifest,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue, type EventHandler, type GameEvent } from './events.js';
import { crossingTime,gameDaysToRealMs, whenReaches } from './lazy.js';
import { recomputePlanetRates } from './rebase.js';
import { finishedHullExit, vaultBerthFree } from '../services/hullExit.js';
import { populationIndicators } from './population.js';
import { isBreathless, isStarving } from './survival.js';
import { extinguishPlanet } from './extinction.js';
import { evalStarFuel, releaseHarvest } from '../services/harvest.js';
import { holdsRig, releaseClaim, releaseWreck } from './claimLinks.js';
import { survivalOverdue } from './shipDrain.js';
import { runAutoTrade, scheduleAutoTradeCheck } from '../services/hoverTrade.js';
import { CommandError } from '../services/planets.js';
import { dispatchFlight, settleAnchorTransfer, shipPosition } from '../services/ships.js';
import { maybeGrantFreeColonizer } from '../services/planets.js';
import { settleConversion } from '../services/conversions.js';
import { pickL3Factory,orderMaterials,payStep, payStepAboard, WORK_ORDER_RETRY_HOURS } from '../services/workOrders.js';
import {refreshOrbit} from '../services/lifeSupport.js';
import { evaluatedSlots, shipFuelState,selectFuelReserve, hoverFuelDue, storeSnapshot, cryoStasisActive } from './shipDrain.js';
import { evalShipFuel, evalShipSurvival, forgedAsleep, survivalDeadline, transitHullHp, rebaseShipDrain, rebaseShipHull, rebaseShipSurvival } from './shipDrain.js';

/**
 * construction_complete { buildingId } — active un bâtiment échu puis
 * rebase la planète (le nouveau bâtiment produit/stocke dès maintenant).
 */
export const constructionComplete: EventHandler = async (client, event) => {
  const buildingId = String(event.payload.buildingId ?? '');
  if (!buildingId) return;
  // W7-bâtiments : marge d'1 s — l'échéance d'un ordre partiel cumule
  // 20 arrondis de palier et peut différer de quelques ms de
  // l'indicatif completes_at.
  const { rows } = await client.query(
    `SELECT body_id,key,level,config->>'upgradeTo' AS next_level FROM buildings
     WHERE id=$1 AND status='constructing'
       AND completes_at <= $2::timestamptz + interval '1 second'
       AND NOT EXISTS (SELECT 1 FROM work_orders w WHERE w.kind='building'
                       AND w.payload->>'buildingId'=$1::uuid::text)
     FOR UPDATE`,
    [buildingId,event.dueAt],
  );
  if (rows[0]) {
    const current=Number(rows[0].level);
    const target=Number(rows[0].next_level)===current+1?current+1:current;
    // Keep every HP lost in construction. NULL still means full armour.
    await client.query(
      `UPDATE buildings SET status='active',completes_at=NULL,level=$2,combat_hp=combat_hp+$3,
         config=coalesce(config,'{}'::jsonb)-'upgradeTo'-'worksMs',
         condition_revision=condition_revision+CASE WHEN level=$2 THEN 0 ELSE 1 END
       WHERE id=$1`,[buildingId,target,armourAt(target)-armourAt(current)]);
    await recomputePlanetRates(client, rows[0].body_id, event.dueAt.getTime());
    // Réforme colonisation 2026-07-24 (GB §19.3) : un spaceport qui s'active
    // peut compléter la condition du colonisateur offert (si colony_program est
    // déjà déverrouillé). Idempotent, ne concerne que le spaceport.
    if (rows[0].key === 'spaceport') {
      await maybeGrantFreeColonizer(client, rows[0].body_id);
    }
  }
};

/**
 * retool_complete { buildingId } — fin du rééquipage (DG §5.1) : la
 * recette (déjà écrite) s'éveille, la production reprend au rebase.
 */
export const retoolComplete: EventHandler = async (client, event) => {
  const buildingId = String(event.payload.buildingId ?? '');
  if (!buildingId) return;
  const { rows } = await client.query(
    `UPDATE buildings
       SET status = 'active', completes_at = NULL,
           config = coalesce(config,'{}'::jsonb)-'worksMs'
     WHERE id = $1 AND status = 'retooling' AND completes_at <= $2
     RETURNING body_id`,
    [buildingId, event.dueAt],
  );
  if (rows[0]) {
    await recomputePlanetRates(client, rows[0].body_id, event.dueAt.getTime());
  }
};

/**
 * fuel_transfer_complete { probeId, startedAtMs } — bord d'un transfert
 * ancré (W3) : règle le transfert au montant planifié (min donneur/
 * capacité au moment du bord). Idempotence : ne règle que si la sonde
 * porte encore CE transfert (transfer_started_at = startedAtMs) — une
 * annulation ou un nouveau transfert a purgé/remplacé ce bord.
 */
export const fuelTransferComplete: EventHandler = async (client, event) => {
  const probeId = String(event.payload.probeId ?? '');
  const startedAtMs = Number(event.payload.startedAtMs ?? 0);
  if (!probeId || !startedAtMs) return;
  await lockFleets(client, [probeId]);
  const { rows } = await client.query(
    `SELECT * FROM ships
     WHERE id = $1 AND transfer_started_at = to_timestamp($2 / 1000.0)
     FOR UPDATE`,
    [probeId, startedAtMs],
  );
  if (!rows[0]) return;
  await settleAnchorTransfer(
    client,
    rows[0],
    event.dueAt.getTime(),
    Number(rows[0].transfer_units ?? 0),
  );
};

/**
 * shield_morph_complete { shipId, startedAtMs } — fin de morphose (W5) :
 * l'adaptation demandée devient LA SEULE active (coque morphique — une
 * chimie à la fois), l'usure re-basée sur le nouvel état. Idempotence :
 * ne règle que si la coque porte encore CETTE morphose.
 */
export const shieldMorphComplete: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  const startedAtMs = Number(event.payload.startedAtMs ?? 0);
  if (!shipId || !startedAtMs) return;
  const { rows } = await client.query(
    `SELECT * FROM ships
     WHERE id = $1 AND morphing_shield IS NOT NULL
       AND morph_started_at = to_timestamp($2 / 1000.0)
     FOR UPDATE`,
    [shipId, startedAtMs],
  );
  const ship = rows[0];
  if (!ship) return;
  const kind = String(ship.morphing_shield);
  const flags = Object.fromEntries(
    SHIELD_KINDS.map((k) => [`shield_${k}`, k === kind]),
  );
  await client.query(
    `UPDATE ships
       SET shield_hot = $2, shield_cold = $3, shield_radio = $4,
           morphing_shield = NULL, morph_started_at = NULL
     WHERE id = $1`,
    [shipId, flags.shield_hot, flags.shield_cold, flags.shield_radio],
  );
  // Le péage cesse (ou commence) immédiatement selon la nouvelle chimie.
  const { rows: fresh } = await client.query(
    `SELECT * FROM ships WHERE id = $1`,
    [shipId],
  );
  if (fresh[0]) {
    await rebaseShipHull(client, fresh[0], event.dueAt.getTime());
  }
};

async function producerExists(c:pg.PoolClient,p:Record<string,unknown>,bodyId:string){
  if(!p.hostId)return true; // Pre-contract order or a mobile factory.
  const {rowCount}=await c.query("SELECT 1 FROM buildings WHERE id=$1 AND body_id=$2 AND status<>'demolishing' FOR SHARE",[p.hostId,bodyId]);
  return !!rowCount;
}

/**
 * item_fabricated { bodyId, itemKey } — fin de fabrication (W6) : la
 * ligne non-fongible naît en entrepôt. Exactement-une-fois par la
 * transaction du processeur.
 */
export const itemFabricated: EventHandler = async (client, event) => {
  const bodyId = String(event.payload.bodyId ?? '');
  const itemKey = String(event.payload.itemKey ?? '');
  if (!itemKey || !GEAR[itemKey]) return;
  // W8e : fabrication À BORD — l'item naît dans la balance du Crusader
  // (ships.crusader_items, carte clé → compte).
  const shipId = String(event.payload.shipId ?? '');
  if (!bodyId && shipId) {
    const { rows } = await client.query(
      `SELECT crusader_items,crusader_item_ids,owner_id FROM ships WHERE id = $1 FOR UPDATE`,
      [shipId],
    );
    if (!rows[0]?.owner_id || (event.payload.playerId && event.payload.playerId !== rows[0].owner_id)) return;
    const items = {
      ...((rows[0].crusader_items ?? {}) as Record<string, number>),
    };
    await article(client,event.dueAt.getTime(),event.id,'produced',itemKey)
    // Without an identity, the maker would be lost at the first unloading.
    const itemId = randomUUID();
    await recordMaker(client, 'item', itemId, rows[0].owner_id, event.dueAt.getTime());
    items[itemKey] = (items[itemKey] ?? 0) + 1;
    await client.query(`UPDATE ships SET crusader_items = $2, crusader_item_ids = $3 WHERE id = $1`, [
      shipId,
      JSON.stringify(items),
      JSON.stringify(addStoredItem(rows[0], itemKey, itemId)),
    ]);
    return;
  }
  if (!bodyId) return;
  const { rows: [world] } = await client.query('SELECT owner_id FROM bodies WHERE id=$1 FOR UPDATE', [bodyId]);
  if (!world) return;
  if (!await producerExists(client, event.payload, bodyId)) return;
  // The first completion time survives each retry. It keeps the turn of
  // this item and protects paid work if the factory is lost meanwhile.
  const finishedAtMs = Number(event.payload.finishedAtMs ?? event.dueAt.getTime());
  const payload = { ...event.payload, finishedAtMs };
  if (await deferSiegeEvent(client, { ...event, payload }, bodyId)) return;
  const { place } = await groundItemDestination(client, bodyId, event.id, finishedAtMs);
  if (!place) {
    const next = new Date(event.dueAt.getTime() + gameHoursMs(1));
    await enqueue(client, event.kind, next, { ...payload, waitingForStorage: true });
    return;
  }
  await article(client, event.dueAt.getTime(), event.id, 'produced', itemKey);
  const itemId = await storeItem(client, bodyId, itemKey, place.id);
  // A conquest takes the production of a yard, and its signature with it.
  const maker = world.owner_id ?? event.payload.playerId;
  if (maker) await recordMaker(client, 'item', itemId, String(maker), event.dueAt.getTime());
};

/**
 * item_installed { shipId, itemKey, startedAtMs } — fin d'installation
 * (W6) : accessoire ajouté OU upgrade écrit (1 par famille, le niveau
 * remplace). Idempotence : la coque doit porter encore CETTE
 * installation.
 */
export const itemInstalled: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  const itemKey = String(event.payload.itemKey ?? '');
  const startedAtMs = Number(event.payload.startedAtMs ?? 0);
  if (!shipId || !itemKey || !startedAtMs) return;
  const def = GEAR[itemKey];
  if (!def) return;
  await lockFleets(client, [shipId]);
  const { rows } = await client.query(
    `SELECT * FROM ships
     WHERE id = $1 AND installing_item = $2
       AND install_started_at = to_timestamp($3 / 1000.0)
     FOR UPDATE`,
    [shipId, itemKey, startedAtMs],
  );
  const ship = rows[0];
  if (!ship) return;
  if (await deferSiegeEvent(client, event, ship.docked_body_id ?? ship.hover_body_id ?? null)) return;
  if (def.kind === 'accessory') {
    const accessories: string[] = Array.isArray(ship.accessories)
      ? ship.accessories
      : [];
    if (!accessories.includes(itemKey)) accessories.push(itemKey);
    // Erratum 2026-07-22 : les rigs sont des accessoires — l'effet vit
    // dans le booléen hérité (tout le code existant le lit), l'objet
    // dans accessories[] (comptage de slots).
    const legacyFlag: Record<string, string> = {
      harvest_rig: 'harvest_rig',
      junk_collector: 'junk_collector',
      claim_rig: 'claim_rig',
    };
    const flagCol = legacyFlag[itemKey];
    await client.query(
      `UPDATE ships SET accessories = $2,
          installing_item = NULL, install_started_at = NULL
          ${flagCol ? `, ${flagCol} = true` : ''}
       WHERE id = $1`,
      [shipId, JSON.stringify(accessories)],
    );
  } else {
    const upgrades = { ...(ship.upgrades ?? {}) } as Record<string, number>;
    const previous = `${def.slot}_l${upgrades[def.slot]}`;
    const ids = { ...ship.accessory_ids };
    if (GEAR[previous]?.kind === 'upgrade') {
      await article(client, event.dueAt.getTime(), 'replacement:' + event.id, 'dismantled', previous, 1, 'replacement');
      delete ids[previous];
    }
    upgrades[def.slot] = def.level ?? 2;
    await client.query(
      `UPDATE ships SET upgrades = $2, accessory_ids = $3,
          installing_item = NULL, install_started_at = NULL
       WHERE id = $1`,
      [shipId, JSON.stringify(upgrades), ids],
    );
  }
};

/**
 * work_step { orderId, stepMs } — un palier d'usinage partiel (W7) :
 * l'ordre ne court que s'il est le PLUS ANCIEN inachevé de son usine
 * (FIFO d'insertion) ; 5 % payés ou `starved` (retry 1 h-jeu × stepMs
 * relatif) ; 20e palier → événement terminal EXISTANT.
 */
export const workStep: EventHandler = async (client, event) => {
  const orderId = String(event.payload.orderId ?? '');
  const interval = Number(event.payload.stepMs);
  if (!orderId || !Number.isFinite(interval) || interval <= 0) return;
  const stepMs = Math.ceil(interval);
  const { rows } = await client.query(
    `SELECT * FROM work_orders WHERE id = $1 FOR UPDATE`,
    [orderId],
  );
  const order = rows[0];
  if (!order) return;
  const nowMs = event.dueAt.getTime();
  if (event.payload.afterStep!=null && Number(event.payload.afterStep)!==Number(order.steps_done))return;
  if(order.body_id){
    // W7 predates the concrete stock key. Repair old unpaid orders in the
    // same transaction as the first successful debit or retry.
    if('crystal_any' in order.cost){
      order.cost=await orderMaterials(client,order.body_id,order.cost);
      await client.query('UPDATE work_orders SET cost=$2 WHERE id=$1',[orderId,order.cost]);
    }
    if(!order.factory_building_id){
      const line=await pickL3Factory(client,order.body_id);
      if(!line){
        await enqueue(client,'work_step',new Date(nowMs+stepMs),{orderId,stepMs,afterStep:Number(order.steps_done)});
        return;
      }
      await client.query('UPDATE work_orders SET factory_building_id=$2 WHERE id=$1',[orderId,line]);
      order.factory_building_id=line;
    }
  }
  // FIFO par usine : un ordre plus ancien inachevé de la même usine
  // passe d'abord — ce palier se replanifie derrière lui.
  // W8e : à BORD (ship_id), FIFO strict par Crusader [interp annoncée].
  if (order.factory_building_id || order.ship_id) {
    const { rows: elder } = await client.query(
      order.ship_id
        ? `SELECT 1 FROM work_orders
           WHERE ship_id = $1 AND (created_at,id) < (SELECT created_at,id FROM work_orders WHERE id=$2) LIMIT 1`
        : `SELECT 1 FROM work_orders
           WHERE factory_building_id = $1 AND (created_at,id) < (SELECT created_at,id FROM work_orders WHERE id=$2) LIMIT 1`,
      [order.ship_id ?? order.factory_building_id, order.id],
    );
    if (elder[0]) {
      await enqueue(client, 'work_step', new Date(nowMs + stepMs), {
        orderId,
        stepMs, afterStep:Number(order.steps_done),
      });
      return;
    }
  }
  // W8e : un ordre DE BORD paie ses paliers sur le stock du Crusader.
  const paid = order.ship_id
    ? await payStepAboard(
        client,
        order.ship_id,
        order.cost as Record<string, number>,
        nowMs,
      )
    : await payStep(
        client,
        order.body_id,
        order.cost as Record<string, number>,
        nowMs,
      );
  if (!paid) {
    // Affamé : retry à LA CADENCE DU PALIER (stepMs porte déjà l'échelle
    // de temps) [TUNE-v1 simplification annoncée — la constante
    // WORK_ORDER_RETRY_HOURS reste le levier de tuning].
    void WORK_ORDER_RETRY_HOURS;
    await client.query(
      `UPDATE work_orders SET status = 'starved' WHERE id = $1`,
      [orderId],
    );
    await enqueue(client, 'work_step', new Date(nowMs + stepMs), {
      orderId,
      stepMs, afterStep:Number(order.steps_done),
    });
    return;
  }
  // W7-bâtiments : chaque palier payé s'ajoute à investedPaid — la
  // démolition ne rembourse QUE le réellement-payé (PATCH 10-4), un
  // ordre en cours ne gonfle jamais le remboursable.
  if (order.kind === 'building') {
    const buildingId = String(
      (order.payload as Record<string, unknown>).buildingId ?? '',
    );
    if (buildingId) {
      const { rows: bRows } = await client.query(
        `SELECT config FROM buildings WHERE id = $1 FOR UPDATE`,
        [buildingId],
      );
      if (!bRows[0]) {
        // Bâtiment démoli pendant l'ordre : l'ordre meurt avec lui.
        await client.query(`DELETE FROM work_orders WHERE id = $1`, [orderId]);
        return;
      }
      const config = { ...((bRows[0].config ?? {}) as Record<string, unknown>) };
      const invested = {
        ...((config.investedPaid ?? {}) as Record<string, number>),
      };
      for (const [resource, total] of Object.entries(
        order.cost as Record<string, number>,
      )) {
        invested[resource] = (invested[resource] ?? 0) + (total as number) / Number(order.steps_total);
      }
      config.investedPaid = invested;
      await client.query(`UPDATE buildings SET config = $2 WHERE id = $1`, [
        buildingId,
        JSON.stringify(config),
      ]);
    }
  }
  const done = Number(order.steps_done) + 1;
  if (done >= Number(order.steps_total)) {
    await client.query(`DELETE FROM work_orders WHERE id = $1`, [orderId]);
    // Naissance par la voie EXISTANTE (exactement-une-fois).
    const kind =
      order.kind === 'ship'
        ? 'ship_built'
        : order.kind === 'building'
          ? 'construction_complete'
          : order.kind === 'unit' ? 'unit_built' : 'item_fabricated';
    await enqueue(client, kind, event.dueAt, order.payload);
    return;
  }
  await client.query(
    `UPDATE work_orders SET steps_done = $2, status = 'running' WHERE id = $1`,
    [orderId, done],
  );
  await enqueue(client, 'work_step', new Date(nowMs + stepMs), {
    orderId,
    stepMs, afterStep:done,
  });
};


/**
 * crusader_daily { shipId } — la fiche pop v2 VIVANTE à bord (W8b,
 * MASTER_PLAN W8) : règlement QUOTIDIEN sur le stock de bord (pas de
 * taux lazy à bord v1 [interp annoncée]) — consommation food/water/
 * OXYGÈNE au stock, horloges de mort (eau 3 j / vivres 10 j, linéaires
 * à échéance ; oxygène à sec = mort INSTANTANÉE de tout le bord, même
 * canon que les climats hostiles), vieillissement 3 âges, natalité
 * residential L3 × M_growth, chômage vs emplois FIXES (grâce 3 j,
 * γ = 0,02), surcapacité parabolique 0,25 (cap 2 000). Efficience
 * moyenne v1 = neutre 0,7 [TUNE-v1 simplification annoncée]. Se
 * replanifie chaque jour tant que le bord vit.
 */
export const crusaderDaily: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockFleets(client, [shipId]);
  const nowMs = event.dueAt.getTime();
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND crusader_pop IS NOT NULL
     FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) return; // coque disparue : plus de bord à simuler
  const popState = ship.crusader_pop as Record<string, unknown>;
  let residents = residentsAboard(popState);
  const counters = normalizeDemographicCounters(popState.demo_counters);
  const clocks = { ...((popState.clock_deadlines ?? {}) as Record<string, number>) };
  const stock = { ...((ship.crusader_stock ?? {}) as Record<string, number>) };
  const before = residentTotals(residents);
  const popBefore = headcount(before);
  // Resident clocks run first. A ship with no residents may still carry
  // a staffed guest or an escort. Recheck their own stores every day.
  // Each people is served as on a world (DG §4.2).
  const { needs, served } = serveAboard(residents, stock);
  const mourn = (deaths: number, among: readonly People[]) => {
    const { left, lost } = bury(residents, deaths, among);
    residents = left;
    countDeaths(counters, lost);
  };
  let retired = 0;
  const save = (rest: Record<string, unknown>) => {
    const { pyramid, residents: kept } = settleResidents(residents);
    return client.query('UPDATE ships SET crusader_pop=$2, crusader_stock=$3 WHERE id=$1',
      [shipId, { ...pyramid, trades: censusTrades((popState.trades as Trades)??{},before,pyramid,retired), peoples: otherPeoples(kept), demo_counters: counters, ...rest }, stock]);
  };

  const stillAttached=await serveGuests(client,event,ship,stock);
  const tomorrow=()=>enqueue(client,'crusader_daily',
    crossingTime(nowMs+gameDaysToRealMs(1,config.TIME_SCALE),nowMs),{shipId});
  if(popBefore<=1e-9){
    await client.query('UPDATE ships SET crusader_stock=$2 WHERE id=$1',[shipId,stock]);
    if(stillAttached)await tomorrow();
    return;
  }
  // 2. Oxygène à sec : mort INSTANTANÉE de tous ceux qui respirent (AU
  //    STOCK — même canon que les climats hostiles).
  if (needs.oxygen > 1e-9 && served.oxygen < needs.oxygen - 1e-9) {
    mourn(Infinity, LIVING);
    await save({ clock_deadlines: {} });
    if(stillAttached||headcount(residentTotals(residents))>1e-9)await tomorrow();
    return;
  }

  // 3. Horloges (linéaires à échéance : eau 3 j, vivres 10 j).
  const starved: [number, readonly People[]][] = [];
  for (const family of CLOCK_FAMILIES) {
    const shorted = served[family] < needs[family] - 1e-9;
    if (shorted) {
      if (!clocks[family]) {
        // The ration settles the day that just ended, already spent dry.
        clocks[family] = nowMs + gameDaysToRealMs(CLOCK_DAYS[family] - 1, config.TIME_SCALE);
      }
      const among = CLOCK_PEOPLES[family], counts = peopleCounts(residents);
      starved.push([clockDeaths(among.reduce((sum, people) => sum + counts[people], 0), nowMs,
        Number(clocks[family]), CLOCK_DAYS[family], config.TIME_SCALE), among]);
    } else if (clocks[family]) {
      delete clocks[family]; // ravitaillé : l'horloge se lève
    }
  }

  // 4. Chômage vs emplois FIXES (grâce 3 j, γ = 0,02) et surcapacité.
  const able = before.actives - residents.forged.actives * (1 - served.awake);
  const tau = unemploymentRate(Math.min(able, CRUSADER.fixedJobs), able);
  const livingShare = popBefore > 0 ? 1 - headcount(residents.forged) / popBefore : 0;
  let unempOver = Number(popState.unemp_over_days ?? 0);
  let crowdDeaths = overcapDeathsPerDay(popBefore, CRUSADER.popCap) * livingShare;
  if (tau > UNEMP_TOLERANCE) {
    unempOver += 1;
    if (unempOver > UNEMP_GRACE_DAYS) crowdDeaths += unemploymentDeathsPerDay(tau, popBefore) * livingShare;
  } else {
    unempOver = 0;
  }

  // 5. Vieillissement + natalité (residential L3 × M_growth ; efficience
  //    v1 neutre 0,7, ρ = couverture du jour).
  const cover = (got: number, need: number) => (need > 1e-9 ? got / need : 1);
  const shared = [cover(served.water, needs.water), cover(served.oxygen, needs.oxygen)];
  const natality = NATALITY_BY_RESIDENTIAL[CRUSADER.infra.residential] ?? 0;
  const born = (people: 'human' | 'vess', meals: number) =>
    natality * residents[people].actives * growthModulator(GROWTH_EFF_NEUTRAL, [meals, ...shared]);
  const births = { human: born('human', cover(served.food, needs.food)),
    vess: born('vess', cover(culturedMeals(served, needs.cultured), needs.cultured)) };
  const aged = ageResidents(residents);
  residents = aged.residents;
  // No workshop aboard: a worn chassis waits for a world that has one.
  residents = wearChassis(residents, served.awake, served.maintained);
  retired = residentTotals(residents).seniors-before.seniors+aged.deaths;
  residents.human.children += births.human;
  residents.vess.children += births.vess;
  // (Le schéma DemographicCounters ne trace que morts/exode — les
  // naissances se lisent dans la pyramide, comme au sol.)
  counters.deaths.seniors += aged.deaths;

  // 6. Morts : la faim chez qui la subit, la foule chez tous les vivants.
  for (const [deaths, among] of starved) mourn(deaths, among);
  mourn(crowdDeaths, LIVING);

  await save({ clock_deadlines: clocks, unemp_over_days: unempOver });
  if (stillAttached||headcount(residentTotals(residents))>1e-9)await tomorrow();
};

/**
 * item_uninstalled { shipId, itemKey, startedAtMs } — fin de démontage
 * (W9a) : l'accessoire quitte la coque, retourne à la balance du monde,
 * les effets s'éteignent (booléens de rig ; la métamorphose EFFACE
 * l'adaptation climatique active [interp annoncée]). Idempotent.
 */
export const itemUninstalled: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  const itemKey = String(event.payload.itemKey ?? '');
  const startedAtMs = Number(event.payload.startedAtMs ?? 0);
  if (!shipId || !itemKey || !startedAtMs) return;
  const def = GEAR[itemKey];
  if (!def) return;
  await lockFleets(client, [shipId]);
  const { rows } = await client.query(
    `SELECT * FROM ships
     WHERE id = $1 AND installing_item = $2
       AND install_started_at = to_timestamp($3 / 1000.0)
     FOR UPDATE`,
    [shipId, `uninstall:${itemKey}`, startedAtMs],
  );
  const ship = rows[0];
  if (!ship) return;
  if (await deferSiegeEvent(client, event, ship.docked_body_id ?? ship.hover_body_id ?? null)) return;
  const world = ship.status === 'warehoused' ? ship.docked_body_id
    : isCrusader(ship.hull_category, ship.hull_size) && ship.status === 'hovering'
      ? ship.hover_body_id : null;
  const carrier = ship.status === 'docked' && !ship.docked_body_id ? ship.follow_ship_id : null;
  const host = world
    ? (await client.query('SELECT id,owner_id FROM bodies WHERE id=$1 FOR UPDATE', [world])).rows[0]
    : carrier ? (await client.query(
        'SELECT id,owner_id,crusader_infra,crusader_items,crusader_item_ids,crusader_stock FROM ships WHERE id=$1 FOR UPDATE',
        [carrier],
      )).rows[0] : null;
  const payload = event.payload;
  const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
  const remaining = afterGearRemoval(def, hull, ship.accessories ?? [], ship.upgrades ?? {});
  const occupied = containersUsedTotal(ship.cargo ?? {}, ship.item_cargo, Number(ship.vehicle_containers ?? 0));
  // Old events have no owner and carrier fields. Even then, the ship
  // and its current host must have the same valid owner.
  if (!ship.owner_id || host?.owner_id !== ship.owner_id || (carrier && !host.crusader_infra) ||
      (payload.playerId && payload.playerId !== ship.owner_id) ||
      (payload.bodyId && payload.bodyId !== world) ||
      (payload.carrierId && payload.carrierId !== carrier) ||
      !remaining || occupied > remaining.containers || Number(ship.settlers ?? 0) > remaining.pax) {
    await client.query(
      'UPDATE ships SET installing_item=NULL,install_started_at=NULL WHERE id=$1', [shipId],
    );
    return;
  }
  const rigFlags: Record<string, string> = {
    harvest_rig: 'harvest_rig',
    junk_collector: 'junk_collector',
    claim_rig: 'claim_rig',
  };
  const clearFlag = rigFlags[itemKey];
  if (itemKey === 'claim_rig' && ship.claiming_target_id) await releaseClaim(client, ship);
  const clearShields = itemKey === 'metamorphic_hull';
  // @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1. Preserve this copy across refit.
  const itemId = ship.accessory_ids?.[itemKey] ?? null;
  await client.query(
    `UPDATE ships SET accessories = $2, accessory_ids = accessory_ids - $3::text, upgrades = $4,
        installing_item = NULL, install_started_at = NULL
        ${clearFlag ? `, ${clearFlag} = false` : ''}
        ${clearShields ? ', shield_hot = false, shield_cold = false, shield_radio = false, morphing_shield = NULL, morph_started_at = NULL' : ''}
     WHERE id = $1`,
    [shipId, JSON.stringify(remaining.accessories), itemKey, remaining.upgrades],
  );
  // W9a. Recheck remaining room at the same instant at which the part
  // leaves the hull. Another pending order still owns its reserved slot.
  if (carrier) {
    const { available } = await carrierItemSpace(client, host, event.id);
    if (available) {
      const items = { ...host.crusader_items };
      items[itemKey] = (items[itemKey] ?? 0) + 1;
      await client.query(
        'UPDATE ships SET crusader_items=$2, crusader_item_ids=$3 WHERE id=$1',
        [carrier, items, addStoredItem(host, itemKey, itemId)],
      );
    } else {
      const stock = { ...host.crusader_stock };
      for (const [resource, amount] of Object.entries(def.fabricationCost)) {
        stock[resource] = (stock[resource] ?? 0) + Number(amount) * DISASSEMBLE_REFUND_FRACTION;
      }
      await client.query('UPDATE ships SET crusader_stock=$2 WHERE id=$1', [carrier, stock]);
    }
  } else {
    const { place } = await groundItemDestination(client, world, event.id);
    if (place) {
      await storeItem(client, world, itemKey, place.id, itemId);
    } else {
      // Materialize the old flow before crediting salvage.
      await recomputePlanetRates(client, world, event.dueAt.getTime());
      for (const [resource, amount] of Object.entries(def.fabricationCost)) {
        const back = Number(amount) * DISASSEMBLE_REFUND_FRACTION;
        await client.query(
          `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (body_id, resource)
           DO UPDATE SET amount_t = planet_stock.amount_t + $3, as_of = $4`,
          [world, resource, back, event.dueAt],
        );
      }
      await recomputePlanetRates(client, world, event.dueAt.getTime());
    }
  }
  if (clearShields) {
    const { rows: fresh } = await client.query(`SELECT * FROM ships WHERE id = $1`, [shipId]);
    if (fresh[0]) await rebaseShipHull(client, fresh[0], event.dueAt.getTime());
  }
};


/**
 * conversion_edge { shipId, itemKey } — échéance d'un actif (W9b) :
 * règle le couru pro-rata (fin de batch, starvation → 0 %, horizon
 * continu) et replanifie si l'actif tourne encore. Le timeScale est
 * injecté par le worker (baseHandlers(timeScale)) — défaut 1.
 */
export const conversionEdge =
  (timeScale = 1): EventHandler =>
  async (client, event) => {
    const shipId = String(event.payload.shipId ?? '');
    const itemKey = String(event.payload.itemKey ?? '');
    if (!shipId || !itemKey) return;
    await lockGround(client, { hulls: [shipId], port: true });
    const { rows } = await client.query(
      `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
      [shipId],
    );
    if (!rows[0]) return;
    await settleConversion(client, rows[0], itemKey, event.dueAt.getTime(), timeScale);
  };

/** demolition_complete { buildingId } — retire le bâtiment puis rebase. */
export const demolitionComplete: EventHandler = async (client, event) => {
  const buildingId = String(event.payload.buildingId ?? '');
  if (!buildingId) return;
  const { rows: target } = await client.query(
    "SELECT body_id,key FROM buildings WHERE id=$1 AND status='demolishing' FOR UPDATE",
    [buildingId],
  );
  if (!target[0] || await deferSiegeEvent(client, event, target[0].body_id)) return;
  if (['warehouse','market'].includes(target[0].key)) {
    await voidExchangeBuilding(client, buildingId, event.dueAt.getTime());
  }
  const { rows } = await client.query(
    `DELETE FROM buildings WHERE id = $1 AND status = 'demolishing'
     RETURNING body_id`,
    [buildingId],
  );
  if (rows[0]) {
    if(target[0].key==='warehouse')await stored(client,event.dueAt.getTime(),{world:rows[0].body_id})
    await recomputePlanetRates(client, rows[0].body_id, event.dueAt.getTime());
  }
};

/** stock_edge { bodyId } — un bord de stock/frein est atteint : rebase. */
export const stockEdge: EventHandler = async (client, event) => {
  const bodyId = String(event.payload.bodyId ?? '');
  if (!bodyId) return;
  const nowMs = event.dueAt.getTime();
  const snap = await recomputePlanetRates(client, bodyId, nowMs);
  if (snap?.sealedMs != null) return;
  // Oxygène (DG §3.2-v2 i) : la population d'un climat hostile qui
  // épuise son stock meurt INSTANTANÉMENT — vérifié au bord exact.
  if (snap?.ownerId && snap.population > 0 && isBreathless(snap)) {
    await losePeoples(client, snap, LIVING, nowMs);
  }
};

/**
 * deposit_dry { bodyId, resource } — gisement à sec POUR TOUJOURS
 * (canon GB §3) : fige à 0 puis rebase (l'extracteur s'arrête).
 */
export const depositDry: EventHandler = async (client, event) => {
  const bodyId = String(event.payload.bodyId ?? '');
  const resource = String(event.payload.resource ?? '');
  if (!bodyId || !resource) return;
  // Wait for a concurrent seal before taking the snapshot used by NOT EXISTS.
  await client.query('SELECT id FROM bodies WHERE id=$1 FOR UPDATE', [bodyId]);
  await client.query(
    `UPDATE deposits SET amount_t = 0, rate_t_per_day = 0, as_of = now()
     WHERE body_id = $1 AND resource = $2
       AND NOT EXISTS (SELECT 1 FROM sleeping_worlds WHERE body_id = $1)`,
    [bodyId, resource],
  );
  await recomputePlanetRates(client, bodyId, event.dueAt.getTime());
};

type ResourceIdLike = Parameters<typeof String>[0] & string;

/**
 * pop_daily { bodyId } — matérialisation quotidienne v2 (DG §3.2-v2,
 * chunk BA) : vieillissement 3 âges, natalité (residential × M_growth),
 * maladie/morts paraboliques de sur-cap, horloges de mort linéaires à
 * échéance fixe (eau 3 j / vivres 10 j ; oxygène = instantané, traité
 * aussi au bord de stock). Puis rebase et replanification.
 */
import { privilegesAt as localPrivileges } from '../services/diplomacyCore.js';
import { armVisitorEviction, deferPortMovement } from '../services/diplomacyPorts.js';
export const popDaily: EventHandler = async (client, event) => {
  const bodyId = String(event.payload.bodyId ?? '');
  if (!bodyId) return;
  const nowMs = event.dueAt.getTime();
  const snap = await recomputePlanetRates(client, bodyId, nowMs);
  if (!snap || !snap.ownerId || snap.awaitingFounders || snap.sealedMs != null) return;

  const medicineSupplied = hasFullMedicineSupply(
    snap.rates.popConsumption.medicine,
    snap.rates.popNeeds.medicine,
  );
  const cap = populationLimit(snap.size, snap.quality, snap.artificial);

  // 1. Vieillissement (jamais modulé — §3.2-v2 a/d), chacun selon son peuple.
  const aged = ageResidents(snap.residents);
  let residents = wearChassis(aged.residents, snap.rates.forgedAwake, snap.rates.maintained);
  const retired = residentTotals(residents).seniors - snap.pyramid.seniors + aged.deaths;
  const counters = normalizeDemographicCounters(snap.demoCounters);
  counters.deaths.seniors += aged.deaths;
  const living = () => LIVING.reduce((sum, people) => sum + headcount(residents[people]), 0);
  const mourn = (deaths: number, among = LIVING) => {
    const { left, lost } = bury(residents, deaths, among);
    residents = left;
    countDeaths(counters, lost);
  };

  // 2. Natalité : facteurs calculés dans l'unique projection partagée
  // par le tick et la page stats (imports exclus de la croissance).
  const indicators = populationIndicators(snap);
  const clinicLevel = indicators.clinicLevel;
  const staffSum = indicators.employedActives;
  // Le vieillissement a déjà modifié les actifs depuis le snapshot : on
  // applique son taux de natalité courant à cette cohorte post-flux.
  for (const people of ['human', 'vess'] as const) {
    const before = snap.residents[people].actives;
    if (before > 1e-9) residents[people].children += indicators.births[people] * (residents[people].actives / before);
  }

  // 2b. Le chômage tue (chunk BB, DG §3.2-v2 g) : τ sur les ACTIFS,
  // tolérance 7 %, grâce de 3 jours CONSÉCUTIFS — inerte pendant la
  // grâce de colonie de 14 j (starter compris, colonized_at) ; puis
  // morts γ(τ−7 %)×P frappant toute la pyramide (le staff est décrémenté
  // en fin de journée avec TOUTES les morts — vagues et momentum).
  // A Forged on standby looks for no work and is not jobless.
  const tau = unemploymentRate(staffSum,
    snap.workforce + residentTotals(residents).actives - snap.pyramid.actives);
  const inColonyGrace =
    snap.colonizedAtMs !== null &&
    isInColonyGrace(snap.colonizedAtMs, nowMs, config.TIME_SCALE);
  let unempOverDays = snap.unempOverDays;
  if (!inColonyGrace && tau > UNEMP_TOLERANCE) {
    unempOverDays += 1;
    if (unempOverDays >= UNEMP_GRACE_DAYS) {
      mourn(unemploymentDeathsPerDay(tau, living()));
    }
  } else if (tau <= UNEMP_TOLERANCE) {
    unempOverDays = 0;
  }

  // 3. Maladie v2 (parabole de sur-cap, clinique) + morts.
  const popNow = headcount(residentTotals(residents));
  const over = popNow / cap - 1;
  const { illnessDecay } = await localPrivileges(client, bodyId, snap.ownerId);
  const newIllness = Math.min(
    1,
    Math.max(
      0,
      snap.illness + illnessDeltaV2(over, snap.illness, !medicineSupplied, illnessDecay),
    ),
  );
  // Everyone takes room. Only the living fall ill and die of the crowd.
  const exposed = popNow > 0 ? living() / popNow : 0;
  mourn((illnessDeathsPerDay(newIllness, clinicLevel, popNow, indicators.clinicRate) + overcapDeathsPerDay(popNow, cap)) * exposed);

  // 4. Horloges de mort (eau/vivres) : le rebase ci-dessus pose ou lève
  //    l'échéance (survival.ts) ; ici, les morts linéaires du temps écoulé.
  //    Oxygène : mort INSTANTANÉE totale.
  const clocks = snap.clockDeadlines;
  for (const family of CLOCK_FAMILIES) {
    const deadline = clocks[family];
    if (!deadline || !isStarving(snap, family)) continue;
    const among = CLOCK_PEOPLES[family];
    mourn(clockDeaths(among.reduce((sum, people) => sum + headcount(residents[people]), 0), nowMs,
      new Date(deadline).getTime(), CLOCK_DAYS[family], config.TIME_SCALE), among);
  }
  if (isBreathless(snap)) mourn(living());

  // 5. The workshop: worn chassis first, then the standing order. The new hands
  //    look for a post from tomorrow. Everything is paid from the stock of today.
  const shop = workshopDay({
    worn: residents.forged.seniors, order: snap.chassisOrder, stock: snap.stocks,
    capacity: chassisCapacity(snap.buildings.filter((b) => b.key === 'workshop' && b.status === 'active')
      .map((b) => ({ level: b.level, workforce: b.workforce * snap.hands })), snap.population),
    room: cap - headcount(residentTotals(residents)), reserve: siliconFloor(residents),
  });
  if (shop.overhauled + shop.built > 0) {
    residents = serviceChassis(residents, shop);
    for (const [resource, tons] of Object.entries(shop.bill)) {
      await client.query(
        'UPDATE planet_stock SET amount_t = greatest(0, amount_t - $3) WHERE body_id = $1 AND resource = $2',
        [bodyId, resource, tons]);
    }
    await client.query('UPDATE bodies SET chassis_order = chassis_order - $2 WHERE id = $1', [bodyId, shop.built]);
  }

  const census = settleResidents(residents);
  if (!hasResidents(headcount(residentTotals(residents)))) {
    await extinguishPlanet(
      client,
      { bodyId, pyramid: residentTotals(residents), demoCounters: counters },
      nowMs,
    );
    return;
  }
  const rolls = censusTrades(snap.trades, snap.pyramid, census.pyramid, retired, shop.overhauled);
  const steel = Math.max(0,(snap.stocks.steel_l ?? 0) - (shop.bill.steel_l ?? 0));
  const school = snap.buildings.some(b=>b.key==='residential' && b.status==='active');
  const lesson = advanceTrades(rolls,census.pyramid.actives,Math.floor(steel*1000+1e-8),school,1);
  if(lesson.kg) await client.query(
    `UPDATE planet_stock SET amount_t=greatest(0,amount_t-$2) WHERE body_id=$1 AND resource='steel_l'`,
    [bodyId,lesson.kg/1000]);
  await client.query(
    `UPDATE bodies SET population = $2, pop_children = $3, pop_seniors = $4,
            illness = $5, clock_deadlines = $6, demo_counters = $7,
            unemp_over_days = $8, pop_as_of = to_timestamp($9 / 1000.0), peoples = $10, trades = $11
     WHERE id = $1`,
    [
      bodyId,
      census.population,
      census.pyramid.children,
      census.pyramid.seniors,
      newIllness,
      JSON.stringify(clocks),
      JSON.stringify(counters),
      unempOverDays,
      nowMs,
      otherPeoples(census.residents), lesson.state,
    ],
  );
  // Use the saved census, including its millesimal rounding. One loss
  // is apportioned once even if the colony has many separate worksites.
  await thinShifts(client,bodyId,snap.pyramid.actives,census.pyramid.actives);
  // La population a changé ⇒ consommation et optimums d'emploi aussi : rebase.
  await recomputePlanetRates(client, bodyId, nowMs);
  // pop_daily suivant (recomputePlanetRates ne le crée que s'il manque —
  // l'événement courant est déjà réclamé mais pas encore marqué traité,
  // donc on planifie explicitement le prochain jour).
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND kind = 'pop_daily'
       AND lower(payload->>'bodyId') = lower($1) AND id <> $2`,
    [bodyId, event.id],
  );
  const next = await client.query<{id: string}>(
    `INSERT INTO events (due_at, kind, payload)
     VALUES (to_timestamp($1 / 1000.0), 'pop_daily', $2) RETURNING id`,
    [nowMs + gameDaysToRealMs(1, config.TIME_SCALE), JSON.stringify({ bodyId })],
  );
  noteQueued(next.rows[0]!.id);
};

/**
 * pop_clock { bodyId, family } — échéance d'une horloge de mort (eau 3 j
 * / vivres 10 j, DG §3.2-v2 i) : sans vrai secours, toute la population
 * restante meurt (canon « everyone dies »). Un secours lève l'horloge dans
 * le rebase et l'événement périmé se tait. Idempotent.
 */
export const popClock: EventHandler = async (client, event) => {
  const bodyId = String(event.payload.bodyId ?? '');
  const family = String(event.payload.family ?? '') as ClockFamily;
  if (!bodyId || !CLOCK_FAMILIES.includes(family)) return;
  const nowMs = event.dueAt.getTime();
  const snap = await recomputePlanetRates(client, bodyId, nowMs);
  if (!snap || !snap.ownerId || snap.population <= 0) return;
  if (snap.sealedMs != null || !isCurrentAlarm(snap.clockDeadlines, family, nowMs)) return;
  // The rebase above lifts the clock on real relief. Anything less is too late
  // for the peoples who live on this reserve. The others stay.
  await losePeoples(client, snap, CLOCK_PEOPLES[family], nowMs);
};

async function billPassengers(client:pg.PoolClient,ship:pg.QueryResultRow,nowMs:number){
 const shipId=ship.id;
   // Péage de trajet des settlers (DG §3.2) : déterministe, par ROUTE
  // persistante (origine, destination) — l'accumulateur fractionnaire
  // garantit « no free sub-20 cohorts ». Appliqué à l'arrivée sur une
  // planète, quel que soit son propriétaire.
  if (ship.settlers > 0 && ship.dest_body_id && ship.settlers_origin_body_id) {
    const { rows: dest } = await client.query(
      `SELECT 1 FROM bodies WHERE id = $1 AND body_type = 'planet'`,
      [ship.dest_body_id],
    );
    if (dest[0]) {
      const { rows: pilots } = await client.query(
        `SELECT people, stat_rolls FROM npcs
         WHERE bound_host_type = 'ship' AND bound_host_id = $1 AND role = 'pilot'`,
        [shipId],
      );
      const asleep = forgedAsleep(ship, nowMs);
      const reductions = pilots.filter((p) => !(asleep && p.people === 'forged')).map(
        (p) => Number(p.stat_rolls?.settler_risk_reduction ?? 0),
      );
      const { rows: routes } = await client.query(
        `INSERT INTO settler_routes (origin_body_id, dest_body_id)
         VALUES ($1, $2)
         ON CONFLICT (origin_body_id, dest_body_id) DO UPDATE
           SET updated_at = now()
         RETURNING loss_carry`,
        [ship.settlers_origin_body_id, ship.dest_body_id],
      );
      const { deaths, carryOut } = settlerLosses(
        ship.settlers,
        settlerTripRisk(reductions) *
          (await localPrivileges(client, ship.settlers_origin_body_id)).settlerRisk *
          (await localPrivileges(client, ship.dest_body_id)).settlerRisk,
        Number(routes[0].loss_carry),
      );
      if (deaths > 0) {
        const manifest: SettlerManifest = {
          children: Number(ship.settlers_children ?? 0),
          actives: Number(ship.settlers_actives ?? ship.settlers),
          seniors: Number(ship.settlers_seniors ?? 0),
        };
        const lost = allocateSettlerDeaths(manifest, deaths);
        if (settlerManifestTotal(lost) !== deaths) {
          throw new Error('Invariant BD : ventilation du péage settlers incohérente');
        }
        // The dead keep their people too: the shares aboard, class by class.
        const aboard = residentsOf(manifest, ship.settlers_peoples);
        const left = afterDeparture(aboard, apportionPeoples(aboard, lost));
        await client.query(
          `UPDATE ships
              SET settlers = settlers - $2,
                  settlers_children = settlers_children - $3,
                  settlers_actives = settlers_actives - $4,
                  settlers_seniors = settlers_seniors - $5,
                  settlers_peoples = $6, settlers_trades = $7
            WHERE id = $1`,
          [shipId, deaths, lost.children, lost.actives, lost.seniors, otherPeoples(left), splitTrades(ship.settlers_trades,manifest,lost).left],
        );

        // Les morts de voyage racontent la responsabilité du monde qui a
        // envoyé la cohorte, même si ce monde est devenu sauvage depuis.
        const { rows: origins } = await client.query(
          `SELECT demo_counters FROM bodies WHERE id = $1 FOR UPDATE`,
          [ship.settlers_origin_body_id],
        );
        if (origins[0]) {
          const counters = normalizeDemographicCounters(origins[0].demo_counters);
          counters.deaths.children += lost.children;
          counters.deaths.actives += lost.actives;
          counters.deaths.seniors += lost.seniors;
          await client.query(`UPDATE bodies SET demo_counters = $2 WHERE id = $1`, [
            ship.settlers_origin_body_id,
            JSON.stringify(counters),
          ]);
        }
      }
      await client.query(
        `UPDATE settler_routes SET loss_carry = $3, updated_at = now()
         WHERE origin_body_id = $1 AND dest_body_id = $2`,
        [ship.settlers_origin_body_id, ship.dest_body_id, carryOut],
      );
    }
  }

}

/**
 * ship_arrival { shipId } — fin de segment : position à destination,
 * survol si corps visé, sinon à l'arrêt dans le vide. Idempotent.
 */
export const shipArrival: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  // The hull with its escorts, the world it reaches and those their passengers left.
  await lockFleets(client, [shipId],
    async () => (await client.query('SELECT dest_body_id AS id FROM ships WHERE id=$1', [shipId])).rows.map((row) => row.id),
    async () => (await client.query('SELECT settlers_origin_body_id AS id FROM ships WHERE id=$1 OR follow_ship_id=$1', [shipId]))
      .rows.map((row) => row.id));
  // Verrou d'abord : le péage settlers et l'atterrissage de mission doivent
  // se décider sur l'état réel (idempotent : le WHERE status='transit'
  // vaut garde de rejeu).
  const { rows: ships } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND status = 'transit'
       AND arrives_at <= $2 FOR UPDATE`,
    [shipId, event.dueAt],
  );
  const ship = ships[0];
  if (!ship || !currentLeg(ship, event)) return;

  // Bind a formation's passenger receipt to this actual arrival. A stale
  // duplicate from an earlier course cannot land the next paid leg.
  const {rows:[passage]}=await client.query(
    'SELECT expedition_id,arrival_event FROM fleet_passages WHERE ship_id=$1 AND NOT released FOR UPDATE',[shipId])
  if(passage&&(String(passage.arrival_event)!==String(event.id)||
     new Date(ship.arrives_at).getTime()!==event.dueAt.getTime()))return

  // A rebase may have inserted survival_out after the arrival row.
  // Never let queue insertion order feed an expired crew at the quay.
  const death = survivalDeadline(ship);
  if (death && death <= event.dueAt) {
    await survivalOut(client, { ...event, kind: 'survival_out', dueAt: death });
    return;
  }

  // A habitat may have moved during a fully paid flight. Missed
  // approaches unload in free space without rights at a distant gate.
  if(ship.dest_body_id && !(await client.query(
    'SELECT FROM bodies WHERE id=$1 AND x=$2 AND y=$3 FOR SHARE',
    [ship.dest_body_id,ship.dest_x,ship.dest_y],
  )).rowCount){
    ship.dest_body_id=null;
    await client.query('UPDATE ships SET dest_body_id=NULL WHERE id=$1',[ship.id]);
  }
  const arrivedHp = await transitHullHp(client, ship, event.dueAt.getTime(),
    {x: Number(ship.dest_x), y: Number(ship.dest_y)});
  if (arrivedHp <= 0 && ship.hull_category !== 'personal') return;
  const followers=await formation(client,ship);
  await billPassengers(client,ship,event.dueAt.getTime());
  for (const guest of followers) await billPassengers(client,{...guest,dest_body_id:ship.dest_body_id},event.dueAt.getTime());

  await client.query(
    `UPDATE ships
       SET x = dest_x, y = dest_y,
           hull_hp = $3, hull_as_of = $2, hull_wear_hp_per_day = 0, hull_kinetic_hp_per_day = 0,
           status = CASE WHEN dest_body_id IS NULL THEN 'idle' ELSE 'hovering' END,
           hover_body_id = dest_body_id,
           origin_x = NULL, origin_y = NULL, dest_x = NULL, dest_y = NULL,
           departed_at = NULL, arrives_at = NULL, dest_body_id = NULL, flight_leg = NULL
     WHERE id = $1 AND status = 'transit' AND arrives_at <= $2`,
    [shipId, event.dueAt, arrivedHp],
  );
  await arriveInFormation(client,ship,followers,event.dueAt.getTime(),{x:ship.dest_x,y:ship.dest_y});
  if(passage){
    const id=passage.expedition_id
    await client.query('UPDATE fleet_passages SET arrived=true WHERE ship_id=$1 AND expedition_id=$2',[shipId,id])
    const {rows:[retry]}=await client.query(`SELECT leg FROM fleet_expeditions e WHERE e.id=$1 AND e.outcome='flying'
     AND NOT EXISTS(SELECT FROM fleet_passages p WHERE p.expedition_id=e.id AND NOT p.released AND NOT p.arrived)
     AND NOT EXISTS(SELECT FROM events WHERE kind='fleet_muster' AND processed_at IS NULL
       AND due_at=$2 AND payload->>'id'=e.id::text AND payload->>'leg'=e.leg::text)`,[id,event.dueAt])
    if(retry)await enqueue(client,'fleet_muster',event.dueAt,{id,leg:retry.leg})
  }
  if(!['personal','probe'].includes(ship.hull_category)){
   await observe(client,'voyage','arrive:'+event.id,event.dueAt.getTime(),{kind:'arrive',ship:shipId,owner:ship.owner_id,
      trip:String(event.id),to:ship.dest_body_id??null,stores:evalShipSurvival(ship,event.dueAt.getTime())})
  }

  // Armement du drain de loitering (GB §7) : survol de SON monde ⇒ le
  // rebase planétaire décide (stock ou réservoir) ; survol étranger/
  // sauvage ou vide ⇒ le réservoir paie (0 pour probe/personal).
  const nowMs = event.dueAt.getTime();
  // Ligne COMPLÈTE : le rebase en cascade touche aussi la SURVIE — une
  // ligne partielle écraserait les provisions (régression corrigée, AE).
  const { rows: landedRows } = await client.query(
    `SELECT * FROM ships WHERE id = $1`,
    [shipId],
  );
  const landed = landedRows[0];
  if (!landed) return;
  await contactAtRest(client, shipId, nowMs);
  for(const escort of followers) if(escort.status==='hovering') await contactAtRest(client,escort.id,nowMs);
  if (landed.status === 'hovering' && landed.hover_body_id) {
    const { rows: over } = await client.query(
      `SELECT owner_id FROM bodies WHERE id = $1`,
      [landed.hover_body_id],
    );
    if (over[0]?.owner_id === landed.owner_id) {
      await recomputePlanetRates(client, landed.hover_body_id, nowMs);
      return;
    }
  }
  if (landed.status === 'hovering' || landed.status === 'idle') {
    await rebaseShipDrain(client, landed, nowMs, 'tank',{checkLowNow:true});
    // Survol étranger : l'auto-trade s'arme (GB §7) — check immédiat si
    // un seuil est déjà franchi, sinon au whenReaches.
    const { rows: armed } = await client.query(
      `SELECT * FROM ships WHERE id = $1`,
      [shipId],
    );
    if (armed[0]) await scheduleAutoTradeCheck(client, armed[0], nowMs);
  }
};

/**
 * ship_fuel_out { shipId } — le réservoir d'une coque en loitering touche
 * zéro : échouage (GB §13). Idempotent et tolérant au rejeu : si un
 * ravitaillement a rebasé le réservoir entre-temps, l'événement est
 * périmé (no-op) — rebaseShipDrain purge d'ailleurs les bords obsolètes.
 */
export const shipFuelOut: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockFleets(client, [shipId]);
  const nowMs = event.dueAt.getTime();
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND status IN ('hovering', 'idle') FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) return;
  const {type}=shipFuelState(ship);
  const slots=evaluatedSlots(ship,nowMs);
  if((slots[type]??0)>1e-9||Number(ship.fuel_rate_u_per_day)>=0)return;
  // Charge the full interval once, then start the next nonempty reserve.
  if (!ship.engine_type && Object.values(slots).some(u=>u>1e-9)) {
    await selectFuelReserve(client,ship,ship.fuel_order??[],nowMs);
    await refreshOrbit(client,ship,nowMs);
    return;
  }
  if (ship.hull_category === 'probe') {
    // Sondes v3 (2026-07-20) : à sec, la sonde est PERDUE — « gone »,
    // pas d'échouage récupérable (annoncé).
    await client.query(`DELETE FROM ships WHERE id = $1`, [shipId]);
    await refreshOrbit(client,ship,nowMs);
    return;
  }
  if (ship.claiming_target_id) await releaseClaim(client, ship);
  if(ship.nox_work)await rebaseShipHull(client,ship,nowMs)
  await client.query(
    `UPDATE ships SET status = 'stranded', fuel = $2,
        fuel_rate_u_per_day = 0, fuel_as_of = to_timestamp($3 / 1000.0)
     WHERE id = $1`,
    [shipId, JSON.stringify({ [type]: 0 }), nowMs],
  );
  await rebaseShipSurvival(client,{...ship,status:'stranded'},nowMs);
  if(ship.hover_body_id)await recomputePlanetRates(client,ship.hover_body_id,nowMs);
};

/**
 * colony_established { shipId, bodyId, playerId } — fin des 72 h : le
 * monde devient la colonie (GB §19, DG §12.3). La coque est CONSOMMÉE :
 * depot L1 + spaceport L1 actifs (tuiles 0/1), settlers → population,
 * cargo + reliquat fuel déchargés (1 u = 1 T), équipage re-lié à la
 * planète comme gouverneur [TUNE interp], vaisseau supprimé, grâce 14 j
 * portée par colonized_at.
 */
export const colonyEstablished: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  const bodyId = String(event.payload.bodyId ?? '');
  if (!shipId || !bodyId) return;
  await lockFleets(client, [shipId], [bodyId]);
  const nowMs = event.dueAt.getTime();

  const { rows: bodies } = await client.query(
    `SELECT * FROM bodies WHERE id = $1 FOR UPDATE`,
    [bodyId],
  );
  const body = bodies[0];
  const { rows: ships } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND status = 'colonizing' FOR UPDATE`,
    [shipId],
  );
  const ship = ships[0];
  if (!body || !ship || ship.docked_body_id !== bodyId) return;
  if (event.payload.startedAt !== undefined &&
      new Date(ship.docked_at).getTime() !== event.payload.startedAt) return;
  if (await deferPortMovement(client, event, ship)) return;
  const crew = await expeditionCrew(client, ship);
  const target = canColonizeBody({
    bodyType: body.body_type, ownerId: body.owner_id, climate: body.climate,
    annihilated: Boolean(body.config?.annihilated),
  });
  if (!target.ok || !ship.owner_id || ship.owner_id !== event.payload.playerId ||
      !crew || !validExpedition(ship) || !ship.founding_supplies ||
      !(await canSettleStarter(client, bodyId, ship.owner_id, nowMs))) {
    // Course perdue (défensif — la réservation transactionnelle l'empêche
    // normalement) : la coque repasse en survol, rien n'est consommé.
    await client.query(
      `UPDATE ships SET status = 'hovering', hover_body_id = $2,
         docked_body_id = NULL, docked_at = NULL WHERE id = $1`,
      [shipId, bodyId],
    );
    // Survol d'un monde d'autrui : le réservoir paie (GB §7).
    await rebaseShipDrain(
      client,
      { ...ship, status: 'hovering', hover_body_id: bodyId, docked_body_id: null },
      nowMs,
      'tank',
    );
    return;
  }

  // BD, O2.39 : la colonie naît de l'exact manifeste livré, âges et peuples. L'historique
  // de l'ancien souverain est remis à zéro ; la grâce repart maintenant.
  await client.query(
    `UPDATE bodies SET owner_id = $2, colonized_at = to_timestamp($3 / 1000.0),
       population = $4, pop_children = $5, pop_seniors = $6, peoples = $7, trades = $8, illness = 0,
       unemp_over_days = 0, clock_deadlines = '{}'::jsonb,
       demo_counters = '{}'::jsonb, workforce_remainder = 0, pop_as_of = to_timestamp($3 / 1000.0)
     WHERE id = $1`,
    [
      bodyId,
      ship.owner_id,
      nowMs,
      ship.settlers,
      ship.settlers_children,
      ship.settlers_seniors,
      ship.settlers_peoples, ship.settlers_trades,
    ],
  );

  await chronicleColony(client,bodyId,ship.owner_id,nowMs);
  const unload = await convertExpedition(client, body, ship, crew, nowMs);
  for (const [resource, tons] of Object.entries(unload)) {
    if (tons <= 0) continue;
    await client.query(
      `INSERT INTO planet_stock (body_id, resource, amount_t, as_of)
       VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
       ON CONFLICT (body_id, resource)
       DO UPDATE SET amount_t = planet_stock.amount_t + $3,
                     as_of = to_timestamp($4 / 1000.0)`,
      [bodyId, resource, tons, nowMs],
    );
  }

  await client.query(`DELETE FROM ships WHERE id = $1`, [shipId]);

  // Rebase : taux, bords de stockage, pop_daily de la nouvelle colonie.
  await recomputePlanetRates(client, bodyId, nowMs);
  // Réforme 2026-07-24 (GB §19.3) : la colonie naît avec un spaceport L1 actif.
  // Si colony_program y est déjà déverrouillé (recolonisation d'un ex-monde),
  // son colonisateur offert est délivré maintenant ; sinon rien tant qu'il
  // n'est pas déverrouillé (le drapeau suit la propriété — pas de re-don).
  await maybeGrantFreeColonizer(client, bodyId);
};

/**
 * ship_built { planetId, playerId, category, size, name } — fin de chantier
 * naval : le vaisseau naît À QUAI, réservoirs et soute vides (GB §14).
 * Without a free berth it is delivered to a private place (O2.37).
 * Exactement-une-fois par la transaction du processeur (handler + marquage
 * processed_at commitent ensemble).
 */
export const shipBuilt: EventHandler = async (client, event) => {
  const p = event.payload;
  // W8e : coque née À BORD d'un Crusader — amarrée si un dock de sa
  // taille est libre, sinon en ESCORTE (survol ≤ 1 pc) ; plein de
  // naissance 25 % puisé sur le STOCK DE BORD (partiel annoncé). Hôte
  // disparu au terme → production PERDUE (annoncé).
  const aboardId = String(p.crusaderShipId ?? '');
  if (aboardId) {
    const { rows: hostRows } = await client.query(
      `SELECT * FROM ships WHERE id = $1 FOR UPDATE`,
      [aboardId],
    );
    const host = hostRows[0];
    if (!host?.owner_id || !host.crusader_infra || (p.playerId && p.playerId !== host.owner_id)) return;
    const fuelType = String(p.engine ?? host.engine_type ?? 'cold');
    const stock = {
      ...((host.crusader_stock ?? {}) as Record<string, number>),
    };
    const birthUnits = drawBirthFuel(stock, String(p.category), String(p.size), fuelType);
    if (birthUnits > 0) {
      await client.query(`UPDATE ships SET crusader_stock = $2 WHERE id = $1`, [
        aboardId,
        JSON.stringify(stock),
      ]);
    }
    const docks = crusaderDocks();
    const { rows: used } = await client.query(
      `SELECT count(*)::int AS n FROM ships
       WHERE follow_ship_id = $1 AND status = 'docked' AND hull_size = $2`,
      [aboardId, String(p.size)],
    );
    const dockFree =
      used[0].n < (docks[String(p.size) as 's' | 'm' | 'l'] ?? 0);
    const pos=shipPosition(host,event.dueAt.getTime());
    const { rows: born } = await client.query(
      `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
                          status, docked_body_id, hover_body_id,
                          follow_ship_id, fuel, cargo, engine_type,
                          accessories, survival)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, NULL, $8, $9, '{}', $10,
               '["metamorphic_hull"]'::jsonb, '{"food":0,"water":0,"oxygen":0}') RETURNING *`,
      [
        host.owner_id,
        String(p.category),
        String(p.size),
        String(p.name),
        pos.x,
        pos.y,
        dockFree ? 'docked' : 'hovering',
        aboardId,
        JSON.stringify({ [fuelType]: birthUnits }),
        fuelType,
      ],
    );
    // À bord : réservoir gelé / survie servie par l'hôte (patron W8c/d).
    if (born[0]) {
      await recordHull(client, born[0].id, host.owner_id, event.dueAt.getTime());
      await wakeCarrier(client,host.id,event.dueAt.getTime());
      await rebaseShipDrain(client, born[0], event.dueAt.getTime(), 'none', {
        survivalServed: true,
      });
    }
    return;
  }
  const planetId = String(p.planetId ?? '');
  if (!planetId) return;
  const { rows: planet } = await client.query(
    `SELECT x, y, owner_id FROM bodies WHERE id = $1 FOR UPDATE`,
    [planetId],
  );
  if (!planet[0] || !await producerExists(client, p, planetId)) return;
  // The berth or the private place is chosen now. Without either, the
  // finished hull stays in the yard and asks again every game hour.
  const finishedAtMs = Number(p.finishedAtMs ?? event.dueAt.getTime());
  const exit = planet[0].owner_id
    ? await finishedHullExit(client, planetId, planet[0].owner_id,
      { category: String(p.category), size: String(p.size) as HullSize }, { id: String(event.id), finishedAtMs })
    : { kind: 'field' as const };
  if (!exit) {
    await enqueue(client, 'ship_built', new Date(event.dueAt.getTime() + gameHoursMs(1)), { ...p, finishedAtMs });
    return;
  }
  const stowed = exit.kind === 'vault' ? exit : null;
  // W2 : le moteur est FIGÉ au build — le payload le porte (chantier
  // outillé) ; les événements d'avant W2 retombent sur l'étoile NATALE
  // (défaut historique, DG §8.3). Le plein de naissance suit le MOTEUR.
  let fuelType = String(p.engine ?? '');
  if (!fuelType) {
    const { rows: star } = await client.query(
      `SELECT star_fuel_type FROM bodies
       WHERE body_type = 'star' AND star_fuel_type IS NOT NULL
       ORDER BY (x - $1)^2 + (y - $2)^2 LIMIT 1`,
      [planet[0].x, planet[0].y],
    );
    fuelType = String(star[0]?.star_fuel_type ?? 'cold');
  }
  // Naissance à 25 % de plein (décision responsable 2026-07-20) — puisé
  // au stock du monde, PARTIEL si le stock est court (annoncé).
  const hull =
    HULLS[`${String(p.category)}_${String(p.size)}` as keyof typeof HULLS];
  const birthTarget = (hull?.tankU ?? 0) * BUILD_FUEL_FRACTION;
  let birthUnits = 0;
  if (birthTarget > 0) {
    const { rows: stockRows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [planetId, `fuel_${fuelType}`],
    );
    if (stockRows[0]) {
      const nowMs = event.dueAt.getTime();
      const available = evalLazyStock(stockRows[0], nowMs);
      birthUnits = Math.min(birthTarget, available);
      if (birthUnits > 0) {
        await client.query(
          `UPDATE planet_stock SET amount_t = $3,
              as_of = to_timestamp($4 / 1000.0)
           WHERE body_id = $1 AND resource = $2`,
          [planetId, `fuel_${fuelType}`, available - birthUnits, nowMs],
        );
      }
    }
  }
  // W8a : le CRUSADER (combat L) ne se pose JAMAIS — il naît en SURVOL,
  // 25 % de la population source migre à bord (proportions d'âges, cap
  // 2 000), l'oxygène/vivres d'amorçage sont puisés au stock (partiel
  // annoncé), l'infrastructure est FIGÉE.
  const crusader = isCrusader(String(p.category), String(p.size));
  let crusaderPop: Record<string, unknown> | null = null;
  let crusaderStock: Record<string, number> | null = null;
  if (crusader) {
    const { rows: popRows } = await client.query(
      `SELECT population, pop_children, pop_seniors, peoples, trades FROM bodies
       WHERE id = $1 FOR UPDATE`,
      [planetId],
    );
    const src = popRows[0];
    const pyramid = {
      children: Number(src?.pop_children ?? 0),
      seniors: Number(src?.pop_seniors ?? 0),
      actives: Math.max(
        0,
        Number(src?.population ?? 0) -
          Number(src?.pop_children ?? 0) -
          Number(src?.pop_seniors ?? 0),
      ),
    };
    const m = crusaderMigrants(pyramid);
    const residents = residentsOf(pyramid, src?.peoples);
    const migrants = apportionPeoples(residents, m);
    const skills=splitTrades(src?.trades??{},pyramid,m);
    crusaderPop = {
      trades:skills.moved,
      children: m.children,
      actives: m.actives,
      seniors: m.seniors,
      peoples: otherPeoples(migrants),
      demo_counters: {},
      clock_deadlines: {},
    };
    if (m.total > 0) {
      await client.query(
        `UPDATE bodies
            SET population = population - $2,
                pop_children = pop_children - $3,
                pop_seniors = pop_seniors - $4,
                peoples = $5, trades = $6
          WHERE id = $1`,
        [planetId, m.total, m.children, m.seniors, otherPeoples(afterDeparture(residents, migrants)),skills.left],
      );
      // Staff source : si les actifs restants ne couvrent plus les
      // postes, on dégarnit les bâtiments (du plus grand effectif au
      // plus petit) [interp annoncée].
      // Workforce is integral even after a fractional day of demography.
      const remainingActives = Math.max(0, Math.floor(pyramid.actives - m.actives));
      const { rows: staffed } = await client.query(
        `SELECT id, workforce FROM buildings
         WHERE body_id = $1 AND workforce > 0
         ORDER BY workforce DESC, tile_index, id FOR UPDATE`,
        [planetId],
      );
      let assigned = staffed.reduce((s, b) => s + Number(b.workforce), 0);
      for (const b of staffed) {
        if (assigned <= remainingActives) break;
        const cut = Math.min(Number(b.workforce), assigned - remainingActives);
        await client.query(
          `UPDATE buildings SET workforce = workforce - $2 WHERE id = $1`,
          [b.id, cut],
        );
        assigned -= cut;
      }
    }
    // Amorçage du stock de bord (oxygène d'abord — on respire AU STOCK).
    crusaderStock = {};
    const nowMs = event.dueAt.getTime();
    const { rows: stockRows } = await client.query(
      `SELECT resource, amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = ANY($2::text[]) ORDER BY resource FOR UPDATE`,
      [planetId, ['oxygen', 'water', 'fuel_cells', 'silicon', ...FOOD_RESOURCES]],
    );
    const available = Object.fromEntries(stockRows.map((row) => [row.resource, evalLazyStock(row, nowMs)]));
    // The first stores fit the peoples aboard. A short world gives what it has.
    const { food_1: food, water, oxygen } = CRUSADER.birthStock;
    const { draw } = packProvisions(available, [migrants], { food: food!, water: water!, oxygen: oxygen! });
    for (const [resource, take] of Object.entries(draw)) {
      await client.query(
        `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
         WHERE body_id = $1 AND resource = $2`,
        [planetId, resource, available[resource]! - take!, nowMs],
      );
      crusaderStock[resource] = take!;
    }
  }
  const {rows:[created]}=await client.query(
    `INSERT INTO ships (owner_id, hull_category, hull_size, name, x, y,
                        status, docked_body_id, docked_at, hover_body_id,
                        fuel, cargo, engine_type,
                        crusader_pop, crusader_stock, crusader_infra, warehouse_id, survival, accessories,
                        created_at, fuel_as_of, survival_as_of, hull_as_of)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, '{}', $12,
             $13, $14, $15, $17, '{"food":0,"water":0,"oxygen":0}', '["metamorphic_hull"]',$16,$16,$16,$16)
     RETURNING id`,
    [
      // Le vaisseau appartient au PROPRIÉTAIRE ACTUEL du monde (une
      // conquête pendant le chantier capture la production — GB §9,
      // les chantiers sont le butin).
      planet[0].owner_id ?? String(p.playerId),
      String(p.category),
      String(p.size),
      String(p.name),
      planet[0].x,
      planet[0].y,
      crusader ? 'hovering' : stowed ? 'warehoused' : 'docked',
      crusader ? null : planetId,
      crusader || stowed ? null : new Date(event.dueAt),
      crusader ? planetId : null,
      JSON.stringify({ [fuelType]: birthUnits }),
      fuelType,
      crusaderPop ? JSON.stringify(crusaderPop) : null,
      crusaderStock ? JSON.stringify(crusaderStock) : null,
      crusader ? JSON.stringify(CRUSADER.infra) : null, event.dueAt, stowed?.warehouseId ?? null,
    ],
  );
  await recordHull(client, created.id, planet[0].owner_id ?? String(p.playerId), event.dueAt.getTime());
  if (stowed) await stored(client, event.dueAt.getTime(), { vessel: created.id });
  // Bind the daily alarm to the keel just delivered, even when names
  // and timestamps collide during catch-up. Settle the birth fuel now.
  await recomputePlanetRates(client, planetId, event.dueAt.getTime());
  if(crusader)await enqueue(client,'crusader_daily',
    crossingTime(event.dueAt.getTime()+gameDaysToRealMs(1,config.TIME_SCALE),event.dueAt.getTime()),
    {shipId:created.id});
};

/** Évalue paresseusement une ligne de stock (helper local naissance). */
function evalLazyStock(
  row: { amount_t: unknown; rate_t_per_day: unknown; as_of: Date | string },
  nowMs: number,
): number {
  return Math.max(
    0,
    Number(row.amount_t) +
      (Number(row.rate_t_per_day) *
        (nowMs - new Date(row.as_of).getTime()) *
        config.TIME_SCALE) /
        86_400_000,
  );
}

/**
 * dock_eviction { shipId, bodyId, landedAtMs } — fin de séjour au sol d'un
 * VISITEUR (docks, DG §8.6 anti-DoS) : renvoi au survol, le réservoir paie
 * (GB §7). Garde d'idempotence : n'évince que si le vaisseau est resté à
 * quai sur CE monde depuis CE même atterrissage (docked_at = landedAtMs) —
 * un départ/retour a replanifié SA propre éviction et périme celle-ci.
 * L'extranéité est re-vérifiée au tir : un monde devenu sien n'évince pas.
 */
export const dockEviction: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  const bodyId = String(event.payload.bodyId ?? '');
  const landedAtMs = Number(event.payload.landedAtMs ?? 0);
  if (!shipId || !bodyId || !landedAtMs) return;
  await lockGround(client, { hulls: [shipId], ports: [bodyId], port: true });
  const { rows: bodies } = await client.query(
    `SELECT owner_id FROM bodies WHERE id=$1 FOR UPDATE`, [bodyId],
  );
  if (!bodies[0]) return;
  const { rows: ships } = await client.query(
    `SELECT * FROM ships
     WHERE id=$1 AND status='docked' AND docked_body_id=$2 AND docked_at=$3
     FOR UPDATE`, [shipId, bodyId, new Date(landedAtMs)],
  );
  const ship = ships[0];
  if (!ship || bodies[0].owner_id === ship.owner_id) return;
  if (await deferPortMovement(client, event, ship)) return;
  await client.query(
    `UPDATE ships SET status = 'hovering', hover_body_id = $2,
       docked_body_id = NULL, docked_at = NULL
     WHERE id = $1`,
    [shipId, bodyId],
  );
  const nowMs = event.dueAt.getTime();
  await rebaseShipDrain(
    client,
    { ...ship, status: 'hovering', hover_body_id: bodyId, docked_body_id: null },
    nowMs,
    'tank',
  );
  if (bodies[0].owner_id) await recomputePlanetRates(client, bodyId, nowMs);
  const { contactAtRest } = await import('../services/combatWatch.js');
  await contactAtRest(client, shipId, nowMs);
};

/**
 * census_run {} — census global de l'offre (GB §13, DG §11.5), FACTORY :
 * l'intervalle vient de la config (4×/jour [TUNE], divisé par TIME_SCALE),
 * injecté par le worker. Un census mesure l'état COURANT : nowMs =
 * Date.now(), PAS event.dueAt — après une panne du worker on ne
 * « rattrape » pas des snapshots du passé, on en prend UN immédiat puis
 * la cadence reprend. Exactement-une-fois structurel : INSERT du snapshot
 * et processed_at commitent dans la même transaction.
 */
export function censusRun(
  intervalMs: number,
  observationTime: (event: GameEvent) => number = () => Date.now(),
): EventHandler {
  return async (client, event) => {
    const nowMs = observationTime(event);
    await collectCensus(client,nowMs);
    // Dédoublonnage + replanification (patron pop_daily).
    await client.query(
      `DELETE FROM events WHERE processed_at IS NULL AND kind = 'census_run'
         AND id <> $1`,
      [event.id],
    );
    const next = await client.query<{id: string}>(
      `INSERT INTO events (due_at, kind, payload)
       VALUES (to_timestamp($1 / 1000.0), 'census_run', '{}') RETURNING id`,
      [nowMs + intervalMs],
    );
    noteQueued(next.rows[0]!.id);
  };
}

/**
 * survival_out { shipId } — l'horloge de survie expire (GB §6) : l'équipage
 * MEURT avec son hôte (host-fate canon), la coque devient DERELICT et la
 * propriété est DÉPOUILLÉE (owner_id NULL — épave salvageable ; les claims
 * arrivent avec les items P4). Idempotent : garde sur l'état réel.
 */
export const survivalOut: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockFleets(client, [shipId]);
  const { rows: ships } = await client.query(
    `SELECT * FROM ships WHERE id = $1
       AND status NOT IN ('derelict', 'docked', 'warehoused', 'cargo', 'colonizing')
     FOR UPDATE`,
    [shipId],
  );
  const ship = ships[0];
  if (!ship || !currentLeg(ship, event)) return;
  const dead = survivalDeadline(ship);
  if (!dead || dead > event.dueAt) return;
  const nowMs = dead.getTime();
  const point = shipPosition(ship, nowMs);
  const hp = await transitHullHp(client, ship, nowMs, point);
  if (hp <= 0 && ship.hull_category !== 'personal') return;
  await leaveWreck(client,event,ship,dead,point,hp);
};

/**
 * crew_watch { shipId } — les Forged n'ont plus de piles ou de liquide et se
 * mettent en veille (GB §12, DG §4.2), ou un équipage doit être relu après la
 * migration 116. Tout se déduit des réserves : l'événement ne fait que relire
 * la coque et replanifier ses bords. Idempotent.
 */
export const crewWatch: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockGround(client, { hulls: [shipId], port: true });
  const { rows: worlds } = await client.query(
    `SELECT b.id, b.owner_id FROM ships s JOIN bodies b ON b.id = s.hover_body_id
      WHERE s.id = $1`, [shipId]);
  const { rows: ships } = await client.query('SELECT * FROM ships WHERE id = $1 FOR UPDATE', [shipId]);
  const ship = ships[0];
  if (!ship?.owner_id) return;
  const nowMs = event.dueAt.getTime();
  await rebaseShipSurvival(client, ship, nowMs, { survivalServed: Boolean(ship.follow_ship_id) });
  const world = worlds[0];
  if (world?.owner_id === ship.owner_id && ship.status === 'hovering' && ship.hover_body_id === world.id)
    await recomputePlanetRates(client, world.id, nowMs);
};

/**
 * survival_low { shipId } — alarme des 25 % (DG §3.5, anti-extorsion) :
 * si la politique auto-flee-home est ARMÉE et la coque libre de voler
 * (hovering/idle, du carburant, un monde possédé), elle prend la route du
 * monde possédé le plus proche À PORTÉE du réservoir. FACTORY : timeScale
 * du worker (les durées de vol sont des événements).
 */
export function survivalLow(timeScale: number): EventHandler {
  return async (client, event) => {
    const shipId = String(event.payload.shipId ?? '');
    if (!shipId) return;
    // What the departure below will take: the hull with its company, and its refuge.
    const { rows: [alarm] } = await client.query(
      `SELECT owner_id,(SELECT h.id FROM bodies h WHERE h.owner_id=s.owner_id AND h.body_type='planet'
          AND NOT h.awaiting_founders AND h.climate IS DISTINCT FROM 'poison'
        ORDER BY (h.x-s.x)^2+(h.y-s.y)^2,h.id LIMIT 1) AS refuge FROM ships s
        WHERE id=$1 AND flee_armed AND owner_id IS NOT NULL`, [shipId]);
    if (!alarm) return;
    await lockGround(client, { hulls: () => companyHulls(client, alarm.owner_id, [shipId]), worlds: [alarm.refuge], port: true });
    const { rows: ships } = await client.query(
      `SELECT * FROM ships WHERE id = $1 AND flee_armed
         AND status IN ('hovering', 'idle') FOR UPDATE`,
      [shipId],
    );
    const ship = ships[0];
    if (!ship || !currentLeg(ship, event) || await shipBusy(client, shipId)) return;
    const nowMs = event.dueAt.getTime();
    const { rows: homes } = await client.query(
      `SELECT id, x, y FROM bodies
       WHERE owner_id = $1 AND body_type = 'planet' AND NOT awaiting_founders AND climate IS DISTINCT FROM 'poison'
       ORDER BY (x - $2)^2 + (y - $3)^2,id LIMIT 1`,
      [ship.owner_id, ship.x, ship.y],
    );
    const home = homes[0];
    if (!home) return;
    await client.query('SAVEPOINT automatic_return');
    try {
      await dispatchFlight(client, ship.owner_id, shipId, { bodyId: home.id }, nowMs, timeScale, 'survival');
    } catch (error) {
      if (!(error instanceof CommandError)) throw error;
      // Refusing a route must not detach a harvester, spend fuel, damage
      // the ship or remove the real deadline that is still pending.
      await client.query('ROLLBACK TO SAVEPOINT automatic_return');
    }
    await client.query('RELEASE SAVEPOINT automatic_return');
  };
}

/** Complete a reserved deployment. The owner and berth must still
 * match. Older queued orders supply only the hull id, so use their current
 * berth. Siege deferrals preserve the order and dock reservation. */
export const shipRetrieved: EventHandler = (client, event) => finishRetrieval(client, event, config.TIME_SCALE);
async function finishRetrieval(client: pg.PoolClient, event: GameEvent, timeScale: number) {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  const bodyId = event.payload.bodyId ?? (await client.query(
    "SELECT docked_body_id FROM ships WHERE id=$1 AND status='warehoused'", [shipId],
  )).rows[0]?.docked_body_id;
  if (!bodyId) return;
  await lockGround(client, { hulls: [shipId], ports: [String(bodyId)], port: true });
  const { rows: bodies } = await client.query(
    'SELECT owner_id FROM bodies WHERE id=$1 FOR UPDATE', [bodyId],
  );
  if (!bodies[0]) return;
  const { rows } = await client.query(
    "SELECT * FROM ships WHERE id=$1 AND status='warehoused' AND docked_body_id=$2 FOR UPDATE",
    [shipId, bodyId],
  );
  const ship = rows[0];
  if (!ship || (event.payload.ownerId && event.payload.ownerId !== ship.owner_id)) return;
  // A stale order cannot break a seal even if its owner still matches.
  if ((await activeSubjects(client, [ship.id], 'ship')).has('ship:' + ship.id)) return;
  if (await deferPortMovement(client, event, ship)) return;
  if (bodies[0].owner_id && !await vaultBerthFree(client, String(bodyId), ship)) {
    await enqueue(client, event.kind, new Date(event.dueAt.getTime() + gameHoursMs(1)),
      { ...event.payload, waitingForBerth: true });
    return;
  }
  const nowMs = event.dueAt.getTime();
  const { rows: docked } = await client.query(
    "UPDATE ships SET status='docked', docked_at=$2 WHERE id=$1 RETURNING *", [shipId, event.dueAt],
  );
  await transition(client,'storage',shipId,nowMs,{active:false})
  await rebaseShipDrain(client, docked[0], nowMs, 'none');
  if (bodies[0].owner_id) {
    if (bodies[0].owner_id !== ship.owner_id) {
      await armVisitorEviction(client, docked[0], String(bodyId), nowMs,timeScale);
    }
    await recomputePlanetRates(client, String(bodyId), nowMs);
  }
  const { contactAtRest } = await import('../services/combatWatch.js');
  await contactAtRest(client, shipId, nowMs);
};

/**
 * harvest_full { shipId } — le réservoir touche sa capacité : la récolte
 * S'ARRÊTE (annoncé — le gréement n'a nulle part où pomper), la coque
 * repasse au drain idle et l'étoile récupère ce rendement. Idempotent :
 * un arrêt/départ entre-temps a déjà détaché la coque (no-op).
 */
export const harvestFull: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockGround(client, { hulls: [shipId] });
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND harvesting_star_id IS NOT NULL
     FOR UPDATE`,
    [shipId],
  );
  if (!rows[0]) return;
  await releaseHarvest(client, rows[0], event.dueAt.getTime(),'event');
};

/** @spec docs/BACKLOG.md#O6-71 | docs/DAT.md §14.100
 * In flight across the field, near the star, at or over a world of the blast,
 * or collecting at the star. */
async function novaHulls(client: pg.PoolClient, star: pg.QueryResultRow, nowMs: number): Promise<string[]> {
  const crossers = crossersOfNova(star as never, nowMs);
  const { rows: flying } = await client.query<{ id: string }>(
    `SELECT id FROM ships WHERE ${crossers.where}`, crossers.values);
  const { rows: near } = await client.query<{ id: string }>(
    `WITH doomed AS (
       SELECT id FROM bodies WHERE body_type='planet' AND sqrt(power(x-$1,2)+power(y-$2,2)) < $3
     )
     SELECT id FROM ships
      WHERE harvesting_star_id=$4 OR (abs(x-$1)<$3 AND abs(y-$2)<$3)
         OR (status='transit' AND least(origin_x,dest_x)<$1+$3 AND greatest(origin_x,dest_x)>$1-$3
             AND least(origin_y,dest_y)<$2+$3 AND greatest(origin_y,dest_y)>$2-$3)
         OR docked_body_id IN (SELECT id FROM doomed) OR hover_body_id IN (SELECT id FROM doomed)`,
    [star.x, star.y, Number(star.r_nova ?? 0), star.id]);
  return [...flying, ...near].map((row) => row.id);
}

/**
 * star_supernova { bodyId } — le stock caché touche zéro : Starfall
 * (GB §22). Annihilation dans R_nova : coques (équipages host-fate,
 * épaves supprimées — le junk arrive avec le chunk salvage, annoncé),
 * mondes (annihilated : possession/population/bâtiments/stocks effacés,
 * le corps reste visible comme cendre). Classe L → trou noir ; S/M → plus
 * rien. Les starters sont HORS rayon par génération (canon garanti).
 * Idempotence : ne tire que si le stock évalué est bien ≤ 0.
 */
export const starSupernova: EventHandler = async (client, event) => {
  const bodyId = String(event.payload.bodyId ?? '');
  if (!bodyId) return;
  const nowMs = event.dueAt.getTime();
  // The star, every world of the blast and every hull it will write are taken at once.
  // A star that still burns takes itself alone.
  const read = async (lock = '') => (await client.query(
    `SELECT * FROM bodies WHERE id = $1 AND body_type = 'star'${lock}`, [bodyId])).rows[0];
  const seen = await read();
  if (seen && evalStarFuel(seen, nowMs) <= 0) await lockFleets(client,
    async () => novaHulls(client, await read() ?? seen, nowMs),
    async () => [bodyId, ...(await client.query<{ id: string }>(
      "SELECT id FROM bodies WHERE body_type='planet' AND sqrt(power(x-$1,2)+power(y-$2,2)) < $3",
      [seen.x, seen.y, Number(seen.r_nova ?? 0)])).rows.map((world) => world.id)]);
  const star = await read(' FOR UPDATE');
  if (!star) return;
  const remaining = evalStarFuel(star, nowMs);
  if (remaining > 0) {
    // Pas encore à sec (course replanifiée, ou résidu d'arrondi du due_at
    // — un bord à quelques ms près laisse ~1e-8 u) : REPLANIFIER, jamais
    // périmer en silence — une supernova n'est pas annulable par un
    // arrondi. Taux nul (récolte arrêtée entre-temps) ⇒ plus de bord.
    const rate = Number(star.star_fuel_rate_u_per_day ?? 0);
    if (rate < 0) {
      const at = whenReaches(
        { amount: remaining, ratePerDay: rate, asOfMs: nowMs },
        0,
        config.TIME_SCALE,
      );
      if (at !== null) {
        await enqueue(client, 'star_supernova', crossingTime(at,nowMs), {
          bodyId,
        });
      }
    }
    return;
  }
  const rNova = Number(star.r_nova ?? 0);
  const losses=new DamageList(bodyId)
  const rim=await foundingBoundary(client,star)
  // One settlement of each debris cell and each world for the whole blast,
  // while the star still stands (DAT §14.100).
  const wiped = await groupedLosses(client, async () => {
    await beforeNova(client, star, nowMs);

    // A crossing segment may have both endpoints outside the blast.
    // Choose candidates by its bounding box, then test the interpolated
    // position at the actual instant. A guest shares its parent's point.
    const {rows:ships}=await client.query(
      `WITH exposed AS (
         SELECT id FROM ships WHERE follow_ship_id IS NULL
            AND NOT (docked_body_id IS NOT NULL AND status IN ('warehoused','docked'))
            AND ((abs(x-$1)<$3 AND abs(y-$2)<$3) OR
             (status='transit' AND least(origin_x,dest_x)<$1+$3 AND greatest(origin_x,dest_x)>$1-$3
              AND least(origin_y,dest_y)<$2+$3 AND greatest(origin_y,dest_y)>$2-$3))
       )
       SELECT s.* FROM ships s JOIN exposed e ON e.id=coalesce(s.follow_ship_id,s.id)
         WHERE s.status NOT IN ('warehoused','cargo') AND s.hull_category<>'personal'
         ORDER BY s.follow_ship_id NULLS LAST,s.id FOR UPDATE OF s`,[star.x,star.y,rNova],
    );
    const points=new Map(ships.map(s=>[s.id,shipPosition(s,nowMs)]));
    const exposed = ships.filter((ship) => {
      const pos = points.get(ship.follow_ship_id) ?? points.get(ship.id)!;
      return !(rim && pos.x === rim.x && pos.y === rim.y) &&
        Math.hypot(pos.x - star.x, pos.y - star.y) < rNova;
    });
    const { rows: worlds } = await client.query(
      `SELECT id,x,y,owner_id FROM bodies
       WHERE body_type = 'planet'
         AND sqrt(power(x - $1, 2) + power(y - $2, 2)) < $3
       ORDER BY id FOR UPDATE`,
      [star.x, star.y, rNova],
    );
    const wiped = worlds.filter((w) => w.id !== rim?.id).map((w) => String(w.id));
    const blast = new Set(wiped);
    await burnNovaFreight(client, blast, exposed.map((s) => s.id), nowMs);
    for (const ship of exposed) {
      const pos = points.get(ship.follow_ship_id) ?? points.get(ship.id)!;
      const lost = await destroyShip(client, ship, pos, nowMs, 'nova');
      losses.add(ship.owner_id, 'ships', lost);
    }

    // Remaining vaults and liens can now enter neutral custody in any order.
    for (const w of worlds) {
      if(rim?.id===w.id)continue
      await voidExchangeAtPlanet(client, w.id, nowMs, { annihilated: true, blast });
      losses.add(w.owner_id,'worlds')
      await evacuateStores(client,{id:w.id,x:w.x,y:w.y},nowMs,losses)
      await abandonGround(client, w.id, nowMs, true);
      await client.query('DELETE FROM orbital_courses WHERE body_id=$1',[w.id]);
      await client.query('DELETE FROM orbital_projects WHERE body_id=$1',[w.id]);
      await client.query('DELETE FROM research_funds WHERE body_id=$1',[w.id]);
      await client.query(
        `UPDATE ships SET status='idle', docked_body_id=NULL, hover_body_id=NULL, docked_at=NULL
          WHERE hull_category='personal' AND (docked_body_id=$1 OR hover_body_id=$1)`, [w.id],
      );
      await client.query(`DELETE FROM buildings WHERE body_id = $1`, [w.id]);
      await client.query(`DELETE FROM planet_stock WHERE body_id = $1`, [w.id]);
      await client.query(`DELETE FROM deposits WHERE body_id = $1`, [w.id]);
      await loseOfficers(client,nowMs,'planet',w.id,'nova');
      await client.query(
        `DELETE FROM events WHERE processed_at IS NULL AND payload->>'bodyId' = $1`,
        [w.id],
      );
      await client.query(
        `UPDATE bodies
            SET owner_id = NULL,
                account_bound_until = CASE WHEN is_starter THEN account_bound_until ELSE NULL END,
                colonized_at = NULL,
                population = 0,
                workforce_remainder = 0,
                pop_children = 0,
                pop_seniors = 0,
                peoples = '{}'::jsonb, trades = '{}',
                illness = 0,
                unemp_over_days = 0,
                clock_deadlines = '{}'::jsonb,
                pop_as_of = to_timestamp($2 / 1000.0),
                tiles = 0,
                config = (coalesce(config, '{}'::jsonb) - 'innateOffers')
                         || '{"annihilated": true}'::jsonb
          WHERE id = $1`,
        [w.id, nowMs],
      );
    }
    return wiped;
  });

  /** @spec docs/BACKLOG.md#O2-24 | docs/GAME_BOOK.md §6 | docs/DESIGN_GUIDE.md §9.3 */
  // A finished gate survives on the remaining world as a one-way exit to
  // the ashes, whose row keeps the fixed coordinate. A frame, or a gate
  // without any world left, is removed. The spared rim is not a loss.
  if (wiped.length > 0) {
    const { rows: deadGates } = await client.query(
      `DELETE FROM stargates g USING bodies a, bodies b
       WHERE a.id = g.a_body_id AND b.id = g.b_body_id
         AND (a.id = ANY($1) OR b.id = ANY($1))
         AND (g.status = 'building' OR (
           coalesce(a.config->>'annihilated','false') = 'true' AND
           coalesce(b.config->>'annihilated','false') = 'true'))
       RETURNING g.id`,
      [wiped],
    );
    for (const g of deadGates) {
      await client.query(
        `DELETE FROM events WHERE processed_at IS NULL
           AND kind = 'stargate_built' AND payload->>'gateId' = $1`,
        [g.id],
      );
    }
  }

  await losses.issue(client,nowMs)

  // 3. L'étoile elle-même : L → trou noir ; S/M → plus rien (canon).
  await client.query(
    `UPDATE ships SET harvesting_star_id = NULL WHERE harvesting_star_id = $1`,
    [bodyId],
  );
  if (star.star_class === 'l') {
    await client.query(
      `UPDATE bodies SET body_type = 'black_hole', star_fuel_stock = 0,
          star_fuel_rate_u_per_day = 0
       WHERE id = $1`,
      [bodyId],
    );
  } else {
    await client.query(`DELETE FROM bodies WHERE id = $1`, [bodyId]);
  }
};

/**
 * hull_repaired { shipId } — la coque atteint ses HP max : l'atelier
 * cesse de facturer l'acier. Rebase pessimiste de la coque (plein ⇒
 * taux 0) puis recompute du monde (le besoin d'acier tombe). Idempotent.
 */
export const hullRepaired: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockFleets(client, [shipId]);
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND status = 'docked' FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) return;
  const nowMs = event.dueAt.getTime();
  await rebaseShipDrain(client, ship, nowMs, 'none');
  if (ship.docked_body_id) {
    await recomputePlanetRates(client, ship.docked_body_id, nowMs);
  }
};

/**
 * salvage_claimed { shipId, targetId, ownerId }. Check the signed order,
 * both hulls, their current owners and the working distance before taking
 * title. A recovered wreck keeps its cargo and needs a new crew.
 */
export const salvageClaimed: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  const targetId = String(event.payload.targetId ?? '');
  if (!shipId || !targetId) return;
  await lockFleets(client, [shipId, targetId]);
  const nowMs = event.dueAt.getTime();
  // A replay of a withdrawn order must not touch a later attempt, even
  // if the same two hulls meet again. Lock before testing eligibility.
  const { rows: [claimer] } = await client.query(
    `SELECT s.*, e.payload->>'ownerId' AS ordered_by FROM ships s JOIN events e
       ON e.id=$3 AND e.kind='salvage_claimed' AND e.processed_at IS NULL AND e.due_at=$4
       AND lower(e.payload->>'shipId')=s.id::text
       AND lower(e.payload->>'targetId')=s.claiming_target_id::text
     WHERE s.id=$1 AND s.claiming_target_id=$2 FOR UPDATE OF s`,
    [shipId, targetId, event.id, event.dueAt],
  );
  if (!claimer) return;
  if (!claimer.owner_id || claimer.owner_id !== claimer.ordered_by ||
      claimer.owner_id !== event.payload.ownerId || survivalOverdue(claimer, nowMs) ||
      !holdsRig(claimer, evalShipFuel(claimer, nowMs).units)) {
    await releaseClaim(client, claimer, event.id);
    return;
  }
  const { rows: targets } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND owner_id IS NULL
       AND status = 'derelict' FOR UPDATE`,
    [targetId],
  );
  const target = targets[0];
  if (target && !claimInReach(claimer, target)) {
    await releaseClaim(client, claimer, event.id);
    return;
  }
  await releaseWreck(client, claimer.claiming_target_id, event.id);
  if (!target) return;
  await client.query(
    "UPDATE ships SET owner_id = $2, status = 'idle', hover_body_id=NULL,docked_body_id=NULL,docked_at=NULL, auto_trade='[]' WHERE id = $1",
    [targetId, claimer.owner_id],
  );
  await client.query('UPDATE ground_units SET owner_id=$2 WHERE ship_id=$1', [targetId, claimer.owner_id]);
  // Coque récupérée : drains cohérents (réservoir/survie/usure à l'idle).
  const { rows: full } = await client.query(
    `SELECT * FROM ships WHERE id = $1`,
    [targetId],
  );
  if (full[0]) {
    await rebaseShipDrain(client, full[0], nowMs, 'tank');
  }
};

/** stargate_built { gateId } — fin du chantier : le gate s'active. */
export const stargateBuilt: EventHandler = async (client, event) => {
  const gateId = String(event.payload.gateId ?? '');
  if (!gateId) return;
  const opened = await client.query(
    `UPDATE stargates SET status = 'active', completes_at = NULL
     WHERE id = $1 AND status = 'building' AND completes_at <= $2`,
    [gateId, event.dueAt],
  );
  if(opened.rowCount)await chronicleGate(client,gateId,event.dueAt);
};

/**
 * auto_trade_check { shipId } — un réservoir d'une coque en survol
 * ÉTRANGER franchit un seuil d'auto-trade (GB §7) : exécuter les achats
 * best-effort puis REPLANIFIER (le drain continue). Idempotent — la
 * coque partie/posée/échouée ne fait rien.
 */
export const autoTradeCheck: EventHandler = async (client, event) => {
  const shipId = String(event.payload.shipId ?? '');
  if (!shipId) return;
  await lockFleets(client, [shipId]);
  const { rows } = await client.query(
    `SELECT * FROM ships WHERE id = $1 AND status = 'hovering' FOR UPDATE`,
    [shipId],
  );
  const ship = rows[0];
  if (!ship) return;
  const nowMs = event.dueAt.getTime();
  await runAutoTrade(client, ship, nowMs);
  const { rows: fresh } = await client.query(
    `SELECT * FROM ships WHERE id = $1`,
    [shipId],
  );
  if (fresh[0]) await scheduleAutoTradeCheck(client, fresh[0], nowMs, true);
};

export function baseHandlers(timeScale = 1): Record<string, EventHandler> {
  return {
    ...combatHandlers,
    custody_due:finishPacking,
    exchange_close: onExchangeClose,
    bourse_expiry: onBourseExpiry,
    bourse_delivery: onBourseDelivery,
    bourse_load_window: onBourseLoadWindow,
    bourse_maturity: onBourseMaturity,
    bourse_exercise: onBourseExercise,
    bourse_option_expiry: onBourseOptionExpiry,
    conversion_edge: conversionEdge(timeScale),
    construction_complete: constructionComplete,
    demolition_complete: demolitionComplete,
    stock_edge: stockEdge,
    pop_clock: popClock,
    deposit_dry: depositDry,
    pop_daily: popDaily,
    ship_arrival: shipArrival,
    fleet_instruction: fleetInstruction,
    ship_built: shipBuilt,
    ship_fuel_out: shipFuelOut,
    colony_established: colonyEstablished,
    dock_eviction: dockEviction,
    retool_complete: retoolComplete,
    fuel_transfer_complete: fuelTransferComplete,
    shield_morph_complete: shieldMorphComplete,
    item_fabricated: itemFabricated,
    unit_built: unitBuilt,
    item_installed: itemInstalled,
    item_uninstalled: itemUninstalled,
    orbital_step: advanceHabitat,
    terraform_complete: finishClimate,
    work_step: workStep,
    crusader_daily: crusaderDaily,
    ship_retrieved: (client, event) => finishRetrieval(client, event,timeScale),
    survival_out: survivalOut,
    crew_watch: crewWatch,
    // survival_low exige timeScale : injecté par le worker (survivalLow) ;
    // par défaut (tests d'intégration sans flee) un timeScale de 1.
    survival_low: survivalLow(timeScale),
    harvest_full: harvestFull,
    nox_pull:noxPull,
    star_flare: starFlare,
    star_threshold: starThreshold,
    debris_loss: debrisLoss,
    hazard_rebase: hazardRebase,
    star_supernova: starSupernova,
    hull_repaired: hullRepaired,
    salvage_claimed: salvageClaimed,
    stargate_built: stargateBuilt,
    auto_trade_check: autoTradeCheck,
    noop: async (_client: pg.PoolClient) => undefined,
  };
}
