/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O2-56 | docs/DESIGN_GUIDE.md §4.4 | docs/DESIGN_SYSTEM_APP.md §14.213 */
/**
 * One class, served at the table of the world after the residents.
 * Time and payments belong to pacedWorks, seats and gains to trades.
 */
import { PEOPLE_NEEDS } from './crewSupplies.js';
import { FINE_FOOD, FOODS, STAPLE_FOOD, mealDays, mealsOf, packMeals, type FoodId } from './meals.js';
import {
  advanceWorks, newWork, serveWorks, toGrams, usedGrams, workDone, workPerDay,
  type PacedWork, type WorkStore,
} from './pacedWorks.js';
import { apportionPeoples, hasLivingResidents, residentNeeds, residentTotals, type Residents } from './residents.js';
import type { ResourceBundle, ResourceId } from './resources.js';
import { settleShift, type ShiftInput } from './shiftRule.js';
import { advanceTrades, classSeats, SCHOOL, SPECIALISTS, tradeGoal, tradeSeats, tradeTotal, type Trades, type TradeTargets } from './trades.js';

/** One school per world, beside works identified by their distinct site orders. */
export const SCHOOL_WORK = 'training';

export function schoolRation(residents: Residents, pupils: number) {
  const members = apportionPeoples(residents, { children: 0, actives: pupils, seniors: 0 });
  const { meals, cells } = residentNeeds(members, false, 0);
  const factor = SCHOOL.kg / (1000 * PEOPLE_NEEDS.human.food);
  return { meals: { human: meals.human * factor, vess: meals.vess * factor }, cells: cells * factor };
}

// The complete table, then one fine food missing, then just one food.
// For each possible store let the common table choose and weigh the meals.
const { human, vess } = FINE_FOOD;
const tables: readonly (readonly FoodId[])[] = [
  FOODS, [human, STAPLE_FOOD], [vess, STAPLE_FOOD], [STAPLE_FOOD], [human], [vess],
];

export function schoolWork(residents: Residents, pupils: number, dayMs: number, current?: PacedWork): PacedWork {
  const { meals, cells } = schoolRation(residents, pupils);
  const totalMs = Math.max(1, Math.round(dayMs * SCHOOL.days));
  const menus: ResourceBundle[] = [];
  for (const foods of tables) {
    const available = Object.fromEntries(foods.map(good => [good, Infinity]));
    const price = packMeals(available, meals, SCHOOL.days).draw;
    const menu = toGrams({ ...price, ...(cells > 0 && { fuel_cells: cells * SCHOOL.days }) });
    // Cells never change. With only one people several tables are identical.
    if (!menus.some(m => FOODS.every(g => m[g] === menu[g]))) menus.push(menu);
  }
  const base = current ?? newWork({}, totalMs, SCHOOL_WORK);
  return { ...base, price: current?.price ?? menus[0]!, menus };
}

/** Settle an order or a change of census without advancing time. A mixed roll
 * cannot distinguish which people holds a post, so only Forged alone change
 * immediately. Keep the same object when there is nothing to write. */
export function tradesForResidents(roll: Trades, residents: Residents): Trades {
  if (hasLivingResidents(residents)) return roll;
  const { target, training, ...kept } = roll;
  if (!target) return training ? kept : roll;
  const active: NonNullable<Trades['active']> = {};
  let changed = !!training;
  for (const trade of SPECIALISTS) {
    const seats = tradeGoal(residents.forged.actives, target[trade]);
    if (seats) active[trade] = seats;
    if (seats !== (roll.active?.[trade] ?? 0)) changed = true;
  }
  return changed ? { ...kept, target, active } : roll;
}

/** Daily count. Only a class that predates the course clock has pupils and
 * no work. It has already paid. A new class gets a clock even on an empty store. */
export function advanceSchool(roll: Trades, residents: Residents, housed: boolean, dayMs: number, current?: PacedWork) {
  if (!hasLivingResidents(residents)) {
    return { trades: tradesForResidents(roll, residents), work: undefined, continuing: false };
  }
  const { trades, continuing } = advanceTrades(roll, residentTotals(residents).actives, housed, !current || workDone(current));
  const pupils = tradeTotal(trades.training);
  const work = pupils ? schoolWork(residents, pupils, dayMs, continuing ? current : undefined) : undefined;
  return { trades, work, continuing };
}

