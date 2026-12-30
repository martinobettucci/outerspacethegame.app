/** @spec docs/BACKLOG.md#O2-57 | docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-44 | docs/DAT.md §14.191 */
/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-100 | docs/DAT.md §14.98 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.154 | docs/MANUAL_PLAN.md §10.98 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §9/§12 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O1-77 | docs/DAT.md §14.111 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/POP_V2_PLAN.md §BD.1 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/**
 * Residents of a world, of a mobile world or of a passenger list, by people and
 * by age class. The totals by age class stay where they always were. Only the
 * Forged and the Vess are stored beside them: everyone else is human, as the
 * actives are everyone who is neither a child nor a senior. Pure functions.
 *
 * A Forged has no childhood. Its `actives` are chassis in service and its
 * `seniors` are worn chassis that wait for an overhaul.
 */
import { CHASSIS_PARTS_T } from './chassis.js';
import { PEOPLE_NEEDS } from './crewSupplies.js';
import { DINERS, mealsOf, serveMeals, type Diner, type Meals, type Plates } from './meals.js';
import { agingFlows, medicineWeightedHeads, weightedHeads, type Pyramid } from './popv2.js';
import type { ResourceId } from './resources.js';
import { PEOPLES, type People } from './types.js';

export const AGE_KEYS = ['children', 'actives', 'seniors'] as const;
export type Residents = Record<People, Pyramid>;
/** What is written beside the totals. A missing part is empty. */
export type OtherPeoples = Partial<Record<'forged' | 'vess', Partial<Pyramid>>>;
/** Peoples who are born, eat and fall ill. */
export const LIVING: readonly People[] = ['human', 'vess'];

const DUST = 1e-9;
const nobody = (): Pyramid => ({ children: 0, actives: 0, seniors: 0 });
export const headcount = (p: Pyramid): number => p.children + p.actives + p.seniors;

/** The census includes children, seniors and fractions smaller than a trade seat. */
export function hasLivingResidents(r: Pick<Residents, 'human' | 'vess'>): boolean {
  return headcount(r.human) > 0 || headcount(r.vess) > 0;
}

export function emptyResidents(): Residents {
  return { human: nobody(), forged: nobody(), vess: nobody() };
}
function mapCells(cell: (people: People, age: keyof Pyramid) => number): Residents {
  const result = emptyResidents();
  for (const people of PEOPLES) for (const age of AGE_KEYS) result[people][age] = cell(people, age);
  return result;
}

/** Read the totals and the stored part back into one census. */
export function residentsOf(totals: Pyramid, others: OtherPeoples | null | undefined): Residents {
  const stored = (people: 'forged' | 'vess', age: keyof Pyramid) =>
    Math.max(0, Number(others?.[people]?.[age] ?? 0));
  return mapCells((people, age) => {
    if (people !== 'human') return stored(people, age);
    const rest = totals[age] - stored('forged', age) - stored('vess', age);
    return rest > DUST ? rest : 0;
  });
}
export function otherPeoples(r: Residents): Record<'forged' | 'vess', Pyramid> {
  return { forged: { ...r.forged }, vess: { ...r.vess } };
}
export function residentTotals(r: Residents): Pyramid {
  const sum = (age: keyof Pyramid) => r.human[age] + r.forged[age] + r.vess[age];
  return { children: sum('children'), actives: sum('actives'), seniors: sum('seniors') };
}
export function peopleCounts(r: Residents): Record<People, number> {
  return { human: headcount(r.human), forged: headcount(r.forged), vess: headcount(r.vess) };
}
export function addResidents(a: Residents, b: Residents, sign: 1 | -1 = 1): Residents {
  return mapCells((people, age) => {
    const n = a[people][age] + sign * b[people][age];
    return n > DUST ? n : 0;
  });
}

/** Whole people taken from fractional cells of one age class: the shares of each
 * people, then the largest remainders, the people first in the canonical order
 * when they are equal. Nobody is taken from a people that has nobody. */
