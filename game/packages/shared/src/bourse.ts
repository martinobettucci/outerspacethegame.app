/** @spec docs/BACKLOG.md#O5-27 | docs/BOURSE.md §3 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 | docs/BOURSE.md §3 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2 | docs/BOURSE.md §1–6, §8, §10 | docs/GAME_BOOK.md §13 | docs/DESIGN_GUIDE.md §11 */
import { EXCHANGE_HOUR_MS, EXCHANGE_MAX_T, exchangeDeadline, isExchangeResource } from './exchange.js';
import { PEOPLE_NEEDS } from './crewSupplies.js';
import { DINERS, FINE_FOOD, FOOD_VALUE, isFood, STAPLE_FOOD, type Diner, type FoodId } from './meals.js';
import { breathesFromStock, RATION_CS, type Pyramid } from './popv2.js';
import { validFuelRate, type StarFuel } from './fuelPayment.js';
import type { BourseFuelQuote } from './bourseWire.js';
import { PROPULSION_RESOURCES, type PropulsionResource, type ResourceId } from './resources.js';
import type { Climate } from './types.js';

export const BOURSE_MT_PER_T = 1_000;
export const BOURSE_PRICE_SCALE = 1_000_000;
export const BOURSE_MIN_MT = 100;
export const BOURSE_MAX_MT = EXCHANGE_MAX_T * BOURSE_MT_PER_T;
export const BOURSE_TERM_DAYS = [7, 14, 28] as const;
export type BourseTermDays = (typeof BOURSE_TERM_DAYS)[number];
export const BOURSE_ORDER_HOURS = [24, 72, 168] as const;
export const BOURSE_DEFAULT_SHARE_PCT = 50; // [TUNE] Remote cap until the owner sets another.
export const BOURSE_MAX_SHARE_PCT = 100; // The owner may open any part of a stock (O3.7).
export const BOURSE_HOUSE_BP = 25; // [TUNE]
export const BOURSE_BOND_BP = 1_000; // [TUNE]
export const BOURSE_VITAL_DAYS = 3; // [TUNE]
export const BOURSE_DELIVERY_DAYS = 10; // [TUNE]
export const BOURSE_LOAD_HOURS = 24; // [TUNE]
export const BOURSE_CARRIER_GUARANTEES_CARGO = false; // [TUNE]
export const BOURSE_LATE_DAYS = 7;

const SCALE = BigInt(BOURSE_PRICE_SCALE);
const BP = 10_000n;
const MAX = BigInt(Number.MAX_SAFE_INTEGER);
const DELIVERY_MS = BOURSE_DELIVERY_DAYS * 24 * EXCHANGE_HOUR_MS;

/** The first resting order opens a dated series at this place. All later
 * orders in the same series sign its existing date, including across pairs.
 * Options instead run from the writer's signature, never from a resale. */
export function bourseTermEnd(openedAtMs: number, days: BourseTermDays, timeScale = 1): number {
  if (!BOURSE_TERM_DAYS.includes(days)) throw new RangeError('invalid_duration');
  if (!natural(openedAtMs)) throw new RangeError('invalid_time');
  const end = exchangeDeadline(openedAtMs, 24 * days, timeScale);
  if (!natural(end) || end <= openedAtMs || end > 8_640_000_000_000_000) throw new RangeError('invalid_time');
  return end;
}

function natural(n: number): boolean {
  return Number.isSafeInteger(n) && n >= 0;
}

function amount(n: number): bigint {
  if (!natural(n)) throw new RangeError('invalid_amount');
  return BigInt(n);
}

function safe(n: bigint): number {
  if (n > MAX || n < -MAX) throw new RangeError('overflow');
  return Number(n);
}

function add(a: number, b: number): number {
  return safe(amount(a) + amount(b));
}

function up(n: bigint, d: bigint): bigint {
  return (n + d - 1n) / d;
}

function halfUp(n: bigint, d: bigint): bigint {
  return (n + d / 2n) / d;
}

