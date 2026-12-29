/** @spec docs/BACKLOG.md#O5-44 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 | docs/DESIGN_SYSTEM_APP.md §14.193 | docs/MANUAL_PLAN.md §10.171 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 | docs/GAME_BOOK.md §10/§12 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 | docs/DESIGN_GUIDE.md §3.2-v2 */
/**
 * The Forged are built in a workshop, wear out, are overhauled and can be taken
 * apart there. Pure rules.
 *
 * Fuel cells and coolant are the energy of a chassis in service: without them it
 * goes on standby and wakes when supplied. Silicon is its spare parts: without
 * them it keeps working and wears out faster. Both apply, and neither stands in
 * for the other. A worn chassis waits for an overhaul. It never dies of wear.
 */
import { industryEfficiency, EFFICIENCY_MU } from './formulas.js';
import { jobsOptimal } from './popv2.js';
import { emptyResidents, type AgeMovements, type Residents } from './residents.js';
import type { ResourceId } from './resources.js';

/** Spare parts of a chassis in service, in tonnes of silicon a day. [TUNE] */
export const CHASSIS_PARTS_T = 0.0004;
/** Share of the chassis in service that wear out each day with all their parts,
 * then with none. [TUNE] */
export const WEAR_PER_DAY = { maintained: 0.01, neglected: 0.02 } as const;
/**
 * Worn share that calls for a workshop on the population desk. [TUNE]
 * A reading only. No effect on daily service or production.
 */
export const FORGED_WEAR_WARNING = 0.4;

type ChassisCounts = Pick<Residents['forged'], 'actives' | 'seniors'>;

/** Work in inhabitants. Round the total once, then give wear the remainder.
 * A forecast also knows how many chassis were actually built up to each date. */
export function forgedParts(counts: ChassisCounts, total = counts.actives + counts.seniors) {
  const all = Math.round(total * 1000);
  const service = Math.min(all, Math.round(counts.actives * 1000));
  return { total: all / 1000, inService: service / 1000, wornOut: (all - service) / 1000 };
}

/** A straight projection of today's net number leaving service. The graph
 * instead recalculates a share each day. Ignore subtraction noise when
 * today's wear is exactly offset by the work done. */
export function forgedPace(counts: ChassisCounts, day: AgeMovements['forged']) {
  const loss = Math.max(0, day.worn - day.overhauled - day.built);
  const falling = loss > 1e-9 && counts.actives > 0;
  const total = counts.actives + counts.seniors;
  const caughtUp = day.overhauled > 0 && day.overhauled >= day.worn - 1e-9;
  return {
    caughtUp,
    loss: falling ? loss : 0,
    daysLeft: falling ? Math.max(1, Math.ceil(counts.actives / loss - 1e-9)) : null,
    // Binary division can put an exact 40 % just below the threshold.
    warn: total > 0 && counts.seniors / total + Number.EPSILON >= FORGED_WEAR_WARNING && !caughtUp,
  };
}

/** Tonnes for one new chassis. The fuel cells are its energy. [TUNE] */
export const CHASSIS_COST = { steel_l: 0.12, silicon: 0.04, fuel_cells: 0.05 } as const;
/** Tonnes for one overhaul. Two overhauls cost more than one with a hundred days of
 * parts, so that upkeep pays (Round 39). [TUNE] */
export const OVERHAUL_COST = { steel_l: 0.04, silicon: 0.02 } as const;
/** Share of the steel and silicon of a chassis that recycling gives back. [TUNE] */
export const RECYCLE_SHARE = { inService: 0.5, worn: 0.25 } as const;
/** Chassis a workshop builds, overhauls or takes apart in a day at its best crew, by level. [TUNE] */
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
    return sum + WORKSHOP_CHASSIS_PER_DAY[level - 1]! * industryEfficiency(w.workforce / optimal);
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
    const output = industryEfficiency(crew * hands / optimal);
    const state = output === 0 ? 'empty' : crew < Math.floor(ideal) ? 'small' : crew > Math.ceil(ideal) ? 'large' : 'best';
    const rank = state === 'empty' ? -1 : state === 'best' ? 2 : output;
    if (rank < least) { least = rank; spoken = { state, crew, best: Math.round(ideal) }; }
  }
  return spoken;
}

