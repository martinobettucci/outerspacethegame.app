/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.7 | docs/GAME_BOOK.md §13 | docs/DESIGN_GUIDE.md §3.5, §11.2 | docs/DAT.md §14.106 */
/**
 * One payment, wherever it is made: the asked good first, then one type of
 * star-fuel for the missing part. The server settles with these functions and
 * the screen previews with them. How a rate is proposed is not written here:
 * this module reaches the browser.
 */
import type { FuelGuard, FuelLimits } from './fuelLimits.js';
import { AUTO_TRADE_MAX_COST_PER_T } from './autoTrade.js';
import { ALL_RESOURCE_IDS, type ResourceBundle, type ResourceId } from './resources.js';

export const STAR_FUELS = ['fuel_cold', 'fuel_hot', 'fuel_gas'] as const satisfies readonly ResourceId[];
export type StarFuel = (typeof STAR_FUELS)[number];

/** Tonnes of fuel for one tonne of a good. [TUNE] */
export const FUEL_RATE_MIN = 0.001;
export const FUEL_RATE_MAX = 1000;
/** A quantity below this is a rounding residue, as in the holds and the tolls. */
const RESIDUE_T = 1e-9;

/** A rounding difference can never cover the whole price of a small supply
 * or its conversion into fuel. Keep the existing absolute limit too. */
const covers = (held: number, due: number) => due - held <= Math.min(RESIDUE_T, due * 1e-9);

export type FuelRates = Record<ResourceId, Record<StarFuel, number>>;

export function isStarFuel(key: string): key is StarFuel {
  return (STAR_FUELS as readonly string[]).includes(key);
}

export function validFuelRate(rate: unknown): rate is number {
  return typeof rate === 'number' && Number.isFinite(rate) && rate >= FUEL_RATE_MIN && rate <= FUEL_RATE_MAX;
}

/** What a visitor reads of a world: the asked rates, nothing about their origin. */
export interface FuelTerms {
  bodyId: string;
  rates: FuelRates;
  /** Owner only: the proposal of the game, and the rates that the owner has set. */
  proposed?: FuelRates;
  chosen?: Partial<Record<ResourceId, StarFuel[]>>;
  /** Fuel that the tank of the named ship keeps under a payment settled later. */
  reserveT?: number;
  guard?: FuelGuard;
}

/** What a captain signs: a type and the most of it that may be taken. */
export interface FuelSignature {
  resource: StarFuel;
  maxT: number;
  /** Named limits crossed by this immediate payment only. */
  cross?: FuelLimits;
}

export interface PaymentParts {
  /** Taken from the hold in the asked good. */
  goodT: number;
  /** Part of the price that the fuel replaces, in tonnes of the asked good. */
  replacedT: number;
  fuelT: number;
  fromHoldT: number;
  fromTankT: number;
  /** Fuel still missing once the hold and the tank above its reserve are used. */
  shortT: number;
}

/** Nothing else decides who pays what: the hold in the good, the hold in fuel, then the tank. */
export function splitPayment(input: {
  resource: string; dueT: number; fuel: StarFuel; rate: number;
  cargo: Readonly<Partial<Record<string, number>>>;
  /** Tank contents of this type of fuel, zero for another type. */
  tankT: number; reserveT?: number;
}): PaymentParts {
  const { resource, dueT, fuel, cargo } = input;
  const good = Math.max(0, Number(cargo[resource] ?? 0));
  const same = resource === fuel;
  const covered = covers(good, dueT);
  const goodT = covered ? Math.min(good, dueT) : good;
  const replacedT = covered ? 0 : dueT - goodT;
  const fuelT = replacedT * (same ? 1 : input.rate);
  const carried = same ? 0 : Math.max(0, Number(cargo[fuel] ?? 0));
  const fromHoldT = Math.min(carried, fuelT);
  const free = Math.max(0, input.tankT - (input.reserveT ?? 0));
  const rest = fuelT - fromHoldT;
  const fromTankT = Math.min(free, rest);
  const shortT = rest - fromTankT;
  return { goodT, replacedT, fuelT, fromHoldT, fromTankT, shortT: covers(fromHoldT + fromTankT, fuelT) ? 0 : shortT };
}

