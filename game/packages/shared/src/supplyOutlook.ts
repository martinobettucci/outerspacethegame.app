/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import { STORAGE_BRAKE_START, STORAGE_EDGE_FRACTIONS } from './formulas.js';
import { FOODS } from './meals.js';
import { nextTeamDay } from './mixedTeams.js';
import { storedTonnes, type RatesResult } from './production.js';
import { RECIPES, type RecipeId } from './recipes.js';
import { clockPeoples, FORECAST_DAYS, hasLivingResidents, type ClockFamily } from './residents.js';
import { ALL_RESOURCE_IDS, type ResourceBundle, type ResourceId } from './resources.js';
import { afterSchool, type SchoolUse } from './school.js';
import { settleShift, type ShiftInput } from './shiftRule.js';
import { supplyCensus, type SupplyCalendar } from './supplyCensus.js';
import { isBreathless, isStarving } from './supplyRules.js';
import type { People } from './types.js';

/** [TUNE] The first interval of the age chart. Beyond it a change of jobs,
 * trade or construction is more useful than a date under today's orders. */
export const SUPPLY_FORECAST_DAYS: number = FORECAST_DAYS[1];
const DUST = 1e-9;
// Even a stock which empties, fills and empties again cannot trap a reading.
const MAX_STEPS = SUPPLY_FORECAST_DAYS + 8 * ALL_RESOURCE_IDS.length;

export type Supply = ClockFamily | 'oxygen' | 'cells' | 'parts';
export interface SupplyCause { resource: ResourceId; days: number }
export interface SupplyEnd {
  days: number;
  cause?: SupplyCause;
  /** Who misses meals on that day, even when everyone eats today. */
  hungry?: readonly People[];
}
export interface SupplyOutlook {
  /** The first ration short or the first service missed. */
  short: Partial<Record<Supply, SupplyEnd>>;
  /** An empty store can still feed its residents from the arrivals. */
  empty: Partial<Record<ClockFamily | 'oxygen', SupplyEnd>>;
}

function untilEmpty(store: ResourceBundle, rates: ResourceBundle) {
  let next = Infinity;
  for (const id in rates) {
    const good = id as ResourceId, rate = rates[good]!, left = store[good] ?? 0;
    if (left > DUST && rate < -DUST) next = Math.min(next, left / -rate);
  }
  return next;
}

function advance(store: ResourceBundle, rates: ResourceBundle, days: number) {
  for (const id in rates) {
    const good = id as ResourceId;
    const left = (store[good] ?? 0) + rates[good]! * days;
    store[good] = left > DUST ? left : 0;
  }
}

function storageEdge(world: ShiftInput['world'], rates: RatesResult, capacity: number) {
  const held = storedTonnes(world);
  const target = STORAGE_EDGE_FRACTIONS.find(f => held < f * capacity - DUST);
  if (!target) return Infinity;
  const total = Object.values(rates.stockRates).reduce((sum, rate) => sum + rate, 0);
  return total > DUST ? (target * capacity - held) / total : Infinity;
}

/** Ties use the catalogue id, independently of building order. */
const earlier = (cause: SupplyCause, other?: SupplyCause) =>
  !other || cause.days < other.days || (cause.days === other.days && cause.resource < other.resource);

function firstCause(causes: Partial<Record<ResourceId, SupplyCause>>, goods: readonly ResourceId[]) {
  let first: SupplyCause | undefined;
  for (const good of goods) {
    const cause = causes[good];
    if (cause && earlier(cause, first)) first = cause;
  }
  return first;
}

/** A dry input matters only if production actually falls. Look at each
 * line of a farm, including when another line takes its unused capacity.
 * Follow the ingredient back through its own maker at simultaneous stops. */
function traceCauses(shift: ShiftInput, rates: RatesResult, before: RatesResult | undefined,
  days: number, causes: Partial<Record<ResourceId, SupplyCause>>) {
  const cuts: { input: ResourceId; output: ResourceId }[] = [];
  for (const [index, site] of shift.posts.entries()) {
    if (!site.workforce || !site.runPct || site.burning) continue;
    const now = rates.industries[index]!, old = before?.industries[index];
    const record = (recipe: string, limit: string, pace: number, previous?: number) => {
      if (!limit.startsWith('input:') || (previous !== undefined && pace >= previous - DUST)) return;
      const input = limit.slice('input:'.length) as ResourceId;
      for (const output of Object.keys(RECIPES[recipe as RecipeId].outputs) as ResourceId[])
        cuts.push({ input, output });
    };
    if (now.lines) now.lines.forEach((line, i) =>
      record(line.recipe, line.limiting, line.effBatchesPerDay, old?.lines?.[i]?.effBatchesPerDay));
    else record(site.recipe, now.limiting, now.effBatchesPerDay, old?.effBatchesPerDay);
  }
  // Resolve upstream makers first. A cycle cannot create a cause.
  if (!cuts.length) return;
  const outputs = new Set(cuts.map(c => c.output));
  for (let pass = 0; pass < outputs.size; pass++) {
    let changed = false;
    for (const { input, output } of cuts) {
      if (outputs.has(input) && !causes[input]) continue;
      const cause = causes[input] ?? { resource: input, days };
      if (!earlier(cause, causes[output])) continue;
      causes[output] = cause;
      changed = true;
    }
    if (!changed) break;
  }
}

