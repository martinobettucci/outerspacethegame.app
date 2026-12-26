/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §10/§12 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * The Forged are built in a workshop, wear out and are overhauled. Pure rules.
 *
 * Fuel cells and coolant are the energy of a chassis in service: without them it
 * goes on standby and wakes when supplied. Silicon is its spare parts: without
 * them it keeps working and wears out faster. Both apply, and neither stands in
 * for the other. A worn chassis waits for an overhaul. It never dies of wear.
 */
import { efficiency } from './formulas.js';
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
/** Chassis a full workshop builds or overhauls in a day, by level. [TUNE] */
export const WORKSHOP_CHASSIS_PER_DAY = [4, 10, 20] as const;
/** Longest standing order. */
export const CHASSIS_ORDER_MAX = 10_000;

type Bill = Partial<Record<ResourceId, number>>;
type Store = Readonly<Partial<Record<ResourceId, number>>>;

/** Work of the active workshops of a world in one day, staffing included. */
export function chassisCapacity(workshops: readonly { level: number; workforce: number }[], population: number): number {
  return Math.floor(workshops.reduce((sum, w) => {
    const level = Math.min(3, Math.max(1, w.level)) as 1 | 2 | 3;
    const optimal = jobsOptimal('workshop', level, population);
    if (!(w.workforce > 0) || optimal <= 0) return sum;
    return sum + WORKSHOP_CHASSIS_PER_DAY[level - 1]! * efficiency(w.workforce / optimal);
  }, 0) + 1e-9);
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
    const limit = Math.floor((store[key] ?? 0) / tons + 1e-9);
    if (limit < count) { count = limit; hold = key; }
  }
  return { count, hold };
};

/** One day of a workshop: overhauls first, then the standing order. A chassis is
 * paid whole on the day it is finished, and nothing is taken for the others.
 * `reserve` is silicon that only feeds people. */
export function workshopDay(day: {
  worn: number; order: number; capacity: number; stock: Store; room: number; reserve?: number;
}): WorkshopDay {
  const store: Bill = { ...day.stock, silicon: Math.max(0, (day.stock.silicon ?? 0) - (day.reserve ?? 0)) };
  const bill: Bill = {};
  const pay = (cost: Bill, count: number) => {
    for (const [key, tons] of Object.entries(cost) as [ResourceId, number][]) {
      if (count <= 0) continue;
      store[key] = (store[key] ?? 0) - tons * count;
      bill[key] = (bill[key] ?? 0) + tons * count;
    }
  };
  const worn = Math.floor(day.worn + 1e-9);
  if (day.capacity <= 0) return { overhauled: 0, built: 0, bill, hold: worn > 0 || day.order > 0 ? 'workshop' : null };
  const fix = affordable(OVERHAUL_COST, store, Math.min(worn, day.capacity));
  pay(OVERHAUL_COST, fix.count);
  const left = day.capacity - fix.count;
  const room = Math.max(0, Math.floor(day.room));
  const make = affordable(CHASSIS_COST, store, Math.min(day.order, left, room));
  pay(CHASSIS_COST, make.count);
  const hold = fix.hold ?? make.hold ?? (day.order > room && left > room ? 'room' : null);
  return { overhauled: fix.count, built: make.count, bill, hold };
}

/** The census after the day of the workshop. */
export function serviceChassis(r: Residents, day: Pick<WorkshopDay, 'overhauled' | 'built'>): Residents {
  const back = Math.min(day.overhauled, r.forged.seniors);
  return { ...r, forged: { children: 0, actives: r.forged.actives + back + day.built, seniors: r.forged.seniors - back } };
}