function shareClass(cells: readonly number[], count: number): number[] {
  const total = cells.reduce((sum, n) => sum + n, 0);
  if (count <= 0 || total <= 0) return cells.map(() => 0);
  const shares = cells.map((n, index) => {
    const exact = (n * count) / total;
    const whole = Math.floor(exact + DUST);
    return { index, whole, rest: exact - whole };
  });
  let left = count - shares.reduce((sum, s) => sum + s.whole, 0);
  const order = [...shares].sort((a, b) => (Math.abs(a.rest - b.rest) < DUST ? a.index - b.index : b.rest - a.rest));
  for (const share of order) {
    if (left <= 0) break;
    if (cells[share.index]! <= 0) continue;
    share.whole++;
    left--;
  }
  return shares.map((s) => s.whole);
}

/** Split a whole headcount per age class between the peoples of a source. */
export function apportionPeoples(source: Residents, manifest: Pyramid): Residents {
  const result = emptyResidents();
  for (const age of AGE_KEYS) {
    const taken = shareClass(PEOPLES.map((people) => source[people][age]), manifest[age]);
    PEOPLES.forEach((people, i) => { result[people][age] = taken[i]!; });
  }
  return result;
}

/** What remains once whole people have left. Each age class loses exactly what
 * left. A cell can owe the fraction of one person: the other peoples of the same
 * age class carry it, so that no cell is ever negative. */
export function afterDeparture(source: Residents, leaving: Residents): Residents {
  const result = emptyResidents();
  for (const age of AGE_KEYS) {
    let debt = 0;
    for (const people of PEOPLES) {
      const left = source[people][age] - leaving[people][age];
      result[people][age] = left > DUST ? left : 0;
      if (left < -DUST) debt -= left;
    }
    for (const people of [...PEOPLES].sort((a, b) => result[b][age] - result[a][age])) {
      const paid = Math.min(debt, result[people][age]);
      result[people][age] -= paid;
      debt -= paid;
    }
  }
  return result;
}

/** Deaths spread over the residents of the given peoples, all ages alike. */
export function bury(r: Residents, deaths: number, among: readonly People[]): { left: Residents; lost: Pyramid } {
  const pool = among.reduce((sum, people) => sum + headcount(r[people]), 0);
  const share = pool > 0 ? Math.min(1, Math.max(0, deaths) / pool) : 0;
  const left = mapCells((people, age) => (among.includes(people) ? r[people][age] * (1 - share) : r[people][age]));
  return losses(r, left);
}

/** Hunger and thirst share one toll between the exposed peoples. Combine
 * children and seniors in a single pool before touching any adult. */
export function buryClock(r: Residents, deaths: number, among: readonly People[]) {
  const exposed = LIVING.filter(people => among.includes(people));
  // Compare with the exact total used by the clock before subtracting ages.
  // At the deadline a rounding remainder must never keep a class open.
  if (deaths >= exposed.reduce((n, p) => n + headcount(r[p]), 0)) return bury(r, deaths, exposed);
  const first = exposed.reduce((n, p) => n + r[p].children + r[p].seniors, 0);
  const adults = exposed.reduce((n, p) => n + r[p].actives, 0);
  const remaining = (pool: number, due: number) => pool > 0 ? 1 - Math.min(1, Math.max(0, due) / pool) : 1;
  const keep = remaining(first, deaths);
  const working = remaining(adults, deaths - first);
  const left = mapCells((people, age) => exposed.includes(people)
    ? r[people][age] * (age === 'actives' ? working : keep) : r[people][age]);
  return losses(r, left);
}

function losses(r: Residents, left: Residents) {
  const before = residentTotals(r), after = residentTotals(left);
  return { left, lost: { children: Math.max(0, before.children - after.children),
    actives: Math.max(0, before.actives - after.actives), seniors: Math.max(0, before.seniors - after.seniors) } };
}

/** Round the whole census once to the thousandth of a person, by largest
 * remainders. The totals by age class are the sums of the rounded cells. */
export function settleResidents(r: Residents): { residents: Residents; pyramid: Pyramid; population: number } {
  const cells = PEOPLES.flatMap((people) => AGE_KEYS.map((age) => {
    const raw = Math.max(0, r[people][age]) * 1000;
    const base = Math.floor(raw);
    return { people, age, base, rest: raw - base };
  })).map((cell, rank) => ({ ...cell, rank }));
  const total = Math.round(PEOPLES.reduce((sum, people) => sum + AGE_KEYS.reduce(
    (n, age) => n + Math.max(0, r[people][age]), 0), 0) * 1000);
  const left = total - cells.reduce((sum, cell) => sum + cell.base, 0);
  cells.sort((a, b) => (Math.abs(a.rest - b.rest) < DUST ? a.rank - b.rank : b.rest - a.rest));
  const milli = emptyResidents();
  cells.forEach((cell, i) => { milli[cell.people][cell.age] = cell.base + Number(i < left); });
  const sums = residentTotals(milli);
  return {
    residents: mapCells((people, age) => milli[people][age] / 1000),
    pyramid: { children: sums.children / 1000, actives: sums.actives / 1000, seniors: sums.seniors / 1000 },
    population: total / 1000,
  };
}

