/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §138 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/BALANCE_LOG.md Round 35 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/**
 * What a person needs each day, according to their people, and how a closed
 * reserve empties under a given watch. Ships and worlds read the same table.
 * Food is needed in real meals and kept by kind (`meals.ts`). Pure functions,
 * no clock.
 */
import { POP_NEEDS_PER_1000_PER_DAY } from './formulas.js';
import {
  flowingPantry, foodOrder, foodRoom, FOODS, isFood, mealsOf, packMeals, serveMeals, type FoodId, type Meals, type Plates,
} from './meals.js';
import { OXYGEN_PER_1000_PER_DAY } from './popv2.js';
import type { ResourceId } from './resources.js';
import { PEOPLES, type People } from './types.js';

/** Reserves kept aboard for the crew, apart from the drive tank and the hold.
 * Each food keeps its kind. */
export const SUPPLY_KEYS = [...FOODS, 'water', 'oxygen', 'cells'] as const;
export type SupplyKey = FoodId | 'water' | 'oxygen' | 'cells';
export type Supplies = Record<SupplyKey, number>;
/** What a person needs, the three foods counted together in real meals. */
export const NEED_KEYS = ['food', 'water', 'oxygen', 'cells'] as const;
export type NeedKey = (typeof NEED_KEYS)[number];
export type Needs = Record<NeedKey, number>;
/** Reserves whose end is fatal. The Forged stop, they do not die. */
export type VitalKey = Exclude<NeedKey, 'cells'>;

/** Tonnes aboard. A missing oxygen slot is a hull older than its air reserve:
 * it does not limit the crew. Any other missing slot is empty. */
export type Stores = Partial<Record<Exclude<SupplyKey, 'oxygen'>, number>> & { oxygen?: number | null };

/** People drawing on one reserve. Fractions carry the saving of a fitting. */
export type Watch = Record<People, number>;

/** Per person and per game day: real meals for the food, tonnes for the rest. [TUNE] */
export const PEOPLE_NEEDS: Readonly<Record<People, Readonly<Needs>>> = {
  human: { food: POP_NEEDS_PER_1000_PER_DAY.food / 1000, water: POP_NEEDS_PER_1000_PER_DAY.water / 1000,
    oxygen: OXYGEN_PER_1000_PER_DAY / 1000, cells: 0 },
  forged: { food: 0, water: 0.0003, oxygen: 0, cells: 0.00025 },
  vess: { food: 0.0008, water: 0.0008, oxygen: 0.0003, cells: 0 },
};

/** Days packed for the first pilot, and for every crew at migration 116. [TUNE] */
export const STARTER_ALLOWANCE_DAYS = 200;

/** Below this many tonnes a reserve is empty. */
const EMPTY = 1e-12;

export function emptyWatch(): Watch {
  return { human: 0, forged: 0, vess: 0 };
}
export function watchOf(crew: Iterable<string>): Watch {
  const watch = emptyWatch();
  for (const people of crew) if (people in watch) watch[people as People]++;
  return watch;
}
export function crewSize(watch: Watch): number {
  return PEOPLES.reduce((sum, people) => sum + watch[people], 0);
}
export function scaleWatch(watch: Watch, factor: number): Watch {
  return { human: watch.human * factor, forged: watch.forged * factor, vess: watch.vess * factor };
}

/** Real meals of the watch over `days`, by people. */
export function crewMeals(watch: Watch, days = 1): Meals {
  return { human: days * watch.human * PEOPLE_NEEDS.human.food, vess: days * watch.vess * PEOPLE_NEEDS.vess.food };
}
/** Needs of the whole watch over `days`. The food is in real meals. */
export function crewNeeds(watch: Watch, days = 1): Needs {
  const need = (key: NeedKey) =>
    days * PEOPLES.reduce((sum, people) => sum + watch[people] * PEOPLE_NEEDS[people][key], 0);
  return { food: need('food'), water: need('water'), oxygen: need('oxygen'), cells: need('cells') };
}

/** Tonnes of a good that still fit in a reserve of `days`, beside what is
 * aboard. The three foods share one room, counted in days of real meals. */
export function supplyRoom(stores: Stores, watch: Watch, days: number, slot: SupplyKey): number {
  if (isFood(slot)) return foodRoom(stores, crewMeals(watch), days, slot);
  return Math.max(0, crewNeeds(watch, days)[slot] - (stores[slot] ?? 0));
}

