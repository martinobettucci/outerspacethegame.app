/** @spec docs/BACKLOG.md#O4-26 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §10.4 | docs/FLIGHT.md §21 | docs/DAT.md §14.193 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @spec docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/SCHEMA.md §095 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §6/§12 | docs/SCHEMA.md §116 | docs/DAT.md §14.90 */
/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-21 | docs/FLIGHT.md §19 | docs/GAME_BOOK.md §3/8/22/24/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/SCHEMA.md §080 | docs/ANIMATION.md §5.1 | docs/DESIGN_SYSTEM_APP.md §14.36 | docs/MANUAL_PLAN.md §10.15 */
import {noxWearPerDay} from '@atg/shared'
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.5 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.2–§O6.5 | docs/DAT.md §14 | docs/GAME_BOOK.md §15/§22 | docs/DESIGN_GUIDE.md §1/§3.2/§10.4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.2 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec docs/BACKLOG.md#O3 | docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§7 | docs/EXCHANGE.md §1–§6 | docs/DIPLOMACY.md §1–§6 | docs/DAT.md §13 */
/** @spec All declarations and algorithms in this file implement: docs/BACKLOG.md §P3 “Hovering”/“Survival clocks & derelicts”/“Hull wear & shields”; docs/MASTER_PLAN.md §W1/§W5/§W6; docs/GAME_BOOK.md §6/§7/§27; docs/DESIGN_GUIDE.md §3.5/§8.7/§8.8. */
/**
 * Drain de loitering d'un vaisseau (GB §7, DG §3.5) — le réservoir est une
 * quantité paresseuse : `ships.fuel[type]` porte le montant matérialisé,
 * `fuel_rate_u_per_day` + `fuel_as_of` le taux. Même patron purge +
 * replanification que les bords de stock (rebase.ts) : on supprime les
 * `ship_fuel_out` non traités du vaisseau puis on programme le prochain
 * bord si le taux est négatif. S'exécute DANS la transaction appelante,
 * sur une ligne `ships` déjà verrouillée FOR UPDATE.
 */
import {
  activeFuelSlot, converterTank, effectiveTankU, FUEL_ORDER_DEFAULT, totalFuelUnits, type ReserveGauge,
  crewOutlook, crewSize, drawsStores, lineStoresClosed, scaleWatch, storesAfter, watchOf,
  type CrewOutlook, type People, type Supplies, type Watch,
  armorHpMult,
  PROBE,
  harvestHullDamagePerDay,
  stoppedRate,
  HULLS,
  hullWearPerDay, driveAfter, junkWearMost, stoppedHull,
  shieldForClimate,
  SURVIVAL_ALARM_FRACTION,
  hoverIdleFuelUPerDay,
  fleeAlarmFraction,
  hoverDrainMult,
  solarSailFreeHoverPc,
  starFieldWearMult,
  survivalCapacityMult,
  survivalDrainMult } from '@atg/shared';
import type pg from 'pg';
/** @spec docs/BACKLOG.md#O2-26 | docs/FLIGHT.md §21 | docs/GAME_BOOK.md §22 | docs/DESIGN_GUIDE.md §8.8/10.4 | docs/SCHEMA.md §101 | docs/MANUAL_PLAN.md §5 */
import { discGrid } from './hazardGrid.js';
import { chargeLeg } from './legHazards.js';
import { scheduleLoss, stoppedRates } from './stoppedHazards.js';
import { config } from '../config.js';
import { burnRate, tankInFlight } from './paidLeg.js';
import { enqueue, type ScheduledEdge } from './events.js';
import { holdsRig, releaseClaim } from './claimLinks.js';
import { crossingTime, evalLazy, gameDaysToRealMs, whenReaches } from './lazy.js';

