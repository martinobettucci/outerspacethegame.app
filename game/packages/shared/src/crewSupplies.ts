/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/BALANCE_LOG.md Round 35 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/**
 * What a person needs each day, according to their people, and how a closed
 * reserve empties under a given watch. Ships read this table now. Worlds will
 * read the same one for their residents (O2.39). Pure functions, no clock.
 */
import { POP_NEEDS_PER_1000_PER_DAY } from './formulas.js';
import { OXYGEN_PER_1000_PER_DAY } from './popv2.js';
import { FOOD_RESOURCES, type ResourceId } from './resources.js';
import { PEOPLES, type People } from './types.js';

/** Reserves kept aboard for the crew, apart from the drive tank and the hold. */
export const SUPPLY_KEYS = ['food', 'cultured', 'water', 'oxygen', 'cells', 'silicon'] as const;
export type SupplyKey = (typeof SUPPLY_KEYS)[number];
/** Reserves whose end is fatal. The Forged stop, they do not die. */
export type VitalKey = 'food' | 'cultured' | 'water' | 'oxygen';
export type Supplies = Record<SupplyKey, number>;

/** Tonnes aboard. A missing oxygen slot is a hull older than its air reserve:
 * it does not limit the crew. Any other missing slot is empty. */
export type Stores = { food: number; water: number; oxygen?: number | null }
  & Partial<Record<'cultured' | 'cells' | 'silicon', number>>;

/** People drawing on one reserve. Fractions carry the saving of a fitting. */
export type Watch = Record<People, number>;

/** One ration of food or water, the same aboard as on a world. */
export const RATION_T_PER_DAY = POP_NEEDS_PER_1000_PER_DAY.food / 1000;

