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
  activeFuelSlot, effectiveTankU, FUEL_ORDER_DEFAULT, totalFuelUnits, type ReserveGauge, limitingReserve, OXYGEN_RATION_RATIO,
  armorHpMult,
  PROBE,
  evalJunkAmount,
  junkCellOf,
  junkHazardHpPerDay,
  harvestHullDamagePerDay,
  HAZARD_RADIUS_PC,
  HULL_WEAR_FLOOR_HP,
  HULL_WEAR_FRACTION_PER_DAY,
  segmentCircleCrossingPc,
  HULLS,
  hullWearPerDay,
  shieldForClimate,
  shieldForStarField,
  starFieldRadiusPc,
  starIsFlaring,
  SURVIVAL_ALARM_FRACTION,
  survivalCapacityT,
  survivalDrainTPerDay, hoverIdleFuelUPerDay,
  fleeAlarmFraction,
  hoverDrainMult,
  junkDamageMult,
  solarSailFreeHoverPc,
  starFieldWearMult,
  survivalCapacityMult,
  survivalDrainMult } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from './events.js';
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

/** Settle all due consumption before changing the selector. A missed
 * event is a scheduling delay, never extra fuel. Preserve zero slots to
 * avoid changing the chemistry of a dry legacy tank. */
export function evaluatedSlots(ship:ShipRow,nowMs:number):Record<string,number>{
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
    survivalServed?: boolean;
    checkLowNow?:boolean;
    repairHpPerDay?: number;
  } = {},
): Promise<{ type: string; units: number; ratePerDay: number }> {
  const slots=evaluatedSlots(ship,nowMs);
  const evaluated = shipFuelState({...ship,fuel:slots});
  const units = Math.max(0, opts.setUnits ?? evaluated.units);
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
    repairHpPerDay: opts.repairHpPerDay,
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
       AND (x-$1)^2+(y-$2)^2 <= $3^2 LIMIT 1`,[Number(ship.x),Number(ship.y),radius]);
    if(rows.length)return 0;
  }
  return due;
}

/** Convert a single tank balance without disturbing its payer, provisions
 * or wear. Several conversions may settle against this row in one transaction. */
export async function setTankBalance(
  client:pg.PoolClient,ship:ShipRow,nowMs:number,units:number,
){
  const {type}=shipFuelState(ship);
  const fuel={...ship.fuel,[type]:Math.max(0,units)};
  const at=new Date(nowMs);
  await client.query('UPDATE ships SET fuel=$2, fuel_as_of=$3 WHERE id=$1',[ship.id,fuel,at]);
  ship.fuel=fuel;
  ship.fuel_as_of=at;
  await rescheduleActiveTank(client,ship.id,fuel[type],Number(ship.fuel_rate_u_per_day??0),nowMs);
}

export function survivalOverdue(ship:ShipRow,nowMs:number) {
  const edge=survivalDeadline(ship);
  return !!edge&&edge.getTime()<=nowMs;
}

export function shipRation(ship:ShipRow,crew:number,nowMs:number,planetServes=false) {
  if(cryoStasisActive(ship,nowMs)||ship.follow_ship_id)return 0;
  return survivalDrainTPerDay(ship.hull_category,ship.status,crew,{planetServes})*
    survivalDrainMult(ship.accessories??[]);
}

/** The trading desk and flight commander see the same lazy amounts. */
export function projectReserves(ship:ShipRow,crewCount:number,nowMs:number):ReserveGauge{
  const fuel=evaluatedSlots(ship,nowMs);
  const {type}=shipFuelState({...ship,fuel});
  const hull=HULLS[(ship.hull_category+'_'+ship.hull_size) as keyof typeof HULLS];
  return {hullCategory:ship.hull_category,hullSize:ship.hull_size,accessories:ship.accessories??[],
    crewCount,fuelType:type,fuel,tankU:effectiveTankU(hull?.tankU??0,ship.upgrades),
    survival:evalShipSurvival(ship,nowMs)};
}

export interface ShipStores {
  food:number;
  water:number;
  oxygen:number|null;
  ratePerDay:number;
}

/** Never synthesize an oxygen slot for an active legacy manifest. */
export function storeSnapshot(ship:ShipRow,stores:ShipStores){
  const {food,water,oxygen}=stores;
  return {...ship.survival,food,water,...(oxygen==null?{}:{oxygen})};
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
  const fuel=evaluatedSlots(ship,nowMs);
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
  const ratePerDay = Number(ship.survival_rate_t_per_day ?? 0);
  if (!(ratePerDay < 0) || !ship.survival_as_of) return null;
  const asOfMs = new Date(ship.survival_as_of).getTime();
  const {amount}=limitingReserve({food:Number(ship.survival?.food??0),water:Number(ship.survival?.water??0),oxygen:ship.survival?.oxygen});
  const at = whenReaches({ amount, ratePerDay, asOfMs }, 0, config.TIME_SCALE);
  return at === null ? null : crossingTime(at, asOfMs);
}

const maxField = 51; // ≥ starFieldRadiusPc(r_nova L ≈ 100,8) = 50,4

/** Wear covers only the path actually flown. Compute days from the
 * recorded flight clock, including cargo penalty, primer and sling. */
export async function transitHullHp(
  client: pg.PoolClient, ship: ShipRow, nowMs: number, point: { x: number; y: number },
): Promise<number> {
  const { hp, maxHp } = evalShipHull(ship, nowMs);
  if (ship.status !== 'transit' || !ship.departed_at || !ship.arrives_at ||
    ship.origin_x == null || ship.origin_y == null || hp <= HULL_WEAR_FLOOR_HP) return hp;
  const elapsed = Math.min(nowMs, new Date(ship.arrives_at).getTime()) - new Date(ship.departed_at).getTime();
  const x = Number(ship.origin_x), y = Number(ship.origin_y);
  const distance = Math.hypot(point.x - x, point.y - y);
  if (!(distance > 0) || elapsed <= 0) return hp;
  const { rows } = await client.query(
    `SELECT x,y,star_fuel_type,r_nova FROM bodies
       WHERE body_type='star' AND star_fuel_type IS NOT NULL
         AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4`,
    [Math.min(x,point.x)-maxField, Math.max(x,point.x)+maxField,
      Math.min(y,point.y)-maxField, Math.max(y,point.y)+maxField],
  );
  let crossingPc = 0;
  for (const star of rows) {
    const kind = shieldForStarField(star.star_fuel_type);
    const radius = starFieldRadiusPc(Number(star.r_nova ?? 0));
    if (!kind || ship['shield_'+kind] || radius <= 0) continue;
    crossingPc += segmentCircleCrossingPc(x,y,point.x,point.y,Number(star.x),Number(star.y),radius);
  }
  const elapsedDays = elapsed / gameDaysToRealMs(1,config.TIME_SCALE);
  const wear = HULL_WEAR_FRACTION_PER_DAY * maxHp * elapsedDays * crossingPc / distance;
  return Math.max(HULL_WEAR_FLOOR_HP, hp - wear * starFieldWearMult(ship.accessories ?? []));
}

/** Provisions de survie ÉVALUÉES à la lecture (motif fuel — le taux
 * matérialisé s'applique à parts égales à food et water). */
export function evalShipSurvival(
  ship: ShipRow,
  nowMs: number,
):ShipStores {
  const raw = (ship.survival ?? {}) as Record<string, number>;
  const rate = Number(ship.survival_rate_t_per_day ?? 0);
  const asOf = ship.survival_as_of ? new Date(ship.survival_as_of).getTime() : null;
  const evalOne = (amount: number, ratio=1) =>
    asOf === null || rate === 0
      ? Math.max(0, amount)
      : Math.max(0, evalLazy({ amount, ratePerDay: rate*ratio, asOfMs: asOf }, nowMs, config.TIME_SCALE, { min: 0 }));
  return {
    food: evalOne(Number(raw.food ?? 0)),
    water: evalOne(Number(raw.water ?? 0)),
    oxygen:raw.oxygen==null?null:evalOne(Number(raw.oxygen),OXYGEN_RATION_RATIO),
    ratePerDay: rate,
  };
}

/**
 * Rebase de l'horloge de SURVIE (GB §6, DG §3.5) : matérialise les
 * provisions, écrit le taux (−0.01 × équipage là où l'équipage vit à
 * bord), purge et replanifie les bords survival_low (alarme 25 % de la
 * capacité de coque) et survival_out (mort). Appelé aux mêmes points que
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
  opts: { survivalServed?: boolean; setFoodT?: number; setWaterT?: number; setOxygenT?:number; checkLowNow?:boolean } = {},
):Promise<ShipStores> {
  // A slow worker must be allowed to resolve an already crossed edge at
  // its original timestamp, even if a stock change races the queue.
  if(survivalOverdue(ship,nowMs))return evalShipSurvival(ship,nowMs);
  const { rows: crewRows } = await client.query(
    `SELECT count(*)::int AS crew FROM npcs
     WHERE bound_host_type = 'ship' AND bound_host_id = $1`,
    [ship.id],
  );
  const crew = Number(crewRows[0]?.crew ?? 0);
  const survAccessories: string[] = Array.isArray(ship.accessories)
    ? ship.accessories
    : [];
  const evaluated = evalShipSurvival(ship, nowMs);
  const food = Math.max(0, opts.setFoodT ?? evaluated.food);
  const water = Math.max(0, opts.setWaterT ?? evaluated.water);
  const oxygen=opts.setOxygenT==null?evaluated.oxygen:Math.max(0,opts.setOxygenT);
  const perDay=shipRation(ship,crew,nowMs,opts.survivalServed===true);
  const {amount:worst}=limitingReserve({food,water,oxygen});
  // Keels are fitted while under service. Independent flight requires
  // positive stores. A previously active clock cannot be stopped here.
  const rate=perDay>0&&worst>0?-perDay:0;
  const result={food,water,oxygen,ratePerDay:rate};
  const snapshot=storeSnapshot(ship,result);
  await client.query(
    `UPDATE ships SET survival = $2, survival_rate_t_per_day = $3,
        survival_as_of = to_timestamp($4 / 1000.0)
     WHERE id = $1`,
    [
      ship.id,
      JSON.stringify(snapshot),
      rate,
      nowMs,
    ],
  );
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind IN ('survival_low', 'survival_out')
       AND payload->>'shipId' = $1`,
    [ship.id],
  );
  if (rate < 0) {
    const alarm = { shipId: ship.id, legId: ship.status === 'transit' ? ship.flight_leg?.id : undefined };
    const hull =
      HULLS[`${ship.hull_category}_${ship.hull_size}` as keyof typeof HULLS];
    // W9d cryo_larder (capacité ×) + escape_thrusters (alarme relevée).
    const capPerRes =
      survivalCapacityT(hull?.survivalCrewDays ?? 0, crew) *
      survivalCapacityMult(survAccessories);
    const alarmAt =
      capPerRes * fleeAlarmFraction(survAccessories, SURVIVAL_ALARM_FRACTION);
    if(opts.checkLowNow&&ship.flee_armed&&alarmAt>0&&worst<=alarmAt){
      await enqueue(client,'survival_low',new Date(nowMs),alarm);
    }else if (worst > alarmAt && alarmAt > 0) {
      const at = whenReaches({ amount: worst, ratePerDay: rate, asOfMs: nowMs }, alarmAt, config.TIME_SCALE);
      if (at !== null) {
        await enqueue(client, 'survival_low', crossingTime(at, nowMs), alarm);
      }
    }
    const dead = survivalDeadline({ survival: snapshot, survival_as_of: new Date(nowMs),
      survival_rate_t_per_day: rate });
    if (dead) await enqueue(client, 'survival_out', dead, alarm);
  }
  return result;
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

