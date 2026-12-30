/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §9/§12 | docs/BALANCE_LOG.md Round 56 | docs/DAT.md §14.98 */
/**
 * What a tonne of each food is worth for each people, who eats what, and how
 * long a store of food lasts. Residents, crews, guests, travellers, the
 * exchange and every forecast read this file. A quantity called "meals" is in
 * real meals: tonnes of the fine food of the people who eats it. Pure rules.
 */
import { FOOD_RESOURCES } from './resources.js';
import type { People } from './types.js';

export type FoodId = 'food_1' | 'food_2' | 'food_3';
export const FOODS = FOOD_RESOURCES as readonly FoodId[];
/** The peoples who eat. */
export type Diner = Extract<People, 'human' | 'vess'>;
export const DINERS: readonly Diner[] = ['human', 'vess'];

/** Real meals in one tonne. The only table of these figures. [TUNE] */
export const FOOD_VALUE: Readonly<Record<FoodId, Readonly<Record<Diner, number>>>> = {
  food_1: { human: 0.75, vess: 0.75 },
  food_2: { human: 1, vess: 0.5 },
  food_3: { human: 0.5, vess: 1 },
};

/** The foods of a people, the best first: its fine food, the staple rations,
 * then the fine food of the other people. */
export function foodOrder(diner: Diner): FoodId[] {
  return [...FOODS].sort((a, b) => FOOD_VALUE[b][diner] - FOOD_VALUE[a][diner]);
}
export const FINE_FOOD: Readonly<Record<Diner, FoodId>> = { human: foodOrder('human')[0]!, vess: foodOrder('vess')[0]! };
/** The reserve food of everybody: the fine food of nobody. */
export const STAPLE_FOOD: FoodId = FOODS.find((food) => DINERS.every((diner) => FINE_FOOD[diner] !== food))!;
/** The people a food feeds best, or null when it serves both alike. */
export function bestFed(food: FoodId): Diner | null {
  return DINERS.find((diner) => FINE_FOOD[diner] === food) ?? null;
}
export const isFood = (resource: string): resource is FoodId => (FOODS as readonly string[]).includes(resource);

/** Tonnes of real meals, a day or in all. */
export type Meals = Record<Diner, number>;
export type FoodStock = Partial<Record<FoodId, number>>;
/** Tonnes of each food that each people eats. */
export type Plates = Record<Diner, FoodStock>;
export const mealsOf = (meals: Meals): number => meals.human + meals.vess;

/** Where a table takes its food. `draw` takes at most `tonnes` and returns what
 * it took. `offer` only reads what one more draw of `tonnes` would give. */
export interface Pantry {
  offer(food: FoodId, tonnes: number): number;
  draw(food: FoodId, tonnes: number, diner: Diner): number;
}
const DUST = 1e-12;
/** A store that loses less than this a day does not run out. */
const STILL = 1e-9;

/** The order at the table. Each people eats its fine food, then the staple
 * rations, shared by what each still lacks, then what the other people leaves
 * of its fine food. */
export function serveMeals(needs: Meals, pantry: Pantry): { served: Meals; eaten: Plates } {
  const lack: Meals = { human: Math.max(0, needs.human), vess: Math.max(0, needs.vess) };
  const eaten: Plates = { human: {}, vess: {} };
  const eat = (diner: Diner, food: FoodId, tonnes: number) => {
    if (!(tonnes > 0)) return;
    const taken = pantry.draw(food, tonnes, diner);
    if (!(taken > 0)) return;
    eaten[diner][food] = (eaten[diner][food] ?? 0) + taken;
    const left = lack[diner] - taken * FOOD_VALUE[food][diner];
    lack[diner] = left > DUST ? left : 0;
  };
  const wanted = (diner: Diner, food: FoodId) => lack[diner] / FOOD_VALUE[food][diner];
  for (const diner of DINERS) eat(diner, FINE_FOOD[diner], wanted(diner, FINE_FOOD[diner]));
  const staple: Meals = { human: wanted('human', STAPLE_FOOD), vess: wanted('vess', STAPLE_FOOD) };
  const asked = mealsOf(staple);
  if (asked > 0) {
    const share = Math.min(1, pantry.offer(STAPLE_FOOD, asked) / asked);
    for (const diner of DINERS) eat(diner, STAPLE_FOOD, staple[diner] * share);
  }
  for (const diner of DINERS) {
    const others = FINE_FOOD[diner === 'human' ? 'vess' : 'human'];
    eat(diner, others, wanted(diner, others));
  }
  return { served: { human: Math.max(0, needs.human) - lack.human, vess: Math.max(0, needs.vess) - lack.vess }, eaten };
}

/** A pantry of closed stores: what is taken leaves `left`. */
export function closedPantry(left: FoodStock): Pantry {
  return {
    offer: (food, tonnes) => Math.min(tonnes, Math.max(0, left[food] ?? 0)),
    draw(food, tonnes) {
      const taken = Math.min(tonnes, Math.max(0, left[food] ?? 0));
      left[food] = (left[food] ?? 0) - taken;
      return taken;
    },
  };
}

/** A pantry read as a flow: everything asked while a stock lasts, else what
 * arrives. `arrivals` is what each food receives a day, other uses deducted. */
