/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.7 | docs/DESIGN_GUIDE.md §3.5 | docs/GAME_BOOK.md §7, §13 | docs/DAT.md §14.106 */
/**
 * The only place where a price asked in a good is paid. A ship pays through
 * `settlePayment`, with the ship and the world locked, and the caller credits
 * what it returns. A world pays the game through `settleFromStock`.
 */
import { gameNow } from '../sim/devClock.js';
import {
  coversCrossing, crossedLimits, fuelLimits, paymentLimits,
  type FuelDelivery, type FuelLimits,
  acceptsPayment, isExchangeResource, isStarFuel, podPrices, splitPayment, unattendedFuel,
  type FuelSignature, type FuelTerms, type PaymentParts, type ResourceBundle, type ResourceId, type StarFuel,
} from '@atg/shared';
import type pg from 'pg';
import type { Notice } from '../messages/catalogue.js';
import { notices } from '../messages/catalogue.js';
import { observe } from '../observatory/journal.js';
import { evalShipFuel, setTankBalance } from '../sim/shipDrain.js';
import {
  censusTotals, changeCargo, exchangeTransaction, forbidden, insufficient, moveStock, readStock, unavailable,
  type Row,
} from './exchangeBase.js';
import { fuelTerms, proposedRates, worldFuelRates } from './fuelRates.js';
import { fuelGuard } from './fuelLimits.js';

/** A signature kept with an order, at the rate of the day it was given. */
export type SignedFuel = FuelSignature & { rate: number };

/** How the payer agreed to fuel. Nothing: the asked good only. */
export type Tender =
  | { fuel?: FuelSignature }
  /** An order signed earlier and settled without the payer. The refusal says
   * nothing of what the payer holds, since the other party reads it. */
  | { signed: SignedFuel; refusal: Notice }
  | { unattended: {
    reserveT?: number;
    limits?: FuelLimits;
    /** Fuel already promised to the course under way, above any other reserve. */
    floorU?: number;
    accepts: (asked: ResourceBundle, paid: ResourceBundle) => boolean;
    lacking?: Notice;
  } };

export interface Payment {
  /** What the seller receives, by type. The sum is what really changed hands. */
  received: ResourceBundle;
  receivedT: number;
  /** Part of the price that did not arrive in the asked good. */
  replacedT: number;
  fuel?: { resource: StarFuel; tons: number; fromHoldT: number; fromTankT: number };
}

const tonnes = (n: number) => Number(n.toFixed(3));

/** The tank as a payer: one type, one unit for one tonne. */
export function tankOf(ship: Row, nowMs: number) {
  const { type, units } = evalShipFuel(ship, nowMs);
  return { fuel: `fuel_${type}` as StarFuel, units };
}

/** Never more than the amount that the payer signed. */
function signedParts({ resource, dueT, cargo, tank, rates, signed, reserveT }: {
  resource: ResourceId; dueT: number; cargo: ResourceBundle; tank?: ReturnType<typeof tankOf>;
  rates: Record<StarFuel, number>; signed: FuelSignature; reserveT?: number;
}): PaymentParts {
  const { resource: fuel, maxT } = signed;
  if (!isStarFuel(fuel)) unavailable(notices.invalidCargo);
  const parts = splitPayment({ resource, dueT, cargo, fuel, rate: rates[fuel], tankT: tank?.fuel === fuel ? tank.units : 0, reserveT });
  if (!Number.isFinite(maxT) || parts.fuelT > maxT) unavailable(notices.fuelCostChanged);
  return parts;
}