/**
 * Ligne `ships` telle que lue par pg (les services manipulent des lignes
 * non typées — même idiome que lockOwnedShip).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ShipRow = Record<string, any>;

/** Type + montant BRUT (as-of) du réservoir mono-type v1. */
export function shipFuelState(ship: ShipRow): { type: string; units: number } {
  const fuelObj: Record<string, number> = ship.fuel ?? {};
  // W2 : une coque à moteur TYPÉ n'a qu'un slot légitime — son type
  // moteur (même à sec, contrairement au fallback W1 qui retomberait
  // sur 'cold').
  if (ship.engine_type) {
    return { type: String(ship.engine_type), units: fuelObj[ship.engine_type] ?? 0 };
  }
  // W1 multi-fuel (sondes) : le slot ACTIF est le premier de l'ordre
  // configuré avec du stock — les coques mono-type retombent sur leur
  // unique clé naturellement.
  const type = activeFuelSlot(fuelObj, ship.fuel_order as string[] | null);
  return { type, units: fuelObj[type] ?? 0 };
}

/** The tank at this instant. In flight it follows the distance flown.
 * Every reader comes here. Only what writes `ships.fuel` uses `storedSlots`. */
export function evaluatedSlots(ship:ShipRow,nowMs:number):Record<string,number>{
  return tankInFlight(ship,nowMs)?.fuel??storedSlots(ship,nowMs);
}

/** What the column holds once settled: the tank at rest, or the tank at the
 * arrival in flight.
 * Settle all due consumption before changing the selector. A missed
 * event is a scheduling delay, never extra fuel. Preserve zero slots to
 * avoid changing the chemistry of a dry legacy tank. */
export function storedSlots(ship:ShipRow,nowMs:number):Record<string,number>{
  const {type,units}=shipFuelState(ship);
  const fuel:Record<string,number>={...ship.fuel,[type]:Math.max(0,units)};
  const rate=Number(ship.fuel_rate_u_per_day??0);
  if(!ship.fuel_as_of||!rate)return fuel;
  const change=evalLazy({
    amount:0,ratePerDay:rate,asOfMs:new Date(ship.fuel_as_of).getTime(),
  },nowMs,config.TIME_SCALE);
  if(rate>=0||ship.engine_type||ship.hull_category!=='probe'){
    const hull=HULLS[(ship.hull_category+'_'+ship.hull_size) as keyof typeof HULLS];
    const max=hull&&rate>0?effectiveTankU(hull.tankU,ship.upgrades):Infinity;
    fuel[type]=Math.min(max,Math.max(0,units+change));
    return fuel;
  }
  let remaining=-change;
  const draw=ship.fuel_order?.length?ship.fuel_order:FUEL_ORDER_DEFAULT;
  for(const key of new Set<string>([...draw,...Object.keys(fuel)])){
    if(remaining<=0)break;
    const available=Math.max(0,fuel[key]??0);
    if(!available)continue;
    const burned=Math.min(remaining,available);
    fuel[key]=available-burned;
    remaining-=burned;
  }
  return fuel;
}

export function evalShipFuelTotal(ship:ShipRow,nowMs:number):number{
  return totalFuelUnits(evaluatedSlots(ship,nowMs));
}

export function spentProbe(ship:ShipRow,nowMs:number){
  return ship.hull_category==='probe'&&Number(ship.fuel_rate_u_per_day)<0&&
    evalShipFuelTotal(ship,nowMs)<=1e-9;
}

/** Active magazine once the entire elapsed interval has been paid. */
export function evalShipFuel(ship: ShipRow,nowMs:number){
  return shipFuelState({...ship,fuel:evaluatedSlots(ship,nowMs)});
}

/** What a converter may burn and fill. In flight the trip keeps its fuel, and
 * frees its place as it burns it: `opening` units per real millisecond. */
export function converterFuel(ship:ShipRow,nowMs:number,capacity:number){
  const {type}=evalShipFuel(ship,nowMs);
  const flight=tankInFlight(ship,nowMs);
  const fuel=storedSlots(ship,nowMs);
  const opening=flight&&(flight.unburned[type]??0)>flight.unearned?burnRate(ship,nowMs):0;
  return {opening,...converterTank(flight??{fuel,unburned:{},spare:fuel},type,capacity,flight?.unearned)};
}

/** An active winch pays from precisely this tank. Its stores and the
 * ordinary holding rate must both reach a transfer or rate change first. */
export async function settleWinch(c: pg.PoolClient, ship: ShipRow, now: number) {
  if (Object.values(ship.conversions ?? {}).some((s: any) => s?.workId && s.boost)) {
    const { settleShipWorks } = await import('../services/shipWorks.js');
    await settleShipWorks(c, ship.id, now, ship);
  }
}