export interface SupplyPlan {
  shift: ShiftInput;
  calendar?: SupplyCalendar;
  training?: SchoolUse;
}

/** Forecast a world, including the particular load taken for a launch. All
 * dates are offsets in game days. No day's rate is extended past an event. */
export function supplyOutlook({ shift: source, calendar, training }: SupplyPlan,
  horizon = SUPPLY_FORECAST_DAYS): SupplyOutlook {
  const stocks = { ...afterSchool(source.world.stocks, training) };
  const deposits = { ...source.world.deposits };
  const shift = { ...source, world: { ...source.world, stocks, deposits },
    posts: source.posts.map(p => ({ ...p })), services: source.services.map(p => ({ ...p })) };
  const clock = calendar && supplyCensus(shift, calendar);
  const teams = [...shift.posts, ...shift.services].filter(t => t.staffedDays !== undefined);
  const { world } = shift;
  const short: SupplyOutlook['short'] = {}, empty: SupplyOutlook['empty'] = {};
  const causes: Partial<Record<ResourceId, SupplyCause>> = {};
  let days = 0;
  const end = (goods: readonly ResourceId[]): SupplyEnd => {
    const cause = firstCause(causes, goods);
    return { days, ...(cause && { cause }) };
  };
  let before: RatesResult | undefined;
  let live = settleShift(shift, 'table');
  for (let step = 0; step < MAX_STEPS && days <= horizon; step++) {
    const { rates, rateInput } = live;
    traceCauses(shift, rates, before, days, causes);
    const snap = { stocks, rates };
    if (rates.popNeeds.water > DUST) {
      if (!stocks.water) empty.water ??= end(['water']);
      if (isStarving(snap, 'water')) short.water ??= end(['water']);
    } else if (rates.forgedLacks.includes('water')) short.water ??= end(['water']);
    if (rates.popNeeds.food > DUST) {
      if (FOODS.every(id => !stocks[id])) empty.food ??= end(FOODS);
      if (isStarving(snap, 'food')) short.food ??= { ...end(FOODS),
        hungry: clockPeoples('food', rates.popNeeds, rates.popConsumption) };
    }
    if (rates.popNeeds.oxygen > DUST) {
      if (!stocks.oxygen) empty.oxygen ??= end(['oxygen']);
      if (isBreathless(snap)) short.oxygen ??= end(['oxygen']);
    }
    if (rates.forgedLacks.includes('fuel_cells')) short.cells ??= end(['fuel_cells']);
    if (rates.maintained < 1 - 1e-6) short.parts ??= end(['silicon']);
    if (days >= horizon) break;
    // Nothing changes a sleeping world until a delivery or a new order.
    // In particular a chassis on standby does not wear or use its parts.
    if (!rates.forgedAwake && !hasLivingResidents(world.residents)
      && !calendar?.chassisOrder && !calendar?.chassisRecycle && !world.generation
      && Object.values(rates.stockRates).every(r => Math.abs(r) < DUST)) break;
    if (clock?.observe(days, live)) {
      if (!world.population) break;
      before = rates;
      live = settleShift(shift, 'table');
      continue;
    }

    // All stocks, not just vital ones. A depleted seam, another consumer
    // ending its run or the storage brake can change the next date.
    let edge = Math.min(untilEmpty(stocks, rates.stockRates), untilEmpty(deposits, rates.depositRates),
      storageEdge(world, rates, rateInput.storageCapT));
    for (const t of teams) {
      const next = nextTeamDay(t.staffedDays!);
      if (next !== null) edge = Math.min(edge, next - t.staffedDays!);
    }
    const next = Math.min(days + edge, clock?.next ?? Infinity, clock?.deadline ?? Infinity);
    if (next > horizon || next < days || (next === days && next !== clock?.next)) break;
    const dt = next - days;
    advance(stocks, rates.stockRates, dt);
    advance(deposits, rates.depositRates, dt);
    for (const t of teams) t.staffedDays! += dt;
    before = rates;
    days = next;
    if (clock && days === clock.next) {
      // The tick rebases before counting, even when two events coincide.
      if (edge <= dt + DUST || rates.storageU >= STORAGE_BRAKE_START) live = settleShift(shift, 'table');
      if (!clock.advance(days, live)) break;
    }
    live = settleShift(shift, 'table');
  }
  return { short, empty };
}

/** A missed ration takes precedence. An empty store at the start with
 * enough coming in is neither a loss nor a future shortage. */
export function supplyEnd(outlook: SupplyOutlook, key: Supply) {
  const empty = key === 'parts' || key === 'cells' ? undefined : outlook.empty[key];
  const end = outlook.short[key] ?? (empty?.days ? empty : undefined);
  return end && end.days < SUPPLY_FORECAST_DAYS ? end : undefined;
}