export async function settlePayment(c: pg.PoolClient, order: {
  ship: Row; bodyId: string; resource: string; dueT: number; nowMs: number;
  tender: Tender;
  /** Names the surface in the observations. */
  channel: string;
  /** The good being bought: a fuel never buys itself. */
  buying?: string;
  /** Incoming cargo, or the approach after a hand-signed gate passage. */
  delivery?: FuelDelivery;
  /** What the hold may spend, when part of it is promised elsewhere. */
  spendable?: ResourceBundle;
  /** Refusal when the asked good is short and no fuel was signed. */
  lacking?: Notice;
  /** Some counters display the exact shortfall, even below one gram. */
  fuelShort?: (missingT: number, fuel: StarFuel) => Notice;
  /** Rates that the order keeps, when they are not those of the day. */
  rates?: Record<StarFuel, number>;
}): Promise<Payment> {
  const { ship, resource, dueT, nowMs, tender } = order;
  if (!isExchangeResource(resource) || !Number.isFinite(dueT) || dueT <= 0) unavailable(notices.invalidCargo);
  const cargo = order.spendable ?? ship.cargo ?? {};
  const tank = tankOf(ship, nowMs);
  const signed = 'fuel' in tender ? tender.fuel : undefined;
  const automatic = 'unattended' in tender ? tender.unattended : undefined;
  const service = order.channel === 'toll' || order.channel === 'line' || order.channel === 'report' || order.channel.startsWith('port_');
  const earlier = 'signed' in tender ? tender : undefined;
  const inGood = splitPayment({ resource, dueT, cargo, fuel: 'fuel_cold', rate: 1, tankT: 0 });
  let fuel: StarFuel | undefined;
  let parts: PaymentParts = inGood;
  let rate = 1;
  if (inGood.replacedT > 0 && earlier) {
    fuel = earlier.signed.resource;
    rate = earlier.signed.rate;
    parts = splitPayment({
      resource, dueT, cargo, fuel, rate: earlier.signed.rate,
      tankT: tank.fuel === fuel ? tank.units : 0,
    });
    if (fuel === order.buying || parts.shortT || parts.fuelT > earlier.signed.maxT) {
      insufficient(earlier.refusal);
    }
  } else if (inGood.replacedT > 0) {
    if (!signed && !automatic) insufficient(order.lacking ?? notices.selectedHoldCannotCoverPayment);
    const rates = order.rates ?? (await worldFuelRates(c, order.bodyId))[resource];
    if (signed) {
      fuel = signed.resource;
      if (fuel === order.buying) unavailable(notices.fuelBuysItself);
      parts = signedParts({ resource, dueT, cargo, tank, rates, signed });
      if (parts.shortT) insufficient(order.fuelShort?.(parts.shortT, fuel) ??
        notices.fuelShort(Math.max(0.001, tonnes(parts.shortT)), fuel));
    } else if (automatic) {
      const offer = { resource, dueT, rates, cargo, tank, reserveT: 0, buying: order.buying };
      const terms = fuelLimits(0, ship.fuel_limits, automatic.limits);
      const eligible = (type: StarFuel, part: PaymentParts) =>
        crossedLimits(terms, part, type === resource ? 1 : rates[type], tank.units, service).maxFuelT === undefined;
      // Try the tank when the carried fuel is dearer than the limit. Keep a
      // physically possible over-limit quote to give the right refusal below.
      // An earlier order never changes its paying type under the captain.
      const choice = (automatic.limits && unattendedFuel({ ...offer, eligible })) ?? unattendedFuel(offer);
      if (!choice) {
        const quote = splitPayment({ ...offer, fuel: tank.fuel, rate: rates[tank.fuel], tankT: tank.units });
        if (tank.fuel !== order.buying && !eligible(tank.fuel, quote)) unavailable(notices.fuelPriceKept);
        insufficient(automatic.lacking ?? notices.fuelReserveKept);
      }
      ({ fuel, parts } = choice);
    }
    if (fuel) rate = fuel === resource ? 1 : rates[fuel];
  }
  if (fuel && parts.fuelT > 0) {
    // All checks precede the first debit. The caller has locked this payer.
    const trip = automatic?.reserveT;
    const guard = trip !== undefined ? { limits: ship.fuel_limits ?? {}, tripU: trip }
      : await fuelGuard(c, ship, nowMs, { gateId: order.delivery?.gateId });
    const { crossed } = paymentLimits(guard, { cargo: ship.cargo ?? {}, resource, fuel, parts }, {
      rate, tankU: tank.units, service, delivery: order.delivery,
      order: automatic && { ...automatic.limits, reserveU: Math.max(automatic.limits?.reserveU ?? 0, automatic.floorU ?? 0) },
      keepCurrent: !!earlier || (!!automatic && automatic.limits === undefined),
    });
    if (!coversCrossing(crossed, signed?.cross)) {
      if (earlier) insufficient(earlier.refusal);
      if (crossed.maxFuelT !== undefined && crossed.maxFuelT !== signed?.cross?.maxFuelT)
        unavailable(notices.fuelPriceKept);
      insufficient(notices.fuelReserveKept);
    }
    if (automatic && !automatic.accepts({ [resource]: dueT }, bundle(resource, parts, fuel)))
      unavailable(notices.fuelAboveLimit);
  }
  // Each side moves by the same numbers: what leaves the ship is what arrives.
  if (parts.goodT) changeCargo(ship, resource, -parts.goodT);
  const received = bundle(resource, parts, fuel);
  if (fuel && parts.fuelT > 0) {
    if (parts.fromHoldT) changeCargo(ship, fuel, -parts.fromHoldT);
    if (parts.fromTankT) {
      const remaining = tank.units - parts.fromTankT;
      if (remaining === tank.units) unavailable(notices.chooseDifferentAmount);
      await setTankBalance(c, ship, nowMs, remaining);
    }
    await observe(c, 'fuel_payment', null, nowMs, {
      world: order.bodyId, ship: ship.id, payer: ship.owner_id, channel: order.channel,
      resource, due: dueT, replaced: parts.replacedT, fuel,
      amount: parts.fuelT, hold: parts.fromHoldT, tank: parts.fromTankT,
    });
  }
  return {
    received,
    receivedT: parts.goodT + (fuel ? parts.fromHoldT + parts.fromTankT : 0),
    replacedT: fuel === resource ? 0 : parts.replacedT,
    ...(fuel && { fuel: {
      resource: fuel, tons: parts.fromHoldT + parts.fromTankT, fromHoldT: parts.fromHoldT, fromTankT: parts.fromTankT,
    } }),
  };
}