/**
 * Matérialise le réservoir à nowMs, applique la cible de drain ('tank' =
 * le réservoir paie, 'none' = figé), écrit fuel/taux/as_of, purge les
 * `ship_fuel_out` non traités et replanifie le bord si nécessaire.
 * Un survol entamé réservoir vide échoue immédiatement (whenReaches d'un
 * montant nul → asOfMs) — uniforme et voulu.
 */
export async function rebaseShipDrain(
  client: pg.PoolClient,
  ship: ShipRow,
  nowMs: number,
  target: 'tank' | 'none',
  opts: {
    setUnits?: number;
    survivalServed?: Fed;
    checkLowNow?:boolean;
    repairHpPerDay?: number;
    portUntilMs?: number | null;
  } = {},
): Promise<{ type: string; units: number; ratePerDay: number }> {
  await settleWinch(client, ship, nowMs);
  const slots=storedSlots(ship,nowMs);
  const evaluated = shipFuelState({...ship,fuel:slots});
  const units = Math.max(0, opts.setUnits ?? evaluated.units);
  // A delivery cannot undo an interruption that preceded it.
  if (ship.claiming_target_id && !holdsRig(ship, Math.min(evaluated.units, units))) {
    await releaseClaim(client, ship);
  }
  const perDay=await hoverFuelDue(client,ship);
  const rate = target === 'tank' && perDay > 0 ? -perDay : 0;

  // W1 : préserver les slots NON actifs (multi-fuel des sondes) — une
  // coque mono-type n'a qu'une clé, comportement inchangé.
  const otherSlots: Record<string, number> = {};
  for (const [t, u] of Object.entries(slots)) {
    if (t !== evaluated.type && (u ?? 0) > 1e-9) otherSlots[t] = u;
  }
  await client.query(
    `UPDATE ships SET fuel = $2, fuel_rate_u_per_day = $3,
        fuel_as_of = to_timestamp($4 / 1000.0)
     WHERE id = $1`,
    [
      ship.id,
      JSON.stringify({ ...otherSlots, [evaluated.type]: units }),
      rate,
      nowMs,
    ],
  );
  await rescheduleActiveTank(client,ship.id,units,rate,nowMs);
  await settleWinch(client, ship, nowMs);
  // L'horloge de SURVIE suit chaque rebase de drain (mêmes points de
  // bascule d'état) — elle décide de son taux selon le statut, et le
  // recompute planétaire lui transmet l'état « servi » (GB §7).
  await rebaseShipSurvival(client, ship, nowMs, {
    survivalServed: opts.survivalServed, checkLowNow:opts.checkLowNow,
  });
  // L'USURE de coque suit les mêmes points (GB §27 : climat, hasards,
  // récolte d_safe, réparation d'atelier — tout se rebase là où l'état
  // change ; le taux de réparation SERVI vient du recompute planétaire).
  await rebaseShipHull(client, ship, nowMs, {
    repairHpPerDay: opts.repairHpPerDay, portUntilMs: opts.portUntilMs,
  });
  return { type: evaluated.type, units, ratePerDay: rate };
}

export async function hoverFuelDue(client:pg.PoolClient,ship:ShipRow) {
  const accessories:string[]=ship.accessories??[];
  const due=hoverIdleFuelUPerDay(ship.hull_category,ship.hull_size,Number(ship.probe_level??1))*
    hoverDrainMult(accessories);
  const radius=solarSailFreeHoverPc(accessories);
  if(due>0&&radius>0) {
    const {rows}=await client.query(
      `SELECT 1 FROM bodies WHERE body_type='star' AND star_fuel_type IS NOT NULL
       AND ${discGrid} AND (x-$1)^2+(y-$2)^2 <= $3^2 LIMIT 1`,[Number(ship.x),Number(ship.y),radius]);
    if(rows.length)return 0;
  }
  return due;
}

/** Convert a single tank balance without disturbing its payer, provisions
 * or wear. Several conversions may settle against this row in one transaction.
 * In flight `units` is the spare fuel (`converterFuel`): the part promised to the
 * trip and the pickup still to come stay as they are. */
