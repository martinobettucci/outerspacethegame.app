/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.7 | docs/GAME_BOOK.md §13 | docs/DESIGN_GUIDE.md §3.5, §11.2 | docs/DAT.md §14.106 */
/**
 * One payment, wherever it is made: the asked good first, then one type of
 * star-fuel for the missing part. The server settles with these functions and
 * the screen previews with them. How a rate is proposed is not written here:
 * this module reaches the browser.
 */
import { AUTO_TRADE_MAX_COST_PER_T } from './autoTrade.js';
import { ALL_RESOURCE_IDS, type ResourceBundle, type ResourceId } from './resources.js';

export const STAR_FUELS = ['fuel_cold', 'fuel_hot', 'fuel_gas'] as const satisfies readonly ResourceId[];
export type StarFuel = (typeof STAR_FUELS)[number];

/** Tonnes of fuel for one tonne of a good. [TUNE] */
export const FUEL_RATE_MIN = 0.001;
export const FUEL_RATE_MAX = 1000;
/** A quantity below this is a rounding residue, as in the holds and the tolls. */
const RESIDUE_T = 1e-9;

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
}

/** What a captain signs: a type and the most of it that may be taken. */
export interface FuelSignature {
  resource: StarFuel;
  maxT: number;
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
  const covered = good + RESIDUE_T >= dueT;
  const goodT = covered ? Math.min(good, dueT) : good;
  const replacedT = covered ? 0 : dueT - goodT;
  const fuelT = replacedT * (same ? 1 : input.rate);
  const carried = same ? 0 : Math.max(0, Number(cargo[fuel] ?? 0));
  const fromHoldT = Math.min(carried, fuelT);
  const free = Math.max(0, input.tankT - (input.reserveT ?? 0));
  const rest = fuelT - fromHoldT;
  const fromTankT = Math.min(free, rest);
  const shortT = rest - fromTankT;
  return { goodT, replacedT, fuelT, fromHoldT, fromTankT, shortT: shortT <= RESIDUE_T ? 0 : shortT };
}

/** Fuel of an unattended payment: a type that the hold covers alone, the
 * smallest quantity first, otherwise the type of the tank. */
export function unattendedFuel(input: {
  resource: string; dueT: number; rates: Record<StarFuel, number>;
  cargo: Readonly<Partial<Record<string, number>>>;
  tank: { fuel: StarFuel; units: number }; reserveT: number;
  /** The good being bought: a fuel never buys itself. */
  buying?: string;
}): { fuel: StarFuel; parts: PaymentParts } | null {
  const offers = STAR_FUELS.filter((fuel) => fuel !== input.buying).map((fuel) => ({
    fuel,
    parts: splitPayment({
      ...input, fuel, rate: input.rates[fuel],
      tankT: input.tank.fuel === fuel ? input.tank.units : 0,
    }),
  }));
  const carried = offers.filter(({ parts }) => parts.fromHoldT + RESIDUE_T >= parts.fuelT)
    .sort((a, b) => a.parts.fuelT - b.parts.fuelT);
  return carried[0] ?? offers.find(({ fuel, parts }) => fuel === input.tank.fuel && !parts.shortT) ?? null;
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