/**
 * A signature kept for later, as of today: the rate of the port, and a refusal
 * now when the hold and the tank above its reserve cannot pay it.
 */
export async function signFuel(c: pg.PoolClient, order: {
  ship: Row; bodyId: string; resource: string; dueT: number; nowMs: number;
  fuel: FuelSignature; delivery?: FuelDelivery; buying?: string;
}): Promise<SignedFuel> {
  const { ship, resource, dueT, nowMs } = order;
  const fuel = order.fuel.resource;
  if (!isStarFuel(fuel) || !isExchangeResource(resource) || !Number.isFinite(dueT) || dueT <= 0) {
    unavailable(notices.invalidCargo);
  }
  if (fuel === order.buying) unavailable(notices.fuelBuysItself);
  const rates = (await worldFuelRates(c, order.bodyId))[resource];
  const tank = tankOf(ship, nowMs);
  const cargo = ship.cargo ?? {};
  if (order.fuel.cross) unavailable(notices.invalidFuelLimits);
  const parts = signedParts({ resource, dueT, cargo, tank, rates, signed: order.fuel });
  if (parts.shortT) insufficient(notices.fuelShort(Math.max(0.001, tonnes(parts.shortT)), fuel));
  const guard = await fuelGuard(c, ship, nowMs);
  const { crossed } = paymentLimits(guard, { cargo, resource, fuel, parts }, {
    rate: resource === fuel ? 1 : rates[fuel], tankU: tank.units, service: false, delivery: order.delivery, keepCurrent: true,
  });
  if (crossed.maxFuelT !== undefined) unavailable(notices.fuelPriceKept);
  if (crossed.reserveU !== undefined) insufficient(notices.fuelReserveKept);
  return { resource: fuel, maxT: order.fuel.maxT, rate: resource === fuel ? 1 : rates[fuel] };
}