/** Reserve of a resource for this watch, or null when nobody aboard uses it. */
export function supplySlot(resource: ResourceId, watch: Watch): SupplyKey | null {
  const living = watch.human + watch.vess > 0;
  if (isFood(resource)) return living ? resource : null;
  if (resource === 'water') return crewSize(watch) > 0 ? 'water' : null;
  if (resource === 'oxygen') return living ? 'oxygen' : null;
  if (resource === 'fuel_cells') return watch.forged > 0 ? 'cells' : null;
  return null;
}
/** The good that fills a reserve. */
export function supplyResource(slot: SupplyKey): ResourceId {
  return isFood(slot) ? slot : NEED_RESOURCE[slot];
}

/** What a host lays out each day for one people. Its food is given in real
 * meals: `foods` says what may be served, the best first. */
export interface Course { kind: NeedKey; tonnes: number }
export interface Menu { foods: readonly FoodId[]; courses: Course[] }
/** A guest eats its own fine food, else staple rations. The fine food of the
 * other people is served on the second round, once its own people has eaten. */
export function hostMenus(people: People, heads: number, air: boolean): Menu[] {
  const need = PEOPLE_NEEDS[people];
  const courses = NEED_KEYS.filter((kind) => kind !== 'oxygen' || air)
    .map((kind): Course => ({ kind, tonnes: heads * need[kind] })).filter((c) => c.tonnes > 0);
  if (people === 'forged') return [{ foods: [], courses }];
  const foods = foodOrder(people);
  return [{ foods: foods.slice(0, 2), courses }, { foods, courses }];
}
/** The order of the guests at the table of a host: who, and on which menu. */
export const TABLE_ORDER: readonly { people: People; menu: 0 | 1 }[] = [
  { people: 'vess', menu: 0 }, { people: 'human', menu: 0 }, { people: 'vess', menu: 1 }, { people: 'human', menu: 1 },
  { people: 'forged', menu: 0 },
];
/** The good behind each need but the food, which has three. */
export const NEED_RESOURCE: Readonly<Record<Exclude<NeedKey, 'food'>, ResourceId>> = {
  water: 'water', oxygen: 'oxygen', cells: 'fuel_cells',
};

type Shelf = Supplies & { air: boolean };
function shelve(stores: Stores): Shelf {
  const amount = (value: number | null | undefined) => {
    const tonnes = Number(value ?? 0);
    return tonnes > EMPTY ? tonnes : 0;
  };
  return { food_1: amount(stores.food_1), food_2: amount(stores.food_2), food_3: amount(stores.food_3),
    water: amount(stores.water), oxygen: amount(stores.oxygen), cells: amount(stores.cells), air: stores.oxygen != null };
}

/** What each reserve loses per day as long as no reserve runs out. */
function phase(shelf: Shelf, watch: Watch) {
  const { human, forged, vess } = watch;
  const { human: h, forged: f, vess: v } = PEOPLE_NEEDS;
  const awake = forged > 0 && shelf.cells > 0 && shelf.water > 0;
  const living = human + vess > 0;
  const needs = crewMeals(watch);
  const { eaten, served } = serveMeals(needs, flowingPantry(shelf));
  const plate = (food: FoodId) => (eaten.human[food] ?? 0) + (eaten.vess[food] ?? 0);
  const draw: Supplies = {
    food_1: plate('food_1'), food_2: plate('food_2'), food_3: plate('food_3'),
    // An empty reserve gives nothing more. The others still empty at their own rate.
    water: shelf.water > 0 ? human * h.water + vess * v.water + (awake ? forged * f.water : 0) : 0,
    oxygen: shelf.oxygen > 0 ? human * h.oxygen + vess * v.oxygen : 0,
    cells: awake ? forged * f.cells : 0,
  };
  let lost: VitalKey | null = null;
  if (living && mealsOf(served) < mealsOf(needs) * (1 - 1e-9)) lost = 'food';
  if (living && !lost && !shelf.water) lost = 'water';
  if (living && !lost && shelf.air && !shelf.oxygen) lost = 'oxygen';
  return { draw, lost, awake, eaten };
}

/** First day on which a drawn reserve reaches zero. */
function nextEdge(shelf: Shelf, draw: Supplies): number {
  return Math.min(...SUPPLY_KEYS.map((key) => (draw[key] > 0 ? shelf[key] / draw[key] : Infinity)));
}
function pass(shelf: Shelf, draw: Supplies, days: number) {
  for (const key of SUPPLY_KEYS) {
    if (!(draw[key] > 0)) continue;
    const left = shelf[key] - draw[key] * days;
    shelf[key] = left > EMPTY ? left : 0;
  }
}

