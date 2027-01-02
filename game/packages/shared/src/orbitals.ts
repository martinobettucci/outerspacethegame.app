/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-27 | docs/ARTIFICIAL_WORLDS.md §3 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.104 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2/§3 | docs/GAME_BOOK.md §25 | docs/DESIGN_GUIDE.md §13 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §6 | docs/FLIGHT.md §8/§9 | docs/DAT.md §14.11 | docs/DESIGN_SYSTEM_APP.md §14.27 | docs/MANUAL_PLAN.md §10.5 */
/** @spec docs/BACKLOG.md#O5 | docs/ARTIFICIAL_WORLDS.md §1–5 | docs/GAME_BOOK.md §3/§6/§25 | docs/DESIGN_GUIDE.md §13 | docs/SCHEMA.md §077 | docs/DAT.md §14.10 | docs/DESIGN_SYSTEM_APP.md §14.25 | docs/MANUAL_PLAN.md §10.3 */
import { refusals, type Notice, type RefusalDetail } from './refusals/index.js';
import { BASE_SKY_PC, UNIVERSE_SIZE_PC } from './constants.js';
import { popCap } from './formulas.js';
import { breathesFromStock, type Pyramid } from './popv2.js';
import { packProvisions, type SupplyLine } from './founding.js';
import { DINERS, flowingPantry, FOODS, serveMeals, type FoodId, type FoodStock, type Meals } from './meals.js';
import { afterDeparture, apportionPeoples, emptyResidents, hasLivingResidents, headcount, residentNeeds, residentsOf, serveResidents,
  type Residents } from './residents.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import { PEOPLES, type Climate, type People, type PlanetSize, type Quality } from './types.js';
import type { Project, Contributions } from './civil.js';

export const HABITAT = {
  price: { steel: 15000, cells: 8000, crystal: 2000, cores: 10 },
  buildingDays: 60,
  population: 200,
  leaveAtHome: 200,
  manifestDrift: 2,
  food: 50,
  water: 50,
  cells: 200,
  grade: 'C',
  size: 'm',
  capacityFactor: 0.8,
  climate: 'temperate',
  clearancePc: 1,
  minTripPc: 0.1,
  maxTripPc: 10,
  pcPerDay: 0.5,
  cellsPerDay: 200,
  stepPc: 0.05,
} as const;

export interface Plot {
  x: number;
  y: number;
}
/** Chart positions selected before an order is sent. */
export type FlightDestination = ({ bodyId: string; to?: Plot } | Plot) & { from?: Plot; legId?: string };
export function samePosition(a: Plot, b: Plot) {
  return a.x === b.x && a.y === b.y;
}