/** HP de coque ÉVALUÉS à nowMs — hull_hp NULL = coque neuve ; plancher
 * canon 1 HP (péage, jamais une mort — GB §27). */
export function evalShipHull(
  ship: ShipRow,
  nowMs: number,
): { hp: number; maxHp: number } {
  const maxHp = shipMaxHp(ship);
  if (maxHp <= 0) return { hp: 0, maxHp: 0 };
  // Toxic wear accrues only inside the confirmed work interval. It
  // stops at the deadline even if the worker has been interrupted.
  const from=Math.max(Number(ship.nox_work?.started??0),ship.hull_as_of?new Date(ship.hull_as_of).getTime():0)
  const exposure=ship.nox_work?Math.max(0,Math.min(nowMs,ship.nox_work.due)-from):0
  const toxic=noxWearPerDay(maxHp,!!ship.shield_radio)*exposure*config.TIME_SCALE/86_400_000
  const amount = ship.hull_hp === null || ship.hull_hp === undefined
    ? maxHp
    : Number(ship.hull_hp);
  // Environmental wear stops at its floor. Combat may already have taken
  // a ship below it. Only a paid repair can restore those hit points.
  const floor = Math.min(HULL_WEAR_FLOOR_HP, maxHp, Math.max(0, amount));
  if (!ship.hull_as_of) return { hp: Math.max(floor, Math.min(maxHp, amount-toxic)), maxHp };
  return {
    hp: Math.max(
      floor,
      Math.min(
        maxHp,
        evalLazy(
          {
            amount:amount-toxic,
            ratePerDay: Number(ship.hull_wear_hp_per_day ?? 0),
            asOfMs: new Date(ship.hull_as_of).getTime(),
          },
          nowMs,
          config.TIME_SCALE,
          { min: floor },
        ),
      ),
    ),
    maxHp,
  };
}