/* Ages ------------------------------------------------------------------ */

/** Days spent by a Vess in each class: a longer childhood and a longer working
 * life than a human. Study O6.19. [TUNE] */
export const VESS_DAYS: Readonly<Pyramid> = { children: 40, actives: 100, seniors: 30 };

/** One day of age for the peoples who age. The Forged wear out (`chassis.ts`). */
export function ageResidents(r: Residents) {
  const human = agingFlows(r.human, 1);
  const vess = { toActives: r.vess.children / VESS_DAYS.children, toSeniors: r.vess.actives / VESS_DAYS.actives,
    seniorDeaths: r.vess.seniors / VESS_DAYS.seniors };
  const age = (p: Pyramid, f: typeof human): Pyramid => ({ children: p.children - f.toActives,
    actives: p.actives + f.toActives - f.toSeniors, seniors: p.seniors + f.toSeniors - f.seniorDeaths });
  return { residents: { human: age(r.human, human), forged: { ...r.forged }, vess: age(r.vess, vess) },
    flows: { human, vess }, deaths: human.seniorDeaths + vess.seniorDeaths };
}

export const FORECAST_DAYS = [0, 30, 60, 90, 120] as const;
export type AgeMovements = Record<'human' | 'vess', ReturnType<typeof agingFlows> & { born: number }> & {
  /** `recycled` only when the workshop takes some apart that day. */
  forged: { built: number; worn: number; overhauled: number; recycled?: number };
};
export interface AgeForecast {
  movements: AgeMovements;
  points: { day: number; residents: Residents; population: number; forgedTotal?: number }[];
}

/* Needs ----------------------------------------------------------------- */

export interface ResidentNeeds {
  /** Real meals a day, by people. The sum is `food`. */
  meals: Meals;
  /** Tonnes per day. `food` is in real meals (`meals.ts`). */
  food: number; water: number; oxygen: number; medicine: number;
  /** Forged in service: fuel cells and coolant water. */
  cells: number; coolant: number;
  /** Silicon for the spare parts of the Forged in service. */
  parts: number;
}
/** Adult rations of each people. Children and seniors take a smaller one, a
 * chassis in service takes a whole one and a worn chassis nothing. */
export function rations(r: Residents): Record<People, number> {
  return { human: weightedHeads(r.human), forged: r.forged.actives, vess: weightedHeads(r.vess) };
}
/** Medicine is for those who can fall ill. */
export function patientHeads(r: Residents): number {
  return medicineWeightedHeads(r.human) + medicineWeightedHeads(r.vess);
}
/** How humans and Vess share what they draw together, as weights. */
export function sharedNeeds(r: Residents, good: 'water' | 'oxygen' | 'medicine'): { people: People; weight: number }[] {
  const adult = rations(r);
  return (['human', 'vess'] as const).map((people) => ({ people,
    weight: good === 'medicine' ? medicineWeightedHeads(r[people]) : adult[people] * PEOPLE_NEEDS[people][good] }));
}
export function residentNeeds(r: Residents, breathes: boolean, medicinePerHead: number): ResidentNeeds {
  const { human, forged, vess } = rations(r);
  const n = PEOPLE_NEEDS;
  const meals: Meals = { human: human * n.human.food, vess: vess * n.vess.food };
  return {
    meals,
    food: mealsOf(meals),
    water: human * n.human.water + vess * n.vess.water,
    oxygen: breathes ? human * n.human.oxygen + vess * n.vess.oxygen : 0,
    medicine: patientHeads(r) * medicinePerHead,
    cells: forged * n.forged.cells,
    coolant: forged * n.forged.water,
    parts: forged * CHASSIS_PARTS_T,
  };
}