export function flowingPantry(stock: FoodStock, arrivals: FoodStock = {}): Pantry {
  const left: FoodStock = { ...arrivals };
  const give = (food: FoodId, tonnes: number) =>
    (stock[food] ?? 0) > DUST ? tonnes : Math.min(tonnes, Math.max(0, left[food] ?? 0));
  return {
    offer: give,
    draw(food, tonnes) {
      const taken = give(food, tonnes);
      left[food] = (left[food] ?? 0) - taken;
      return taken;
    },
  };
}

const plate = (eaten: Plates, food: FoodId) => (eaten.human[food] ?? 0) + (eaten.vess[food] ?? 0);

/** How long a store of food lasts, for the meals needed each day and what each
 * food receives. `guests` are the crews that a world also feeds: they come after
 * its residents and stop eating here as soon as they cannot be fed in full. */
export interface MealOutlook {
  /** Days before one of the peoples lacks a part of its ration. */
  days: number;
  /** Days before no food is left in store, even when the arrivals still feed
   * everyone. Both are Infinity when it never happens. */
  emptyDays: number;
}
export function mealOutlook(stock: FoodStock, needs: Meals, arrivals: FoodStock = {}, guests?: Meals): MealOutlook {
  const left: FoodStock = {};
  for (const food of FOODS) left[food] = Math.max(0, stock[food] ?? 0);
  const bare = () => FOODS.every((food) => !(left[food]! > DUST));
  const result: MealOutlook = { days: Infinity, emptyDays: bare() ? 0 : Infinity };
  if (!(mealsOf(needs) > DUST)) return result;
  let days = 0;
  // Every step ends a store. A store can fill again and end a second time.
  for (let step = 0; step < 4 * FOODS.length; step++) {
    const pantry = flowingPantry(left, arrivals);
    const { served, eaten } = serveMeals(needs, pantry);
    if (mealsOf(served) < mealsOf(needs) * (1 - 1e-9)) {
      result.days = days;
      return result;
    }
    const visit = guests && mealsOf(guests) > DUST ? serveMeals(guests, pantry) : null;
    const fed = visit && mealsOf(visit.served) >= mealsOf(guests!) * (1 - 1e-9) ? visit.eaten : null;
    const net = (food: FoodId) => (arrivals[food] ?? 0) - plate(eaten, food) - (fed ? plate(fed, food) : 0);
    const span = Math.min(...FOODS.map((food) => (left[food]! > DUST && net(food) < -STILL ? left[food]! / -net(food) : Infinity)));
    if (span === Infinity) return result;
    for (const food of FOODS) {
      const rest = left[food]! + net(food) * span;
      left[food] = rest > DUST ? rest : 0;
    }
    days += span;
    if (result.emptyDays === Infinity && bare()) result.emptyDays = days;
  }
  result.days = days;
  return result;
}
/** Days of meals at fixed needs and arrivals. The supply alarm follows
 * changing harvests and residents with the same table in supplyOutlook. */
export function mealDays(stock: FoodStock, needs: Meals, arrivals: FoodStock = {}, guests?: Meals): number {
  return mealOutlook(stock, needs, arrivals, guests).days;
}

/** How well the harvest of a day feeds each people: the served share of its
 * ration, or, once everyone is fed, how many such days the harvest holds. A
 * people who eats nothing counts as fed. */
export function localBalance(harvest: FoodStock, needs: Meals): Meals {
  const { served } = serveMeals(needs, closedPantry({ ...harvest }));
  const share = (diner: Diner) => (needs[diner] > DUST ? served[diner] / needs[diner] : 1);
  if (DINERS.some((diner) => share(diner) < 1 - 1e-9)) return { human: share('human'), vess: share('vess') };
  const days = mealsOf(needs) > DUST ? mealDays(harvest, needs) : 1;
  return { human: days, vess: days };
}

/** Tonnes of one food that fit in a reserve of `days` of real meals, beside
 * what it already holds. */
export function foodRoom(stock: FoodStock, needs: Meals, days: number, food: FoodId): number {
  if (!(mealsOf(needs) > 0) || mealDays(stock, needs) >= days) return 0;
  const holds = (tonnes: number) => mealDays({ ...stock, [food]: (stock[food] ?? 0) + tonnes }, needs) <= days * (1 + 1e-12);
  // The most anyone can eat of it: all the meals, at the lowest value.
  let low = 0, high = (days * mealsOf(needs)) / Math.min(...DINERS.map((diner) => FOOD_VALUE[food][diner]));
  if (holds(high)) return high;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (holds(middle)) low = middle; else high = middle;
  }
  return low;
}

/** What a group takes for `days` from a store, each people served in the order
 * of the table. `short` is what is missing, in real meals. */
export function packMeals(stock: FoodStock, needs: Meals, days = 1): { draw: FoodStock; plates: Plates; short: number } {
  const load: Meals = { human: needs.human * days, vess: needs.vess * days };
  const { served, eaten } = serveMeals(load, closedPantry({ ...stock }));
  const draw: FoodStock = {};
  for (const food of FOODS) {
    const tonnes = plate(eaten, food);
    if (tonnes > 0) draw[food] = tonnes;
  }
  const short = mealsOf(load) - mealsOf(served);
  return { draw, plates: eaten, short: short > 1e-9 ? short : 0 };
}
