/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §10/§12 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 | docs/DESIGN_GUIDE.md §3.2-v2 */
/**
 * The Forged are built in a workshop, wear out and are overhauled. Pure rules.
 *
 * Fuel cells and coolant are the energy of a chassis in service: without them it
 * goes on standby and wakes when supplied. Silicon is its spare parts: without
 * them it keeps working and wears out faster. Both apply, and neither stands in
 * for the other. A worn chassis waits for an overhaul. It never dies of wear.
 */
import { efficiency, EFFICIENCY_MU } from './formulas.js';
import { jobsOptimal } from './popv2.js';
import type { Residents } from './residents.js';
import type { ResourceId } from './resources.js';

/** Spare parts of a chassis in service, in tonnes of silicon a day. [TUNE] */
export const CHASSIS_PARTS_T = 0.0004;
/** Share of the chassis in service that wear out each day with all their parts,
 * then with none. [TUNE] */
export const WEAR_PER_DAY = { maintained: 0.01, neglected: 0.02 } as const;
/** Tonnes for one new chassis. The fuel cells are its energy. [TUNE] */
export const CHASSIS_COST = { steel_l: 0.12, silicon: 0.04, fuel_cells: 0.05 } as const;
/** Tonnes for one overhaul. Two overhauls cost more than one with a hundred days of
 * parts, so that upkeep pays (Round 39). [TUNE] */
export const OVERHAUL_COST = { steel_l: 0.04, silicon: 0.02 } as const;
/** Chassis a workshop builds or overhauls in a day at its best crew, by level. [TUNE] */
export const WORKSHOP_CHASSIS_PER_DAY = [4, 10, 20] as const;
/** Longest standing order. */
export const CHASSIS_ORDER_MAX = 10_000;

type Bill = Partial<Record<ResourceId, number>>;
type Store = Readonly<Partial<Record<ResourceId, number>>>;
type Workshops = readonly { level: number; workforce: number }[];

/** The workshop counts to one inhabitant, the thousandth of a unit, as the census
 * does. What is under one is no work. */
const toInhabitant = (units: number) => Math.floor(units * 1000 + 1e-6) / 1000;
const posts = (level: number, population: number) => {
  const held = Math.min(3, Math.max(1, level)) as 1 | 2 | 3;
  return { level: held, optimal: jobsOptimal('workshop', held, population) };
};

/** Work of the active workshops of a world in one day, staffing included. */
export function chassisCapacity(workshops: Workshops, population: number): number {
  return toInhabitant(workshops.reduce((sum, w) => {
    const { level, optimal } = posts(w.level, population);
    if (!(w.workforce > 0) || optimal <= 0) return sum;
    return sum + WORKSHOP_CHASSIS_PER_DAY[level - 1]! * efficiency(w.workforce / optimal);
  }, 0));
}

export interface WorkshopCrew {
  state: 'none' | 'empty' | 'small' | 'large' | 'best';
  /** Workers assigned, then the whole crew that works best. */
  crew: number;
  best: number;
}
/** How the crews of a world compare with the best one. `workforce` is what is
 * assigned and `hands` the share of it really held. Both whole crews around the
 * ideal count as the best. A workshop that is not at its best speaks for the
 * world, the one doing the least first. */
export function workshopCrew(workshops: Workshops, population: number, hands = 1): WorkshopCrew {
  const share = hands > 0 ? Math.min(1, hands) : 1;
  let spoken: WorkshopCrew = { state: 'none', crew: 0, best: 0 }, least = Infinity;
  for (const w of workshops) {
    const { optimal } = posts(w.level, population);
    const ideal = Math.round(EFFICIENCY_MU * optimal / share * 1e6) / 1e6;
    const crew = Math.max(0, w.workforce);
    const state = crew === 0 ? 'empty' : crew < Math.floor(ideal) ? 'small' : crew > Math.ceil(ideal) ? 'large' : 'best';
    const rank = state === 'empty' ? -1 : state === 'best' ? 2 : efficiency(crew * share / optimal);
    if (rank < least) { least = rank; spoken = { state, crew, best: Math.round(ideal) }; }
  }
  return spoken;
}

/** One day of wear. `maintained` is the share of the parts that were delivered. */
export function wearChassis(r: Residents, awake: number, maintained: number): Residents {
  const rate = WEAR_PER_DAY.neglected + (WEAR_PER_DAY.maintained - WEAR_PER_DAY.neglected) * Math.min(1, Math.max(0, maintained));
  // A chassis on standby does not wear.
  const worn = r.forged.actives * Math.min(1, Math.max(0, awake)) * rate;
  return { ...r, forged: { children: 0, actives: r.forged.actives - worn, seniors: r.forged.seniors + worn } };
}

export type ChassisHold = ResourceId | 'workshop' | 'room';
export interface WorkshopDay {
  overhauled: number;
  built: number;
  bill: Bill;
  /** What stops the next chassis, once the day is over. Null when nothing waits
   * or when the day was simply full. */
  hold: ChassisHold | null;
}
const affordable = (cost: Bill, store: Bill, wanted: number) => {
  let count = wanted, hold: ResourceId | null = null;
  for (const [key, tons] of Object.entries(cost) as [ResourceId, number][]) {
    const limit = toInhabitant((store[key] ?? 0) / tons);
    if (limit < count) { count = limit; hold = key; }
  }
  return { count, hold };
};

/** One day of a workshop: overhauls first, then the standing order. The work is
 * counted to the inhabitant and each part is paid in exact proportion on the day
 * it is done, never past the stock. `reserve` is silicon that only feeds people. */
export function workshopDay(day: {
  worn: number; order: number; capacity: number; stock: Store; room: number; reserve?: number;
}): WorkshopDay {
  const store: Bill = { ...day.stock, silicon: Math.max(0, (day.stock.silicon ?? 0) - (day.reserve ?? 0)) };
  const held: Bill = { ...store };
  const bill: Bill = {};
  const pay = (cost: Bill, count: number) => {
    if (count <= 0) return;
    for (const [key, tons] of Object.entries(cost) as [ResourceId, number][]) {
      // The last bit of a float must not take more than the store holds.
      const paid = Math.min(tons * count, store[key] ?? 0);
      store[key] = (store[key] ?? 0) - paid;
      bill[key] = (bill[key] ?? 0) + paid;
    }
  };
  const worn = toInhabitant(day.worn), order = toInhabitant(day.order), capacity = toInhabitant(day.capacity);
  if (capacity <= 0) return { overhauled: 0, built: 0, bill, hold: worn > 0 || order > 0 ? 'workshop' : null };
  const fix = affordable(OVERHAUL_COST, store, Math.min(worn, capacity));
  pay(OVERHAUL_COST, fix.count);
  const left = toInhabitant(capacity - fix.count);
  const room = Math.max(0, toInhabitant(day.room));
  const make = affordable(CHASSIS_COST, store, Math.min(order, left, room));
  pay(CHASSIS_COST, make.count);
  // The bill of two jobs is a sum of floats: it stays within what was there.
  for (const key of Object.keys(bill) as ResourceId[]) bill[key] = Math.min(bill[key]!, held[key] ?? 0);
  const hold = fix.hold ?? make.hold ?? (order > room && left > room ? 'room' : null);
  return { overhauled: fix.count, built: make.count, bill, hold };
}

/** The census after the day of the workshop. */
export function serviceChassis(r: Residents, day: Pick<WorkshopDay, 'overhauled' | 'built'>): Residents {
  const back = Math.min(day.overhauled, r.forged.seniors);
  return { ...r, forged: { children: 0, actives: r.forged.actives + back + day.built, seniors: r.forged.seniors - back } };
}