export async function setTankBalance(
  client:pg.PoolClient,ship:ShipRow,nowMs:number,units:number,
){
  const {type}=evalShipFuel(ship,nowMs);
  const flight = tankInFlight(ship, nowMs);
  // A probe may have emptied its previous slot before paying a toll.
  // Advancing the clock on the raw slots would give that fuel back.
  const slots = !flight && ship.hull_category === 'probe' ? storedSlots(ship, nowMs) : ship.fuel;
  const fuel = { ...slots, [type]: Math.max(0, units) + (flight?.unearned ?? 0) };
  if (ship.claiming_target_id && !holdsRig(ship, Math.min(evalShipFuel(ship, nowMs).units, fuel[type]))) {
    await releaseClaim(client, ship);
  }
  const at=new Date(nowMs);
  await client.query('UPDATE ships SET fuel=$2, fuel_as_of=$3 WHERE id=$1',[ship.id,fuel,at]);
  ship.fuel=fuel;
  ship.fuel_as_of=at;
  await rescheduleActiveTank(client,ship.id,fuel[type],Number(ship.fuel_rate_u_per_day??0),nowMs);
  await settleWinch(client, ship, nowMs);
}

export function survivalOverdue(ship:ShipRow,nowMs:number) {
  const edge=survivalDeadline(ship);
  return !!edge&&edge.getTime()<=nowMs;
}

/** People bound to a hull. The one place where their people is read for supplies. */
export async function readCrew(client: pg.PoolClient | pg.Pool, shipId: string): Promise<Watch> {
  const { rows } = await client.query(
    "SELECT people FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1", [shipId]);
  return watchOf(rows.map((r) => r.people));
}
export async function readCrews(client: pg.PoolClient | pg.Pool, shipIds: readonly string[]) {
  const crews = new Map<string, Watch>();
  if (!shipIds.length) return crews;
  const { rows } = await client.query(
    `SELECT bound_host_id AS id, array_agg(people) AS crew FROM npcs
      WHERE bound_host_type='ship' AND bound_host_id=ANY($1::uuid[]) GROUP BY bound_host_id`, [shipIds]);
  for (const r of rows) crews.set(r.id, watchOf(r.crew));
  return crews;
}

/** Peoples fed by the world below. A host that lacks the food of one people
 * still feeds the others: only the first ones live on their own reserve. */
export type Fed = boolean | readonly People[];

/** Travellers draw on reserves. Only the officers returned by readCrew take posts. */
export function mouthsAboard(ship: ShipRow, crew: Watch): Watch {
  const party: Watch | undefined = ship.ground_party?.aboard.people;
  return party ? { human: crew.human + party.human, forged: crew.forged + party.forged, vess: crew.vess + party.vess }
    : { ...crew };
}

/** Who eats from the hull in this state, or null when nobody does: a berth, an
 * owned world that serves, a carrier or stasis. The purifier saves on everyone. */
export function shipRation(ship:ShipRow,crew:Watch,nowMs:number,fed:Fed=false):Watch|null {
  // A compulsory surprise day consumes no stores, even after a trade or service rebase.
  if (lineStoresClosed(ship.line_course?.held, nowMs)) return null;
  const drawn=mouthsAboard(ship, crew);
  if(Array.isArray(fed)&&ship.status==='hovering')for(const people of fed as readonly People[])drawn[people]=0;
  if(!crewSize(drawn)||cryoStasisActive(ship,nowMs)||ship.follow_ship_id||
    !drawsStores(ship.hull_category,ship.status,{planetServes:fed===true}))return null;
  return scaleWatch(drawn,survivalDrainMult(ship.accessories??[]));
}

/** Has the hull lost the hands of its Forged at this instant? */
export function forgedAsleep(ship:ShipRow,nowMs:number):boolean {
  return !!ship.survival_watch&&crewOutlook(evalShipSurvival(ship,nowMs),ship.survival_watch).standby;
}

/** The trading desk and flight commander see the same lazy amounts. */
export function projectReserves(ship:ShipRow,crewPeople:Watch,nowMs:number):ReserveGauge & { survival: ShipStores } {
  const fuel=evaluatedSlots(ship,nowMs);
  const {type}=shipFuelState({...ship,fuel});
  const hull=HULLS[(ship.hull_category+'_'+ship.hull_size) as keyof typeof HULLS];
  return {hullCategory:ship.hull_category,hullSize:ship.hull_size,accessories:ship.accessories??[],
    crewPeople:mouthsAboard(ship, crewPeople),fuelType:type,fuel,tankU:effectiveTankU(hull?.tankU??0,ship.upgrades),
    survival:evalShipSurvival(ship,nowMs)};
}

