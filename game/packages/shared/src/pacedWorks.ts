/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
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
import { floorCents } from './formulas.js';
import type { ResidentNeeds } from './residents.js';
import { DINERS, FOOD_VALUE, FOODS } from './meals.js';
import type { ResourceBundle, ResourceId } from './resources.js';

/** Store that a stopped work asks for before it starts again, in game hours.
 * A new work asks for the same. [TUNE] */
export const WORK_START_HOURS = 1;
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

export interface PacedWork {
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
  /** Paid in full before this rule: it takes nothing more. */
  prepaid?: boolean;
}

/** The store the works share. `base` is its net flow without any work. */
export interface WorkStore { stock: Tonnes; base: Tonnes; kept: Tonnes }

export interface WorkTurn { atMs: number; id: string; turn: 'stopped' | 'started' | 'finished'; goods: ResourceId[] }

const GRAMS = 1e6;
/** A tenth of a gram: what floating point may lose along the way. */
const EPS = 1e-7;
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

/** Grams used once `doneMs` of the work are done. The product passes what a
 * double holds exactly. */
export function usedGrams(w: PacedWork, doneMs = w.doneMs): Tonnes {
  const [done, den] = builtFraction(w, doneMs);
  return Object.fromEntries(goodsOf(w).map((r) => [r, Number((BigInt(w.price[r]!) * done) / den)]));
}
/** Grams of the price the work has not used yet. */
export function unusedGrams(w: PacedWork): Tonnes {
  const used = usedGrams(w);
  return Object.fromEntries(goodsOf(w).map((r) => [r, w.price[r]! - used[r]!]));
}

/** Part of a gram that the progress has reached and not taken yet, in tonnes. A
 * forecast counts it, or its instants would depend on when somebody looked. */
export function begunGram(w: PacedWork, r: ResourceId): number {
  const price = w.price[r];
  if (!price || w.prepaid || workDone(w)) return 0;
  const [done, den] = builtFraction(w, w.doneMs);
  return ratio((BigInt(price) * done) % den, den) / GRAMS;
}

/** Tonnes the work takes in a game day while it runs. `dayMs` is the real length
 * of a game day. */
export function workPerDay(w: PacedWork, dayMs: number): ResourceBundle {
  if (w.state === 'suspended') return {};
  const { totalMs } = workClock(w);
  return Object.fromEntries(goodsOf(w).map((r) => [r, (w.price[r]! / GRAMS / totalMs) * dayMs]));
}
/** What a new work takes in its first hour, in tonnes. */
export function firstHour(w: PacedWork, dayMs: number): ResourceBundle {
  if (w.state === 'suspended') return {};
  const share = Math.min(leftMs(w), (WORK_START_HOURS / 24) * dayMs) / Math.max(1, workClock(w).totalMs);
  return Object.fromEntries(goodsOf(w).map((r) => [r, (w.price[r]! / GRAMS) * share]));
}

/** A work that nothing has begun: its price, and its whole length. */
export const newWork = (price: ResourceBundle, totalMs: number, id = ''): PacedWork =>
  ({ id, price: toGrams(price), totalMs, doneMs: 0, state: 'waiting', waitingFor: [] });

/** Goods whose first hour is not in the store once the people are served. A new
 * work then waits from the start: a warning, never a refusal. */