/** Where the class under way stands at the reading. */
export type CourseState = 'running' | 'waiting' | 'held' | 'done';
export type SchoolStage = 'catching-up' | 'renewal' | 'idle';

/** What the class under way is for. It is the daily renewal when what is
 * missing from the shares is no more than one class can take and this class
 * holds every missing seat. The first class of an order is not a renewal: no
 * more than a tenth of the specialists wanted may be missing. Without a class that studies towards a missing
 * seat, in a school in service, there is one state. */
export function schoolStage(roll: Trades, adults: number, course: CourseState | null, housed: boolean): SchoolStage {
  const { target, active, training } = roll;
  if (!target || !housed || course !== 'running' || !tradeTotal(training)) return 'idle';
  let missing = 0, goal = 0, held = true;
  for (const k of SPECIALISTS) {
    const wanted = tradeGoal(tradeSeats(adults), target[k]);
    const seats = Math.max(0, wanted - (active?.[k] ?? 0));
    goal += wanted;
    missing += seats;
    if ((training?.[k] ?? 0) < seats) held = false;
  }
  if (!missing) return 'idle';
  return held && missing <= classSeats(adults) && missing * 10 <= goal ? 'renewal' : 'catching-up';
}

/** The daily count at which the lessons left will have given the trade. */
export function classEndMs(
  work: Pick<PacedWork, 'doneMs' | 'totalMs'>, asOfMs: number, nextCountMs: number, dayMs: number,
): number {
  const left = Math.max(0, work.totalMs - work.doneMs);
  // Saved stamps may differ by a millisecond.
  const late = left ? asOfMs + left - nextCountMs - 2 : 0;
  return nextCountMs + Math.max(0, Math.ceil(late / dayMs)) * dayMs;
}

export interface SchoolStore extends WorkStore { queue: PacedWork[]; dayMs: number }
export interface SchoolPlan {
  /** Already serving towards these targets, required seats and seats left. */
  trained: number;
  goal: number;
  people: number;
  /** Remaining teaching time in game days, excluding waits between classes. */
  days: number;
  daily: ResourceBundle;
  total: ResourceBundle;
  /** Part of the bill that can actually be paid at present flows. */
  charged: ResourceBundle;
  /** Days of the first menu available in store above the protected reserves. */
  coverDays: number;
  /** First wait from the instant of the reading, in real milliseconds. */
  stop: { atMs: number; goods: ResourceId[] } | null;
}

function cover(store: WorkStore, residents: Residents, pupils: number) {
  const { meals, cells } = schoolRation(residents, pupils);
  const free = (good: ResourceId) => Math.max(0, (store.stock[good] ?? 0) - (store.kept[good] ?? 0));
  const food = Object.fromEntries(FOODS.map(good => [good, free(good)]));
  return Math.min(mealsOf(meals) > 0 ? mealDays(food, meals) : Infinity, cells ? free('fuel_cells') / cells : Infinity);
}

function add(target: ResourceBundle, grams: ResourceBundle, before: ResourceBundle = {}) {
  for (const [r, value] of Object.entries(grams) as [ResourceId, number][]) {
    const difference = value - (before[r] ?? 0);
    if (difference > 0) target[r] = (target[r] ?? 0) + difference / 1e6;
  }
}

/** A pupil holds a post but leaves it vacant during a lesson. */
export function studyChange(before: ResourceBundle = {}, during: ResourceBundle = {}): ResourceBundle | undefined {
  const change: ResourceBundle = {};
  for (const r of new Set([...Object.keys(before), ...Object.keys(during)]) as Set<ResourceId>) {
    const delta = (during[r] ?? 0) - (before[r] ?? 0);
    if (delta) change[r] = delta;
  }
  return Object.keys(change).length ? change : undefined;
}

/** At a fixed census, simulate only the classes needed to fill the order.
 * Include the current class once, then let the daily count choose each next
 * one. A missing menu is quoted at the price of replenishing it. */