export interface HabitatProject extends Project {
  assembling?: boolean;
  prepaid?: Partial<Contributions>;
  id: string | null;
  startedAt: string | null;
  readyAt: string | null;
}
export interface OrbitalContribution {
  buildingId: string;
  id: string | null;
  revision: number;
  delivery: Contributions;
  total: Contributions;
}
export interface CabinReview {
  residents: Pyramid;
  /** The same passengers, people by people. */
  peoples: Residents;
  supplies: ResourceBundle;
  /** English sentence, for a page that does not know `detail`. */
  issue: string | null;
  detail?: RefusalDetail | null;
}
export type CabinPlan = Pick<CabinReview, 'residents' | 'peoples' | 'supplies'> & { refusal: Notice | null };
export interface HabitatLaunch extends Plot {
  buildingId: string;
  id: string;
  name: string;
  residents: Pyramid;
}
export interface BurnOrder extends Plot {
  from: Plot;
  cells: number;
}
export interface OrbitalCourse extends BurnOrder {
  startedAt: string;
  dueAt: string;
  steps: number;
  done: number;
  interrupted: boolean;
}
export interface OrbitalDesk {
  hull: HabitatProject;
  cabins: CabinReview;
  course: OrbitalCourse | null;
  /** When an obstacle stopped the last course of this owner. */
  stoppedAt?: string | null;
}
export function blankHabitat(): HabitatProject {
  return {
    id: null,
    revision: 0,
    paid: { steel: 0, cells: 0, crystal: 0, cores: 0 },
    total: { ...HABITAT.price },
    startedAt: null,
    readyAt: null,
  };
}
export function populationLimit(size: PlanetSize, quality: Quality, artificial: boolean) {
  return artificial
    ? Math.floor(popCap(HABITAT.size, HABITAT.grade) * HABITAT.capacityFactor)
    : popCap(size, quality);
}
export function habitatManifest(source: Pyramid, stock: ResourceBundle, climate: Climate,
  home: Residents = residentsOf(source, null)): CabinPlan {
  const { children, actives, seniors } = source;
  const total = children + actives + seniors,
    count = HABITAT.population;
  const residents: Pyramid = { children: 0, actives: 0, seniors: 0 };
  let supplies: ResourceBundle = { fuel_cells: HABITAT.cells, water: HABITAT.water };
  let peoples = emptyResidents();
  const stop = (refusal: Notice | null) => ({ residents, peoples, supplies, refusal });
  if (
    !Object.values(source).every((x) => Number.isFinite(x) && x >= 0) ||
    total < count + HABITAT.leaveAtHome ||
    actives < 2
  )
    return stop(refusals.checks.homePopulation(HABITAT.leaveAtHome));
  // Bound the allocation in each age class before distributing any remainder.
  residents.children = Math.floor((children * count) / total);
  residents.seniors = Math.floor((seniors * count) / total);
  residents.actives = Math.min(Math.floor(actives) - 1, count - residents.children - residents.seniors);
  let left = count - residents.children - residents.seniors - residents.actives;
  const add = Math.min(left, Math.floor(children) - residents.children);
  residents.children += add;
  residents.seniors += left - add;
  if (residents.seniors > Math.floor(seniors) || residents.actives < 1)
    return stop(refusals.checks.crew);
  // The stores fit the peoples who leave, and those who stay keep one day.
  const travellers = (peoples = apportionPeoples(home, residents));
  // The drive has its own cells: the Forged only take what is left of them.
  const spare = { ...stock, fuel_cells: Math.max(0, (stock.fuel_cells ?? 0) - HABITAT.cells) };
  const packed = packProvisions(spare, [travellers], { food: HABITAT.food, water: HABITAT.water, oxygen: 0 });
  const water = packed.lines.find((line) => line.key === 'water')!;
  supplies = { ...packed.draw, fuel_cells: HABITAT.cells + (packed.draw.fuel_cells ?? 0), water: water.tons };
  const short = (key: SupplyLine['key']) =>
    packed.lines.some((line) => line.key === key && line.missing > 0 && !line.optional);
  const day = residentNeeds(afterDeparture(home, travellers), breathesFromStock(climate), 0);
  const rest = (key: ResourceId) => Math.max(0, (spare[key as keyof typeof spare] ?? 0) - (packed.draw[key] ?? 0));
  const table = serveResidents(day, {
    parts: () => 0, // A day without spare parts stops nobody.
    offer: (key, want) => Math.min(want, rest(key)),
    draw(key, want) {
      const taken = Math.min(want, rest(key));
      if (taken > 0) packed.draw[key] = (packed.draw[key] ?? 0) + taken;
      return taken;
    },
  });
  if (short('food') || table.food < day.food - 1e-9)
    return stop(refusals.checks.food);
  if (short('water') || table.water < day.water - 1e-9) return stop(hasLivingResidents(home)
    ? refusals.checks.water : refusals.notices.foundingCoolantShort(Math.ceil(water.missing * 10) / 10));
  if (table.oxygen < day.oxygen - 1e-9) return stop(refusals.checks.air);
  if ((stock.fuel_cells ?? 0) < HABITAT.cells) return stop(refusals.checks.cells(HABITAT.cells));
  return stop(null);
}
/** @spec docs/BACKLOG.md#O5-21 | docs/ARTIFICIAL_WORLDS.md §2 | docs/DAT.md §14.104. Births and birthdays go on during a review: a reviewed passenger list stays valid while no age moved by more than manifestDrift units. */
export function sameCabin(reviewed: Pyramid, now: Pyramid): boolean {
  return (['children', 'actives', 'seniors'] as const)
    .every((age) => Math.abs(reviewed[age] - now[age]) <= HABITAT.manifestDrift);
}
export function distancePc(a: Plot, b: Plot) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
export const navigablePoint = ({ x, y }: Plot) =>
  x >= 0 && y >= 0 && x < UNIVERSE_SIZE_PC && y < UNIVERSE_SIZE_PC;
/** Geometry alone. Sight and obstacles are checked against the chart of the captain. */
export function validDeployment(from: Plot, to: Plot) {
  return navigablePoint(to) && distancePc(from, to) >= HABITAT.clearancePc;
}
/** @spec docs/BACKLOG.md#O5-21 | docs/BACKLOG.md#O2-39 | docs/ARTIFICIAL_WORLDS.md §3 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.104 */
export interface PeopleSupply {
  people: People;
  count: number;
  /** What this people takes of what leaves, and the game days until it is short. */
  ration: { takes: ResourceBundle; days: number };
  /** Its share of the one water stock, coolant included. */
  water: { tons: number; days: number };
}
const DUST_T = 1e-9;
/** The supplies aboard, served day after day as the new world will serve them:
 * who takes what, and for how long. Both peoples sit at one table, in its order.
 * Also the days under way that the drive pays. The reserve of the drive is not
 * counted as a ration of the Forged. */