/** What a captain reads before a signature that the port settles later: the
 * rates, and the fuel that the tank of the docked ship keeps. */
export async function signingTerms(
  pool: pg.Pool, player: string, bodyId: string, shipId: string,
): Promise<FuelTerms> {
  const terms = await fuelTerms(pool, player, bodyId);
  return exchangeTransaction(pool, async (c) => {
    const { rows: [ship] } = await c.query(
      "SELECT * FROM ships WHERE id=$1 AND owner_id=$2 AND status='docked' AND docked_body_id=$3",
      [shipId, player, bodyId],
    );
    if (!ship) forbidden(notices.fuelRatesOnSite);
    const guard = await fuelGuard(c, ship, gameNow());
    return { ...terms, guard, reserveT: fuelLimits(guard.previousU ?? guard.reserveU, guard.limits).reserveU };
  }, true);
}

/**
 * A price of the game, paid by the stock of a world: the bond of a sale, the
 * fee of a charter. No owner sets this rate, so the proposal applies. The
 * payer cannot lower it with the rates asked from visitors.
 */
export async function settleFromStock(c: pg.PoolClient, order: {
  bodyId: string; payer: string; resource: ResourceId; dueT: number; nowMs: number;
  fuel?: FuelSignature; channel: string; lacking: Notice;
}): Promise<void> {
  const { bodyId, resource, dueT, nowMs, fuel: signed } = order;
  const cargo = await readStock(c, bodyId, nowMs, true);
  let parts = splitPayment({ resource, dueT, cargo, fuel: 'fuel_cold', rate: 1, tankT: 0 });
  if (parts.replacedT > 0) {
    if (!signed) insufficient(order.lacking);
    parts = signedParts({ resource, dueT, cargo, rates: (await proposedRates(c))[resource], signed });
    if (parts.shortT) insufficient(notices.fuelStockShort(Math.max(0.001, tonnes(parts.shortT)), signed.resource));
    await observe(c, 'fuel_payment', null, nowMs, {
      world: bodyId, ship: null, payer: order.payer, channel: order.channel,
      resource, due: dueT, replaced: parts.replacedT, fuel: signed.resource,
      amount: parts.fuelT, hold: parts.fromHoldT, tank: 0,
    });
  }
  const paid = Object.entries(bundle(resource, parts, signed?.resource)).filter(([, tons]) => tons > 0);
  await moveStock(c, bodyId, Object.fromEntries(paid.map(([key, tons]) => [key, -tons])), nowMs);
}

function bundle(resource: ResourceId, parts: PaymentParts, fuel?: StarFuel): ResourceBundle {
  const received: ResourceBundle = {};
  if (parts.goodT > 0) received[resource] = parts.goodT;
  if (fuel) received[fuel] = (received[fuel] ?? 0) + parts.fromHoldT + parts.fromTankT;
  return received;
}

/** The gross price stays in the named good. A prior signature also
 * requires the basket comparison on the raw fuel it authorised. */
export async function unattendedTender(
  c: pg.PoolClient, input: { get: ResourceId; gotT: number; reserveT?: number; limits?: FuelLimits; floorU?: number; lacking?: Notice;
    /** A price that the captain never saw: compare the raw fuel too. */
    unseen?: boolean;
  },
): Promise<Tender> {
  const prices = podPrices(await censusTotals(c));
  const accepts = (payment: ResourceBundle) => acceptsPayment(prices, payment, input.get, input.gotT);
  return { unattended: {
    reserveT: input.reserveT, limits: input.limits, floorU: input.floorU, lacking: input.lacking,
    accepts: (asked, paid) => accepts(asked) && ((input.limits !== undefined && !input.unseen) || accepts(paid)),
  } };
}

/** Current reading without a new load. Settlement uses the final load. */
export async function restingReserve(c: pg.PoolClient, ship: Row, nowMs: number): Promise<number> {
  const guard = await fuelGuard(c, ship, nowMs);
  return fuelLimits(guard.reserveU, guard.limits).reserveU;
}