export function schoolPlan(
  roll: Trades, target: TradeTargets, residents: Residents, store: SchoolStore, untilCountMs: number,
  { housed = true, shift }: { housed?: boolean; shift?: ShiftInput | null } = {},
): SchoolPlan {
  const adults = tradeSeats(residentTotals(residents).actives);
  const goal = (k: typeof SPECIALISTS[number]) => tradeGoal(adults, target[k]);
  const wanted = SPECIALISTS.reduce((n, k) => n + goal(k), 0);
  const trained = SPECIALISTS.reduce((n, k) => n + Math.min(goal(k), roll.active?.[k] ?? 0), 0);
  const plan: SchoolPlan = { trained, goal: wanted, people: wanted - trained, days: 0,
    coverDays: 0, daily: {}, total: {}, charged: {}, stop: null };
  if (!hasLivingResidents(residents)) return { ...plan, trained: wanted, people: 0 };
  let trades: Trades = { ...roll, target };
  let { queue, stock, dayMs, base, study } = store;
  const changes = new Map<number, WorkStore['study']>();
  let at = 0;
  const reading = () => ({ stock, base, study, kept: store.kept });
  const pass = (span: number) => {
    const next = advanceWorks(queue, reading(), span, dayMs);
    stock = next.stock;
    queue = next.works;
    at += span;
    return next;
  };
  let count = Math.max(0, Math.round(untilCountMs));
  const find = () => queue.find(w => w.id === SCHOOL_WORK);
  let work = find();
  if (work) changes.set(tradeTotal(roll.training), study);
  // A legacy class is already paid. Both it and a finished class await the count.
  if (!work && tradeTotal(roll.training)) plan.days += count / dayMs;
  for (;;) {
    // A changed target or the loss of the last school takes effect at the
    // count even when the course started late or was interrupted.
    if (work && !workDone(work) && at < count) {
      const span = Math.min(work.totalMs - work.doneMs, count - at);
      const present = serveWorks(queue, reading(), dayMs);
      queue = present.works;
      const first = find()!;
      if (!Object.keys(plan.daily).length) {
        plan.daily = workPerDay(first, dayMs);
        plan.coverDays = cover(store, residents, tradeTotal(trades.training));
      }
      plan.days += span / dayMs;
      if (first.state === 'waiting') plan.stop ??= { atMs: at, goods: first.waitingFor };
      const before = usedGrams(first);
      if (plan.stop || first.state === 'held') {
        at += span;
      } else {
        const start = at;
        const step = pass(span);
        const pause = step.turns.find(t => t.id === SCHOOL_WORK && t.turn === 'stopped');
        if (pause) plan.stop = { atMs: start + pause.atMs, goods: pause.goods };
        add(plan.charged, usedGrams(find()!), before);
      }
      // Quote the missing part at the last menu, without taking it from
      // the store. A later order can cut this part short at the count.
      work = { ...find()!, doneMs: first.doneMs + span };
      add(plan.total, usedGrams(work), before);
    }
    const enrolled = advanceSchool(trades, residents, housed, dayMs, work);
    trades = enrolled.trades;
    work = enrolled.work;
    if (!work) break;
    if (enrolled.continuing) {
      queue = queue.map(w => w.id === SCHOOL_WORK ? enrolled.work! : w);
    } else {
      queue = queue.filter(w => w.id !== SCHOOL_WORK && !workDone(w));
      if (!plan.stop && count > at) pass(count - at);
      queue = [...queue, work];
    }
    if (shift) {
      const pupils = tradeTotal(trades.training);
      if (!changes.has(pupils)) {
        const lesson = settleShift({ ...shift, attending: pupils });
        changes.set(pupils, studyChange(base, lesson.rates.stockRates));
      }
      study = changes.get(pupils);
    }
    at = count;
    count = Math.round(count + dayMs);
  }
  return plan;
}

/** What supply forecasts may deduct once. The current cell rate shown on
 * the world already includes the class. Remove it before projecting beyond
 * the last lesson. */
export interface SchoolUse {
  charged: ResourceBundle;
  kept: ResourceBundle;
  cellsPerDay: number;
}
export interface SchoolReading {
  asOfMs: number;
  nextCountMs: number;
  plan?: SchoolPlan;
}

/** Forecast only. A second order can take goods from the store first,
 * leaving less for the class. The ordinary reserve remains protected. */
export function afterSchool(stock: ResourceBundle, training?: SchoolUse): ResourceBundle {
  if (!training) return stock;
  const left = { ...stock };
  for (const [good, amount] of Object.entries(training.charged) as [ResourceId, number][]) {
    const have = stock[good] ?? 0;
    left[good] = have - Math.min(amount, Math.max(0, have - (training.kept[good] ?? 0)));
  }
  return left;
}
