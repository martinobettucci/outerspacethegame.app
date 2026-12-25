/** @spec docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §12 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §12 | docs/DESIGN_GUIDE.md §8.1–8.4 | docs/OVERHAUL.md §O6.5 | docs/DAT.md §14 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { CONVERSIONS, GRAVITY_SLING } from './conversions.js';
import { engineSpeedMult, effectiveTankU, type InstalledUpgrades } from './items.js';
import { loadFracPenalty, survivalDrainMult, travelBurnMult } from './passives.js';
import {
  engineTravel,
  HULLS,
  PROBE,
  limitingReserve,
  type Stores,
  survivalDrainTPerDay,
  totalFuelUnits,
} from './ships.js';
import { planTrip, tripReach, type TripPace } from './trip.js';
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
 * hostile customers, stasis or a repair stop at the far end. */
export function fuelAndStores(
  fit: FlightFit,
  drive: NonNullable<ReturnType<typeof flightDrive>>,
  ship: {
    engineType: string | null;
    fuel: Record<string, number>;
    crewCount: number;
    survival: Stores;
  },
  stock = 0,
) {
  const tank = ship.engineType ? Math.max(0, ship.fuel[ship.engineType] ?? 0) : totalFuelUnits(ship.fuel);
  const topUp = Math.max(0, Math.min(stock, drive.tank - tank));
  const usable = tank + topUp;
  const consumption =
    survivalDrainTPerDay(fit.hullCategory, 'transit', ship.crewCount) * survivalDrainMult(fit.accessories);
  const { amount: stores, resource: limiting } = limitingReserve(ship.survival);
  const crewDays = consumption > 0 ? stores / consumption : null;
  return {
    tank,
    topUp,
    usable,
    consumption,
    crewDays,
    limiting,
    crewRange: crewDays == null ? null : tripReach(drive.paces, crewDays),
    fuelRange: drive.burnPerPc > 0 ? usable / drive.burnPerPc : null,
  };
}

/** Same load and fittings, no field effect or pickup on the return route.
 * The outbound leg is prepaid. A crew must survive beyond arrival. */
export function returnPassage(
  pc: number,
  leg: {
    paces: readonly TripPace[];
    ordinarySpeed: number;
    burnPerPc: number;
    usable: number;
    crewDays: number | null;
  },
) {
  const burn = pc * leg.burnPerPc;
  const outboundDays = planTrip(pc, leg.paces).days;
  const homeDays = pc / leg.ordinarySpeed;
  const arrivalFuel = leg.usable - burn;
  const fuelMargin = arrivalFuel - burn;
  const crewMargin = leg.crewDays == null ? null : leg.crewDays - outboundDays - homeDays;
  return {
    burn,
    outboundDays,
    homeDays,
    arrivalFuel,
    fuelMargin,
    crewMargin,
    returnReady: fuelMargin >= -1e-9 && (crewMargin == null || crewMargin > 1e-12),
  };
}
