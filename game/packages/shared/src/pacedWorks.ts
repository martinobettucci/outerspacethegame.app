/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** @spec docs/BACKLOG.md#O5-42 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.190 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.143 */
/**
 * What lasts takes its goods as it progresses. The one rule for every work that
 * is paid along the way: its pace, what it takes, when a missing good stops it,
 * when it starts again, who is served first and what abandoning gives back.
 *
 * Pure. Progress is a whole number of real milliseconds and a price a whole
 * number of grams, so what is taken depends on the progress alone, never on how
 * many times somebody looked. A store and its other flows are in tonnes.
 */
import type { ResidentNeeds } from './residents.js';
import { DINERS, FOOD_VALUE, FOODS } from './meals.js';
import { REPAIR_STEEL_T_PER_HP, REPAIR_STEEL_H_T_PER_HP } from './wear.js';
import type { ResourceBundle, ResourceId } from './resources.js';

/** Store that a stopped work asks for before it starts again, in game hours at
 * the pace it would have without workers. A new work asks for the same. [TUNE] */
export const WORK_START_HOURS = 1;
/** A start gives a crewed work at least this long at its own pace, in game
 * minutes. It only weighs when production nearly feeds the works: without it
 * the work would turn at each reading. [TUNE] */
export const WORK_CREW_RUN_MINUTES = 15;
/** A work stops while the store still covers this long, in game minutes, so that
 * nothing is ever taken from an empty store. [TUNE] */
export const WORK_STOP_MINUTES = 1;
/** Days of what people draw that no work may take. [TUNE] */
export const WORK_KEPT_DAYS = 3;
/** Share of what a work has taken that comes back when it is given up. [TUNE] */
export const ABANDON_RETURN = 0.5;

/** `held`: nobody runs the world, or it is sealed. Its clock does not turn. */
export type WorkState = 'running' | 'waiting' | 'held' | 'suspended';
type Tonnes = Partial<Record<ResourceId, number>>;

export const ORDER_KINDS = ['ship', 'item', 'unit', 'install', 'remove', 'repair', 'port', 'gate', 'habitat', 'course', 'batch', 'retool', 'burn'] as const;
export type OrderKind = typeof ORDER_KINDS[number];
/** Only public information about a delivery. Never pass an event payload to a client. */
export interface WorkSubject {
  name: string;
  hostId?: string;
  targetId?: string;
  queue?: string;
  level?: number;
  size?: string;
  category?: string;
  shared?: boolean;
  missingLine?: boolean;
  prior?: ResourceBundle;
  parts?: { fitted: number; total: number; waiting: boolean };
  store: 'world' | 'ship' | 'hold' | 'tank';
}

export interface PacedWork {
  /** A production line runs one job at a time. A legacy delivery may still occupy it. */
  line?: string;
  blocked?: boolean;
  /** It destroys instead of building: every other work is served before it,
   * whatever their order (DESIGN_GUIDE §6.5). */
  yields?: boolean;
  /** A physical delivery or the next checked position must precede further progress. */
  limitMs?: number;
  id: string;
  /** Whole price, in grams. */
  price: Tonnes;
  /** Length of the work and part already done, in whole real milliseconds. */
  totalMs: number;
  doneMs: number;
  /** Exact share built per remaining millisecond. Absent for 1/totalMs.
   * Decimal strings survive a JSON round trip even for a long sequence of orders. */
  step?: [string, string];
  state: WorkState;
  /** Goods the store is short of, while it waits. */
  waitingFor: ResourceId[];
  /** Length the whole work would have without workers, same terms otherwise.
   * A start is measured at that pace. Absent for a work that takes no crew. */
  noCrewMs?: number;
  /** While it waits: the free store that each lacking good needs to start, in
   * tonnes. Answered by `serveWorks`, never stored. */
  toStart?: Tonnes;
  /** Paid in full before this rule: it takes nothing more. */
  prepaid?: boolean;
  /** Only a visitor's work leaves this much for the owner, in tonnes. */
  portFloor?: Tonnes;
  /** A class can change foods and a port can change steel. Each alternative
   * prices the entire job in grams, in order of preference. */
  menus?: Tonnes[];
  /** At the last menu change, whole grams already taken and the numerator
   * of the fraction begun for each good (denominator totalMs). */
  bill?: { atMs: number; taken: Tonnes; rest: Tonnes };
}