/**
 * Rebase de l'USURE de coque (GB §27 SETTLED, DG §8.8) : matérialise les
 * HP, recalcule le taux selon les sources hostiles NON blindées — climat
 * du monde sous la coque (hot/cold), zone de hasard ≤ 5 pc (trou noir ou
 * étoile en flare), dégâts de proximité du harvest rig (d < d_safe) —
 * et écrit le tout. AUCUN bord : le péage planche à 1 HP. Transit,
 * entrepôt, colonisation et épaves : exempts [TUNE-v1 annoncé].
 */
export async function rebaseShipHull(
  client: pg.PoolClient,
  ship: ShipRow,
  nowMs: number,
  opts: { repairHpPerDay?: number } = {},
): Promise<{ hp: number; maxHp: number; wearPerDay: number }> {
  const { hp, maxHp } = evalShipHull(ship, nowMs);
  if (maxHp <= 0) return { hp: 0, maxHp: 0, wearPerDay: 0 };
  let hostileClimateUnshielded = false;
  let hazardZoneUnshielded = false;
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
    if (!ship.shield_radio) {
      const sx = Number(ship.x);
      const sy = Number(ship.y);
      const { rows: hazards } = await client.query(
        `SELECT body_type, x, y, star_fuel_stock, star_fuel_rate_u_per_day,
                star_fuel_as_of, star_fuel_initial
         FROM bodies
         WHERE (body_type = 'black_hole' OR body_type = 'star')
           AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4`,
        [
          sx - HAZARD_RADIUS_PC,
          sx + HAZARD_RADIUS_PC,
          sy - HAZARD_RADIUS_PC,
          sy + HAZARD_RADIUS_PC,
        ],
      );
      for (const h of hazards) {
        if (Math.hypot(h.x - ship.x, h.y - ship.y) > HAZARD_RADIUS_PC) continue;
        if (h.body_type === 'black_hole') {
          hazardZoneUnshielded = true;
          break;
        }
        const stock = h.star_fuel_as_of
          ? evalLazy(
              {
                amount: Number(h.star_fuel_stock ?? 0),
                ratePerDay: Number(h.star_fuel_rate_u_per_day ?? 0),
                asOfMs: new Date(h.star_fuel_as_of).getTime(),
              },
              nowMs,
              config.TIME_SCALE,
              { min: 0 },
            )
          : Number(h.star_fuel_stock ?? 0);
        if (starIsFlaring(stock, Number(h.star_fuel_initial ?? 0))) {
          hazardZoneUnshielded = true;
          break;
        }
      }
    }
    // W5 : champs climatiques stellaires (0,5 × r_nova) — une coque À
    // L'ARRÊT DANS L'ESPACE baignant dans un champ sans le bouclier
    // apparié use (+5 %/j PAR champ, additif). À quai : exempt [interp
    // annoncée — la coque posée est sous le champ du MONDE, dont le
    // climat fait déjà loi]. Sondes concernées (aucun bouclier possible).
    if (ship.status !== 'docked') {
      const sx = Number(ship.x);
      const sy = Number(ship.y);
      const { rows: fieldStars } = await client.query(
        `SELECT x, y, star_fuel_type, r_nova FROM bodies
         WHERE body_type = 'star' AND star_fuel_type IS NOT NULL
           AND x BETWEEN $1 AND $2 AND y BETWEEN $3 AND $4`,
        [sx - maxField, sx + maxField, sy - maxField, sy + maxField],
      );
      for (const s of fieldStars) {
        const radius = starFieldRadiusPc(Number(s.r_nova ?? 0));
        if (radius <= 0) continue;
        if (Math.hypot(Number(s.x) - sx, Number(s.y) - sy) > radius) continue;
        const kind = shieldForStarField(s.star_fuel_type);
        if (kind && !ship[`shield_${kind}`]) starFieldsUnshielded += 1;
      }
    }
    // Champ de junk dans la cellule (DG §10.4) : dégâts de présence —
    // aucun bouclier n'atténue (cinétique) [TUNE-v1]. Taux gelé entre
    // rebases (la décroissance affine au prochain point d'état, annoncé).
    {
      const { rows: junk } = await client.query(
        `SELECT amount_t, as_of FROM junk_fields
         WHERE cell_x = $1 AND cell_y = $2`,
        [junkCellOf(Number(ship.x)), junkCellOf(Number(ship.y))],
      );
      if (junk[0]) {
        // W9d ballast_shielding : dégâts de junk atténués [TUNE].
        harvestDamagePerDay +=
          junkHazardHpPerDay(
            evalJunkAmount(
              Number(junk[0].amount_t),
              new Date(junk[0].as_of).getTime(),
              nowMs,config.TIME_SCALE,
            ),
          ) *
          junkDamageMult(
            Array.isArray(ship.accessories) ? ship.accessories : [],
          );
      }
    }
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
  const wearPerDay = hullWearPerDay(maxHp, {
    hostileClimateUnshielded,
    hazardZoneUnshielded,
    harvestDamagePerDay,
    starFieldsUnshielded,
    // W9d flare_dampers : usure radiative atténuée (cumulable morph).
    radiativeWearMult: starFieldWearMult(
      Array.isArray(ship.accessories) ? ship.accessories : [],
    ),
  });
  // Réparation d'atelier (DG §8.7) : taux SERVI transmis par le recompute
  // planétaire (défaut pessimiste 0) — nul si la coque est déjà pleine.
  const repair =
    ship.status === 'docked' && hp < maxHp - 1e-9
      ? Math.max(0, opts.repairHpPerDay ?? 0)
      : 0;
  const net = repair - wearPerDay;
  const rate =
    net < 0 && hp > Math.min(HULL_WEAR_FLOOR_HP, maxHp) + 1e-9
      ? net
      : net > 0
        ? net
        : 0;
  await client.query(
    `UPDATE ships SET hull_hp = $2, hull_wear_hp_per_day = $3,
        hull_as_of = to_timestamp($4 / 1000.0)
     WHERE id = $1`,
    [ship.id, hp, rate, nowMs],
  );
  // Bord de PLEIN (rate > 0) : l'événement hull_repaired arrête l'acier.
  await client.query(
    `DELETE FROM events
     WHERE processed_at IS NULL AND kind = 'hull_repaired'
       AND payload->>'shipId' = $1`,
    [ship.id],
  );
  if (rate > 0) {
    const at = whenReaches({ amount: hp, ratePerDay: rate, asOfMs: nowMs }, maxHp, config.TIME_SCALE);
    if (at !== null) {
      await enqueue(client, 'hull_repaired', new Date(Math.ceil(at) + 2), {
        shipId: ship.id,
      });
    }
  }
  return { hp, maxHp, wearPerDay: -rate };
}
