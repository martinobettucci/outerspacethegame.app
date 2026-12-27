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
import { siliconFloor } from './siliconOrder.js';
import type { ResidentNeeds, Residents } from './residents.js';
import { FOOD_RESOURCES, type ResourceBundle, type ResourceId } from './resources.js';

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
export type WorkState = 'running' | 'waiting' | 'held';
type Tonnes = Partial<Record<ResourceId, number>>;

export interface PacedWork {
  id: string;
  /** Whole price, in grams. */
  price: Tonnes;
  /** Length of the work and part already done, in whole real milliseconds. */
  totalMs: number;
  doneMs: number;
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

export const toGrams = (bundle: ResourceBundle): Tonnes =>
  Object.fromEntries(Object.entries(bundle).map(([r, t]) => [r, Math.round((t ?? 0) * GRAMS)]));
export const toTonnes = (grams: Tonnes): ResourceBundle =>
  Object.fromEntries(Object.entries(grams).map(([r, g]) => [r, (g ?? 0) / GRAMS]));

/** Grams used once `doneMs` of the work are done. The product passes what a
 * double holds exactly. */
export function usedGrams(w: PacedWork, doneMs = w.doneMs): Tonnes {
  const done = BigInt(Math.min(w.totalMs, Math.max(0, doneMs)));
  return Object.fromEntries(goodsOf(w).map((r) =>
    [r, w.totalMs > 0 ? Number((BigInt(w.price[r]!) * done) / BigInt(w.totalMs)) : w.price[r]!]));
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
  return Number((BigInt(price) * BigInt(w.doneMs)) % BigInt(w.totalMs)) / w.totalMs / GRAMS;
}

/** Tonnes the work takes in a game day while it runs. `dayMs` is the real length
 * of a game day. */
export function workPerDay(w: PacedWork, dayMs: number): ResourceBundle {
  return Object.fromEntries(goodsOf(w).map((r) => [r, (w.price[r]! / GRAMS / w.totalMs) * dayMs]));
}
/** What a new work takes in its first hour, in tonnes. */
export function firstHour(w: PacedWork, dayMs: number): ResourceBundle {
  const share = Math.min(1, ((WORK_START_HOURS / 24) * dayMs) / Math.max(1, w.totalMs));
  return Object.fromEntries(goodsOf(w).map((r) => [r, (w.price[r]! / GRAMS) * share]));
}

/** A work that nothing has begun: its price, and its whole length. */
export const newWork = (price: ResourceBundle, totalMs: number, id = ''): PacedWork =>
  ({ id, price: toGrams(price), totalMs, doneMs: 0, state: 'waiting', waitingFor: [] });

/** Goods whose first hour is not in the store once the people are served. The
 * only reason to refuse a new work. */
export function startShortfall(
  work: PacedWork, { stock, kept }: Pick<WorkStore, 'stock' | 'kept'>, dayMs: number,
): { good: ResourceId; have: number; need: number }[] {
  return (Object.entries(firstHour(work, dayMs)) as [ResourceId, number][]).flatMap(([good, need]) => {
    const have = Math.max(0, (stock[good] ?? 0) - (kept[good] ?? 0));
    return have + EPS < need ? [{ good, have, need }] : [];
  });
}

/** Food, water, air, the cells and the parts of the people of a world come
 * before any work. The silicon of the Vess keeps its own floor. */
export function keptForPeople(needs: ResidentNeeds, residents: Residents): Tonnes {
  const days = (perDay: number) => perDay * WORK_KEPT_DAYS;
  const kept: Tonnes = {
    water: days(needs.water), oxygen: days(needs.oxygen), fuel_cells: days(needs.cells),
    silicon: Math.max(days(needs.parts), siliconFloor(residents)),
  };
  for (const food of FOOD_RESOURCES) kept[food] = days(needs.food);
  kept.food_3 = Math.max(kept.food_3 ?? 0, days(needs.cultured));
  return Object.fromEntries(Object.entries(kept).filter(([, t]) => t! > 0));
}

/** Decides, oldest first, which works the store can follow now. `works` are in
 * the order of their start. Nothing moves: only states and flows are answered. */
export function serveWorks(works: readonly PacedWork[], { stock, base, kept }: WorkStore, dayMs: number) {
  const net: Tonnes = {}, longest: Tonnes = {}, reserved: Tonnes = {}, floor: Tonnes = {};
  const flow = (r: ResourceId) => net[r] ?? (base[r] ?? 0) / dayMs;
  const begun: Tonnes = {};
  for (const w of works) for (const r of goodsOf(w)) begun[r] = (begun[r] ?? 0) + begunGram(w, r);
  const room = (r: ResourceId) => (stock[r] ?? 0) - begun[r]! - (kept[r] ?? 0) - (reserved[r] ?? 0);
  // Two milliseconds at least: an instant is read at whole milliseconds.
  const stop = Math.max(2, (WORK_STOP_MINUTES / 1440) * dayMs), start = Math.max(4, (WORK_START_HOURS / 24) * dayMs);
  const awaited = new Set<ResourceId>();
  /** Levels at which a waiting work changes, read at the flows of the end. */
  const marks: { good: ResourceId; missing: number }[] = [];
  let nextMs = Infinity;
  const served = works.map((w): PacedWork => {
    if (workDone(w) || w.state === 'held') return w;
    const goods = w.prepaid ? [] : goodsOf(w);
    const short: ResourceId[] = [], needs: Tonnes = {}, own: typeof marks = [];
    for (const r of goods) {
      const lasts = w.state === 'running' ? Math.min(stop, Math.max(longest[r] ?? 0, leftMs(w)))
        : longest[r] ? start : Math.min(start, leftMs(w));
      const need = needs[r] = Math.max(0, w.price[r]! / GRAMS / w.totalMs - flow(r)) * lasts;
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
      net[r] = flow(r) - w.price[r]! / GRAMS / w.totalMs;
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