export interface TableService {
  /** Real meals eaten, by people. The sum is `food`. */
  meals: Meals;
  /** Really eaten or drunk, in the units of `ResidentNeeds`. */
  food: number; water: number; oxygen: number;
  /** Tonnes of each food that each people ate. */
  eaten: Plates;
  /** Share of the chassis kept in service. The others are on standby. */
  awake: number;
  /** What keeps the others on standby. Empty while all are awake. */
  lacks: StandbyLack[];
  /** Share of their spare parts delivered to the chassis in service. */
  maintained: number;
}
export type StandbyLack = 'fuel_cells' | 'water';
/** The supplies a table can take from. `draw` takes at most `tonnes` and returns
 * what it took. `eater` says for whom, `living` being humans and Vess together.
 * `offer` only reads. */
export type Eater = People | 'living';
export interface Larder {
  draw(resource: ResourceId, tonnes: number, eater: Eater): number;
  offer(resource: ResourceId, tonnes: number): number;
  /** Takes silicon for spare parts. */
  parts(tonnes: number): number;
}
/** Serve one day, or one day of flow, to every people: the meals in the order of
 * the table, and water to the living before the coolant of the Forged. */
export function serveResidents(needs: ResidentNeeds, larder: Larder): TableService {
  const { served: meals, eaten } = serveMeals(needs.meals, larder);
  const water = larder.draw('water', needs.water, 'living');
  const oxygen = needs.oxygen > DUST ? larder.draw('oxygen', needs.oxygen, 'living') : 0;
  let awake = 1;
  const lacks: StandbyLack[] = [];
  if (needs.cells > 0) {
    const cells = larder.offer('fuel_cells', needs.cells) / needs.cells;
    const coolant = larder.offer('water', needs.coolant) / needs.coolant;
    if (cells < 1 - DUST) lacks.push('fuel_cells');
    if (coolant < 1 - DUST) lacks.push('water');
    awake = Math.max(0, Math.min(1, cells, coolant));
    larder.draw('fuel_cells', needs.cells * awake, 'forged');
    larder.draw('water', needs.coolant * awake, 'forged');
  }
  const wanted = needs.parts * awake;
  const maintained = wanted > 0 ? Math.min(1, Math.max(0, larder.parts(wanted) / wanted)) : 1;
  return { lacks, maintained, meals, food: mealsOf(meals), eaten, water, oxygen, awake };
}

/** The peoples whose ration is not whole. A people fed in full by its own
 * harvest does not starve beside the other one. */
export function hungryPeoples(needs: Pick<ResidentNeeds, 'meals'>, served: Pick<TableService, 'meals'>): Diner[] {
  return DINERS.filter((diner) => served.meals[diner] < needs.meals[diner] - DUST);
}

/** Reserves whose end kills. One clock counts the food of both peoples. */
export type ClockFamily = 'water' | 'food';
export const CLOCK_FAMILIES: readonly ClockFamily[] = ['water', 'food'];
/** Whom a clock takes: everyone who drinks, or the peoples who go hungry. */
export function clockPeoples(family: ClockFamily, needs: Pick<ResidentNeeds, 'meals'>, served: Pick<TableService, 'meals'>): readonly People[] {
  return family === 'water' ? LIVING : hungryPeoples(needs, served);
}

/* A starting world ------------------------------------------------------- */

/** Share of the Forged and of the Vess among the residents of a starting world:
 * the lowest, then the highest. The humans are the rest. [TUNE] */
export const STARTER_SHARES = { forged: [0.08, 0.16], vess: [0.12, 0.24] } as const;

/** The three peoples of a starting world. `draw` gives a number between two
 * bounds and is read twice, for the Forged and for the Vess. The number of
 * children, actives and seniors does not change with the draw: every starting
 * world opens with the same hands and the same mouths of each age. */
export function starterResidents(totals: Pyramid, draw: (min: number, max: number) => number): Residents {
  const population = headcount(totals);
  const count = ([min, max]: readonly [number, number]) => Math.round(population * draw(min, max));
  const forged = count(STARTER_SHARES.forged), vess = count(STARTER_SHARES.vess);
  const span = headcount(VESS_DAYS);
  const children = Math.round((vess * VESS_DAYS.children) / span), seniors = Math.round((vess * VESS_DAYS.seniors) / span);
  return residentsOf(totals, { forged: { actives: forged },
    vess: { children, actives: vess - children - seniors, seniors } });
}
