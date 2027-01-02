/** @spec docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/BALANCE_LOG.md Round 46 */
/** @spec docs/BACKLOG.md#O2-39 | docs/BALANCE_LOG.md Round 39 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/DESIGN_GUIDE.md §§1–3/5/6 | docs/FLIGHT.md §5 | docs/BALANCE_LOG.md Rounds 9–12 */
import { SeededStream } from '../rng.js';
import { GAME_DAY_SECONDS } from '../constants.js';
import { BUILDINGS, type BuildingKey } from '../buildings.js';
import { BASIC_RESOURCES, type ResourceBundle, type ResourceId } from '../resources.js';
import { BASE_STORAGE_ALLOWANCE_T, DEPOSIT_BASE_STOCK_T, DEPOSIT_SIZE_MULT, EFFICIENCY_MU,
  POP_NEEDS_PER_1000_PER_DAY, POP_QUALITY_MULT, TRACE_MINING_T_PER_DAY, efficiency, industryEfficiency, storageBrake } from '../formulas.js';
import { governanceMultiplier } from '../governance.js';
import { governancePrivileges } from '../diplomacy.js';
import { populationLimit } from '../orbitals.js';
import { isInColonyGrace } from '../colonization.js';
import { RECIPES } from '../recipes.js';
import { STARTER_POP, agingFlows, stableSplit, settlePyramid, weightedHeads, applyDeaths, hasResidents,
  jobsOptimal, NATALITY_BY_RESIDENTIAL, growthModulator, GROWTH_EFF_NEUTRAL, UNEMP_GRACE_DAYS, UNEMP_TOLERANCE,
  unemploymentDeathsPerDay, unemploymentRate, illnessDeltaV2, overcapDeathsPerDay, illnessDeathsPerDay,
  CLOCK_DAYS, clockDeaths, type Pyramid } from '../popv2.js';
import { closedPantry, FOODS, localBalance, mealDays, serveMeals, type FoodStock } from '../meals.js';
import { wearChassis } from '../chassis.js';
import { starterProvisions } from '../founding.js';
import { teamMix, teamWork } from '../mixedTeams.js';
import { serviceCrews, type ServiceKey } from '../serviceCrew.js';
import { ageResidents, bury, buryClock, emptyResidents, headcount, LIVING, residentNeeds, residentTotals, serveResidents, settleResidents,
  starterResidents, type Residents, type TableService } from '../residents.js';

export const STUDY_SEED = 'balance-round-v1';
export const DAY_MS = GAME_DAY_SECONDS * 1000;
const START = { ore: 100, carbon: 44, silicon: 28, hydrogen: 24, oxygen: 20, food_1: 32, water: 32 };
export const civic = governancePrivileges(['civic']);
export const count = (p: Pyramid) => p.children + p.actives + p.seniors;
export const mass = (s: ResourceBundle) => Object.values(s).reduce((a, b) => a + b, 0);
export const entries = (s: ResourceBundle) => Object.entries(s) as [ResourceId, number][];

/** Reproduce the ordinary, one-anchor, first-accepted pocket stream of gen/spawn.ts.
 * One primary starter and two wild draws by construction. No account data or luck roll.
 * The order of the unused draws matters to the grants and to deposit sizes. */