export function cabinEndurance(residents: Residents, supplies: ResourceBundle) {
  const lines = PEOPLES.filter((people) => headcount(residents[people]) > 0).map((people) => ({
    people,
    count: headcount(residents[people]),
    need: residentNeeds({ ...emptyResidents(), [people]: residents[people] }, breathesFromStock(HABITAT.climate), 0),
    takes: {} as Record<string, number>,
    days: Infinity,
  }));
  const thirst = lines.reduce((sum, { need }) => sum + need.water + need.coolant, 0);
  const waterDays = thirst > 0 ? nearInteger((supplies.water ?? 0) / thirst) : Infinity;
  const drive = Math.min(supplies.fuel_cells ?? 0, HABITAT.cells);
  const cells = (supplies.fuel_cells ?? 0) - drive;
  const needs: Meals = { human: 0, vess: 0 };
  for (const { need } of lines) for (const diner of DINERS) needs[diner] += need.meals[diner];
  const left: FoodStock = Object.fromEntries(FOODS.map((food) => [food, supplies[food] ?? 0]));
  // Rates stay the same until a food ends: go from one end to the next.
  for (let day = 0; ; ) {
    const { served, eaten } = serveMeals(needs, flowingPantry(left));
    for (const line of lines)
      if (line.people !== 'forged' && line.days === Infinity && served[line.people] < needs[line.people] - DUST_T) line.days = nearInteger(day);
    const rate = (food: FoodId) => (eaten.human[food] ?? 0) + (eaten.vess[food] ?? 0);
    const span = Math.min(...FOODS.map((food) => (rate(food) > 0 ? left[food]! / rate(food) : Infinity)));
    if (!Number.isFinite(span)) break;
    for (const line of lines) if (line.people !== 'forged')
      for (const food of FOODS) line.takes[food] = (line.takes[food] ?? 0) + (eaten[line.people][food] ?? 0) * span;
    for (const food of FOODS) {
      const rest = left[food]! - rate(food) * span;
      left[food] = rest > DUST_T ? rest : 0;
    }
    day += span;
  }
  const forged = lines.find((line) => line.people === 'forged');
  if (forged) {
    // Water is counted apart: it never decides who is served.
    if (cells > DUST_T) forged.takes.fuel_cells = cells;
    forged.days = nearInteger(cells / forged.need.cells);
  }
  return {
    peoples: lines.map(({ people, count, need, takes, days }): PeopleSupply => ({
      people,
      count,
      ration: { takes: Object.fromEntries(Object.entries(takes).filter(([, tons]) => tons > 1e-6)) as ResourceBundle, days },
      water: { tons: Number.isFinite(waterDays) ? (need.water + need.coolant) * waterDays : 0, days: waterDays },
    })),
    /** Fuel cells kept for the drive, and the days under way that they pay. */
    drive,
    course: drive / HABITAT.cellsPerDay,
  };
}
function nearInteger(n: number) {
  const rounded = Math.round(n);
  return Math.abs(n - rounded) <= 1e-8 * Math.max(1, Math.min(n, 1000)) ? rounded : n;
}
export function driftQuote(from: Plot, to: Plot) {
  const pc = distancePc(from, to);
  if (
    !navigablePoint(to) ||
    !Number.isFinite(pc) ||
    pc < HABITAT.minTripPc - 1e-10 ||
    pc > HABITAT.maxTripPc + 1e-10
  )
    return null;
  const days = pc / HABITAT.pcPerDay;
  // Exact 0.1 pc hops at large galactic coordinates can be slightly over 40.
  const cost = days * HABITAT.cellsPerDay;
  const micro = cost * 1e6;
  const precision =
    ((Number.EPSILON *
      Math.max(1, Math.abs(from.x), Math.abs(from.y), Math.abs(to.x), Math.abs(to.y)) *
      1e6 *
      HABITAT.cellsPerDay) /
      HABITAT.pcPerDay) *
    2;
  const cells =
    (Math.abs(micro - Math.round(micro)) <= Math.min(0.49, Math.max(1e-6, precision))
      ? Math.round(micro)
      : Math.ceil(micro)) / 1e6;
  return { pc, days, cells, steps: Math.max(1, Math.ceil(nearInteger(pc / HABITAT.stepPc))) };
}
export function stepPosition(start: Plot, end: Plot, n: number, total: number): Plot {
  if (n >= total) return { x: end.x, y: end.y };
  const f = Math.max(0, n) / total;
  return { x: start.x + (end.x - start.x) * f, y: start.y + (end.y - start.y) * f };
}
export function stepDeadline(start: number, end: number, n: number, total: number) {
  return start + Math.ceil(((end - start) * n) / total);
}
function side(a: Plot, b: Plot, c: Plot) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function pointGap(a: Plot, b: Plot, p: Plot) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const norm = dx * dx + dy * dy;
  const u = norm === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / norm));
  return Math.hypot(a.x - p.x + dx * u, a.y - p.y + dy * u);
}
/** Clearance for two closed line segments, including points and collinear paths. */
export function freeCorridor(a: Plot, b: Plot, c: Plot, d: Plot = c) {
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return false;
  return (
    Math.min(pointGap(a, b, c), pointGap(a, b, d), pointGap(c, d, a), pointGap(c, d, b)) >=
    HABITAT.clearancePc
  );
}
