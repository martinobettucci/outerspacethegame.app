/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/BALANCE_LOG.md Rounds 71–73 */
import type { PaymentParts, StarFuel } from './fuelPayment.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import { containersUsed } from './ships.js';

/** [TUNE] Rounds 71–73. One missing tonne, or a whole service. */
export const DEFAULT_FUEL_CEILING_T = 30;
export const FUEL_LIMIT_MAX = 1000;
export const FUEL_HOVER_DAYS = 1;

export interface FuelLimits {
  maxFuelT?: number;
  reserveU?: number;
}

export function validFuelLimits(value: unknown): value is FuelLimits {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([key, n]) => (key === 'maxFuelT' || key === 'reserveU') &&
      typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= FUEL_LIMIT_MAX);
}

/** An order may always tighten its ship. Neither can release the route. */
export function fuelLimits(routeU: number, ship: FuelLimits = {}, order: FuelLimits = {}): Required<FuelLimits> {
  return {
    maxFuelT: Math.min(ship.maxFuelT ?? DEFAULT_FUEL_CEILING_T, order.maxFuelT ?? Infinity),
    reserveU: Math.max(routeU, ship.reserveU ?? 0, order.reserveU ?? 0),
  };
}

/** Before and after use the same fitted drive as departure. Loading a box
 * cannot make a reachable supply disappear from the calculation. */
export function returnReserve({ nearestPc, supplyPc, before, burn, tank, day }: {
  nearestPc: number | null; supplyPc: number | null; before: number; burn: number; tank: number; day: number;
}): number {
  for (const pc of [supplyPc, nearestPc]) {
    if (pc != null && pc * Math.min(before, burn) <= tank) return pc * burn + day;
  }
  return day;
}

/** Owner only. One entry per number of cargo boxes, gear already included.
 * No coordinates, stock, other captain's settings or private prices. */
export interface FuelGuard {
  limits: FuelLimits;
  reserveU: number;
  byLoadU: number[];
  /** A probe may fly on the other slots, but only its active one pays. */
  otherU?: number;
  /** A standing authority cannot spend a previously protected return. */
  previousU?: number;
  /** A slower return would lose the last usable depot at these loads. */
  dryLoads?: number[];
}

export interface FuelDelivery {
  resource?: ResourceId;
  tons?: number;
  gear?: boolean;
  /** A toll must use the reserve read for this gate. */
  gateId?: string;
}

type Debit = { cargo: ResourceBundle; resource: ResourceId; fuel: StarFuel; parts: PaymentParts };

function boxesAfterPayment(debit: Debit, delivery?: FuelDelivery) {
  const { resource, fuel, parts } = debit;
  const cargo = { ...debit.cargo };
  cargo[resource] = (cargo[resource] ?? 0) - parts.goodT;
  cargo[fuel] = (cargo[fuel] ?? 0) - parts.fromHoldT;
  if (delivery?.resource) cargo[delivery.resource] = (cargo[delivery.resource] ?? 0) + (delivery.tons ?? 0);
  return containersUsed(cargo) + Number(!!delivery?.gear);
}

function paymentLoad(guard: FuelGuard, debit: Debit, delivery?: FuelDelivery) {
  const load = Math.min(boxesAfterPayment(debit, delivery), guard.byLoadU.length - 1);
  const route = guard.byLoadU[load] ?? guard.reserveU;
  return { route, dry: !!guard.dryLoads?.includes(load) };
}

export function paymentReserve(guard: FuelGuard, debit: Debit, delivery?: FuelDelivery): number {
  return paymentLoad(guard, debit, delivery).route;
}

/** One calculation for the bill, the signature and the debit. A payment
 * made entirely from cargo need not refill a low tank. It must not trade
 * away a safe return by loading a heavier parcel. */
export function paymentLimits(guard: FuelGuard | { limits: FuelLimits; tripU: number }, debit: Debit, terms: {
  rate: number; tankU: number; service: boolean; delivery?: FuelDelivery; order?: FuelLimits;
  keepCurrent?: boolean;
}) {
  const flight = 'tripU' in guard;
  const { route, dry } = flight ? { route: guard.tripU, dry: false } : paymentLoad(guard, debit, terms.delivery);
  const floor = !flight && terms.keepCurrent ? Math.max(route, guard.reserveU, guard.previousU ?? 0) : route;
  const totalU = terms.tankU + (flight ? 0 : guard.otherU ?? 0);
  const limits = fuelLimits(floor, guard.limits, terms.order);
  const crossed = crossedLimits(limits, debit.parts, terms.rate, totalU, terms.service);
  // A circuit has only one (full-load) figure. A new box must still
  // leave the remaining trip, even if the whole bill comes from the hold.
  const risk = totalU < route && (flight
    ? boxesAfterPayment(debit, terms.delivery) > containersUsed(debit.cargo)
    : route > guard.reserveU);
  if (debit.parts.fuelT > 0 && (risk || dry)) crossed.reserveU = limits.reserveU;
  return { limits, crossed, dry };
}

/** Compare the actual split, before applying a floor. A cargo-only payment
 * cannot draw the tank even if the ship is already below its reserve. */
export function crossedLimits(
  limits: Required<FuelLimits>, parts: PaymentParts, rate: number, tankU: number, service: boolean,
): FuelLimits {
  const crossed: FuelLimits = {};
  if (parts.fuelT > 0 && (service ? parts.fuelT : rate) > limits.maxFuelT) crossed.maxFuelT = limits.maxFuelT;
  if (parts.fromTankT > 0 && tankU - parts.fromTankT < limits.reserveU) crossed.reserveU = limits.reserveU;
  return crossed;
}

/** Only an immediate signature can name an exception. An unseen, changed
 * limit is never implicitly accepted, even when both were crossed before. */
export function coversCrossing(crossed: FuelLimits, signed?: FuelLimits): boolean {
  return (crossed.maxFuelT === undefined || crossed.maxFuelT === signed?.maxFuelT) &&
    (crossed.reserveU === undefined || crossed.reserveU === signed?.reserveU);
}