/** Fuel of an unattended payment: a type that the hold covers alone, the
 * smallest quantity first, otherwise the type of the tank. */
export function unattendedFuel(input: {
  resource: string; dueT: number; rates: Record<StarFuel, number>;
  cargo: Readonly<Partial<Record<string, number>>>;
  tank: { fuel: StarFuel; units: number }; reserveT: number;
  /** A price limit can rule out a carried type while the tank is cheaper. */
  eligible?: (fuel: StarFuel, parts: PaymentParts) => boolean;
  /** The good being bought: a fuel never buys itself. */
  buying?: string;
}): { fuel: StarFuel; parts: PaymentParts } | null {
  const offers = STAR_FUELS.filter((fuel) => fuel !== input.buying).map((fuel) => ({
    fuel,
    parts: splitPayment({
      ...input, fuel, rate: input.rates[fuel],
      tankT: input.tank.fuel === fuel ? input.tank.units : 0,
    }),
  })).filter(({ fuel, parts }) => !input.eligible || input.eligible(fuel, parts));
  const carried = offers.filter(({ parts }) => covers(parts.fromHoldT, parts.fuelT))
    .sort((a, b) => a.parts.fuelT - b.parts.fuelT);
  return carried[0] ?? offers.find(({ fuel, parts }) => fuel === input.tank.fuel && !parts.shortT) ?? null;
}

/** One good or fuel held for a payer, in the order in which it was deposited. */
export interface Deposit {
  resource: ResourceId;
  tons: number;
}

/** Adds a payment to a deposit: a type already there keeps its place. */
export function addDeposit(held: readonly Deposit[], paid: ResourceBundle): Deposit[] {
  const next = held.map((parcel) => ({ ...parcel }));
  for (const [resource, tons] of Object.entries(paid) as [ResourceId, number][]) {
    if (!(tons > 0)) continue;
    const same = next.find((parcel) => parcel.resource === resource);
    if (same) same.tons += tons;
    else next.push({ resource, tons });
  }
  return next;
}

/** Takes a price stated in the asked good from a deposit: the good first, then
 * each fuel in the order of its deposit, at the rates that the sale keeps. Every
 * tonne ends on one side or on the other. */
export function takeFromDeposit(
  held: readonly Deposit[], priceT: number, good: ResourceId, rates: Partial<Record<StarFuel, number>>,
): { taken: ResourceBundle; left: ResourceBundle } {
  const taken: ResourceBundle = {};
  const left: ResourceBundle = {};
  let due = priceT;
  const inOrder = [...held].sort((a, b) => Number(b.resource === good) - Number(a.resource === good));
  for (const { resource, tons } of inOrder) {
    const rate = resource === good ? 1 : rates[resource as StarFuel];
    if (rate === undefined || !(rate > 0)) throw new RangeError('A deposit in fuel needs its rate.');
    const wanted = due > RESIDUE_T ? due * rate : 0;
    const used = wanted + RESIDUE_T >= tons ? tons : wanted;
    if (used > 0) taken[resource] = used;
    if (tons - used > 0) left[resource] = tons - used;
    due -= used / rate;
  }
  return { taken, left };
}

/** The known bound of unattended purchases, over everything paid at once. Each
 * part counts in units of the common basket, so a mixed payment is not dearer
 * than the same payment in one good. */
export function acceptsPayment(
  prices: Record<ResourceId, number>, paid: ResourceBundle, get: ResourceId, gotT: number,
): boolean {
  const budget = AUTO_TRADE_MAX_COST_PER_T * gotT / prices[get];
  let cost = 0;
  for (const key of ALL_RESOURCE_IDS) cost += (paid[key] ?? 0) / prices[key];
  return [budget, cost].every((n) => Number.isFinite(n) && n > 0) && cost <= budget * (1 + 1e-12);
}