/** One day of wear. `maintained` is the share of the parts that were delivered. */
export function chassisWearDay(r: Residents, awake: number, maintained: number): { residents: Residents; worn: number } {
  const rate = WEAR_PER_DAY.neglected + (WEAR_PER_DAY.maintained - WEAR_PER_DAY.neglected) * Math.min(1, Math.max(0, maintained));
  // A chassis on standby does not wear.
  const worn = r.forged.actives * Math.min(1, Math.max(0, awake)) * rate;
  const residents = { ...r, forged: { children: 0, actives: r.forged.actives - worn, seniors: r.forged.seniors + worn } };
  // Keep the flow itself. Subtracting two large worn counts can add a day to the reading.
  return { residents, worn };
}

export function wearChassis(r: Residents, awake: number, maintained: number): Residents {
  return chassisWearDay(r, awake, maintained).residents;
}

export type ChassisHold = ResourceId | 'workshop' | 'room';
/** What a recycling order takes and leaves on one day. */
export interface RecycleDay {
  worn: number;
  inService: number;
  /** Still to take after the day. Zero when nothing more can be taken. */
  left: number;
  /** Goods that come back to the store. */
  returns: Bill;
}
export interface WorkshopDay {
  overhauled: number;
  built: number;
  bill: Bill;
  /** What stops the next chassis, once the day is over. Null when nothing waits
   * or when the day was simply full. */
  hold: ChassisHold | null;
  /** Only with a recycling order. */
  recycled?: RecycleDay;
}
const affordable = (cost: Bill, store: Bill, wanted: number) => {
  let count = wanted, hold: ResourceId | null = null;
  for (const [key, tons] of Object.entries(cost) as [ResourceId, number][]) {
    const limit = toInhabitant((store[key] ?? 0) / tons);
    if (limit < count) { count = limit; hold = key; }
  }
  return { count, hold };
};

/** The chassis that can leave: all of them, but the world keeps its last
 * inhabitant (`hasResidents`). */
export function recycleLimit(forged: ChassisCounts, population: number): number {
  return Math.max(0, toInhabitant(Math.min(forged.actives + forged.seniors, population - 1)));
}

/** Who a number takes: the worn ones first, then those in service. */
export function recycleTake(count: number, forged: ChassisCounts, population: number) {
  const all = toInhabitant(Math.min(Math.max(0, count), recycleLimit(forged, population)));
  const worn = Math.min(all, toInhabitant(forged.seniors));
  return { worn, inService: toInhabitant(Math.min(all - worn, forged.actives)) };
}

/** Half of the steel and silicon of a chassis in service, a quarter of a worn
 * one. The fuel cells were its energy and never come back. */
export function recycleReturns(taken: { worn: number; inService: number }): Bill {
  const back: Bill = {};
  const share = taken.inService * RECYCLE_SHARE.inService + taken.worn * RECYCLE_SHARE.worn;
  if (share <= 0) return back;
  for (const [good, tons] of Object.entries(CHASSIS_COST) as [ResourceId, number][])
    if (good !== 'fuel_cells') back[good] = tons * share;
  return back;
}

/** Posts that a recycling leaves empty. Free adults take them first: only what
 * the adults left cannot hold is lost. */
export function recycleWorkersLost({ adults, posts, inService }: { adults: number; posts: number; inService: number }): number {
  const short = (hands: number) => Math.max(0, posts - Math.floor(hands + 1e-9));
  return short(adults - inService) - short(adults);
}

/** One day of a workshop. A recycling order comes first, or the overhauls would
 * repair the chassis that were to leave. Then the overhauls, then the standing
 * building order. One amount of work a day. The work is counted to the
 * inhabitant and each part is paid in exact proportion on the day it is done,
 * never past the stock. What recycling gives back is not spent the same day. */