export type ShipStores = Omit<Supplies,'oxygen'> & {
  /** Null on a hull older than its air reserve. */
  oxygen:number|null;
};

/** Never synthesize an oxygen slot for an active legacy manifest. */
export function storeSnapshot(ship:ShipRow,stores:ShipStores){
  const {oxygen,...supplies}=stores;
  return {...ship.survival,...supplies,...(oxygen==null?{}:{oxygen})};
}

/** A tank switch has no effect on the repair contract, food, water or
 * work orders. The caller has already locked the ship and stored its fuel. */
export async function rescheduleActiveTank(
  client: pg.PoolClient, id:string, units:number, rate:number, nowMs:number,
) {
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND kind='ship_fuel_out'
       AND payload->>'shipId'=$1`, [id],
  );
  if (rate >= 0) return;
  const at=whenReaches({amount:units,ratePerDay:rate,asOfMs:nowMs},0,config.TIME_SCALE);
  if(at!==null)await enqueue(client,'ship_fuel_out',crossingTime(at,nowMs),{shipId:id});
}

/** Materialise the *previous* active tank up to this instant. Start the new
 * one at the same instant, without applying the previous elapsed time twice. */
export async function selectFuelReserve(
  client:pg.PoolClient, ship:ShipRow, order:readonly string[], nowMs:number,
) {
  const fuel=storedSlots(ship,nowMs);
  const next=activeFuelSlot(fuel,order);
  await client.query(
    `UPDATE ships SET fuel=$2,fuel_order=$3,fuel_as_of=to_timestamp($4/1000.0) WHERE id=$1`,
    [ship.id,JSON.stringify(fuel),JSON.stringify(order),nowMs],
  );
  await rescheduleActiveTank(client,ship.id,fuel[next]??0,Number(ship.fuel_rate_u_per_day??0),nowMs);
}

/** First whole millisecond at which a supply is exhausted.
 * An alarm cannot survive a change of state, tank or rate. */
export function survivalDeadline(ship: ShipRow): Date | null {
  if (!ship.survival_watch || !ship.survival_as_of) return null;
  const { lossDays } = crewOutlook(rawStores(ship), ship.survival_watch);
  return edgeAfter(new Date(ship.survival_as_of).getTime(), lossDays);
}
function edgeAfter(asOfMs: number, days: number | null): Date | null {
  return days === null ? null : crossingTime(asOfMs + gameDaysToRealMs(days, config.TIME_SCALE), asOfMs);
}
function rawStores(ship: ShipRow): ShipStores {
  const raw = (ship.survival ?? {}) as Record<string, number>;
  const slot = (key: string) => Math.max(0, Number(raw[key] ?? 0));
  return { food_1: slot('food_1'), food_2: slot('food_2'), food_3: slot('food_3'), water: slot('water'),
    cells: slot('cells'), oxygen: raw.oxygen == null ? null : slot('oxygen') };
}

export async function transitHullHp(
  client: pg.PoolClient, ship: ShipRow, nowMs: number, _point: { x: number; y: number },
): Promise<number> {
  const start = ship.departed_at ? new Date(ship.departed_at).getTime() : nowMs;
  return chargeLeg(client, ship, start, nowMs);
}

/** Reserves at this instant. A late worker changes nothing: each reserve that
 * ran out since the last write changes the draw from its own instant. */
export function evalShipSurvival(ship: ShipRow, nowMs: number): ShipStores {
  const raw = rawStores(ship);
  if (!ship.survival_watch || !ship.survival_as_of) return raw;
  const days = (nowMs - new Date(ship.survival_as_of).getTime()) / gameDaysToRealMs(1, config.TIME_SCALE);
  const left = storesAfter(raw, ship.survival_watch, days);
  return { ...left, oxygen: raw.oxygen === null ? null : left.oxygen };
}

/** What the owner reads: the reserves, the people who draw on them, and what
 * the next loss will be. */
export function survivalReading(ship: ShipRow, nowMs: number) {
  const stores = evalShipSurvival(ship, nowMs);
  const watch: Watch | null = ship.survival_watch ?? null;
  return { ...stores, watch, standby: !!watch && crewOutlook(stores, watch).standby };
}

/**
 * Rebase de l'horloge de SURVIE (GB §6, DG §3.5) : matérialise les
 * provisions, écrit qui les consomme (survival_watch, null quand un hôte
 * nourrit), purge et replanifie les bords survival_low (alarme à 25 % des
 * jours de la coque, avant la première fonction perdue), crew_watch (veille
 * des Forgés) et survival_out (mort). Appelé aux mêmes points que
 * le rebase du fuel — l'équipage est compté ici (une requête).
 */
/** W9e — la capsule de cryostase est-elle en STASE active ? (lu sur la
 *  ligne, sans import du service — la stase gèle la survie.) */
export function cryoStasisActive(ship: ShipRow, nowMs: number): boolean {
  const conv = (ship.conversions ?? {}) as Record<
    string,
    { processEndsAtMs?: number }
  >;
  for (const key of ['cryo_stasis_pod', 'cryo_stasis_pod_enhanced']) {
    if ((conv[key]?.processEndsAtMs ?? 0) > nowMs) return true;
  }
  return false;
}

export async function rebaseShipSurvival(
  client: pg.PoolClient,
  ship: ShipRow,
  nowMs: number,
  opts: { survivalServed?: Fed; set?: Partial<Supplies>; checkLowNow?:boolean } = {},
):Promise<ShipStores> {
  // A slow worker must be allowed to resolve an already crossed edge at
  // its original timestamp, even if a stock change races the queue.
  if(survivalOverdue(ship,nowMs))return evalShipSurvival(ship,nowMs);
  const crew=await readCrew(client,ship.id);
  const accessories: string[] = Array.isArray(ship.accessories) ? ship.accessories : [];
  const stores: ShipStores = { ...evalShipSurvival(ship, nowMs), ...opts.set };
  const ration=shipRation(ship,crew,nowMs,opts.survivalServed);
  // Keels are fitted while under service. Independent flight requires
  // positive stores. A previously active clock cannot be stopped here.
  const view=ration&&crewOutlook(stores,ration);
  const watch=view&&view.lossDays===0?null:ration;
  const snapshot=storeSnapshot(ship,stores);
  await client.query(
    `UPDATE ships SET survival = $2, survival_watch = $3,
        survival_as_of = to_timestamp($4 / 1000.0)
     WHERE id = $1`,
    [ship.id, JSON.stringify(snapshot), watch && JSON.stringify(watch), nowMs],
  );
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind IN ('survival_low', 'survival_out', 'crew_watch')
       AND payload->>'shipId' = $1`,
    [ship.id],
  );
  if (watch && view) for (const edge of crewEdges(ship, view, accessories, nowMs, opts.checkLowNow))
    await enqueue(client, edge.kind, edge.dueAt, edge.payload);
  return stores;
}