export interface CrewOutlook {
  /** The Forged have stopped: no fuel cells, or no coolant. */
  standby: boolean;
  /** Tonnes of each food that each people eats per day right now. */
  eaten: Plates;
  /** Tonnes drawn per day right now. */
  draw: Supplies;
  /** Days before a living member lacks a ration. Null without one. */
  lossDays: number | null;
  lossKey: VitalKey | null;
  /** Days before the Forged stop. Null without one, or once stopped. */
  standbyDays: number | null;
  standbyKey: 'cells' | 'water' | null;
  /** The first function that will be lost. */
  next: { kind: 'crew' | 'standby'; days: number; key: NeedKey } | null;
}

/** Follow a closed reserve to the end. Every phase empties at least one slot. */
export function crewOutlook(stores: Stores, watch: Watch): CrewOutlook {
  const shelf = shelve(stores);
  const now = phase(shelf, watch);
  const result: CrewOutlook = {
    standby: watch.forged > 0 && !now.awake, eaten: now.eaten, draw: now.draw,
    lossDays: null, lossKey: null, standbyDays: null, standbyKey: null, next: null,
  };
  let days = 0;
  for (let i = 0; i <= SUPPLY_KEYS.length; i++) {
    const { draw, lost, awake } = phase(shelf, watch);
    if (watch.forged > 0 && !awake && !result.standby && result.standbyDays === null) {
      result.standbyDays = days;
      result.standbyKey = shelf.cells > 0 ? 'water' : 'cells';
    }
    if (lost) {
      result.lossDays = days;
      result.lossKey = lost;
      break;
    }
    const step = nextEdge(shelf, draw);
    if (step === Infinity) break;
    pass(shelf, draw, step);
    days += step;
  }
  const { lossDays, lossKey, standbyDays, standbyKey } = result;
  if (lossKey && lossDays !== null && (standbyDays === null || lossDays <= standbyDays))
    result.next = { kind: 'crew', days: lossDays, key: lossKey };
  else if (standbyKey && standbyDays !== null)
    result.next = { kind: 'standby', days: standbyDays, key: standbyKey };
  return result;
}

/** The same reserve `days` later, whatever ran out in between. */
export function storesAfter(stores: Stores, watch: Watch, days: number): Supplies {
  const shelf = shelve(stores);
  let left = Math.max(0, days);
  for (let i = 0; i <= SUPPLY_KEYS.length && left > 0; i++) {
    const { draw } = phase(shelf, watch);
    const step = Math.min(left, nextEdge(shelf, draw));
    if (step === Infinity) break;
    pass(shelf, draw, step);
    left -= step;
  }
  const { air: _air, ...supplies } = shelf;
  return supplies;
}

/** Days before one reserve falls to `level`, or null if it never does. A reserve
 * that nobody opens yet starts to fall when the one before it runs out. */
export function daysUntil(stores: Stores, watch: Watch, key: SupplyKey, level: number): number | null {
  const shelf = shelve(stores);
  let days = 0;
  for (let i = 0; i <= SUPPLY_KEYS.length; i++) {
    if (shelf[key] <= level) return days;
    const { draw } = phase(shelf, watch);
    const step = nextEdge(shelf, draw);
    if (step === Infinity) return null;
    const wait = draw[key] > 0 ? (shelf[key] - level) / draw[key] : Infinity;
    if (wait <= step) return days + wait;
    pass(shelf, draw, step);
    days += step;
  }
  return null;
}

/** Members able to work a flight that leaves with these stores. */
export function activeCrew(stores: Stores, watch: Watch): number {
  return crewSize(watch) - (crewOutlook(stores, watch).standby ? watch.forged : 0);
}

/** Days during which the ship keeps every living member, and the Forged too
 * when the hull cannot fly without their hands. */
export function commandDays(stores: Stores, watch: Watch, needsForged: boolean) {
  const view = crewOutlook(stores, watch);
  const loss = view.lossKey ? { days: view.lossDays!, key: view.lossKey } : null;
  if (!needsForged || !watch.forged) return loss;
  const stop = view.standby
    ? { days: 0, key: (stores.cells ?? 0) > EMPTY ? 'water' as const : 'cells' as const }
    : view.standbyKey ? { days: view.standbyDays!, key: view.standbyKey } : null;
  return stop && (!loss || stop.days < loss.days) ? stop : loss;
}

/** Reserve packed for a crew that has not chosen its provisions yet: the fine
 * food of each people. */
export function starterStores(watch: Watch, days = STARTER_ALLOWANCE_DAYS): Supplies {
  const { water, oxygen, cells } = crewNeeds(watch, days);
  const { draw } = packMeals(Object.fromEntries(FOODS.map((food) => [food, Infinity])), crewMeals(watch), days);
  return { food_1: draw.food_1 ?? 0, food_2: draw.food_2 ?? 0, food_3: draw.food_3 ?? 0, water, oxygen, cells };
}