/** Tonnes per person and per game day. [TUNE] */
export const PEOPLE_NEEDS: Readonly<Record<People, Readonly<Supplies>>> = {
  human: { food: RATION_T_PER_DAY, cultured: 0, water: POP_NEEDS_PER_1000_PER_DAY.water / 1000,
    oxygen: OXYGEN_PER_1000_PER_DAY / 1000, cells: 0, silicon: 0 },
  forged: { food: 0, cultured: 0, water: 0.0003, oxygen: 0, cells: 0.00025, silicon: 0 },
  vess: { food: 0, cultured: 0.0008, water: 0.0008, oxygen: 0.0003, cells: 0, silicon: 0 },
};
/** Vess without cultured meals: ordinary food made edible with silicon. [TUNE] */
export const VESS_EMERGENCY: Readonly<Supplies> = {
  ...PEOPLE_NEEDS.vess, cultured: 0, food: RATION_T_PER_DAY, silicon: 0.0001,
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

/** Needs of the whole watch on its normal diet, over `days`. */
export function crewNeeds(watch: Watch, days = 1): Supplies {
  const need = (key: SupplyKey) =>
    days * PEOPLES.reduce((sum, people) => sum + watch[people] * PEOPLE_NEEDS[people][key], 0);
  return { food: need('food'), cultured: need('cultured'), water: need('water'),
    oxygen: need('oxygen'), cells: need('cells'), silicon: need('silicon') };
}

/** Room of each reserve for `days`. A Vess also has room for the emergency
 * diet, so that ordinary food and silicon can stand in for missing meals. */
export function supplyRoom(watch: Watch, days: number): Supplies {
  const room = crewNeeds(watch, days);
  room.food += watch.vess * VESS_EMERGENCY.food * days;
  room.silicon += watch.vess * VESS_EMERGENCY.silicon * days;
  return room;
}

/** Reserve of a resource for this watch, or null when nobody aboard uses it.
 * Cultured meals go to the Vess first, and feed humans when no Vess is aboard. */
export function supplySlot(resource: ResourceId, watch: Watch): SupplyKey | null {
  if (resource === 'food_3' && watch.vess > 0) return 'cultured';
  if ((FOOD_RESOURCES as readonly string[]).includes(resource)) {
    return watch.human + watch.vess > 0 ? 'food' : null;
  }
  if (resource === 'water') return crewSize(watch) > 0 ? 'water' : null;
  if (resource === 'oxygen') return watch.human + watch.vess > 0 ? 'oxygen' : null;
  if (resource === 'fuel_cells') return watch.forged > 0 ? 'cells' : null;
  if (resource === 'silicon') return watch.vess > 0 ? 'silicon' : null;
  return null;
}

/** What a host lays out each day for one people. Later menus replace the
 * earlier ones: a Vess eats cultured meals, else the emergency diet. */
export interface Course { family: readonly ResourceId[]; tonnes: number; kind: 'food' | 'water' | 'oxygen' | 'cells' | 'silicon' }
export function hostMenus(people: People, heads: number, air: boolean): Course[][] {
  const course = (diet: Readonly<Supplies>, food: readonly ResourceId[]): Course[] => ([
    { kind: 'food', family: food, tonnes: heads * (diet.food + diet.cultured) },
    { kind: 'water', family: ['water'], tonnes: heads * diet.water },
    { kind: 'oxygen', family: ['oxygen'], tonnes: air ? heads * diet.oxygen : 0 },
    { kind: 'cells', family: ['fuel_cells'], tonnes: heads * diet.cells },
    { kind: 'silicon', family: ['silicon'], tonnes: heads * diet.silicon },
  ] as Course[]).filter((c) => c.tonnes > 0);
  const ordinary = FOOD_RESOURCES.filter((r) => r !== 'food_3');
  return people === 'vess'
    ? [course(PEOPLE_NEEDS.vess, ['food_3']), course(VESS_EMERGENCY, ordinary)]
    : [course(PEOPLE_NEEDS[people], FOOD_RESOURCES)];
}
/** The Vess choose first: nothing else feeds them as well. */
export const TABLE_ORDER: readonly People[] = ['vess', 'human', 'forged'];

type Shelf = Supplies & { air: boolean };
function shelve(stores: Stores): Shelf {
  const amount = (value: number | null | undefined) => {
    const tonnes = Number(value ?? 0);
    return tonnes > EMPTY ? tonnes : 0;
  };
  return { food: amount(stores.food), cultured: amount(stores.cultured), water: amount(stores.water),
    oxygen: amount(stores.oxygen), cells: amount(stores.cells), silicon: amount(stores.silicon),
    air: stores.oxygen != null };
}

/** What each reserve loses per day as long as no reserve runs out. */
function phase(shelf: Shelf, watch: Watch) {
  const { human, forged, vess } = watch;
  const { human: h, forged: f, vess: v } = PEOPLE_NEEDS;
  const awake = forged > 0 && shelf.cells > 0 && shelf.water > 0;
  const living = human + vess > 0;
  const draw: Supplies = {
    food: 0, cultured: 0, silicon: 0,
    // An empty reserve gives nothing more. The others still empty at their own rate.
    water: shelf.water > 0 ? human * h.water + vess * v.water + (awake ? forged * f.water : 0) : 0,
    oxygen: shelf.oxygen > 0 ? human * h.oxygen + vess * v.oxygen : 0,
    cells: awake ? forged * f.cells : 0,
  };
  let lost: VitalKey | null = null;
  if (human > 0) {
    if (shelf.food > 0) draw.food += human * h.food;
    else if (shelf.cultured > 0) draw.cultured += human * h.food;
    else lost = 'food';
  }
  if (vess > 0) {
    if (shelf.cultured > 0) draw.cultured += vess * v.cultured;
    else if (shelf.food > 0 && shelf.silicon > 0) {
      draw.food += vess * VESS_EMERGENCY.food;
      draw.silicon += vess * VESS_EMERGENCY.silicon;
    } else lost ??= 'cultured';
  }
  if (living && !lost && !shelf.water) lost = 'water';
  if (living && !lost && shelf.air && !shelf.oxygen) lost = 'oxygen';
  return { draw, lost, awake, emergency: vess > 0 && !shelf.cultured && draw.silicon > 0 };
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
  /** The Vess are on ordinary food and silicon. */
  emergency: boolean;
  /** Tonnes drawn per day right now. */
  draw: Supplies;
  /** Days before a living member lacks a ration. Null without one. */
  lossDays: number | null;
  lossKey: VitalKey | null;
  /** Days before the Forged stop. Null without one, or once stopped. */
  standbyDays: number | null;
  standbyKey: 'cells' | 'water' | null;
  /** The first function that will be lost. */
  next: { kind: 'crew' | 'standby'; days: number; key: SupplyKey } | null;
}

/** Follow a closed reserve to the end. Every phase empties at least one slot. */
export function crewOutlook(stores: Stores, watch: Watch): CrewOutlook {
  const shelf = shelve(stores);
  const now = phase(shelf, watch);
  const result: CrewOutlook = {
    standby: watch.forged > 0 && !now.awake, emergency: now.emergency, draw: now.draw,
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

/** Reserve packed for a crew that has not chosen its provisions yet. */
export function starterStores(watch: Watch, days = STARTER_ALLOWANCE_DAYS): Supplies {
  return crewNeeds(watch, days);
}