export function crewEdges(
  ship: ShipRow, view: CrewOutlook, accessories: string[], nowMs: number, checkLowNow?: boolean,
): ScheduledEdge[] {
  const edges: ScheduledEdge[] = [];
  const alarm = { shipId: ship.id, legId: ship.status === 'transit' ? ship.flight_leg?.id : undefined };
  const hull = HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
  // W9d cryo_larder (capacité ×) + escape_thrusters (alarme relevée), in the
  // days this crew lives on the rated reserve.
  const alarmDays = (hull?.survivalCrewDays ?? 0) * survivalCapacityMult(accessories) /
    survivalDrainMult(accessories) * fleeAlarmFraction(accessories, SURVIVAL_ALARM_FRACTION);
  if (view.next && alarmDays > 0) {
    const early = view.next.days - alarmDays;
    if (checkLowNow && ship.flee_armed && early <= 0) {
      edges.push({ kind: 'survival_low', dueAt: new Date(nowMs), payload: alarm });
    } else if (early > 0) {
      edges.push({ kind: 'survival_low', dueAt: edgeAfter(nowMs, early)!, payload: alarm });
    }
  }
  if (view.standbyDays !== null)
    edges.push({ kind: 'crew_watch', dueAt: edgeAfter(nowMs, view.standbyDays)!, payload: { shipId: ship.id } });
  if (view.lossDays !== null)
    edges.push({ kind: 'survival_out', dueAt: edgeAfter(nowMs, view.lossDays)!, payload: alarm });
  return edges;
}