function compare(a: number | string, b: number | string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function validId(id: string): boolean {
  return typeof id === 'string' && id.trim().length > 0;
}

export type BourseSide = 'buy' | 'sell';
export type BourseDuration = (typeof BOURSE_ORDER_HOURS)[number] | 'immediate';
export type BourseDepot =
  | { kind: 'world'; bodyId: string }
  | { kind: 'place' }
  | { kind: 'title' };

export interface BoursePair {
  base: ResourceId;
  quote: ResourceId;
}

export interface BourseMarket extends BoursePair {
  placeId: string;
  maturityMs: number | null;
}

export interface BourseTerms extends BoursePair {
  side: BourseSide;
  baseMt: number;
  limitMicros: number;
}

/** Persist the remaining base quantity after each match. */
export interface BourseOrder extends BourseMarket, BourseTerms {
  id: string;
  playerId: string;
  placedAtMs: number;
  duration: BourseDuration;
  depot: BourseDepot;
}

export type BourseRefusal =
  | { ok: false; code: 'invalid_resource' | 'same_resource' | 'invalid_pair' | 'invalid_side'
      | 'invalid_amount' | 'invalid_limit' | 'zero_quote' | 'invalid_duration' | 'invalid_depot'
      | 'invalid_order' | 'invalid_time' | 'invalid_stock' | 'invalid_share' | 'overflow' }
  | { ok: false; code: 'insufficient_stock' | 'insufficient_title' | 'vital_minimum' | 'share_cap';
      missingMt: number }
  | { ok: false; code: 'self_match'; conflictingOrderId: string };

export function boursePair(give: string, get: string): (BoursePair & { side: BourseSide }) | null {
  if (!isExchangeResource(give) || !isExchangeResource(get) || give === get) return null;
  return give < get
    ? { base: give, quote: get, side: 'sell' }
    : { base: get, quote: give, side: 'buy' };
}

function quote(baseMt: number, priceMicros: number): bigint {
  if (!natural(priceMicros) || !priceMicros) throw new RangeError('invalid_limit');
  return halfUp(amount(baseMt) * BigInt(priceMicros), SCALE);
}

export function bourseQuoteMt(baseMt: number, priceMicros: number): number {
  return safe(quote(baseMt, priceMicros));
}

function validateTerms(terms: BourseTerms, resting: boolean): BourseRefusal | null {
  const { base, quote: unit, baseMt, limitMicros, side } = terms;
  if (!isExchangeResource(base) || !isExchangeResource(unit)) return { ok: false, code: 'invalid_resource' };
  if (base === unit) return { ok: false, code: 'same_resource' };
  if (base > unit) return { ok: false, code: 'invalid_pair' };
  if (side !== 'sell' && side !== 'buy') return { ok: false, code: 'invalid_side' };
  if (!natural(baseMt) || baseMt < (resting ? 1 : BOURSE_MIN_MT) || baseMt > BOURSE_MAX_MT) {
    return { ok: false, code: 'invalid_amount' };
  }
  if (!natural(limitMicros) || !limitMicros) return { ok: false, code: 'invalid_limit' };
  const total = quote(baseMt, limitMicros);
  if (!total) return { ok: false, code: 'zero_quote' };
  return total > MAX ? { ok: false, code: 'overflow' } : null;
}

/** Tick rounding never weakens the signed limit. */
export function bourseTerms(give: string, giveMt: number, get: string, getMt: number):
  { ok: true; terms: BourseTerms } | BourseRefusal {
  const pair = boursePair(give, get);
  if (!pair) return { ok: false, code: isExchangeResource(give) && give === get ? 'same_resource' : 'invalid_resource' };
  if (!natural(giveMt) || !giveMt || !natural(getMt) || !getMt) return { ok: false, code: 'invalid_amount' };
  const sell = pair.side === 'sell';
  const baseMt = sell ? giveMt : getMt;
  const numerator = BigInt(sell ? getMt : giveMt) * SCALE;
  const price = sell ? up(numerator, BigInt(baseMt)) : numerator / BigInt(baseMt);
  if (price > MAX) return { ok: false, code: 'overflow' };
  const terms = { ...pair, baseMt, limitMicros: Number(price) };
  return validateTerms(terms, false) ?? { ok: true, terms };
}

export function bourseGiveGet(terms: BourseTerms) {
  const { base, quote, baseMt, side, limitMicros } = terms;
  const quoteMt = bourseQuoteMt(baseMt, limitMicros);
  return side === 'sell'
    ? { give: base, giveMt: baseMt, get: quote, getMt: quoteMt }
    : { give: quote, giveMt: quoteMt, get: base, getMt: baseMt };
}

export function bourseHouseFeeMt(
  receivedMt: number, recipientId: string, ownerId: string, feeBp = BOURSE_HOUSE_BP,
): number {
  if (!natural(feeBp) || feeBp > 10_000) throw new RangeError('invalid_fee');
  const gross = amount(receivedMt);
  return recipientId === ownerId ? 0 : safe(up(gross * BigInt(feeBp), BP));
}

export function bourseBondMt(principalMt: number, depot: BourseDepot): number {
  const principal = amount(principalMt);
  return depot.kind === 'world' ? safe(up(principal * BigInt(BOURSE_BOND_BP), BP)) : 0;
}

export function bourseContainers(amountMt: number): number {
  return safe(up(amount(amountMt), BigInt(BOURSE_MT_PER_T)));
}

export interface BourseLock {
  resource: ResourceId;
  principalMt: number;
  bondMt: number;
  totalMt: number;
}

function lock(resource: ResourceId, principalMt: number, bondMt: number): BourseLock {
  return { resource, principalMt, bondMt, totalMt: add(principalMt, bondMt) };
}

export function bourseLock(order: BourseOrder): BourseLock {
  const { give, giveMt } = bourseGiveGet(order);
  return lock(give, giveMt, bourseBondMt(giveMt, order.depot));
}

function validDepot(depot: BourseDepot, placeId: string): boolean {
  return !!depot && (depot.kind === 'place' || depot.kind === 'title' ||
    (depot.kind === 'world' && validId(depot.bodyId) && depot.bodyId !== placeId));
}

function orderIssue(order: BourseOrder, resting: boolean): BourseRefusal | null {
  const issue = validateTerms(order, resting);
  if (issue) return issue;
  const { id, playerId, placeId, duration, placedAtMs, maturityMs, depot } = order;
  if (![id, playerId, placeId].every(validId)) return { ok: false, code: 'invalid_order' };
  if (duration !== 'immediate' && !BOURSE_ORDER_HOURS.includes(duration)) {
    return { ok: false, code: 'invalid_duration' };
  }
  if (!natural(placedAtMs) || placedAtMs > Number.MAX_SAFE_INTEGER - DELIVERY_MS ||
      (maturityMs !== null && (!natural(maturityMs) || maturityMs <= placedAtMs))) {
    return { ok: false, code: 'invalid_time' };
  }
  if (!validDepot(depot, placeId)) return { ok: false, code: 'invalid_depot' };
  const { giveMt } = bourseGiveGet(order);
  if (giveMt > Number.MAX_SAFE_INTEGER - bourseBondMt(giveMt, depot)) return { ok: false, code: 'overflow' };
  return null;
}

export function validateBourseOrder(order: unknown): BourseRefusal | null {
  if (!order || typeof order !== 'object' || Array.isArray(order)) return { ok: false, code: 'invalid_order' };
  return orderIssue(order as BourseOrder, false);
}

/** Residents by age, in the units of `unitsPerHead`. `others` names the Forged
 * and the Vess among them. */
export interface BoursePopulation extends Pyramid {
  others?: Readonly<Record<'forged' | 'vess', Pyramid>>;
}

/** Rates of the table are decimal tonnes. Whole grams keep the sum exact. */
const grams = (tonnes: number) => BigInt(Math.round(tonnes * 1e6));

/** What three days ask of a group, in parts of a thousandth: `100_000 *
 * unitsPerHead` of them to the mT. Children and seniors take a part of a ration. */
function threeDays({ children, actives, seniors }: Pyramid, tonnesPerDay: number): bigint {
  const small = BigInt(Math.round(RATION_CS * 100));
  return (amount(actives) * 100n + (amount(children) + amount(seniors)) * small) *
    grams(tonnesPerDay) * BigInt(BOURSE_VITAL_DAYS);
}
const partsOfMt = (unitsPerHead: number) => 100n * 1000n * BigInt(unitsPerHead);

function humansOf(population: BoursePopulation): Pyramid {
  const { forged, vess } = population.others ?? {};
  const rest = (age: keyof Pyramid) => Math.max(0, population[age] - (forged?.[age] ?? 0) - (vess?.[age] ?? 0));
  return { children: rest('children'), actives: rest('actives'), seniors: rest('seniors') };
}

/** The reserve that keeps everyone alive. The food is in real meals, tonnes of
 * the fine food of each people: `bourseVitalRoomMt` reads what each stock is worth. */
function vitalMinimum(resource: ResourceId, population: BoursePopulation, climate: Climate, unitsPerHead: number): bigint {
  const need = isFood(resource) ? 'food' : resource === 'water' ? 'water'
    : resource === 'oxygen' && breathesFromStock(climate) ? 'oxygen' : null;
  if (!need) return 0n;
  if (!natural(unitsPerHead) || !unitsPerHead) throw new RangeError('invalid_population_scale');
  const { forged, vess } = population.others ?? {};
  let total = threeDays(humansOf(population), PEOPLE_NEEDS.human[need]);
  if (vess) total += threeDays(vess, PEOPLE_NEEDS.vess[need]);
  // A worn chassis draws nothing.
  if (forged) total += threeDays({ children: 0, actives: forged.actives, seniors: 0 }, PEOPLE_NEEDS.forged[need]);
  return up(total, partsOfMt(unitsPerHead));
}

export function bourseVitalMinimumMt(
  resource: ResourceId, population: BoursePopulation, climate: Climate, unitsPerHead = 1,
): number {
  return safe(vitalMinimum(resource, population, climate, unitsPerHead));
}

/** The order at the table (`serveMeals`) in whole parts: can these stocks feed
 * both peoples? The value of a food is read in hundredths. */
function feeds(needs: Readonly<Record<Diner, bigint>>, stock: (food: FoodId) => bigint): boolean {
  const worth = (food: FoodId, diner: Diner) => BigInt(Math.round(FOOD_VALUE[food][diner] * 100));
  const lack = { human: 0n, vess: 0n }, left = { human: 0n, vess: 0n };
  for (const diner of DINERS) {
    const fine = stock(FINE_FOOD[diner]);
    lack[diner] = needs[diner] > fine ? needs[diner] - fine : 0n;
    left[diner] = fine > needs[diner] ? fine - needs[diner] : 0n;
  }
  const staple = stock(STAPLE_FOOD);
  const human = worth(STAPLE_FOOD, 'human'), vess = worth(STAPLE_FOOD, 'vess');
  // Both lack: the staple rations are all that is left.
  if (lack.human && lack.vess) return (lack.human * vess + lack.vess * human) * 100n <= staple * human * vess;
  const [diner, other] = lack.human ? ['human', 'vess'] as const : ['vess', 'human'] as const;
  return lack[diner] * 100n <= staple * worth(STAPLE_FOOD, diner) + left[other] * worth(FINE_FOOD[other], diner);
}

/** How much of the free stock of a resource may leave the world. Three days of
 * real meals must remain for the humans and the Vess, and three days of water
 * and of air for everyone. */
export function bourseVitalRoomMt(
  resource: ResourceId,
  { freeMt, population, climate, unitsPerHead = 1 }:
    Pick<BourseWorldStock, 'freeMt' | 'population' | 'climate' | 'unitsPerHead'>,
): number {
  const free = freeMt[resource] ?? 0;
  if (!isFood(resource)) {
    const surplus = BigInt(free) - vitalMinimum(resource, population, climate, unitsPerHead);
    return surplus <= 0n ? 0 : surplus >= BigInt(free) ? free : safe(surplus);
  }
  if (!natural(unitsPerHead) || !unitsPerHead) throw new RangeError('invalid_population_scale');
  const vess = population.others?.vess;
  const needs = { human: threeDays(humansOf(population), PEOPLE_NEEDS.human.food),
    vess: vess ? threeDays(vess, PEOPLE_NEEDS.vess.food) : 0n };
  const fed = (taken: bigint) =>
    feeds(needs, (food) => (BigInt(freeMt[food] ?? 0) - (food === resource ? taken : 0n)) * partsOfMt(unitsPerHead));
  if (!fed(0n)) return 0;
  // Every stock helps, so the largest quantity that may leave is found by halves.
  let low = 0n, high = BigInt(free);
  while (low < high) {
    const middle = (low + high + 1n) / 2n;
    if (fed(middle)) low = middle;
    else high = middle - 1n;
  }
  return safe(low);
}

export interface BourseWorldStock {
  freeMt: Readonly<Partial<Record<ResourceId, number>>>;
  lockedMt: number;
  sharePct?: number;
  population: BoursePopulation;
  unitsPerHead?: number;
  climate: Climate;
}

export function bourseShareRoomMt(
  freeMt: number, lockedMt: number, sharePct = BOURSE_DEFAULT_SHARE_PCT,
): number {
  if (!natural(sharePct) || sharePct > BOURSE_MAX_SHARE_PCT) throw new RangeError('invalid_share');
  const cap = (amount(freeMt) + amount(lockedMt)) * BigInt(sharePct) / 100n;
  return Math.max(0, safe(cap - BigInt(lockedMt)));
}

/** The most restrictive test determines how much of this new lock is missing. */
export function checkBourseCover(
  order: BourseOrder, stock: BourseWorldStock | { availableTitleMt: number },
): BourseRefusal | null {
  const issue = validateBourseOrder(order);
  if (issue) return issue;
  return checkBourseLock(bourseLock(order), order.depot, stock);
}

/** Premium, exercise and order custody all use the same physical limits. */
export function checkBourseLock(
  held: BourseLock, depot: BourseDepot, stock: BourseWorldStock | { availableTitleMt: number },
): BourseRefusal | null {
  const { resource, totalMt } = held;
  if (!isExchangeResource(resource) || !natural(held.principalMt) || !held.principalMt ||
      held.bondMt !== bourseBondMt(held.principalMt, depot) ||
      !natural(totalMt) || totalMt !== held.principalMt + held.bondMt) return { ok: false, code: 'invalid_stock' };
  if ('availableTitleMt' in stock) {
    if (depot.kind !== 'title' || !natural(stock.availableTitleMt)) return { ok: false, code: 'invalid_stock' };
    return totalMt > stock.availableTitleMt
      ? { ok: false, code: 'insufficient_title', missingMt: totalMt - stock.availableTitleMt } : null;
  }
  const { freeMt, population, climate, unitsPerHead = 1, lockedMt, sharePct = BOURSE_DEFAULT_SHARE_PCT } = stock;
  if (depot.kind === 'title' || !natural(lockedMt) || !Object.values(freeMt).every(natural) ||
      ![population.children, population.actives, population.seniors].every(natural) ||
      !natural(unitsPerHead) || !unitsPerHead) return { ok: false, code: 'invalid_stock' };
  if (!natural(sharePct) || sharePct > BOURSE_MAX_SHARE_PCT) return { ok: false, code: 'invalid_share' };
  const free = freeMt[resource] ?? 0;
  const vital = bourseVitalRoomMt(resource, { freeMt, population, climate, unitsPerHead });
  const share = depot.kind === 'place' ? free : bourseShareRoomMt(free, lockedMt, sharePct);
  const available = Math.min(free, vital, share);
  if (available >= totalMt) return null;
  const code = available === free ? 'insufficient_stock' : available === vital ? 'vital_minimum' : 'share_cap';
  return { ok: false, code, missingMt: totalMt - available };
}

// One depot pays with the asked good as far as it may, then with one star-fuel
// for the rest. Each of the two has its own bond (EXCHANGE §11.7).

/** What one depot may still commit of a resource: its free titles, or its stock
 * under the vital minimum and, away from the place itself, the share. */
export function bourseRoomMt(
  resource: ResourceId, depot: BourseDepot, stock: BourseWorldStock | { availableTitleMt: number },
): number {
  if ('availableTitleMt' in stock) return Math.max(0, stock.availableTitleMt);
  const { freeMt, population, climate, unitsPerHead = 1, lockedMt, sharePct } = stock;
  const free = freeMt[resource] ?? 0;
  const vital = bourseVitalRoomMt(resource, { freeMt, population, climate, unitsPerHead });
  return Math.min(free, vital, depot.kind === 'place' ? free : bourseShareRoomMt(free, lockedMt, sharePct));
}

/** The largest principal that a depot can commit together with its bond. */
export function bourseMaxPrincipalMt(roomMt: number, depot: BourseDepot): number {
  const room = amount(roomMt);
  return safe(depot.kind === 'world' ? room * BP / (BP + BigInt(BOURSE_BOND_BP)) : room);
}

/** Fuel for a missing part, in whole mT, rounded up. */
export function bourseFuelMt(missingMt: number, rate: number): number {
  if (!validFuelRate(rate)) throw new RangeError('invalid_rate');
  return safe(up(amount(missingMt) * BigInt(Math.round(rate * Number(SCALE))), SCALE));
}

export interface BourseSplit {
  good: BourseLock;
  /** Null when the asked good covers the whole payment. */
  fuel: (BourseLock & { resource: StarFuel }) | null;
  /** Tonnes of fuel for one tonne of the asked good. */
  rate: number;
}

export function splitBourseLock(
  held: BourseLock, depot: BourseDepot, goodRoomMt: number, fuel: StarFuel, rate: number,
): BourseSplit {
  if (fuel === held.resource) throw new RangeError('invalid_fuel');
  const principal = Math.min(held.principalMt, bourseMaxPrincipalMt(goodRoomMt, depot));
  const good = lock(held.resource, principal, bourseBondMt(principal, depot));
  const missing = held.principalMt - principal;
  if (!missing) return { good, fuel: null, rate };
  const fuelMt = bourseFuelMt(missing, rate);
  return { good, fuel: { ...lock(fuel, fuelMt, bourseBondMt(fuelMt, depot)), resource: fuel }, rate };
}

/** What each type would take for the missing part, bond included, beside what
 * the depot may still give of it. A type that the payment buys is left out. */
export function bourseFuelQuote(
  held: BourseLock, depot: BourseDepot, goodRoomMt: number,
  fuels: readonly { resource: StarFuel; rate: number; roomMt: number }[],
): BourseFuelQuote {
  const missingMt = held.principalMt - Math.min(held.principalMt, bourseMaxPrincipalMt(goodRoomMt, depot));
  return {
    missingMt,
    costs: fuels.filter((f) => f.resource !== held.resource).map(({ resource, rate, roomMt }) => {
      const fuelMt = bourseFuelMt(missingMt, rate);
      return { resource, rate, mT: add(fuelMt, bourseBondMt(fuelMt, depot)), roomMt };
    }),
  };
}

/** What the incoming payer gives under one fill. */
export interface BourseShare {
  goodMt: number;
  goodBondMt: number;
  goodFeeMt: number;
  fuelMt: number;
  fuelBondMt: number;
  fuelFeeMt: number;
}

/** Shares the incoming payment between the fills, the asked good first. The
 * running totals are rounded, so the fills together never take more than the
 * split that was quoted. `side` is the side of the incoming payer. */
export function shareBourseFills(
  fills: readonly BourseFill[], side: BourseSide, split: BourseSplit,
): BourseShare[] {
  let spent = 0, good = 0, fuel = 0;
  return fills.map((f) => {
    const payer = side === 'buy' ? f.buyer : f.seller;
    const recipient = side === 'buy' ? f.seller : f.buyer;
    spent = add(spent, side === 'buy' ? f.quoteMt : f.baseMt);
    const nextGood = Math.min(spent, split.good.principalMt);
    const missing = spent - nextGood;
    if (missing && !split.fuel) throw new RangeError('invalid_fuel');
    const nextFuel = missing ? bourseFuelMt(missing, split.rate) : 0;
    const fee = (mt: number) => bourseHouseFeeMt(mt, recipient.playerId, f.ownerId, f.feeBp);
    const share = {
      goodMt: nextGood - good,
      goodBondMt: bourseBondMt(nextGood, payer.depot) - bourseBondMt(good, payer.depot),
      goodFeeMt: fee(nextGood - good),
      fuelMt: nextFuel - fuel,
      fuelBondMt: bourseBondMt(nextFuel, payer.depot) - bourseBondMt(fuel, payer.depot),
      fuelFeeMt: fee(nextFuel - fuel),
    };
    good = nextGood;
    fuel = nextFuel;
    return share;
  });
}

/** An incoming payment partly made in fuel, with the ledger of that fuel. */
export interface BoursePaidInFuel {
  side: BourseSide;
  shares: readonly BourseShare[];
  ledger: BourseLedger;
}

/** A book and every execution are confined to exactly one market. */
function sameMarket(a: BourseMarket, b: BourseMarket): boolean {
  return a.placeId === b.placeId && a.maturityMs === b.maturityMs &&
    a.base === b.base && a.quote === b.quote;
}

function live(order: BourseOrder, atMs: number): boolean {
  if (order.duration === 'immediate' || order.placedAtMs > atMs ||
      (order.maturityMs !== null && atMs >= order.maturityMs)) return false;
  const issue = orderIssue(order, true);
  if (issue) throw new RangeError(issue.code);
  return atMs - order.placedAtMs < order.duration * EXCHANGE_HOUR_MS;
}

function liveOrders(market: BourseMarket, orders: readonly BourseOrder[], atMs: number): BourseOrder[] {
  amount(atMs);
  const seen = new Set<string>();
  return orders.filter((order) => {
    if (!sameMarket(market, order) || !live(order, atMs)) return false;
    if (seen.has(order.id)) throw new RangeError('duplicate_order');
    seen.add(order.id);
    return true;
  });
}

function orderAge(a: BourseOrder, b: BourseOrder): number {
  return compare(a.placedAtMs, b.placedAtMs) || compare(a.id, b.id);
}

function priority(a: BourseOrder, b: BourseOrder): number {
  const price = compare(a.limitMicros, b.limitMicros);
  return (a.side === 'sell' ? price : -price) || orderAge(a, b);
}

/** A half-tick above budget rounds up, so the upper bound is exclusive. */
function affordable(baseMt: number, priceMicros: number, budgetMt: number): number {
  const cap = (amount(budgetMt) * SCALE + SCALE / 2n - 1n) / BigInt(priceMicros);
  return cap < BigInt(baseMt) ? safe(cap) : baseMt;
}

export interface BourseRequest extends BoursePair {
  maturityMs: number | null;
  playerId: string;
  side: BourseSide;
  baseMt: number;
  atMs: number;
  limitMicros?: number;
}

interface MatchStep {
  maker: BourseOrder;
  baseMt: number;
  quoteMt: number;
}

function walk(
  request: BourseRequest & { placeId: string }, orders: readonly BourseOrder[], ownerId: string,
): { ok: true; steps: MatchStep[]; baseMt: number; quoteMt: number; capped: boolean } | BourseRefusal {
  const { side, baseMt, limitMicros, atMs, playerId } = request;
  const buy = side === 'buy';
  const makers = liveOrders(request, orders, atMs).filter((o) => o.side !== side).sort(priority);
  const budget = buy && limitMicros !== undefined ? bourseQuoteMt(baseMt, limitMicros) : null;
  const steps: MatchStep[] = [];
  let left = baseMt, total = 0;
  let capped = false;
  for (const maker of makers) {
    const price = maker.limitMicros;
    if (!left || (limitMicros !== undefined && (buy ? price > limitMicros : price < limitMicros))) break;
    const size = Math.min(left, maker.baseMt);
    const taken = budget === null ? size : affordable(size, price, budget - total);
    capped = taken < size;
    if (!taken) break;
    const paid = bourseQuoteMt(taken, price);
    if (!paid) continue;
    if (maker.playerId === playerId) return { ok: false, code: 'self_match', conflictingOrderId: maker.id };
    if (maker.depot.kind === 'place' && maker.playerId !== ownerId) return { ok: false, code: 'invalid_depot' };
    if (paid > Number.MAX_SAFE_INTEGER - total) return { ok: false, code: 'overflow' };
    steps.push({ maker, baseMt: taken, quoteMt: paid });
    total += paid;
    left -= taken;
    // Never re-post against the same maker to round a second time.
    if (capped) break;
  }
  return { ok: true, steps, baseMt: baseMt - left, quoteMt: total, capped };
}

export interface BourseLast extends BourseMarket {
  priceMicros: number;
  atMs: number;
}

export interface BoursePayer {
  playerId: string;
  depot: BourseDepot;
  bondMt: number;
}

/** Private settlement data. The buyer receives base, the seller receives quote. */
export interface BourseFill extends BourseMarket {
  incomingOrderId: string;
  restingOrderId: string;
  ownerId: string;
  atMs: number;
  priceMicros: number;
  baseMt: number;
  quoteMt: number;
  feeBp: number;
  baseFeeMt: number;
  quoteFeeMt: number;
  buyer: BoursePayer;
  seller: BoursePayer;
}

export interface BourseOrderChange {
  orderId: string;
  remaining: BourseOrder | null;
  cancelledMt: number;
  released: BourseLock;
}

export type BourseMatch = BourseRefusal | {
  ok: true;
  fills: BourseFill[];
  incoming: BourseOrderChange;
  makers: BourseOrderChange[];
  last: BourseLast | null;
};

function payment(order: BourseOrder, priorMt: number, spentMt: number): BoursePayer {
  const { playerId, depot } = order;
  const bondMt = bourseBondMt(priorMt, depot) - bourseBondMt(priorMt - spentMt, depot);
  return { playerId, depot, bondMt };
}

function change(order: BourseOrder, filledMt: number, paidMt: number, capped = false): BourseOrderChange {
  const { resource, principalMt } = bourseLock(order);
  const unspent = principalMt - paidMt;
  const left = order.baseMt - filledMt;
  let keep = capped || order.duration === 'immediate' ? 0 : left;
  if (order.side === 'buy') keep = affordable(keep, order.limitMicros, unspent);
  if (!bourseQuoteMt(keep, order.limitMicros)) keep = 0;
  const remaining = keep ? { ...order, baseMt: keep } : null;
  const held = remaining && bourseLock(remaining);
  const released = lock(resource, unspent - (held?.principalMt ?? 0),
    bourseBondMt(unspent, order.depot) - (held?.bondMt ?? 0));
  return { orderId: order.id, remaining, cancelledMt: left - keep, released };
}

function marketOf({ placeId, base, quote, maturityMs }: BourseMarket): BourseMarket {
  return { placeId, base, quote, maturityMs };
}

export function matchBourseOrder(
  incoming: BourseOrder, orders: readonly BourseOrder[], ownerId: string,
  previous: BourseLast | null = null, feeBp = BOURSE_HOUSE_BP,
): BourseMatch {
  const issue = validateBourseOrder(incoming);
  if (issue) return issue;
  if (!validId(ownerId) || orders.some((o) => o.id === incoming.id)) return { ok: false, code: 'invalid_order' };
  if (incoming.depot.kind === 'place' && incoming.playerId !== ownerId) return { ok: false, code: 'invalid_depot' };
  const atMs = incoming.placedAtMs;
  const plan = walk({ ...incoming, atMs }, orders, ownerId);
  if (!plan.ok) return plan;
  const market = marketOf(incoming);
  const fills: BourseFill[] = [], makers: BourseOrderChange[] = [];
  const buy = incoming.side === 'buy';
  let available = bourseLock(incoming).principalMt;
  let last = previous && sameMarket(previous, market) ? previous : null;
  for (const { maker, baseMt, quoteMt } of plan.steps) {
    const spent = buy ? quoteMt : baseMt;
    const otherSpent = buy ? baseMt : quoteMt;
    const taker = payment(incoming, available, spent);
    const other = payment(maker, bourseLock(maker).principalMt, otherSpent);
    const buyer = buy ? taker : other, seller = buy ? other : taker;
    available -= spent;
    makers.push(change(maker, baseMt, otherSpent));
    last = { ...market, priceMicros: maker.limitMicros, atMs };
    fills.push({
      ...last, incomingOrderId: incoming.id, restingOrderId: maker.id, ownerId, buyer, seller, baseMt, quoteMt, feeBp,
      baseFeeMt: bourseHouseFeeMt(baseMt, buyer.playerId, ownerId, feeBp),
      quoteFeeMt: bourseHouseFeeMt(quoteMt, seller.playerId, ownerId, feeBp),
    });
  }
  const update = change(incoming, plan.baseMt, buy ? plan.quoteMt : plan.baseMt, plan.capped);
  return { ok: true, fills, makers, incoming: update, last };
}

export interface BourseLevel {
  priceMicros: number;
  baseMt: number;
}

function levels(orders: BourseOrder[]): BourseLevel[] {
  const out: BourseLevel[] = [];
  for (const order of orders.sort(priority)) {
    const last = out.at(-1);
    if (last && last.priceMicros === order.limitMicros) last.baseMt = add(last.baseMt, order.baseMt);
    else out.push({ priceMicros: order.limitMicros, baseMt: order.baseMt });
  }
  return out;
}

function lastPrice(market: BourseMarket, last: BourseLast | null, atMs: number) {
  if (!natural(atMs) || !last || !sameMarket(market, last) || last.atMs > atMs) return null;
  if (!natural(last.atMs) || !natural(last.priceMicros) || !last.priceMicros) throw new RangeError('invalid_trade');
  return { priceMicros: last.priceMicros, ageMs: atMs - last.atMs };
}

export function bourseBook(
  market: BourseMarket, orders: readonly BourseOrder[], last: BourseLast | null, atMs: number,
) {
  const active = liveOrders(market, orders, atMs);
  return {
    bids: levels(active.filter((o) => o.side === 'buy')),
    asks: levels(active.filter((o) => o.side === 'sell')),
    last: lastPrice(market, last, atMs),
  };
}

export interface BourseExecution {
  baseMt: number;
  quoteMt: number;
  averageMicros: number | null;
  feeResource: ResourceId;
  feeMt: number;
  feeBp: number;
  blocked: BourseRefusal['code'] | null;
}

/** Walk individual orders, since a level total can round differently. */
export function bourseExecution(
  request: BourseRequest & { placeId: string }, orders: readonly BourseOrder[], ownerId: string,
): BourseExecution {
  const { side, playerId, limitMicros, atMs, maturityMs } = request;
  const buy = side === 'buy';
  const empty: BourseExecution = {
    baseMt: 0, quoteMt: 0, averageMicros: null, feeResource: buy ? request.base : request.quote,
    feeMt: 0, feeBp: playerId === ownerId ? 0 : BOURSE_HOUSE_BP, blocked: null,
  };
  if (![playerId, ownerId, request.placeId].every(validId)) return { ...empty, blocked: 'invalid_order' };
  if (!natural(atMs) || (maturityMs !== null && (!natural(maturityMs) || maturityMs <= atMs))) {
    return { ...empty, blocked: 'invalid_time' };
  }
  const issue = validateTerms({
    ...request, limitMicros: limitMicros === undefined ? BOURSE_PRICE_SCALE : limitMicros,
  }, true);
  if (issue) return { ...empty, blocked: issue.code };
  const plan = walk(request, orders, ownerId);
  if (!plan.ok) return { ...empty, blocked: plan.code };
  const { baseMt, quoteMt } = plan;
  const average = baseMt ? halfUp(BigInt(quoteMt) * SCALE, BigInt(baseMt)) : null;
  if (average !== null && average > MAX) return { ...empty, blocked: 'overflow' };
  const averageMicros = average === null ? null : safe(average);
  const feeMt = plan.steps.reduce((sum, step) =>
    add(sum, bourseHouseFeeMt(buy ? step.baseMt : step.quoteMt, playerId, ownerId)), 0);
  return { ...empty, baseMt, quoteMt, averageMicros, feeMt };
}

export interface BourseGoods {
  resource: ResourceId;
  amountMt: number;
}

export interface BourseTrip {
  distanceMilliPc: number;
  durationMilliDays: number;
  fuel: { resource: PropulsionResource; amountMt: number };
  tolls: readonly BourseGoods[];
}

export interface BoursePlace {
  placeId: string;
  ownerId: string;
  visited: boolean;
  open: boolean;
  orders: readonly BourseOrder[];
  last: BourseLast | null;
  trip: BourseTrip | null;
}

export interface BourseRow extends BourseExecution {
  placeId: string;
  last: { priceMicros: number; ageMs: number } | null;
  trip: BourseTrip | null;
}

function tripCosts(trip: BourseTrip | null): BourseTrip | null {
  if (!trip) return null;
  const { distanceMilliPc, durationMilliDays, fuel, tolls } = trip;
  if (![distanceMilliPc, durationMilliDays, fuel.amountMt].every(natural) || !PROPULSION_RESOURCES.includes(fuel.resource) ||
      !tolls.every((t) => isExchangeResource(t.resource) && natural(t.amountMt))) throw new RangeError('invalid_trip');
  return {
    distanceMilliPc, durationMilliDays, fuel: { resource: fuel.resource, amountMt: fuel.amountMt },
    tolls: tolls.map(({ resource, amountMt }) => ({ resource, amountMt })),
  };
}

export function compareBoursePlaces(
  request: BourseRequest, places: readonly BoursePlace[], sortBy: 'price' | 'distance' = 'price',
  series?: ReadonlyMap<string, number>,
): BourseRow[] {
  const rows: BourseRow[] = [];
  for (const { placeId, ownerId, visited, open, orders, last, trip } of places) {
    if (!open || (!visited && ownerId !== request.playerId)) continue;
    const market = { ...request, placeId, maturityMs: series?.get(placeId) ?? request.maturityMs };
    rows.push({
      placeId, ...bourseExecution(market, orders, ownerId),
      last: lastPrice(market, last, request.atMs), trip: tripCosts(trip),
    });
  }
  return rows.sort((a, b) => {
    const tie = compare(a.placeId, b.placeId);
    if (sortBy === 'distance') {
      if (!a.trip || !b.trip) return a.trip ? -1 : b.trip ? 1 : tie;
      return compare(a.trip.distanceMilliPc, b.trip.distanceMilliPc) || tie;
    }
    if (!a.baseMt || !b.baseMt) return a.baseMt ? -1 : b.baseMt ? 1 : tie;
    const delta = BigInt(a.quoteMt) * BigInt(b.baseMt) - BigInt(b.quoteMt) * BigInt(a.baseMt);
    const order = delta < 0n ? -1 : delta > 0n ? 1 : 0;
    return (request.side === 'buy' ? order : -order) || tie;
  });
}

/** Titles and liens are lots within a single signed position, never separate balances. */
export interface BourseTitle {
  id: string;
  playerId: string;
  atMs: number;
  amountMt: number;
}

export interface BourseLien {
  id: string;
  playerId: string;
  depotId: string;
  dueAtMs: number;
  amountMt: number;
  bondMt: number;
}

export interface BourseLedger {
  placeId: string;
  resource: ResourceId;
  maturityMs: number | null;
  vaultMt: number;
  titles: readonly BourseTitle[];
  liens: readonly BourseLien[];
}

export interface BourseRelease {
  lienId: string;
  playerId: string;
  depotId: string;
  principalMt: number;
  bondMt: number;
}

export interface BoursePosting {
  ledger: BourseLedger;
  released: BourseRelease[];
}

function titleAge(a: BourseTitle, b: BourseTitle): number {
  return compare(a.atMs, b.atMs) || compare(a.id, b.id);
}

function dueFirst(a: BourseLien, b: BourseLien): number {
  return compare(a.dueAtMs, b.dueAtMs) || compare(a.id, b.id);
}

function checked(ledger: BourseLedger): BourseLedger {
  if (!validId(ledger.placeId) || !isExchangeResource(ledger.resource) ||
      (ledger.maturityMs !== null && !natural(ledger.maturityMs))) throw new RangeError('invalid_ledger');
  const ids = new Set<string>(), balances = new Map<string, number>();
  let total = 0n;
  function record(lot: BourseTitle | BourseLien, sign: 1 | -1) {
    if (!validId(lot.id) || !validId(lot.playerId) || ids.has(lot.id) || !lot.amountMt) {
      throw new RangeError('invalid_lot');
    }
    ids.add(lot.id);
    const previous = balances.get(lot.playerId) ?? 0;
    if (previous > 0 && sign < 0) throw new RangeError('unnetted_position');
    const delta = amount(lot.amountMt) * BigInt(sign);
    balances.set(lot.playerId, safe(BigInt(previous) + delta));
    total += delta;
  }
  for (const title of ledger.titles) {
    if (!natural(title.atMs)) throw new RangeError('invalid_title');
    record(title, 1);
  }
  for (const lien of ledger.liens) {
    if (!validId(lien.depotId) || lien.depotId === ledger.placeId || !natural(lien.dueAtMs) ||
        !natural(lien.bondMt) || lien.bondMt > lien.amountMt) throw new RangeError('invalid_lien');
    record(lien, -1);
  }
  if (total !== amount(ledger.vaultMt)) throw new RangeError('unbalanced_vault');
  return ledger;
}

export function boursePosition(ledger: BourseLedger, playerId: string): number {
  let balance = 0n;
  for (const t of ledger.titles) if (t.playerId === playerId) balance += amount(t.amountMt);
  for (const l of ledger.liens) if (l.playerId === playerId) balance -= amount(l.amountMt);
  return safe(balance);
}

/** Recheck every pair pledging this title after a net, deadline or write-off. */
export function bourseTitleCover(
  ledger: BourseLedger, playerId: string, orders: readonly BourseOrder[], atMs: number,
) {
  amount(atMs);
  const total = Math.max(0, boursePosition(ledger, playerId));
  let availableTitleMt = total;
  const cancelOrderIds: string[] = [];
  const pledges = orders.filter((o) => o.playerId === playerId && o.depot.kind === 'title' &&
    o.placeId === ledger.placeId && o.maturityMs === ledger.maturityMs &&
    (o.side === 'sell' ? o.base : o.quote) === ledger.resource && live(o, atMs));
  for (const order of pledges.sort(orderAge)) {
    const needed = bourseLock(order).principalMt;
    if (needed > availableTitleMt) cancelOrderIds.push(order.id);
    else availableTitleMt -= needed;
  }
  return { reservedMt: total - availableTitleMt, availableTitleMt, cancelOrderIds };
}

function proportion(total: number, part: number, whole: number): number {
  return safe(amount(total) * amount(part) / amount(whole));
}

/** bondMt covers the negative leg(s) before netting. Apply per depot lot. */
export function netBoursePosition(positionMt: number, deltaMt: number, bondMt: number) {
  if (!Number.isSafeInteger(positionMt) || !Number.isSafeInteger(deltaMt)) throw new RangeError('invalid_position');
  const debt = BigInt(Math.max(0, -positionMt)) + BigInt(Math.max(0, -deltaMt));
  if (amount(bondMt) > debt) throw new RangeError('invalid_bond');
  const next = safe(BigInt(positionMt) + BigInt(deltaMt));
  const lockMt = Math.max(0, -next);
  const releasedMt = safe(debt - BigInt(lockMt));
  const releasedBondMt = debt ? safe(BigInt(bondMt) * BigInt(releasedMt) / debt) : 0;
  return { positionMt: next, lockMt, bondMt: bondMt - releasedBondMt, releasedMt, releasedBondMt };
}

function takeTitles(
  titles: readonly BourseTitle[], wantedMt: number, playerId?: string, newestFirst = false,
) {
  const remaining: BourseTitle[] = [], taken: BourseTitle[] = [];
  if (!wantedMt) return { remaining: [...titles], taken };
  let left = wantedMt;
  const ordered = [...titles].sort(titleAge);
  if (newestFirst) ordered.reverse();
  for (const title of ordered) {
    if (!left || (playerId !== undefined && playerId !== title.playerId)) {
      remaining.push(title);
      continue;
    }
    const amountMt = Math.min(left, title.amountMt);
    taken.push({ ...title, amountMt });
    if (amountMt < title.amountMt) remaining.push({ ...title, amountMt: title.amountMt - amountMt });
    left -= amountMt;
  }
  if (left) throw new RangeError('insufficient_title');
  return { remaining, taken };
}

function release(lien: BourseLien, principalMt: number, bondMt: number): BourseRelease {
  return { lienId: lien.id, playerId: lien.playerId, depotId: lien.depotId, principalMt, bondMt };
}

export interface BourseTrade {
  tradeId: string;
  fill: BourseFill;
}

/** Only the batch's private copies are mutable. Each exhausted lot is skipped once. */
function lotQueues<T extends { playerId: string; amountMt: number }>(
  opening: readonly T[], priority: (a: T, b: T) => number,
) {
  const lots: T[] = [];
  const queues = new Map<string, { lots: T[]; head: number }>();
  function append(lot: T) {
    let queue = queues.get(lot.playerId);
    if (!queue) {
      queue = { lots: [], head: 0 };
      queues.set(lot.playerId, queue);
    }
    queue.lots.push(lot);
    lots.push(lot);
  }
  for (const lot of [...opening].sort(priority)) append({ ...lot });

  function first(playerId: string) {
    const queue = queues.get(playerId);
    if (!queue) return undefined;
    while (queue.lots[queue.head]?.amountMt === 0) queue.head++;
    return queue.lots[queue.head];
  }
  return { append, first, remaining: () => lots.filter((lot) => lot.amountMt > 0) };
}

interface BourseLeg {
  tradeId: string;
  payer: BoursePayer;
  recipientId: string;
  grossMt: number;
  feeMt: number;
}

/** One payment in goods uses the same netting and title priority whether
 * it is a trade leg, an option premium or the return of vaulted cover. */
function postPayments(
  ledger: BourseLedger, atMs: number, ownerId: string, legs: readonly BourseLeg[], timeScale = 1,
): BoursePosting {
  checked(ledger);
  if (!legs.length) return { ledger, released: [] };
  const dueAtMs = ledger.maturityMs ?? exchangeDeadline(atMs, 24 * BOURSE_DELIVERY_DAYS, timeScale);
  if (!natural(atMs) || !natural(dueAtMs) || dueAtMs <= atMs) throw new RangeError('invalid_time');
  let vaultMt = ledger.vaultMt;
  const released: BourseRelease[] = [];
  const liens = lotQueues(ledger.liens, dueFirst);
  const titles = lotQueues(ledger.titles, titleAge);

  function debit(holder: string, wantedMt: number) {
    let left = wantedMt;
    while (left) {
      const title = titles.first(holder);
      if (!title) break;
      const used = Math.min(left, title.amountMt);
      title.amountMt -= used;
      left -= used;
    }
    return wantedMt - left;
  }

  function credit(holder: string, receivedMt: number, id: string) {
    let left = receivedMt;
    while (left) {
      const lien = liens.first(holder);
      if (!lien) break;
      const net = netBoursePosition(-lien.amountMt, left, lien.bondMt);
      released.push(release(lien, net.releasedMt, net.releasedBondMt));
      lien.amountMt = net.lockMt;
      lien.bondMt = net.bondMt;
      left -= net.releasedMt;
    }
    if (left) titles.append({ id, playerId: holder, atMs, amountMt: left });
  }

  // A world debit must not net away another fill's already pledged title.
  for (const { payer, grossMt } of legs) {
    if (payer.depot.kind === 'title' && debit(payer.playerId, grossMt) !== grossMt) {
      throw new RangeError('insufficient_title');
    }
  }

  for (const { tradeId, payer, recipientId, grossMt, feeMt } of legs) {
    const { depot, playerId, bondMt } = payer;
    if (depot.kind === 'place') {
      vaultMt = add(vaultMt, grossMt);
    } else if (depot.kind === 'world') {
      const net = netBoursePosition(debit(playerId, grossMt), -grossMt, bondMt);
      const lien: BourseLien = {
        id: tradeId + '/lien', playerId, depotId: depot.bodyId, dueAtMs,
        amountMt: net.lockMt, bondMt: net.bondMt,
      };
      if (net.releasedMt) released.push(release(lien, net.releasedMt, net.releasedBondMt));
      if (net.lockMt) liens.append(lien);
    }
    credit(recipientId, grossMt - feeMt, tradeId + '/title');
    credit(ownerId, feeMt, tradeId + '/fee');
  }
  return {
    ledger: checked({ ...ledger, vaultMt, titles: titles.remaining(), liens: liens.remaining() }),
    released,
  };
}

function fillLeg({ tradeId, fill }: BourseTrade, base: boolean): BourseLeg {
  return {
    tradeId, payer: base ? fill.seller : fill.buyer,
    recipientId: base ? fill.buyer.playerId : fill.seller.playerId,
    grossMt: base ? fill.baseMt : fill.quoteMt,
    feeMt: base ? fill.baseFeeMt : fill.quoteFeeMt,
  };
}

function postLegs(
  ledger: BourseLedger, trades: readonly BourseTrade[], base: boolean, timeScale: number, paid?: BoursePaidInFuel,
): BoursePosting {
  if (!trades.length) return { ledger: checked(ledger), released: [] };
  const { atMs, ownerId } = trades[0]!.fill;
  const legs = trades.map((trade, i) => {
    const leg = fillLeg(trade, base);
    if (!paid || (paid.side === 'sell') !== base) return leg;
    const share = paid.shares[i]!;
    return { ...leg, payer: { ...leg.payer, bondMt: share.goodBondMt }, grossMt: share.goodMt, feeMt: share.goodFeeMt };
  });
  return postPayments(ledger, atMs, ownerId, legs.filter((leg) => leg.grossMt), timeScale);
}

/** The fuel part of the incoming payment, in its own ledger. It has its own
 * bond, fee, delivery and deadline, like any other good. */
function postFuel(trades: readonly BourseTrade[], paid: BoursePaidInFuel, timeScale: number): BoursePosting {
  const { side, shares, ledger } = paid;
  const first = trades[0]?.fill;
  if (!first || shares.length !== trades.length || ledger.placeId !== first.placeId ||
      ledger.maturityMs !== first.maturityMs || ledger.resource === first.base || ledger.resource === first.quote) {
    throw new RangeError('wrong_ledger');
  }
  const legs = trades.map((trade, i) => {
    const leg = fillLeg(trade, side === 'sell');
    const share = shares[i]!;
    return {
      ...leg, tradeId: leg.tradeId + '/fuel', payer: { ...leg.payer, bondMt: share.fuelBondMt },
      grossMt: share.fuelMt, feeMt: share.fuelFeeMt,
    };
  });
  return postPayments(ledger, first.atMs, first.ownerId, legs.filter((leg) => leg.grossMt), timeScale);
}

function validPayment(payer: BoursePayer, grossMt: number, fill: BourseFill): boolean {
  const { depot, bondMt } = payer;
  if (!validDepot(depot, fill.placeId) || !natural(bondMt)) return false;
  if (depot.kind === 'place' && fill.ownerId !== payer.playerId) return false;
  const minimum = depot.kind === 'world' ? amount(grossMt) * BigInt(BOURSE_BOND_BP) / BP : 0n;
  return BigInt(bondMt) >= minimum && bondMt <= bourseBondMt(grossMt, depot);
}

/** Settle the entire match in one call, with stable trade IDs in execution order. */
export function settleBourseFills(
  trades: readonly BourseTrade[], base: BourseLedger, quote: BourseLedger, timeScale = 1, paid?: BoursePaidInFuel,
): { base: BoursePosting; quote: BoursePosting; fuel?: BoursePosting } {
  const first = trades[0]?.fill;
  const ids = new Set<string>(), makers = new Set<string>();
  for (const { fill, tradeId } of trades) {
    if (base.resource !== fill.base || quote.resource !== fill.quote || fill.base >= fill.quote ||
        [base, quote].some((l) => l.placeId !== fill.placeId || l.maturityMs !== fill.maturityMs)) {
      throw new RangeError('wrong_ledger');
    }
    if (!first || fill.incomingOrderId !== first.incomingOrderId || fill.ownerId !== first.ownerId ||
        fill.atMs !== first.atMs || fill.feeBp !== first.feeBp || ids.has(tradeId) || makers.has(fill.restingOrderId)) {
      throw new RangeError('invalid_batch');
    }
    ids.add(tradeId);
    makers.add(fill.restingOrderId);
    const { buyer, seller, baseMt, quoteMt, priceMicros, ownerId, feeBp } = fill;
    if (![tradeId, buyer.playerId, seller.playerId, ownerId].every(validId) ||
        buyer.playerId === seller.playerId || !natural(fill.atMs) || !quoteMt ||
        (fill.maturityMs !== null && fill.atMs >= fill.maturityMs) ||
        bourseQuoteMt(baseMt, priceMicros) !== quoteMt ||
        !validPayment(seller, baseMt, fill) || !validPayment(buyer, quoteMt, fill) ||
        fill.baseFeeMt !== bourseHouseFeeMt(baseMt, buyer.playerId, ownerId, feeBp) ||
        fill.quoteFeeMt !== bourseHouseFeeMt(quoteMt, seller.playerId, ownerId, feeBp)) {
      throw new RangeError('invalid_fill');
    }
  }
  return {
    base: postLegs(base, trades, true, timeScale, paid), quote: postLegs(quote, trades, false, timeScale, paid),
    ...(paid && trades.length && { fuel: postFuel(trades, paid, timeScale) }),
  };
}

function requireSpot(ledger: BourseLedger) {
  if (ledger.maturityMs !== null) throw new RangeError('pending_maturity');
}

function findLien(ledger: BourseLedger, lienId: string): BourseLien {
  requireSpot(ledger);
  const lien = checked(ledger).liens.find((l) => l.id === lienId);
  if (!lien) throw new RangeError('unknown_lien');
  return lien;
}

function replaceLien(ledger: BourseLedger, lien: BourseLien, vaultMt = ledger.vaultMt): BourseLedger {
  const liens = ledger.liens.map((l) => l.id === lien.id ? lien : l).filter((l) => l.amountMt > 0);
  return checked({ ...ledger, vaultMt, liens });
}

/** Isolate a partial load so later loss touches only that parcel's collateral. */
export function splitBourseLien(
  ledger: BourseLedger, lienId: string, parcelId: string, amountMt: number,
): BourseLedger {
  const lien = findLien(ledger, lienId);
  if (!natural(amountMt) || !amountMt || amountMt >= lien.amountMt) throw new RangeError('invalid_amount');
  const bondMt = proportion(lien.bondMt, amountMt, lien.amountMt);
  const rest = { ...lien, amountMt: lien.amountMt - amountMt, bondMt: lien.bondMt - bondMt };
  const liens = ledger.liens.map((l) => l.id === lienId ? rest : l);
  return checked({ ...ledger, liens: [...liens, { ...lien, id: parcelId, amountMt, bondMt }] });
}

export function deliverBourse(
  ledger: BourseLedger, lienId: string, amountMt: number,
): BoursePosting {
  const lien = findLien(ledger, lienId);
  if (!natural(amountMt) || !amountMt || amountMt > lien.amountMt) throw new RangeError('invalid_amount');
  const net = netBoursePosition(-lien.amountMt, amountMt, lien.bondMt);
  const next = { ...lien, amountMt: net.lockMt, bondMt: net.bondMt };
  return {
    ledger: replaceLien(ledger, next, add(ledger.vaultMt, amountMt)),
    released: [release(lien, 0, net.releasedBondMt)],
  };
}

export function withdrawBourse(
  ledger: BourseLedger, playerId: string, wantedMt: number, reservedMt = 0,
) {
  requireSpot(ledger);
  checked(ledger);
  amount(wantedMt);
  amount(reservedMt);
  const balance = boursePosition(ledger, playerId);
  const available = balance > reservedMt ? balance - reservedMt : 0;
  const withdrawnMt = Math.min(available, ledger.vaultMt, wantedMt);
  const { remaining } = takeTitles(ledger.titles, withdrawnMt, playerId);
  const next = { ...ledger, vaultMt: ledger.vaultMt - withdrawnMt, titles: remaining };
  return { ledger: checked(next), withdrawnMt };
}

export interface BourseClaim extends BourseLock {
  lienId: string;
  titleId: string;
  playerId: string;
  depotId: string;
}

/** One chronological sweep. Replaying a closed deadline emits no claims. */
export function closeBourseDeadlines(ledger: BourseLedger, atMs: number) {
  requireSpot(ledger);
  checked(ledger);
  amount(atMs);
  const claims: BourseClaim[] = [];
  if (!ledger.liens.some((l) => l.dueAtMs <= atMs)) return { ledger, claims };
  const titles = [...ledger.titles].sort(titleAge);
  const liens: BourseLien[] = [];
  let index = 0;
  for (const lien of [...ledger.liens].sort(dueFirst)) {
    if (lien.dueAtMs > atMs) {
      liens.push(lien);
      continue;
    }
    let paid = 0, allocated = 0;
    while (paid < lien.amountMt) {
      const title = titles[index];
      if (!title) throw new RangeError('unbalanced_vault');
      const principal = Math.min(lien.amountMt - paid, title.amountMt);
      paid += principal;
      const bond = proportion(lien.bondMt, paid, lien.amountMt);
      claims.push({
        lienId: lien.id, titleId: title.id, playerId: title.playerId, depotId: lien.depotId,
        ...lock(ledger.resource, principal, bond - allocated),
      });
      allocated = bond;
      if (title.amountMt === principal) index++;
      else titles[index] = { ...title, amountMt: title.amountMt - principal };
    }
  }
  return { ledger: checked({ ...ledger, titles: titles.slice(index), liens }), claims };
}

/** The ship burns the entire identified parcel. Its replacement remains due. */
export function allocateBourseLoss(
  ledger: BourseLedger, lienId: string, freeMt: number, reward: BourseGoods | null = null,
) {
  const lien = findLien(ledger, lienId);
  amount(freeMt);
  if (reward && (!isExchangeResource(reward.resource) || !natural(reward.amountMt))) {
    throw new RangeError('invalid_reward');
  }
  const fromBondMt = Math.min(lien.amountMt, lien.bondMt);
  const fromStockMt = Math.min(lien.amountMt - fromBondMt, freeMt);
  const writeOffMt = lien.amountMt - fromBondMt - fromStockMt;
  const { remaining, taken } = takeTitles(ledger.titles, writeOffMt, undefined, true);
  const next = { ...lien, amountMt: lien.amountMt - writeOffMt, bondMt: lien.bondMt - fromBondMt };
  return {
    ledger: replaceLien({ ...ledger, titles: remaining }, next),
    burnedMt: lien.amountMt, fromBondMt, fromStockMt, freeMt: freeMt - fromStockMt,
    writeOffMt, writeOffs: taken, returnedReward: reward,
  };
}

/** Move a whole dated resource to spot once. Existing voyages keep their
 * own clocks and physical parcels. New ones start at the promised instant
 * even if a sleeping worker catches up several days later. */
export function matureBourse(
  spot: BourseLedger, forward: BourseLedger, atMs: number, timeScale = 1,
): BoursePosting {
  requireSpot(spot);
  const maturity = forward.maturityMs;
  if (maturity === null || forward.placeId !== spot.placeId || forward.resource !== spot.resource) {
    throw new RangeError('wrong_ledger');
  }
  if (!natural(atMs) || atMs < maturity) throw new RangeError('pending_maturity');
  checked(spot);
  checked(forward);
  const dueAtMs = exchangeDeadline(maturity, BOURSE_DELIVERY_DAYS * 24, timeScale);
  const titles = lotQueues([...spot.titles, ...forward.titles], titleAge);
  const released: BourseRelease[] = [], liens: BourseLien[] = [];
  const incoming = forward.liens.map((lot) => ({ ...lot, dueAtMs }));
  for (const prior of [...spot.liens, ...incoming].sort(dueFirst)) {
    let paid = 0;
    while (paid < prior.amountMt) {
      const title = titles.first(prior.playerId);
      if (!title) break;
      const used = Math.min(prior.amountMt - paid, title.amountMt);
      paid += used;
      title.amountMt -= used;
    }
    const net = netBoursePosition(-prior.amountMt, paid, prior.bondMt);
    if (paid) released.push(release(prior, paid, net.releasedBondMt));
    if (net.lockMt) liens.push({ ...prior, amountMt: net.lockMt, bondMt: net.bondMt });
  }
  const vaultMt = add(spot.vaultMt, forward.vaultMt);
  return { ledger: checked({ ...spot, titles: titles.remaining(), liens, vaultMt }), released };
}

/** A destroyed site is the only early exit. Close only its liens within
 * this date. Never let a future claim compete with the spot queue. */
export function recoverBourseForward(ledger: BourseLedger, lost: string) {
  checked(ledger);
  if (ledger.maturityMs === null || !validId(lost)) throw new RangeError('wrong_ledger');
  const whole = ledger.placeId === lost;
  const result = closeBourseDeadlines({
    ...ledger, maturityMs: null,
    liens: ledger.liens.map((l) => whole || l.depotId === lost ? { ...l, dueAtMs: 0 } : l),
  }, 0);
  const vaulted = whole ? result.ledger.titles : [];
  const next = whole ? { ...ledger, vaultMt: 0, titles: [], liens: [] }
    : { ...result.ledger, maturityMs: ledger.maturityMs };
  return { ledger: checked(next), claims: result.claims, vaulted };
}

export type BourseOptionKind = 'call' | 'put';
export interface BourseOption extends BoursePair {
  id: string;
  placeId: string;
  kind: BourseOptionKind;
  writerId: string;
  writerDepot: BourseDepot;
  holderId: string | null;
  listed: boolean;
  baseMt: number;
  strikeMicros: number;
  premium: BourseGoods;
  writtenAtMs: number;
  expiresAtMs: number;
}

function premiumAmount(premium: BourseGoods) {
  if (!isExchangeResource(premium.resource)) throw new RangeError('invalid_resource');
  if (!natural(premium.amountMt) || !premium.amountMt || premium.amountMt > BOURSE_MAX_MT) {
    throw new RangeError('invalid_premium');
  }
}

function optionLeg(o: BourseOption, writer: boolean, depot: BourseDepot) {
  if (!validDepot(depot, o.placeId)) throw new RangeError('invalid_depot');
  const base = (o.kind === 'call') === writer;
  const principal = base ? o.baseMt : bourseQuoteMt(o.baseMt, o.strikeMicros);
  return lock(base ? o.base : o.quote, principal, bourseBondMt(principal, depot));
}

/** The writer's collateral is independent of every later premium.
 * A title used as writer cover is removed from the vault for the entire
 * life of the option. A claim on an undelivered parcel could be lost. */
export function bourseOptionLock(o: BourseOption): BourseLock {
  if (![o.id, o.writerId, o.placeId].every(validId) || !['call', 'put'].includes(o.kind) ||
      typeof o.listed !== 'boolean' ||
      (o.holderId !== null && (!validId(o.holderId) || o.holderId === o.writerId)) ||
      (o.holderId === null && !o.listed)) throw new RangeError('invalid_option');
  if (!natural(o.writtenAtMs) || !natural(o.expiresAtMs) || o.expiresAtMs <= o.writtenAtMs) {
    throw new RangeError('invalid_time');
  }
  const problem = validateTerms({ ...o, side: 'sell', limitMicros: o.strikeMicros }, false);
  if (problem) throw new RangeError(problem.code);
  premiumAmount(o.premium);
  return optionLeg(o, true, o.writerDepot);
}

/** At issue the current owner alone can debit the place's own stock.
 * The same test cannot be repeated after a change of government. */
export function writeBourseOption(o: BourseOption, ownerId: string): BourseLock {
  if (o.holderId !== null || !o.listed) throw new RangeError('invalid_option');
  validOptionPayer(o, o.writerId, ownerId, o.writerDepot);
  return bourseOptionLock(o);
}

function activeOption(o: BourseOption, atMs: number) {
  const cover = bourseOptionLock(o);
  if (!natural(atMs) || atMs < o.writtenAtMs) throw new RangeError('invalid_time');
  if (atMs >= o.expiresAtMs) throw new RangeError('option_expired');
  return cover;
}

/** The right ends at the exact boundary, with no automatic exercise
 * and no reversal of premium payments. The caller consumes the live row. */
export function expireBourseOption(o: BourseOption, atMs: number): BourseLock | null {
  const held = bourseOptionLock(o);
  if (!natural(atMs)) throw new RangeError('invalid_time');
  return atMs >= o.expiresAtMs ? held : null;
}

function optionHolder(o: BourseOption, playerId: string, atMs: number) {
  activeOption(o, atMs);
  if (!o.holderId || playerId !== o.holderId) throw new RangeError('not_holder');
}

/** A resale can change only the price of the whole right. The original
 * writer, premium resource, strike, collateral and expiry stay fixed. */
export function listBourseOption(o: BourseOption, playerId: string, priceMt: number, atMs: number) {
  optionHolder(o, playerId, atMs);
  if (o.listed) throw new RangeError('already_listed');
  const premium = { resource: o.premium.resource, amountMt: priceMt };
  premiumAmount(premium);
  return { ...o, listed: true, premium };
}

export function cancelBourseListing(o: BourseOption, playerId: string, atMs: number) {
  activeOption(o, atMs);
  if (!o.listed || playerId !== (o.holderId ?? o.writerId)) throw new RangeError('not_listed');
  return o.holderId ? { ...o, listed: false } : null;
}

function validOptionPayer(o: BourseOption, playerId: string, ownerId: string, depot: BourseDepot) {
  if (![playerId, ownerId].every(validId)) throw new RangeError('invalid_order');
  if (!validDepot(depot, o.placeId) || (depot.kind === 'place' && playerId !== ownerId)) {
    throw new RangeError('invalid_depot');
  }
}

/** Price the exact leg before touching either the store or title lots.
 * A holder may use any free spot title for an immediate payment. */
export function bourseOptionPayment(
  o: BourseOption, action: 'buy' | 'exercise', playerId: string, depot: BourseDepot, ownerId: string, atMs: number,
) {
  validOptionPayer(o, playerId, ownerId, depot);
  if (action === 'exercise') {
    optionHolder(o, playerId, atMs);
    return optionLeg(o, false, depot);
  }
  activeOption(o, atMs);
  if (!o.listed) throw new RangeError('not_listed');
  if (o.writerId === playerId || o.holderId === playerId) throw new RangeError('self_match');
  const { resource, amountMt } = o.premium;
  return lock(resource, amountMt, bourseBondMt(amountMt, depot));
}

/** Pay a single gross premium immediately in the named resource. Remote
 * payment makes a normal bonded spot debt, never an instant teleport. */
export function buyBourseOption(
  o: BourseOption, playerId: string, depot: BourseDepot, ownerId: string, atMs: number, ledger: BourseLedger,
  paymentId: string, timeScale = 1, fuel?: { split: BourseSplit; ledger: BourseLedger },
) {
  const held = bourseOptionPayment(o, 'buy', playerId, depot, ownerId, atMs);
  const { resource, amountMt } = o.premium;
  if (!validId(paymentId)) throw new RangeError('invalid_order');
  if (ledger.placeId !== o.placeId || ledger.resource !== resource) throw new RangeError('wrong_ledger');
  requireSpot(ledger);
  const recipientId = o.holderId ?? o.writerId;
  const split = fuel?.split.fuel ? fuel.split : null;
  if (split && (split.good.resource !== resource || split.fuel!.resource !== fuel!.ledger.resource ||
      fuel!.ledger.placeId !== o.placeId || split.good.principalMt > amountMt)) throw new RangeError('wrong_ledger');
  if (fuel) requireSpot(fuel.ledger);
  const grossMt = split ? split.good.principalMt : amountMt;
  const feeMt = bourseHouseFeeMt(grossMt, recipientId, ownerId);
  const bondMt = split ? split.good.bondMt : held.bondMt;
  const leg = (tradeId: string, gross: number, fee: number, bond: number): BourseLeg[] => gross
    ? [{ tradeId, payer: { playerId, depot, bondMt: bond }, recipientId, grossMt: gross, feeMt: fee }] : [];
  const posting = postPayments(ledger, atMs, ownerId, leg(paymentId + '/premium', grossMt, feeMt, bondMt), timeScale);
  const fuelMt = split ? split.fuel!.principalMt : 0;
  const fuelFeeMt = bourseHouseFeeMt(fuelMt, recipientId, ownerId);
  const fuelPosting = split ? postPayments(fuel!.ledger, atMs, ownerId,
    leg(paymentId + '/premium/fuel', fuelMt, fuelFeeMt, split.fuel!.bondMt), timeScale) : undefined;
  return {
    next: { ...o, holderId: playerId, listed: false }, recipientId, grossMt, feeMt, held, posting,
    fuel: split ? { resource: split.fuel!.resource, grossMt: fuelMt, feeMt: fuelFeeMt, posting: fuelPosting! } : null,
  };
}

/** Strike the whole deal at the immutable price, even after a transfer
 * of the place. The writer's on-site collateral has already left stock
 * (or the vault) and cannot require the new owner's permission to pay. */
export function exerciseBourseOption(
  o: BourseOption, playerId: string, depot: BourseDepot, ownerId: string, atMs: number, exerciseId: string,
  base: BourseLedger, quote: BourseLedger, timeScale = 1, fuel?: { split: BourseSplit; ledger: BourseLedger },
) {
  const held = bourseOptionPayment(o, 'exercise', playerId, depot, ownerId, atMs);
  if (!validId(exerciseId) || exerciseId === o.id) throw new RangeError('invalid_order');
  if (base.placeId !== o.placeId || quote.placeId !== o.placeId ||
      base.resource !== o.base || quote.resource !== o.quote) throw new RangeError('wrong_ledger');
  requireSpot(base);
  requireSpot(quote);
  const writer: BoursePayer = {
    playerId: o.writerId, bondMt: bourseOptionLock(o).bondMt,
    depot: o.writerDepot.kind === 'world' ? o.writerDepot : { kind: 'place' },
  };
  const holder = { playerId, depot, bondMt: held.bondMt };
  const buyer = o.kind === 'call' ? holder : writer, seller = o.kind === 'call' ? writer : holder;
  const quoteMt = bourseQuoteMt(o.baseMt, o.strikeMicros);
  const fill: BourseFill = {
    placeId: o.placeId, maturityMs: null, base: o.base, quote: o.quote,
    restingOrderId: o.id, incomingOrderId: exerciseId, ownerId, buyer, seller, atMs,
    priceMicros: o.strikeMicros, baseMt: o.baseMt, quoteMt, feeBp: BOURSE_HOUSE_BP,
    baseFeeMt: bourseHouseFeeMt(o.baseMt, buyer.playerId, ownerId),
    quoteFeeMt: bourseHouseFeeMt(quoteMt, seller.playerId, ownerId),
  };
  const trades = [{ tradeId: exerciseId, fill }];
  const side: BourseSide = o.kind === 'call' ? 'buy' : 'sell';
  let paid: BoursePaidInFuel | undefined;
  if (fuel?.split.fuel) {
    const { resource, principalMt } = fuel.split.good;
    if (resource !== held.resource || principalMt > held.principalMt || fuel.ledger.resource !== fuel.split.fuel.resource ||
        fuel.split.fuel.principalMt < bourseFuelMt(held.principalMt - principalMt, fuel.split.rate)) {
      throw new RangeError('invalid_fuel');
    }
    requireSpot(fuel.ledger);
    paid = { side, shares: shareBourseFills([fill], side, fuel.split), ledger: fuel.ledger };
  }
  return {
    held, fill, side, shares: paid?.shares,
    base: postLegs(base, trades, true, timeScale, paid), quote: postLegs(quote, trades, false, timeScale, paid),
    ...(paid && { fuel: postFuel(trades, paid, timeScale) }),
  };
}

/** Return a writer's vaulted title to the spot ledger. A debt incurred
 * meanwhile must net before the writer can withdraw the remainder. */
export function returnBourseTitleCover(o: BourseOption, ledger: BourseLedger, atMs: number): BoursePosting {
  requireSpot(ledger);
  const held = bourseOptionLock(o);
  if (o.writerDepot.kind !== 'title' || ledger.placeId !== o.placeId || ledger.resource !== held.resource) {
    throw new RangeError('wrong_ledger');
  }
  return postPayments(ledger, atMs, o.writerId, [{
    tradeId: o.id + '/release', payer: { playerId: o.writerId, depot: { kind: 'place' }, bondMt: 0 },
    recipientId: o.writerId, grossMt: held.principalMt, feeMt: 0,
  }]);
}