export function starterWorld(index: number, mixed = false) {
  if (!Number.isSafeInteger(index) || index < 0) throw new RangeError('Invalid starter index');
  const player = 'captain-' + index;
  const seed = STUDY_SEED + ':starter:' + player;
  const s = new SeededStream(seed, 'starter-roll');
  const size = s.float() < 0.5 ? 's' : 'm';
  const quality = (['D', 'E', 'F'] as const)[s.int(0, 2)]!;
  const tiles = s.int(10, size === 's' ? 10 : 12);
  const deposits: ResourceBundle = {};
  const rare = s.float() < 0.5 ? 'lithium' : 'gold';
  s.int(3, 7);
  s.float();
  s.shuffle(BASIC_RESOURCES);
  for (const id of ['ore', 'carbon', 'hydrogen', 'oxygen', 'silicon', 'crystal_temperate', rare] as const)
    deposits[id] = Math.round(DEPOSIT_BASE_STOCK_T * DEPOSIT_SIZE_MULT[size] * POP_QUALITY_MULT[quality] * s.uniform(0.6, 1.4));

  const pocket = new SeededStream(STUDY_SEED, 'pocket:' + player);
  pocket.int(0, 0);
  const neighbor = pocket.uniform(150, 240);
  pocket.float();
  const star = pocket.uniform(0, 2 * Math.PI);
  const multiplier = pocket.uniform(1, 1.3);
  const engine = (['cold', 'hot', 'gas'] as const)[
    new SeededStream(STUDY_SEED + ':star:' + player, 'star-roll').weighted([1, 1, 1])]!;
  const fuel = ('fuel_' + engine) as 'fuel_cold' | 'fuel_hot' | 'fuel_gas';
  const stock: ResourceBundle = { [fuel]: 150 };
  for (const [id, n] of entries(START)) stock[id] = Math.round(n * multiplier);
  const wild = [0, 1].map(i => {
    const rng = new SeededStream(STUDY_SEED + ':wild:' + player + ':' + i, 'planet-roll');
    rng.weighted([0.5, 0.35, 0.15]);
    const climate = (['temperate', 'hot', 'cold', 'poison'] as const)[rng.weighted([0.4, 0.25, 0.25, 0.1])]!;
    for (let attempt = 0; attempt < 66; attempt++) {
      const pc = pocket.uniform(18, 60), theta = pocket.uniform(0, 2 * Math.PI);
      if (Math.hypot(pc * Math.cos(theta) - 40 * Math.cos(star), pc * Math.sin(theta) - 40 * Math.sin(star)) >= 40)
        return { pc, climate };
    }
    throw new Error('No safe wild location for ' + seed);
  });
  const split = stableSplit(STARTER_POP);
  const children = Math.round(split.children), seniors = Math.round(split.seniors);
  const pyramid = { children, actives: STARTER_POP - children - seniors, seniors };
  // Its own stream, as in the game: the mix changes nothing else of the draw.
  const people = new SeededStream(seed, 'starter-peoples');
  const folk = mixed ? starterResidents(pyramid, (min, max) => people.uniform(min, max)) : null;
  if (folk) {
    const { food_1: food, water, oxygen } = stock;
    delete stock.food_1;
    Object.assign(stock, starterProvisions(folk, { food: food!, water: water!, oxygen: oxygen! }));
  }
  return { folk: folk as Residents | null, table: null as TableService | null, newTeams: false, seed, size, quality, tiles, neighbor, fuel, engine, stock, deposits, pyramid, wild,
    cap: BASE_STORAGE_ALLOWANCE_T[size], peopleCap: populationLimit(size, quality, false),
    g: governanceMultiplier({ size, installedTiers: [], personalShipParked: true }).g };
}

export type Starter = ReturnType<typeof starterWorld>;
type Recipe = 'steel_l' | 'cells_from_temperate' | 'food_3' | 'water';
export type Line = {
  key: BuildingKey;
  level: 1 | 2 | 3;
  output?: ResourceId;
  recipe?: Recipe;
  workforce: number;
  runPct: number;
  active: boolean;
};

export type ShiftSample = {
  world: Starter;
  sites: readonly Line[];
  rates: ResourceBundle;
  elapsedDays: number;
};
export type ShiftObserver = (sample: ShiftSample) => void;

/** What the crews of one kind of service leave of it, by the rule of the server. */
export function siteService(world: Starter, sites: readonly Line[], key: ServiceKey): number {
  const mix = world.folk ? teamMix(world.folk, world.table?.awake ?? 1) : { forged: 0, vess: 0 };
  const posts = sites.filter((b) => b.active && b.key === key)
    .map(({ level, workforce }) => ({ key, level, workforce, staffedDays: world.newTeams ? 0 : 1 }));
  return serviceCrews(posts, { hands: 1, maintained: world.table?.maintained ?? 1, mix, population: count(world.pyramid) })[key]?.rate ?? 1;
}

function employment(sites: readonly Line[], population: number) {
  const active = sites.filter(b => b.active);
  const workers = active.reduce((n, b) => n + b.workforce, 0);
  const mean = workers ? active.reduce((n, b) => {
    const curve = b.output ? industryEfficiency : efficiency;
    return n + curve(b.workforce / jobsOptimal(b.key, b.level, population)) * b.workforce;
  }, 0) / workers : GROWTH_EFF_NEUTRAL;
  return { workers, mean };
}