/** HP max de la coque (0 si inconnu — sondes : exemptes d'usure v1). */
export function shipMaxHp(ship: ShipRow): number {
  // Sondes v3 (2026-07-20) : la sonde a des points de coque — fragile,
  // endommagée par le scoop stellaire, attaquable (combat P5).
  if (ship.hull_category === 'probe') return PROBE.maxHp;
  // W6 : l'upgrade d'armure multiplie les HP max (DG §8.2).
  return (
    (HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS]
      ?.armorHp ?? 0) * armorHpMult(ship.upgrades)
  );
}

/** Debris can keep wearing a hull below the wear floor. `kinetic` is that wear
 * before its ceiling (junk.ts). `net` includes the wear under the ceiling. Both
 * are the rates of nowMs, after the field has thinned. */
export function evalShipHull(
  ship: ShipRow,
  nowMs: number,
): { hp: number; maxHp: number; net: number; kinetic: number } {
  const maxHp = shipMaxHp(ship);
  if (maxHp <= 0) return { hp: 0, maxHp: 0, net: 0, kinetic: 0 };
  const start = ship.hull_as_of ? new Date(ship.hull_as_of).getTime() : nowMs;
  const day = gameDaysToRealMs(1, config.TIME_SCALE);
  let hp = Math.min(maxHp, Math.max(0, Number(ship.hull_hp ?? maxHp)));
  let net = Number(ship.hull_wear_hp_per_day ?? 0);
  let kinetic = Number(ship.hull_kinetic_hp_per_day ?? 0);
  const most = junkWearMost(ship.accessories ?? []);
  const pass = (days: number, extra = 0) => {
    hp = stoppedHull(hp, net - extra, kinetic, most, days);
    const left = driveAfter(kinetic, days);
    net += Math.min(kinetic, most) - Math.min(left, most);
    kinetic = left;
  };
  // Stop the gross component even when a read or a departure overtakes
  // the workshop event. The field still thins and ordinary wear continues.
  const limit = ship.port_repair_until_ms;
  let previous = start;
  let stopped = false;
  const interval = (to: number, extra = 0) => {
    if (!stopped && limit != null && limit <= to) {
      if (limit > previous) pass((limit - previous) / day, extra);
      hp = Math.min(maxHp, hp);
      net -= Number(ship.hull_repair_hp_per_day ?? 0);
      previous = Math.max(previous, limit);
      stopped = true;
    }
    pass(Math.max(0, to - previous) / day, extra);
    previous = to;
  };
  // A winch adds wear only during its confirmed work interval.
  const work = ship.nox_work;
  const begin = work ? Math.max(start, work.started) : nowMs;
  const end = work ? Math.min(nowMs, work.due) : nowMs;
  if (end > begin) {
    interval(begin);
    interval(end, noxWearPerDay(maxHp, !!ship.shield_radio));
  }
  interval(nowMs);
  return { hp: Math.min(maxHp, hp), maxHp, net, kinetic };
}

