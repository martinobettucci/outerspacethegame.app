/** @spec docs/BACKLOG.md#O2-47 | docs/FLIGHT.md §29 | docs/DAT.md §14.163 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/BALANCE_LOG.md Round 35 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §12 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { lineFlyingDays, lineReserves } from './lineStops.js';
import { CONVERSIONS, GRAVITY_SLING } from './conversions.js';
import { engineSpeedMult, effectiveTankU, type InstalledUpgrades } from './items.js';
import { loadFracPenalty, survivalDrainMult, travelBurnMult } from './passives.js';
import {
  engineTravel,
  HULLS,
  MIN_CREW,
  PROBE,
  drawsStores,
  totalFuelUnits,
} from './ships.js';
import { activeCrew, commandDays, crewOutlook, crewSize, scaleWatch, type Stores, type Watch } from './crewSupplies.js';
import { tripReach, type TripPace } from './trip.js';
import type { HullCategory, HullSize } from './types.js';

export interface FlightFit {
  hullCategory: string;
  hullSize: string | null;
  /** Chemistry fixed at build. Null for a probe, the personal ship or an untyped study. */
  engineType: string | null;
  containers: number;
  used: number;
  accessories: readonly string[];
  upgrades: InstalledUpgrades;
  conversions: Record<string, { runPct?: number; boostUntilMs?: number }>;
}

/** Computes the travel coefficients shared by navigation and departure.
 * A navigation display can only see the field of a known star.
 * `dayMs` is the real length of a game day: a primer boost ends on the clock,
 * even in flight. The gravity assist is paid for the whole leg. */
export function flightDrive(fit: FlightFit, atMs: number, inStarWindow: boolean, dayMs: number) {
  const hull =
    fit.hullCategory === 'probe'
      ? PROBE
      : fit.hullCategory === 'personal'
        ? { speedPcPerDay: HULLS.civil_s.speedPcPerDay, burnUPerPc: 0, tankU: 0 }
        : HULLS[(fit.hullCategory + '_' + fit.hullSize) as `${HullCategory}_${HullSize}`];
  if (!hull) return null;
  const load = loadFracPenalty(fit.used, fit.containers, fit.accessories, fit.upgrades.armor);
  const engine = engineTravel(fit.hullCategory, fit.engineType);
  let speed = hull.speedPcPerDay * engineSpeedMult(fit.upgrades) * load.speedMult * engine.speed;
  const ordinarySpeed = speed;
  const burnPerPc = hull.burnUPerPc * load.burnMult * travelBurnMult(fit.accessories) * engine.burn;
  const primer = fit.conversions.jump_primer_enhanced ?? fit.conversions.jump_primer;
  const boost = CONVERSIONS.jump_primer;
  const boostMs = (primer?.boostUntilMs ?? 0) - atMs;
  const boosted = boostMs > 0 && boost?.mode === 'batch' && !!boost.charge;
  const enhanced = fit.accessories.includes('gravity_sling_enhanced');
  const pct = inStarWindow
    ? (fit.conversions[enhanced ? 'gravity_sling_enhanced' : 'gravity_sling']?.runPct ?? 0)
    : 0;
  if (pct > 0) speed *= 1 + pct / 200;
  const paces: TripPace[] = [{ speed, days: null }];
  if (boosted) {
    speed *= boost.charge!.boostSpeedMult;
    paces.unshift({ speed, days: boostMs / dayMs });
  }
  const slingWear =
    GRAVITY_SLING.damageHpAt100 * (pct / 100) * (enhanced ? GRAVITY_SLING.damageMultEnhanced : 1);
  return {
    /** Speed at departure. */
    speed,
    /** Successive speeds of the leg, for planTrip. */
    paces,
    /** Speed without the primer or the gravity assist, for a trip that cannot count on them. */
    ordinarySpeed,
    burnPerPc,
    /** Multiplier of the unshielded stellar toll in transit. */
    fieldWear: engine.wear,
    tank: effectiveTankU(hull.tankU, fit.upgrades),
    slingWear,
    load: load.loadFrac,
    hold: load.hold,
    armorWeight: load.weight,
  };
}

/** Endurance in normal operation. No credit for possible pickups,
 * hostile customers, stasis or a repair stop at the far end. The limit is the
 * first loss that holds the ship: a living member without a ration, or the
 * Forged stopping while the hull needs their hands. */
export function fuelAndStores(
  fit: FlightFit,
  drive: NonNullable<ReturnType<typeof flightDrive>>,
  ship: {
    engineType: string | null;
    fuel: Record<string, number>;
    crewPeople: Watch;
    survival: Stores;
  },
  stock = 0,
) {
  const tank = ship.engineType ? Math.max(0, ship.fuel[ship.engineType] ?? 0) : totalFuelUnits(ship.fuel);
  const topUp = Math.max(0, Math.min(stock, drive.tank - tank));
  const usable = tank + topUp;
  const watch = scaleWatch(ship.crewPeople, survivalDrainMult(fit.accessories));
  const required = fit.hullSize ? MIN_CREW[fit.hullSize as HullSize] ?? 0 : 0;
  const draws = drawsStores(fit.hullCategory, 'transit') && crewSize(watch) > 0;
  const living = ship.crewPeople.human + ship.crewPeople.vess;
  const limit = draws ? commandDays(ship.survival, watch, living < required) : null;
  const outlook = draws ? crewOutlook(ship.survival, watch) : null;
  const crewDays = limit?.days ?? null;
  return {
    tank,
    topUp,
    usable,
    crewDays,
    limiting: limit?.key ?? null,
    crewRange: crewDays == null ? null : tripReach(drive.paces, crewDays),
    /** The first function to be lost, even one the flight can do without. */
    outlook,
    active: activeCrew(ship.survival, ship.crewPeople),
    required,
    fuelRange: drive.burnPerPc > 0 ? usable / drive.burnPerPc : null,
  };
}

/** Same load and fittings, no field effect or pickup on the return route.
 * The fuel of the outbound leg is already subtracted. A crew must survive beyond arrival. */
export function returnPassage(
  pc: number,
  leg: {
    paces: readonly TripPace[];
    ordinarySpeed: number;
    burnPerPc: number;
    usable: number;
    crewDays: number | null;
  },
  stops: { shares: readonly number[]; hoverPerDay: number } = { shares: [], hoverPerDay: 0 },
) {
  const flying = lineFlyingDays(pc, leg.paces, stops.shares);
  const reserve = lineReserves(flying, stops.shares.length, stops.hoverPerDay);
  const burn = pc * leg.burnPerPc + reserve.hover;
  const outboundDays = flying + reserve.days;
  const homeDays = pc / leg.ordinarySpeed + reserve.days;
  const arrivalFuel = leg.usable - burn;
  const fuelMargin = arrivalFuel - burn;
  const crewMargin = leg.crewDays == null ? null : leg.crewDays - outboundDays - homeDays;
  return {
    burn,
    reserve,
    outboundDays,
    homeDays,
    arrivalFuel,
    fuelMargin,
    crewMargin,
    returnReady: fuelMargin >= -1e-9 && (crewMargin == null || crewMargin > 1e-12),
  };
}
