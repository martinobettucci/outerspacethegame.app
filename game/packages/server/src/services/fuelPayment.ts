/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.7 | docs/DESIGN_GUIDE.md §3.5 | docs/GAME_BOOK.md §7, §13 | docs/DAT.md §14.106 */
/**
 * The only place where a price asked in a good is paid. A ship pays through
 * `settlePayment`, with the ship and the world locked, and the caller credits
 * what it returns. A world pays the game through `settleFromStock`.
 */
import {
  acceptsPayment, isExchangeResource, isStarFuel, podPrices, splitPayment, unattendedFuel,
  type FuelSignature, type FuelTerms, type PaymentParts, type Plot, type ResourceBundle, type ResourceId, type StarFuel,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import type { Notice } from '../messages/catalogue.js';
import { notices } from '../messages/catalogue.js';
import { observe } from '../observatory/journal.js';
import { evalShipFuel, hoverFuelDue, setTankBalance } from '../sim/shipDrain.js';
import {
  censusTotals, changeCargo, exchangeTransaction, forbidden, insufficient, moveStock, readStock, unavailable,
  type Row,
} from './exchangeBase.js';
import { fuelTerms, proposedRates, worldFuelRates } from './fuelRates.js';
import { effectiveDrive } from './ships.js';

/** A signature kept with an order, at the rate of the day it was given. */
export type SignedFuel = FuelSignature & { rate: number };

/** How the payer agreed to fuel. Nothing: the asked good only. */
export type Tender =
  | { fuel?: FuelSignature }
  /** An order signed earlier and settled without the payer. The refusal says
   * nothing of what the payer holds, since the other party reads it. */
  | { signed: SignedFuel; reserveT: number; refusal: Notice }
  | { unattended: { reserveT: number; accepts: (paid: ResourceBundle) => boolean; lacking?: Notice } };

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
  if (!Number.isFinite(maxT) || parts.fuelT > maxT * (1 + 1e-9)) unavailable(notices.fuelCostChanged);
  return parts;
}

export async function settlePayment(c: pg.PoolClient, order: {
  ship: Row; bodyId: string; resource: string; dueT: number; nowMs: number;
  tender: Tender;
  /** Names the surface in the observations. */
  channel: string;
  /** The good being bought: a fuel never buys itself. */
  buying?: string;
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
  const earlier = 'signed' in tender ? tender : undefined;
  const inGood = splitPayment({ resource, dueT, cargo, fuel: 'fuel_cold', rate: 1, tankT: 0 });
  let fuel: StarFuel | undefined;
  let parts: PaymentParts = inGood;
  if (inGood.replacedT > 0 && earlier) {
    fuel = earlier.signed.resource;
    parts = splitPayment({
      resource, dueT, cargo, fuel, rate: earlier.signed.rate,
      tankT: tank.fuel === fuel ? tank.units : 0, reserveT: earlier.reserveT,
    });
    if (fuel === order.buying || parts.shortT || parts.fuelT > earlier.signed.maxT * (1 + 1e-9)) {
      insufficient(earlier.refusal);
    }
  } else if (inGood.replacedT > 0) {
    if (!signed && !('unattended' in tender)) insufficient(order.lacking ?? notices.selectedHoldCannotCoverPayment);
    const rates = order.rates ?? (await worldFuelRates(c, order.bodyId))[resource];
    if (signed) {
      fuel = signed.resource;
      if (fuel === order.buying) unavailable(notices.fuelBuysItself);
      parts = signedParts({ resource, dueT, cargo, tank, rates, signed });
      if (parts.shortT) insufficient(order.fuelShort?.(parts.shortT, fuel) ??
        notices.fuelShort(Math.max(0.001, tonnes(parts.shortT)), fuel));
    } else if ('unattended' in tender) {
      const { reserveT, accepts, lacking } = tender.unattended;
      const choice = unattendedFuel({ resource, dueT, rates, cargo, tank, reserveT, buying: order.buying });
      if (!choice) insufficient(lacking ?? notices.fuelReserveKept);
      ({ fuel, parts } = choice);
      if (!accepts(bundle(resource, parts, fuel))) unavailable(lacking ?? notices.fuelAboveLimit);
    }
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
  fuel: FuelSignature; reserveT: number; buying?: string;
}): Promise<SignedFuel> {
  const { ship, resource, dueT, nowMs, reserveT } = order;
  const fuel = order.fuel.resource;
  if (!isStarFuel(fuel) || !isExchangeResource(resource) || !Number.isFinite(dueT) || dueT <= 0) {
    unavailable(notices.invalidCargo);
  }
  if (fuel === order.buying) unavailable(notices.fuelBuysItself);
  const rates = (await worldFuelRates(c, order.bodyId))[resource];
  const tank = tankOf(ship, nowMs);
  const cargo = ship.cargo ?? {};
  const parts = signedParts({ resource, dueT, cargo, tank, rates, signed: order.fuel, reserveT });
  if (parts.shortT) {
    const whole = signedParts({ resource, dueT, cargo, tank, rates, signed: order.fuel });
    insufficient(whole.shortT
      ? notices.fuelShort(Math.max(0.001, tonnes(parts.shortT)), fuel) : notices.fuelReserveKept);
  }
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
    return { ...terms, reserveT: await restingReserve(c, ship, Date.now()) };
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

/**
 * What a ship accepts without its captain. O3.9 replaces this function and
 * `restingReserve` by the limits that a player sets per ship and per order.
 */
export async function unattendedTender(
  c: pg.PoolClient, input: { get: ResourceId; gotT: number; reserveT: number; lacking?: Notice },
): Promise<Tender> {
  const prices = podPrices(await censusTotals(c));
  return { unattended: {
    reserveT: input.reserveT, lacking: input.lacking,
    accepts: (paid) => acceptsPayment(prices, paid, input.get, input.gotT),
  } };
}

/** Fuel that a ship at rest keeps: the way to the nearest world of its owner
 * when a full tank can reach it, otherwise one day of hover. */
export async function restingReserve(c: pg.PoolClient, ship: Row, nowMs: number): Promise<number> {
  const at: Plot = { x: Number(ship.x), y: Number(ship.y) };
  const { rows: [home] } = await c.query<{ pc: number }>(
    `SELECT sqrt((x-$2)^2+(y-$3)^2) AS pc FROM bodies
      WHERE owner_id=$1 AND body_type='planet' AND config->>'annihilated' IS DISTINCT FROM 'true'
      ORDER BY (x-$2)^2+(y-$3)^2 LIMIT 1`, [ship.owner_id, at.x, at.y],
  );
  if (home) {
    const { stats } = await effectiveDrive(c, ship, at, nowMs, config.TIME_SCALE, []);
    const way = Number(home.pc) * stats.burnPerPc;
    if (way <= stats.tank) return way;
  }
  return hoverFuelDue(c, ship);
}