/** Rebase independent stopped sources. Transit is settled by chargeLeg. */
export async function rebaseShipHull(
  client: pg.PoolClient,
  ship: ShipRow,
  nowMs: number,
  opts: { repairHpPerDay?: number; portUntilMs?: number | null } = {},
): Promise<{ hp: number; maxHp: number; wearPerDay: number }> {
  const maxHp = shipMaxHp(ship);
  let hp = evalShipHull(ship, nowMs).hp;
  if (maxHp <= 0) return { hp: 0, maxHp: 0, wearPerDay: 0 };
  let hostileClimateUnshielded = false;
  let hazardZonesUnshielded = 0;
  let kinetic = 0;
  let harvestDamagePerDay = 0;
  let starFieldsUnshielded = 0;
  // A passenger is inside a pressurised bay. An escort in transit
  // settles its path against the host leg, never a stale origin field.
  const sheltered=ship.follow_ship_id&&(ship.status==='docked'||(await client.query(
    "SELECT 1 FROM ships WHERE id=$1 AND status='transit'",[ship.follow_ship_id])).rowCount);
  if (!sheltered&&['docked', 'hovering', 'idle', 'stranded'].includes(ship.status)) {
    const bodyId = ship.docked_body_id ?? ship.hover_body_id;
    if (bodyId) {
      const { rows } = await client.query(
        `SELECT climate FROM bodies WHERE id = $1`,
        [bodyId],
      );
      const kind = shieldForClimate(rows[0]?.climate ?? null);
      if (kind && !ship[`shield_${kind}`]) hostileClimateUnshielded = true;
    }
    ({ zones: hazardZonesUnshielded, climates: starFieldsUnshielded, kinetic, hp } =
      await stoppedRates(client, ship, nowMs));
    if (ship.harvesting_star_id) {
      const { rows: stars } = await client.query(
        `SELECT x, y FROM bodies WHERE id = $1`,
        [ship.harvesting_star_id],
      );
      if (stars[0]) {
        harvestDamagePerDay = harvestHullDamagePerDay(
          Math.hypot(stars[0].x - ship.x, stars[0].y - ship.y),
        );
      }
    }
  }
  // A scoop or a delayed rebase cannot erase an already lethal edge.
  if (hp <= 0 && ship.hull_kinetic_hp_per_day > 0)
    return { hp, maxHp, wearPerDay: -Number(ship.hull_wear_hp_per_day) };
  const wearPerDay = hullWearPerDay(maxHp, {
    hostileClimateUnshielded,
    hazardZonesUnshielded,
    harvestDamagePerDay,
    starFieldsUnshielded,
    // W9d flare_dampers : usure radiative atténuée (cumulable morph).
    radiativeWearMult: starFieldWearMult(
      Array.isArray(ship.accessories) ? ship.accessories : [],
    ),
  });
  // Réparation d'atelier (DG §8.7) : taux SERVI transmis par le recompute
  // planétaire (défaut pessimiste 0).
  // @spec docs/BACKLOG.md#O4-20 | docs/DESIGN_GUIDE.md §8.7. At full, the
  // workshop only makes good the wear. Stopping and starting again at every
  // lost fraction would wake the worker without end.
  const full = hp >= maxHp - 1e-9;
  const until = ship.status !== 'docked' ? null :
    opts.portUntilMs === undefined ? ship.port_repair_until_ms ?? null : opts.portUntilMs;
  const previous = until != null ? Number(ship.hull_repair_hp_per_day ?? 0) : 0;
  const served = ship.status === 'docked' && (until == null || until > nowMs)
    ? Math.max(0, opts.repairHpPerDay ?? previous) : 0;
  const repair = full ? Math.min(served, wearPerDay) : served;
  const most = junkWearMost(ship.accessories ?? []);
  const net = repair - wearPerDay - Math.min(kinetic, most);
  const rate = stoppedRate(hp, net, kinetic, most);
  await client.query(
    `UPDATE ships SET hull_hp = $2, hull_wear_hp_per_day = $3,
        hull_as_of = to_timestamp($4 / 1000.0), hull_kinetic_hp_per_day = $5, hull_repair_hp_per_day = $6,
        port_repair_until_ms = $7
     WHERE id = $1`,
    [ship.id, hp, rate, nowMs, kinetic, repair, until],
  );
  if (kinetic || ship.hull_kinetic_hp_per_day) await scheduleLoss(client, ship, hp, rate, kinetic, nowMs);
  // Bord de PLEIN (rate > 0) : l'événement hull_repaired arrête l'acier.
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind = 'hull_repaired'
       AND payload->>'shipId' = $1`,
    [ship.id],
  );
  if (repair > 0 && !full) {
    const at = Math.min(until ?? Infinity,
      rate > 0 ? nowMs + gameDaysToRealMs((maxHp - hp) / rate, config.TIME_SCALE) + 2 : Infinity);
    if (at < 8_640_000_000_000_000) {
      await enqueue(client, 'hull_repaired', crossingTime(at, nowMs), {
        shipId: ship.id,
      });
    }
  }
  return { hp, maxHp, wearPerDay: -rate };
}