export function startShortfall(
  work: PacedWork, { stock, kept }: Pick<WorkStore, 'stock' | 'kept'>, dayMs: number,
): { good: ResourceId; have: number; need: number }[] {
  return (Object.entries(firstHour(work, dayMs)) as [ResourceId, number][]).flatMap(([good, need]) => {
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

/** Decides, oldest first, which works the store can follow now. `works` are in
 * the order of their start. Nothing moves: only states and flows are answered. */
export function serveWorks(works: readonly PacedWork[], { stock, base, kept }: WorkStore, dayMs: number) {
  const net: Tonnes = {}, longest: Tonnes = {}, reserved: Tonnes = {}, floor: Tonnes = {};
  const flow = (r: ResourceId) => net[r] ?? (base[r] ?? 0) / dayMs;
  const begun: Tonnes = {};
  for (const w of works) {
    if (w.state === 'suspended' || w.state === 'held') continue;
    for (const r of goodsOf(w)) begun[r] = (begun[r] ?? 0) + begunGram(w, r);
  }
  const room = (r: ResourceId) => (stock[r] ?? 0) - (begun[r] ?? 0) - (kept[r] ?? 0) - (reserved[r] ?? 0);
  // Two milliseconds at least: an instant is read at whole milliseconds.
  const stop = Math.max(2, (WORK_STOP_MINUTES / 1440) * dayMs), start = Math.max(4, (WORK_START_HOURS / 24) * dayMs);
  const awaited = new Set<ResourceId>();
  /** Levels at which a waiting work changes, read at the flows of the end. */
  const marks: { good: ResourceId; missing: number }[] = [];
  let nextMs = Infinity;
  const served = works.map((w): PacedWork => {
    if (workDone(w) || w.state === 'held' || w.state === 'suspended') return w;
    const { totalMs } = workClock(w);
    const goods = w.prepaid ? [] : goodsOf(w);
    const short: ResourceId[] = [], needs: Tonnes = {}, own: typeof marks = [];
    for (const r of goods) {
      const lasts = w.state === 'running' ? Math.min(stop, Math.max(longest[r] ?? 0, leftMs(w)))
        : longest[r] ? start : Math.min(start, leftMs(w));
      const need = needs[r] = Math.max(0, w.price[r]! / GRAMS / totalMs - flow(r)) * lasts;
      if (awaited.has(r)) { short.push(r); continue; }
      own.push({ good: r, missing: need - room(r) });
      if (room(r) + EPS < need) short.push(r);
    }
    if (short.length) {
      // What it lacks goes to nobody younger, and neither does the start it
      // already has of its other goods. Otherwise it would never start again.
      for (const r of goods) if (!short.includes(r)) reserved[r] = (reserved[r] ?? 0) + needs[r]!;
      for (const r of short) awaited.add(r);
      marks.push(...own);
      return { ...w, state: 'waiting', waitingFor: short };
    }
    for (const r of goods) {
      net[r] = flow(r) - w.price[r]! / GRAMS / totalMs;
      longest[r] = Math.max(longest[r] ?? 0, leftMs(w));
      floor[r] = room(r);
    }
    nextMs = Math.min(nextMs, leftMs(w));
    return { ...w, state: 'running', waitingFor: [] };
  });
  const at = (ms: number) => { nextMs = Math.min(nextMs, Math.max(1, Math.ceil(ms - 1e-3))); };
  for (const r of Object.keys(longest) as ResourceId[]) {
    if (!(flow(r) < 0)) continue;
    const empty = (floor[r]! + EPS) / -flow(r);
    // A work that ends before the store does never stops for it.
    if (empty < longest[r]!) at(empty - stop);
  }
  for (const { good, missing } of marks) {
    if (missing > EPS && flow(good) > 0) at(missing / flow(good));
    if (missing <= EPS && flow(good) < 0) at((EPS - missing) / -flow(good) + 1);
  }
  const rates: Tonnes = {};
  for (const r of Object.keys(net) as ResourceId[]) rates[r] = net[r]! * dayMs;
  return {
    works: served,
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
  let now = [...works], at = 0;
  for (;;) {
    const { works: served, nextMs } = serveWorks(now, { ...store, stock }, dayMs);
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
    for (const r of new Set([...Object.keys(store.base), ...Object.keys(taken)]) as Set<ResourceId>)
      stock[r] = Math.max(0, (stock[r] ?? 0) + ((store.base[r] ?? 0) * step) / dayMs - (taken[r] ?? 0) / GRAMS);
    at += step;
  }
  return { works: now, stock, turns };
}

export interface WorkOutlook {
  /** Real milliseconds before the end. Null when a good never comes. */
  endMs: number | null;
  /** First stop, and what the store is then short of. */
  stop: { atMs: number; goods: ResourceId[] } | null;
}
/** Changes looked at before a forecast gives up: two for each hour of stop. */
const OUTLOOK_TURNS = 600;
/** Where the works go if nothing else changes on the world. */
export function outlook(works: readonly PacedWork[], store: WorkStore, dayMs: number): Map<string, WorkOutlook> {
  const seen = new Map<string, WorkOutlook>(works.map((w) => [w.id, { endMs: workDone(w) ? 0 : null, stop: null }]));
  let now = [...works], stock = { ...store.stock }, at = 0;
  for (let n = 0; n < OUTLOOK_TURNS; n++) {
    const { works: served, nextMs } = serveWorks(now, { ...store, stock }, dayMs);
    for (const w of served)
      if (w.state === 'waiting') seen.get(w.id)!.stop ??= { atMs: at, goods: w.waitingFor };
    if (nextMs === null) break;
    const step = advanceWorks(served, { ...store, stock }, nextMs, dayMs);
    at += nextMs;
    now = step.works;
    stock = step.stock;
    for (const { id, turn } of step.turns) if (turn === 'finished') seen.get(id)!.endMs = at;
    if (now.every(workDone)) break;
  }
  return seen;
}

/** What giving a work up brings back, in tonnes: half of what it used, and all
 * it had been given and never used. Never above a hundredth of a tonne. */
export function abandonReturns(w: PacedWork): ResourceBundle {
  const used = usedGrams(w), unused = unusedGrams(w);
  return Object.fromEntries(goodsOf(w).flatMap((r) => {
    const tons = floorCents((used[r]! * ABANDON_RETURN + (w.prepaid ? unused[r]! : 0)) / GRAMS);
    return tons > 0 ? [[r, tons]] : [];
  }));
}