/** The same day for a world of three peoples: each one ages, is born and dies by
 * its own rule, and the Forged wear out. No workshop overhauls them here. */
function settlePeoples(world: Starter, folk: Residents, sites: Line[], rates: ResourceBundle, day: number, scale: number,
  state: { illness: number; over: number; deadlines: Partial<Record<'water' | 'food', number>> }) {
  const { workers, mean } = employment(sites, count(world.pyramid));
  const home = sites.find(b => b.active && b.key === 'residential');
  const natality = NATALITY_BY_RESIDENTIAL[home?.level ?? 0] * siteService(world, sites, 'residential');
  const table = world.table!, needs = residentNeeds(folk, false, 0);
  const aged = ageResidents(folk);
  let next = wearChassis(aged.residents, table.awake, table.maintained), births = 0;
  const harvest = localBalance({ food_3: rates.food_3 ?? 0 }, needs.meals);
  for (const people of ['human', 'vess'] as const) {
    const born = natality * next[people].actives *
      growthModulator(mean, [harvest[people], (rates.water ?? 0) / (needs.water + needs.coolant)]);
    next = { ...next, [people]: { ...next[people], children: next[people].children + born } };
    births += born;
  }
  const living = () => headcount(next.human) + headcount(next.vess);
  const mourn = (deaths: number) => { const gone = Math.min(living(), deaths); next = bury(next, gone, LIVING).left; return gone; };
  const tau = unemploymentRate(workers, residentTotals(next).actives);
  if (!isInColonyGrace(0, day * DAY_MS / scale, scale) && tau > UNEMP_TOLERANCE) state.over++;
  else if (tau <= UNEMP_TOLERANCE) state.over = 0;
  const unemployment = state.over >= UNEMP_GRACE_DAYS ? mourn(unemploymentDeathsPerDay(tau, living())) : 0;
  const total = () => count(residentTotals(next));
  state.illness = Math.min(1, Math.max(0, state.illness +
    illnessDeltaV2(total() / world.peopleCap - 1, state.illness, true, civic.illnessDecay)));
  const illness = mourn(illnessDeathsPerDay(state.illness, 0, living()) + overcapDeathsPerDay(total(), world.peopleCap));
  // Any hunger or thirst ends the career, as for a human world.
  if (table.water < needs.water - 1e-9) state.deadlines.water = day;
  if (table.food < needs.food - 1e-9) state.deadlines.food = day;
  const settled = settleResidents(next);
  world.folk = settled.residents;
  world.pyramid = settled.pyramid;
  return { births, natural: aged.deaths, unemployment, illness, famine: 0, tau, workers, mean };
}