/** The store the works share. The difference made by absent hands is
 * counted only while the lesson actually runs. Both flows exclude works. */
export interface WorkStore {
  stock: Tonnes;
  base: Tonnes;
  kept: Tonnes;
  study?: Tonnes;
}

export interface WorkTurn { atMs: number; id: string; turn: 'stopped' | 'started' | 'finished'; goods: ResourceId[] }

const GRAMS = 1e6;
/** A tenth of a gram: what floating point may lose along the way. */
const EPS = 1e-7;
// A repeated test of the very same edge after many additions must compare
// the same way. This is a ten-millionth of a gram.
const ROUND = 1e-13;
const goodsOf = (w: PacedWork) => Object.keys(w.price).filter((r) => w.price[r as ResourceId]! > 0) as ResourceId[];
export const workDone = (w: PacedWork) => w.doneMs >= w.totalMs;
const leftMs = (w: PacedWork) => w.totalMs - w.doneMs;

function slope(w: PacedWork): [bigint, bigint] {
  return w.step ? [BigInt(w.step[0]), BigInt(w.step[1])] : [1n, BigInt(w.totalMs)];
}

function gcd(a: bigint, b: bigint) {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Only for reading a rate or a fraction of a gram. After many orders the
 * denominator may outgrow a double. Integer accounts never use this. */
function ratio(n: bigint, d: bigint): number {
  return Number.isFinite(Number(n)) && Number.isFinite(Number(d))
    ? Number(n) / Number(d) : Number((n << 96n) / d) / 2 ** 96;
}

/** Keep the exact unbuilt share R. Cover it in ceil(R × length) whole
 * milliseconds and spread the rounding over that remainder. Orders at
 * the same instant are reversible, even on the fast clock. DAT §14.154. */
export function changePace<T extends PacedWork>(w: T, totalMs: number): T {
  if (workDone(w) || w.totalMs === totalMs) return w;
  const [num, den] = slope(w);
  const rest = BigInt(leftMs(w)) * num;
  const ticks = (rest * BigInt(totalMs) + den - 1n) / den;
  const next = { ...w, totalMs, doneMs: totalMs - Number(ticks) };
  const common = gcd(rest, ticks * den);
  if (rest === common && ticks * den === common * BigInt(totalMs)) delete next.step;
  else next.step = [String(rest / common), String(ticks * den / common)];
  return next;
}

/** Equivalent clock for a continuous progress bar. The difference stays
 * the real wait, and the ratio is exactly the built share up to display precision. */
export function workClock(w: PacedWork) {
  if (!w.step) return { totalMs: w.totalMs, doneMs: w.doneMs };
  const [num, den] = slope(w);
  const totalMs = ratio(den, num);
  return { totalMs, doneMs: totalMs - leftMs(w) };
}

function builtFraction(w: PacedWork, doneMs: number): [bigint, bigint] {
  if (doneMs >= w.totalMs) return [1n, 1n];
  const [num, den] = slope(w);
  const done = den - BigInt(w.totalMs - Math.max(0, doneMs)) * num;
  return [done < 0n ? 0n : done, den];
}

export const toGrams = (bundle: ResourceBundle): Tonnes =>
  Object.fromEntries(Object.entries(bundle).map(([r, t]) => [r, Math.round((t ?? 0) * GRAMS)]));
export const toTonnes = (grams: Tonnes): ResourceBundle =>
  Object.fromEntries(Object.entries(grams).map(([r, g]) => [r, (g ?? 0) / GRAMS]));

const STEELS = ['steel_l', 'steel_h'] as const;

/** The two possible prices of a visitor's repair, in order of use. */
export function steelChoices(points: number, floor: ResourceBundle) {
  return {
    portFloor: { steel_l: floor.steel_l ?? 0, steel_h: floor.steel_h ?? 0 },
    menus: [toGrams({ steel_l: points * REPAIR_STEEL_T_PER_HP }), toGrams({ steel_h: points * REPAIR_STEEL_H_T_PER_HP })],
  };
}

/** Foods absent from today's menu can come back before the next reading. */
export const workGoods = (w: PacedWork) => w.menus
  ? [...new Set([...w.menus, w.price, w.bill?.rest ?? {}].flatMap(b => Object.keys(b) as ResourceId[]))]
  : goodsOf(w);

/** Numerator of the grams earned since the last change of price. */
function accrued(w: PacedWork, r: ResourceId, doneMs: number) {
  const span = Math.max(0, Math.min(w.totalMs, doneMs) - (w.bill?.atMs ?? 0));
  return BigInt(w.price[r] ?? 0) * BigInt(span) + BigInt(w.bill?.rest[r] ?? 0);
}

/** Grams used once `doneMs` of the work are done. The product passes what a
 * double holds exactly. */
export function usedGrams(w: PacedWork, doneMs = w.doneMs): Tonnes {
  if (!w.bill) {
    const [done, den] = builtFraction(w, doneMs);
    return Object.fromEntries(goodsOf(w).map((r) => [r, Number((BigInt(w.price[r]!) * done) / den)]));
  }
  const used = { ...w.bill.taken };
  for (const r of goodsOf(w)) used[r] = (used[r] ?? 0) + Number(accrued(w, r, doneMs) / BigInt(w.totalMs));
  return used;
}
/** Grams left if the present menu lasts. */
export function unusedGrams(w: PacedWork): Tonnes {
  const used = usedGrams(w), final = usedGrams(w, w.totalMs);
  return Object.fromEntries(goodsOf(w).map((r) => [r, final[r]! - used[r]!]));
}

/** Part of a gram that the progress has reached and not taken yet, in tonnes. */
export function begunGram(w: PacedWork, r: ResourceId): number {
  if (w.prepaid) return 0;
  // A class that changed foods may end on part of a gram of each. Nobody
  // takes it: it goes back to the store with the last reading.
  if (w.bill) return Number(accrued(w, r, w.doneMs) % BigInt(w.totalMs)) / w.totalMs / GRAMS;
  if (workDone(w)) return 0;
  const price = w.price[r];
  if (!price) return 0;
  const [done, den] = builtFraction(w, w.doneMs);
  return ratio((BigInt(price) * done) % den, den) / GRAMS;
}

const sameMenu = (w: PacedWork, price: Tonnes) =>
  Object.keys(price).length === Object.keys(w.price).length && goodsOf(w).every(r => w.price[r] === price[r]);

function changeMenu(w: PacedWork, price: Tonnes): PacedWork {
  if (sameMenu(w, price)) return w;
  if (!w.doneMs) return { ...w, price };
  const rest = { ...w.bill?.rest };
  for (const r of goodsOf(w)) rest[r] = Number(accrued(w, r, w.doneMs) % BigInt(w.totalMs));
  return { ...w, price, bill: { atMs: w.doneMs, taken: usedGrams(w), rest } };
}

/** Tonnes the work takes in a game day while it runs. `dayMs` is the real length
 * of a game day. */
export function workPerDay(w: PacedWork, dayMs: number): ResourceBundle {
  if (w.state === 'suspended') return {};
  const { totalMs } = workClock(w);
  return Object.fromEntries(goodsOf(w).map((r) => [r, (w.price[r]! / GRAMS / totalMs) * dayMs]));
}
/** How many times longer the work would last without its crew. */
const crewSpeed = (w: PacedWork) => (w.noCrewMs ?? w.totalMs) / w.totalMs;

/** What a new work takes in its first hour without workers, in tonnes. */
export function firstHour(w: PacedWork, dayMs: number): ResourceBundle {
  if (w.state === 'suspended') return {};
  const slow = crewSpeed(w);
  const share = Math.min(leftMs(w) * slow, (WORK_START_HOURS / 24) * dayMs) / Math.max(1, workClock(w).totalMs * slow);
  return Object.fromEntries(goodsOf(w).map((r) => [r, (w.price[r]! / GRAMS) * share]));
}

/** Tonnes of a good that the store needs before a new or stopped work sets
 * off: its first hour without workers, less what comes in meanwhile, so a crew
 * never raises it (DESIGN_GUIDE §6.0). Only when production nearly feeds the
 * works does the run of the crew ask for more. `flow` is the net flow without
 * this work, in tonnes a real millisecond. `shared`: a work already at work
 * takes the good too, and may outlast this one. */
function startNeed(w: PacedWork, grams: number, flow: number, dayMs: number, shared: boolean): number {
  const slow = crewSpeed(w), { totalMs } = workClock(w);
  const start = Math.max(4, (WORK_START_HOURS / 24) * dayMs), run = Math.max(3, (WORK_CREW_RUN_MINUTES / 1440) * dayMs);
  const need = (lasts: number, pace: number) => Math.max(0, (grams / GRAMS) * (lasts / (totalMs * pace)) - flow * lasts);
  return Math.max(need(shared ? start : Math.min(start, leftMs(w) * slow), slow), need(Math.min(run, leftMs(w)), 1));
}

/** A work that nothing has begun: its price, and its whole length. */
export const newWork = (price: ResourceBundle, totalMs: number, id = ''): PacedWork =>
  ({ id, price: toGrams(price), totalMs, doneMs: 0, state: 'waiting', waitingFor: [] });

/** Goods that the store, once the people are served, lacks for a start. A new
 * work then waits from the start: a warning, never a refusal. `base`, when
 * given, counts what comes in meanwhile, as the server does. */
export function startShortfall(
  work: PacedWork, { stock, kept, base }: Pick<WorkStore, 'stock' | 'kept'> & { base?: WorkStore['base'] }, dayMs: number,
): { good: ResourceId; have: number; need: number }[] {
  if (work.state === 'suspended') return [];
  return goodsOf(work).flatMap((good) => {
    const need = startNeed(work, work.price[good]!, (base?.[good] ?? 0) / dayMs, dayMs, false);
    const have = Math.max(0, (stock[good] ?? 0) - (kept[good] ?? 0));
    return have + EPS < need ? [{ good, have, need }] : [];
  });
}

/** Food, water, air, the cells and the parts of the people of a world come
 * before any work. Each food keeps what feeds everyone if it is the only one. */
export function keptForPeople(needs: ResidentNeeds): Tonnes {
  const days = (perDay: number) => perDay * WORK_KEPT_DAYS;
  const kept: Tonnes = {
    water: days(needs.water), oxygen: days(needs.oxygen), fuel_cells: days(needs.cells), silicon: days(needs.parts),
  };
  for (const food of FOODS) kept[food] = days(DINERS.reduce((t, diner) => t + needs.meals[diner] / FOOD_VALUE[food][diner], 0));
  return Object.fromEntries(Object.entries(kept).filter(([, t]) => t! > 0));
}

type Mark = { good: ResourceId; missing: number };
type WaitingClass = { work: PacedWork; needs: Tonnes; marks: Mark[] };

/** Serves the queue in the order of the starts, the works that yield last.
 * The answer keeps the order it was given. */
export function serveWorks(works: readonly PacedWork[], store: WorkStore, dayMs: number) {
  if (!works.some(w => w.yields)) return serveQueue(works, store, dayMs);
  const order = works.map((_, i) => i).sort((a, b) => Number(!!works[a]!.yields) - Number(!!works[b]!.yields) || a - b);
  const served = serveQueue(order.map(i => works[i]!), store, dayMs);
  const inPlace = [...works];
  order.forEach((i, n) => { inPlace[i] = served.works[n]!; });
  return { ...served, works: inPlace };
}

/** When the class can run, the whole queue must use the output of the
 * smaller shift. Otherwise everyone keeps working, including the pupils.
 * The harvest of the full shift fills the gap found with the smaller one. */
function serveQueue(works: readonly PacedWork[], { stock, base, kept, study }: WorkStore, dayMs: number): ReturnType<typeof serveShift> {
  const school = study ? works.findIndex(w => w.menus && !w.portFloor && !workDone(w) && w.state !== 'held') : -1;
  if (!study || school < 0)
    return serveShift(works, { stock, base, kept }, dayMs);
  const reduced = { ...base };
  for (const [good, change] of Object.entries(study) as [ResourceId, number][])
    reduced[good] = (base[good] ?? 0) + change;
  const decide = (queue: readonly PacedWork[]) => {
    const lesson = serveShift(queue, { stock, base: reduced, kept }, dayMs);
    return lesson.studying ? lesson : serveShift(queue, { stock, base, kept }, dayMs, lesson.waiting);
  };
  const first = decide(works);
  // An older site may start on the full shift. From that instant it
  // needs the shorter running reserve, including in the admission check.
  // The sites before the school do not depend on any younger decision.
  const changed = !first.studying && first.works.some((w, i) => i < school && w.state !== works[i]!.state);
  return changed ? decide(first.works) : first;
}

/** Some thirty thousand years: no real flow of the game is that slow. */
const NEVER_MS = 1e15;

/** Decides, oldest first, which works the store can follow now. `works` are in
 * the order of their start. Nothing moves: only states and flows are answered. */
function serveShift(works: readonly PacedWork[], { stock, base, kept }: WorkStore, dayMs: number, waiting?: WaitingClass) {
  // A last tenth of a gram must not make an empty menu preferable.
  const menuGoods = new Set(works.filter(w => w.menus).flatMap(workGoods));
  const tolerance = (r: ResourceId) => menuGoods.has(r) ? ROUND : EPS;
  const net: Tonnes = {}, longest: Tonnes = {}, reserved: Tonnes = {}, floor: Tonnes = {};
  const flow = (r: ResourceId) => net[r] ?? (base[r] ?? 0) / dayMs;
  const begun: Tonnes = {};
  for (const w of works) {
    if (workDone(w) || w.state === 'suspended' || w.state === 'held') continue;
    for (const r of workGoods(w)) begun[r] = (begun[r] ?? 0) + begunGram(w, r);
  }
  const room = (r: ResourceId) => (stock[r] ?? 0) - (begun[r] ?? 0) - (kept[r] ?? 0) - (reserved[r] ?? 0);
  // Two milliseconds at least: an instant is read at whole milliseconds.
  const stop = Math.max(2, (WORK_STOP_MINUTES / 1440) * dayMs);
  const awaited = new Set<ResourceId>();
  /** Levels at which a waiting work changes, read at the flows of the end. */
  const marks: Mark[] = [];
  // While a class waits, an older work can lose its claim at the yield
  // of the smaller shift. That frees another good for a different menu.
  const earlier: Mark[] = [];
  // In the last hour the price of changing to a better food falls with
  // the remaining course. This can make a change possible even at zero flow.
  const changes: { good: ResourceId; short: number; perMs: number }[] = [];
  let nextMs = Infinity, studying = false;
  // A line grants time, never priority on the store. A suspended job yields
  // its place. An older job waiting for goods keeps the line, without drawing.
  const lines = new Set<string>();
  const queued = new Set<PacedWork>();
  for (const w of works) {
    if (workDone(w) || w.state === 'suspended' || w.state === 'held') continue;
    if (w.blocked || (w.line && lines.has(w.line))) queued.add(w);
    if (w.line) lines.add(w.line);
  }
  const served = works.map(function serve(w): PacedWork {
    const markStart = marks.length, changeStart = changes.length;
    const stopped = (): PacedWork => {
      // As soon as this work stops it needs the restart hour. Younger
      // orders must see that same reservation even before the next reading.
      marks.length = markStart;
      changes.length = changeStart;
      return serve({ ...w, state: 'waiting' });
    };
    if (workDone(w) || w.state === 'held' || w.state === 'suspended') return w;
    const { totalMs } = workClock(w);
    if (queued.has(w) || (w.limitMs !== undefined && w.doneMs >= w.limitMs))
      return { ...w, state: 'waiting', waitingFor: [], toStart: undefined };
    const lesson = !!w.menus && !w.portFloor;
    const free = (good: ResourceId) => room(good) - Math.max(0, (w.portFloor?.[good] ?? 0) - (kept[good] ?? 0));
    if (lesson && waiting) {
      // Protect the same restart hour from younger orders, even if the
      // hands at their posts could have fed the class immediately.
      for (const r of goodsOf(waiting.work)) {
        if (waiting.work.waitingFor.includes(r)) awaited.add(r);
        else reserved[r] = (reserved[r] ?? 0) + waiting.needs[r]!;
      }
      marks.push(...waiting.marks);
      return waiting.work;
    }
    const required = (r: ResourceId, grams: number, running: boolean) => running
      ? Math.max(0, grams / GRAMS / totalMs - flow(r)) * Math.min(stop, Math.max(longest[r] ?? 0, leftMs(w)))
      : startNeed(w, grams, flow(r), dayMs, !!longest[r]);
    if (w.menus?.length && !w.prepaid) {
      // Watch preferred alternatives even while another one is in use.
      // Cells cost the same on every meal and are checked with the whole bill.
      const better: typeof changes = [];
      let choice: Tonnes | undefined;
      for (const menu of w.menus) {
        const running = w.state === 'running' && sameMenu(w, menu);
        let fits = true;
        for (const good of w.portFloor ? STEELS : FOODS) {
          if (!menu[good]) continue;
          const missing = required(good, menu[good]!, running) - free(good);
          if (missing > tolerance(good) && !awaited.has(good)) {
            marks.push({ good, missing });
            if (!longest[good] && !running) {
              const perMs = Math.max(0, menu[good]! / GRAMS / totalMs - flow(good));
              better.push({ good, perMs, short: perMs * leftMs(w) - free(good) });
            }
          }
          if (missing > tolerance(good) || awaited.has(good)) fits = false;
        }
        if (fits) { choice = menu; break; }
      }
      if (!choice && w.state === 'running') return stopped();
      w = changeMenu(w, choice ?? w.menus[0]!);
      changes.push(...better);
    }
    const goods = w.prepaid ? [] : goodsOf(w);
    const short: ResourceId[] = [], needs: Tonnes = {}, own: typeof marks = [];
    for (const r of goods) {
      const need = needs[r] = required(r, w.price[r]!, w.state === 'running');
      if (awaited.has(r)) { short.push(r); continue; }
      own.push({ good: r, missing: need - free(r) });
      if (free(r) + tolerance(r) < need) short.push(r);
    }
    if (short.length) {
      if (w.state === 'running' && goods.some(r => menuGoods.has(r))) return stopped();
      // What it lacks goes to nobody younger, and neither does the start it
      // already has of its other goods. Otherwise it would never start again.
      for (const r of goods) if (!short.includes(r)) reserved[r] = (reserved[r] ?? 0) + needs[r]!;
      // A port's own reserves remain available to the owner.
      for (const r of short) if (!w.portFloor?.[r]) awaited.add(r);
      marks.push(...own);
      const toStart = Object.fromEntries(short.filter(r => free(r) + tolerance(r) < needs[r]!).map(r => [r, needs[r]]));
      const work: PacedWork = { ...w, state: 'waiting', waitingFor: short, toStart };
      if (lesson) waiting = { work, needs, marks: [...marks, ...earlier] };
      return work;
    }
    if (lesson) studying = true;
    else if (menuGoods.size && !studying) earlier.push(...own);
    for (const r of goods) {
      net[r] = flow(r) - w.price[r]! / GRAMS / totalMs;
      longest[r] = Math.max(longest[r] ?? 0, leftMs(w));
      floor[r] = Math.min(floor[r] ?? Infinity, free(r));
    }
    nextMs = Math.min(nextMs, leftMs(w), (w.limitMs ?? w.totalMs) - w.doneMs);
    return { ...w, state: 'running', waitingFor: [], toStart: undefined };
  });
  // Made and used can cancel out but for the dust of a rounding. The change
  // would come in millions of years, past the last date: nothing is due.
  const at = (ms: number) => { if (ms < NEVER_MS) nextMs = Math.min(nextMs, Math.max(1, Math.ceil(ms - 1e-3))); };
  for (const r of Object.keys(longest) as ResourceId[]) {
    if (!(flow(r) < 0)) continue;
    // Use the very same boundary as the admission check. Even a fraction
    // of a gram takes time to pass when production almost matches the use.
    const empty = (floor[r]! + tolerance(r)) / -flow(r);
    // A work that ends before the store does never stops for it.
    if (floor[r]! + tolerance(r) < -flow(r) * longest[r]!) at(empty - stop);
  }
  if (changes.length) {
    for (const { good, short, perMs } of changes) {
      const gain = flow(good) + perMs;
      if (gain > 0 && short > tolerance(good)) at(short / gain);
    }
  }
  for (const { good, missing } of marks) {
    if (missing > tolerance(good) && flow(good) > 0) at(missing / flow(good));
    if (missing <= tolerance(good) && flow(good) < 0) at(Math.floor((tolerance(good) - missing) / -flow(good)) + 1);
  }
  const rates: Tonnes = {};
  for (const r of Object.keys(net) as ResourceId[]) rates[r] = net[r]! * dayMs;
  return {
    works: served, studying, waiting,
    /** Net flow of each good a running work takes, works included, in tonnes a day. */
    rates,
    /** Real milliseconds before the next change. Null when nothing is due. */
    nextMs: nextMs === Infinity ? null : nextMs,
  };
}

/** Lets `spanMs` pass, from change to change. Many short steps give what one
 * long step gives. Goods are debited to the gram. */
export function advanceWorks(works: readonly PacedWork[], store: WorkStore, spanMs: number, dayMs: number) {
  const stock = { ...store.stock };
  const turns: WorkTurn[] = [];
  let now = [...works], at = 0, studyMs = 0;
  for (;;) {
    const { works: served, nextMs, studying } = serveWorks(now, { ...store, stock }, dayMs);
    served.forEach((w, i) => {
      if (w.state === now[i]!.state) return;
      turns.push({ atMs: at, id: w.id, turn: w.state === 'running' ? 'started' : 'stopped', goods: w.waitingFor });
    });
    now = served;
    if (at >= spanMs) break;
    const step = Math.min(spanMs - at, nextMs ?? Infinity);
    const taken: Tonnes = {};
    now = now.map((w) => {
      if (w.state !== 'running' || workDone(w)) return w;
      const after = { ...w, doneMs: Math.min(w.totalMs, w.doneMs + step) };
      if (!w.prepaid) {
        const before = usedGrams(w), used = usedGrams(after);
        for (const r of goodsOf(w)) taken[r] = (taken[r] ?? 0) + used[r]! - before[r]!;
      }
      if (workDone(after)) turns.push({ atMs: at + step, id: w.id, turn: 'finished', goods: [] });
      return after;
    });
    if (studying) studyMs += step;
    const shift = studying ? store.study : undefined;
    for (const r of new Set([...Object.keys(store.base), ...Object.keys(shift ?? {}), ...Object.keys(taken)]) as Set<ResourceId>) {
      const rate = (store.base[r] ?? 0) + (shift?.[r] ?? 0);
      stock[r] = Math.max(0, (stock[r] ?? 0) + (rate * step) / dayMs - (taken[r] ?? 0) / GRAMS);
    }
    at += step;
  }
  return { works: now, stock, turns, studyMs };
}

export interface WorkOutlook {
  /** Real milliseconds before the end. Null when a good never comes. */
  endMs: number | null;
  /** Real milliseconds before a waiting work starts. Null when none is foreseen. */
  startMs: number | null;
  /** First stop, and what the store is then short of. */
  stop: { atMs: number; goods: ResourceId[] } | null;
}
/** Changes looked at before a forecast gives up: two for each hour of stop. */
const OUTLOOK_TURNS = 600;
/** Where the works go if nothing else changes on the world. */
export function outlook(works: readonly PacedWork[], store: WorkStore, dayMs: number): Map<string, WorkOutlook> {
  const seen = new Map<string, WorkOutlook>(works.map((w) => [w.id, { endMs: workDone(w) ? 0 : null, startMs: null, stop: null }]));
  // Forecast the price through the last point if the route stays clear
  // and each module can be fitted. An actual blockage already reached
  // stays a stop. Only the authoritative clock can pass such a point.
  let now = works.map(w => w.limitMs !== undefined && w.doneMs < w.limitMs ? { ...w, limitMs: undefined } : w);
  let stock = { ...store.stock }, at = 0;
  for (let n = 0; n < OUTLOOK_TURNS; n++) {
    const { works: served, nextMs } = serveWorks(now, { ...store, stock }, dayMs);
    for (const w of served)
      if (w.state === 'waiting' && w.waitingFor.length) seen.get(w.id)!.stop ??= { atMs: at, goods: w.waitingFor };
    if (nextMs === null) break;
    const step = advanceWorks(served, { ...store, stock }, nextMs, dayMs);
    at += nextMs;
    now = step.works;
    stock = step.stock;
    for (const { id, turn } of step.turns) {
      if (turn === 'finished') seen.get(id)!.endMs = at;
      if (turn === 'started') seen.get(id)!.startMs ??= at;
    }
    if (now.every(workDone)) break;
  }
  return seen;
}

/** What giving a work up brings back, in tonnes: half of what it used, and all
 * it had been given and never used. Round down once, to a whole gram. */
export function abandonReturns(w: PacedWork): ResourceBundle {
  const used = usedGrams(w), unused = unusedGrams(w);
  return Object.fromEntries(workGoods(w).flatMap((r) => {
    const tons = (Math.floor((used[r] ?? 0) * ABANDON_RETURN) + (w.prepaid ? unused[r] ?? 0 : 0)) / GRAMS;
    return tons > 0 ? [[r, tons]] : [];
  }));
}