export function workshopDay(day: {
  worn: number; order: number; capacity: number; stock: Store; room: number;
  recycle?: { order: number; inService: number; population: number };
}): WorkshopDay {
  const store: Bill = { ...day.stock };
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
  const asked = day.recycle && toInhabitant(day.recycle.order) > 0 ? day.recycle : undefined;
  let recycled: RecycleDay | undefined, gone = 0, wornLeft = worn;
  if (asked) {
    const forged = { actives: asked.inService, seniors: worn };
    const take = recycleTake(Math.min(toInhabitant(asked.order), Math.max(0, capacity)), forged, asked.population);
    gone = toInhabitant(take.worn + take.inService);
    wornLeft = toInhabitant(worn - take.worn);
    const limit = recycleLimit({ actives: forged.actives - take.inService, seniors: wornLeft }, asked.population - gone);
    recycled = { ...take, left: Math.min(toInhabitant(asked.order - gone), limit), returns: recycleReturns(take) };
  }
  const done = recycled ? { recycled } : {};
  if (capacity <= 0)
    return { overhauled: 0, built: 0, bill, hold: worn > 0 || order > 0 || (recycled?.left ?? 0) > 0 ? 'workshop' : null, ...done };
  const free = toInhabitant(capacity - gone);
  const fix = affordable(OVERHAUL_COST, store, Math.min(wornLeft, free));
  pay(OVERHAUL_COST, fix.count);
  const left = toInhabitant(free - fix.count);
  const room = Math.max(0, toInhabitant(day.room + gone));
  const make = affordable(CHASSIS_COST, store, Math.min(order, left, room));
  pay(CHASSIS_COST, make.count);
  // The bill of two jobs is a sum of floats: it stays within what was there.
  for (const key of Object.keys(bill) as ResourceId[]) bill[key] = Math.min(bill[key]!, held[key] ?? 0);
  const hold = fix.hold ?? make.hold ?? (order > room && left > room ? 'room' : null);
  return { overhauled: fix.count, built: make.count, bill, hold, ...done };
}

/** The census after the day of the workshop. */
export function serviceChassis(r: Residents, day: Pick<WorkshopDay, 'overhauled' | 'built' | 'recycled'>): Residents {
  const seniors = Math.max(0, r.forged.seniors - (day.recycled?.worn ?? 0));
  const back = Math.min(day.overhauled, seniors);
  const actives = Math.max(0, r.forged.actives - (day.recycled?.inService ?? 0));
  return { ...r, forged: { children: 0, actives: actives + back + day.built, seniors: seniors - back } };
}

/** Longest course the review counts day by day. */
const FORECAST_LIMIT = 100_000;
/** What an order would take today's world: who leaves, what comes back and the
 * game days, with the wear of each day, as the daily count does it. No days
 * without a crew: the numbers are then those of today. */
export function recycleForecast(input: {
  count: number; forged: ChassisCounts; population: number; capacity: number; awake: number; maintained: number;
}) {
  const today = recycleTake(input.count, input.forged, input.population);
  const take = toInhabitant(today.worn + today.inService);
  const capacity = toInhabitant(input.capacity);
  if (capacity <= 0 || take <= 0)
    return { take, ...today, returns: recycleReturns(today), days: take > 0 ? null : 0 };
  let { actives, seniors } = input.forged, population = input.population, left = take, days = 0;
  let worn = 0, inService = 0;
  while (left > 0 && days < FORECAST_LIMIT) {
    const aged = chassisWearDay({ ...emptyResidents(), forged: { children: 0, actives, seniors } }, input.awake, input.maintained);
    ({ actives, seniors } = aged.residents.forged);
    const gone = recycleTake(Math.min(left, capacity), { actives, seniors }, population);
    const sum = gone.worn + gone.inService;
    if (sum <= 0) break;
    worn += gone.worn;
    inService += gone.inService;
    actives -= gone.inService;
    seniors -= gone.worn;
    population -= sum;
    left = toInhabitant(left - sum);
    days++;
  }
  const all = { worn: toInhabitant(worn), inService: toInhabitant(inService) };
  return { take, ...all, returns: recycleReturns(all), days: days + Math.ceil(left / capacity) };
}