export function settleDay(world: Starter, sites: Line[], rates: ResourceBundle, day: number, scale: number,
  state: { illness: number; over: number; deadlines: Partial<Record<'water' | 'food', number>> }) {
  if (world.folk) return settlePeoples(world, world.folk, sites, rates, day, scale, state);
  const before = world.pyramid, p = count(before);
  const { workers, mean } = employment(sites, p);
  const home = sites.find(b => b.active && b.key === 'residential');
  const needs = weightedHeads(before) / 1000;
  const meals = { human: needs * POP_NEEDS_PER_1000_PER_DAY.food, vess: 0 };
  const rho = [localBalance({ food_3: rates.food_3 ?? 0 }, meals).human,
    (rates.water ?? 0) / (needs * POP_NEEDS_PER_1000_PER_DAY.water)];
  const flows = agingFlows(before, 1);
  const actives = before.actives + flows.toActives - flows.toSeniors;
  const births = NATALITY_BY_RESIDENTIAL[home?.level ?? 0] * siteService(world, sites, 'residential') * actives * growthModulator(mean, rho);
  let pyramid = { children: before.children - flows.toActives + births, actives,
    seniors: before.seniors + flows.toSeniors - flows.seniorDeaths };
  const now = day * DAY_MS / scale;
  const tau = unemploymentRate(workers, actives);
  if (!isInColonyGrace(0, now, scale) && tau > UNEMP_TOLERANCE) state.over++;
  else if (tau <= UNEMP_TOLERANCE) state.over = 0;
  const unemployment = state.over >= UNEMP_GRACE_DAYS ? unemploymentDeathsPerDay(tau, count(pyramid)) : 0;
  pyramid = applyDeaths(pyramid, unemployment);
  state.illness = Math.min(1, Math.max(0, state.illness +
    illnessDeltaV2(count(pyramid) / world.peopleCap - 1, state.illness, true, civic.illnessDecay)));
  const illness = Math.min(count(pyramid), illnessDeathsPerDay(state.illness, 0, count(pyramid)) +
    overcapDeathsPerDay(count(pyramid), world.peopleCap));
  pyramid = applyDeaths(pyramid, illness);
  let famine = 0;
  for (const id of ['water', 'food'] as const) {
    const draw = needs * POP_NEEDS_PER_1000_PER_DAY.water - (rates.water ?? 0);
    // One more day of meals or of water, with what is made each day.
    const fed = id === 'food' ? mealDays(world.stock, meals, { food_3: rates.food_3 ?? 0 }) >= 1
      : draw <= 1e-9 || (world.stock.water ?? 0) >= draw;
    const left = id === 'food' ? FOODS.reduce((sum, food) => sum + (world.stock[food] ?? 0), 0) : (world.stock.water ?? 0);
    if (fed) {
      delete state.deadlines[id];
    } else if (state.deadlines[id] === undefined) {
      if (left <= 1e-6) state.deadlines[id] = now + CLOCK_DAYS[id] * DAY_MS / scale;
    } else {
      const hit = Math.min(count(pyramid), clockDeaths(count(pyramid), now, state.deadlines[id]!, CLOCK_DAYS[id], scale));
      pyramid = buryClock({ ...emptyResidents(), human: pyramid }, hit, LIVING).left.human;
      famine += hit;
    }
  }
  if (!hasResidents(count(pyramid))) {
    famine += count(pyramid);
    pyramid = { children: 0, actives: 0, seniors: 0 };
  }
  world.pyramid = settlePyramid(pyramid).pyramid;
  return { births, natural: flows.seniorDeaths, unemployment, illness, famine, tau, workers, mean };
}

/** A decision covers at most six game hours. Commit recipe inputs from opening
 * stocks only. No competing line may promise the same input. The rate can thus
 * be checked against the pure server production kernel without a database. */
export function shift(world: Starter, sites: Line[], goals: ResourceBundle, days: number, observe?: ShiftObserver) {
  if (!(days > 0 && days <= 0.25)) throw new RangeError('Shift must fit six game hours');
  const active = sites.filter(b => b.active);
  const stock = world.stock;
  const need = { ...goals };
  for (const b of active) {
    if (!b.recipe) continue;
    const r = RECIPES[b.recipe];
    const short = Math.max(0, (goals[b.output!] ?? 0) - (stock[b.output!] ?? 0));
    for (const [id, n] of entries(r.inputs)) need[id] = Math.max(need[id] ?? 0, n * short / r.outputs[b.output!]!);
  }
  const running = (b: Line) => !!b.output && (need[b.output] ?? 0) > (stock[b.output] ?? 0) + 1e-8;
  const trace = (b: Line) => b.key === 'mine' && !(b.output! in world.deposits);
  const pop = count(world.pyramid);
  // The Forged on standby and the worn ones do not work.
  const { folk } = world, mix = folk && teamMix(folk, world.table?.awake ?? 1);
  const team = mix ? teamWork(mix, world.newTeams ? 0 : 1, world.table?.maintained ?? 1).output : 1;
  const table = folk && residentNeeds(folk, false, 0);
  // Silicon of the Forged: the parts of the shift.
  const kept = folk ? table!.parts * days : 0;
  let labor = Math.floor(world.pyramid.actives - (folk ? folk.forged.actives * (1 - (world.table?.awake ?? 1)) : 0)) - sites.filter(b => !b.active).reduce((s, b) => s + b.workforce, 0);
  const employed = (b: Line) => running(b) && !trace(b);
  // The homes first: births follow their staff. A yard or a port gets its crew
  // for the order that needs it, so its delays do not appear here.
  const turn = (b: Line) => (b.key === 'residential' ? 0 : employed(b) ? 1 : 2);
  for (const rank of [0, 1, 2]) {
    const group = active.filter(b => turn(b) === rank);
    const jobs = (b: Line) => Math.round(jobsOptimal(b.key, b.level, pop) * EFFICIENCY_MU);
    const fraction = Math.max(0, Math.min(1, labor / Math.max(1, group.reduce((s, b) => s + jobs(b), 0))));
    for (const line of group) {
      line.workforce = Math.floor(jobs(line) * fraction);
      labor -= line.workforce;
    }
  }
  const brake = storageBrake(mass(stock) / world.cap);
  const rates: ResourceBundle = {};
  const free = { ...stock };
  const mined: ResourceBundle = {};
  for (const b of active) {
    b.runPct = 0;
    if (!b.output || !running(b)) continue;
    const batches = BUILDINGS[b.key].batchesPerDayByLevel![b.level - 1]!;
    const factor = industryEfficiency(b.workforce / jobsOptimal(b.key, b.level, pop), trace(b));
    const rate = brake * (trace(b) ? TRACE_MINING_T_PER_DAY * factor : team * batches * world.g * factor);
    if (rate <= 0) continue;
    const r = b.recipe && RECIPES[b.recipe];
    let pct = 100;
    if (r) for (const [id, n] of entries(r.inputs)) {
      // Ground supply takes precedence over a recipe drawing on the same stock.
      const ration = table && id === 'silicon' ? kept : table && id === 'water' ? days * (table.water + table.coolant) : id === 'water' ? days * weightedHeads(world.pyramid) * POP_NEEDS_PER_1000_PER_DAY.water / 1000 : 0;
      pct = Math.min(pct, Math.floor(100 * ((free[id] ?? 0) - ration) / (n * days * rate) + 1e-9));
    }
    if (!r && !trace(b) && (world.deposits[b.output] ?? 0) < rate * days)
      pct = Math.floor(100 * (world.deposits[b.output] ?? 0) / (rate * days));
    b.runPct = Math.max(0, pct);
    const actual = rate * b.runPct / 100;
    if (r) for (const [id, n] of entries(r.inputs)) {
      free[id] = (free[id] ?? 0) - n * actual * days;
      rates[id] = (rates[id] ?? 0) - n * actual;
    }
    if (!r && !trace(b)) mined[b.output] = actual;
    rates[b.output] = (rates[b.output] ?? 0) + actual * (r ? r.outputs[b.output]! : 1);
  }
  observe?.({ world, sites, rates, elapsedDays: days });
  for (const [id, n] of entries(mined)) world.deposits[id] = Math.max(0, world.deposits[id]! - n * days);
  for (const [id, n] of entries(rates)) {
    const next = (stock[id] ?? 0) + n * days;
    if (next < -1e-8) throw new Error('Unfunded ' + id);
    stock[id] = Math.max(0, next);
  }
  if (folk) {
    const offer = (id: ResourceId, tonnes: number) => Math.min(tonnes, stock[id] ?? 0);
    const draw = (id: ResourceId, tonnes: number) => {
      const taken = offer(id, tonnes);
      if (taken > 0) stock[id] = stock[id]! - taken;
      return taken;
    };
    // The needs of the shift, read back as tonnes per day.
    const served = serveResidents(residentNeeds(folk, false, 0), {
      offer: (id, tonnes) => offer(id, tonnes * days) / days,
      draw: (id, tonnes) => draw(id, tonnes * days) / days,
      parts: (tonnes) => draw('silicon', tonnes * days) / days,
    });
    world.table = served;
    return rates;
  }
  const unit = weightedHeads(world.pyramid) * days / 1000;
  stock.water = Math.max(0, (stock.water ?? 0) - unit * POP_NEEDS_PER_1000_PER_DAY.water);
  const store: FoodStock = {};
  for (const food of FOODS) if (stock[food] !== undefined) store[food] = stock[food];
  serveMeals({ human: unit * POP_NEEDS_PER_1000_PER_DAY.food, vess: 0 }, closedPantry(store));
  Object.assign(stock, store);
  return rates;
}
