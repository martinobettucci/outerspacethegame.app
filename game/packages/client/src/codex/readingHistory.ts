/** @spec docs/BACKLOG.md#O1-36 | docs/OVERHAUL.md §O1.36 | docs/DESIGN_SYSTEM_APP.md §14.50 | docs/MANUAL_PLAN.md §1/6/10.28 */
/**
 * Reading history of the in-game handbook: a pure, dependency-free state machine.
 *
 * Chapters may be secret, so every step first removes the ids the player cannot
 * currently see. A removed id is forgotten for good: becoming available again
 * does not bring its old entries back.
 *
 * See History.md for the integration rules.
 */

/** Most prior pages kept; the oldest are dropped first. */
export const HISTORY_LIMIT = 24;

/** Largest scroll offset kept, in CSS pixels: above any page a browser can lay out usefully. */
export const MAX_TOP = 2 ** 25;

/** A chapter and the scroll offset at which it was left. */
export interface Place {
  readonly id: string;
  readonly top: number;
}

/**
 * Invariant: reading `past`, `current` (when present) and `future` in order
 * never meets the same id twice in a row.
 */
export interface Reading {
  /** `null` when there is no chapter to show; the view should offer the contents page. */
  readonly current: Place | null;
  /** Oldest first: the last entry is where "back" leads. */
  readonly past: readonly Place[];
  /** Nearest first: the first entry is where "forward" leads. */
  readonly future: readonly Place[];
}

export type ReadingEvent =
  | { readonly type: 'open'; readonly id: string }
  | { readonly type: 'back' }
  | { readonly type: 'forward' }
  /** Only removes unavailable ids. Send it whenever the available chapters change. */
  | { readonly type: 'reconcile' }
  /** `id` is the chapter that was measured, so a late measurement cannot move another one. */
  | { readonly type: 'scroll'; readonly id: string; readonly top: number };

const EMPTY: Reading = makeReading(null, [], []);

/** Starts at the top of `id`, or with no current chapter when `id` is unavailable. */
export function createReading(id: string, available: readonly string[]): Reading {
  return stepReading(EMPTY, { type: 'open', id }, available);
}

/**
 * Removes unavailable ids, then applies `event`. Impossible moves and unavailable
 * targets only have the removal effect.
 *
 * The result is deeply frozen. When nothing changed, the given state itself is
 * returned, so callers can compare references.
 */
export function stepReading(
  state: Reading | null,
  event: ReadingEvent,
  available: readonly string[],
): Reading {
  const previous = state ?? EMPTY;
  const allowed: ReadonlySet<string> = new Set(available);
  const next = applyEvent(prune(previous, allowed), event, allowed);
  return isDeeplyFrozen(previous) && isSameReading(previous, next) ? previous : next;
}

/** Expects a pruned `base`; every branch preserves the `Reading` invariant. */
function applyEvent(base: Reading, event: ReadingEvent, allowed: ReadonlySet<string>): Reading {
  const { current, past, future } = base;
  const visited = current === null ? past : [...past, current];

  switch (event.type) {
    case 'open': {
      if (!allowed.has(event.id)) return base;
      const target = makePlace(event.id, 0);
      // Reopening the current chapter is not a new visit: "forward" survives.
      if (current?.id === event.id) return makeReading(target, past, future);
      // After a removal left no current chapter, the last prior page may be the target.
      const prior = visited.at(-1)?.id === event.id ? visited.slice(0, -1) : visited;
      return makeReading(target, prior.slice(-HISTORY_LIMIT), []);
    }
    case 'back': {
      const target = past.at(-1);
      if (target === undefined) return base;
      const ahead = current === null ? future : [current, ...future];
      return makeReading(target, past.slice(0, -1), ahead.slice(0, HISTORY_LIMIT));
    }
    case 'forward': {
      const target = future.at(0);
      if (target === undefined) return base;
      return makeReading(target, visited.slice(-HISTORY_LIMIT), future.slice(1));
    }
    case 'scroll': {
      if (current === null || current.id !== event.id) return base;
      const top = cleanTop(event.top, current.top);
      return makeReading(makePlace(current.id, top), past, future);
    }
    case 'reconcile':
      return base;
    default:
      return ignoreUnknown(event, base);
  }
}

/** Compile-time exhaustiveness check that stays harmless if untyped code sends another event. */
function ignoreUnknown(_event: never, base: Reading): Reading {
  return base;
}

/**
 * Drops unavailable ids, then the equal neighbours this creates. A removed current
 * chapter leaves `null` instead of jumping elsewhere: the next "back" then leads to
 * the page the player really came from.
 */
function prune(state: Reading, allowed: ReadonlySet<string>): Reading {
  const current =
    state.current !== null && allowed.has(state.current.id)
      ? makePlace(state.current.id, state.current.top)
      : null;
  const currentId = current?.id ?? null;
  const past = keepNearest([...state.past].reverse(), allowed, currentId).reverse();
  // With no current chapter, past and future touch each other.
  const future = keepNearest(state.future, allowed, currentId ?? past.at(-1)?.id ?? null);
  return makeReading(current, past, future);
}

/**
 * Walks away from the current page, so that among equal neighbours the nearest one,
 * with the most recent scroll offset, is kept.
 */
function keepNearest(
  nearestFirst: readonly Place[],
  allowed: ReadonlySet<string>,
  neighbourId: string | null,
): Place[] {
  const kept: Place[] = [];
  let lastId = neighbourId;
  for (const { id, top } of nearestFirst) {
    if (kept.length === HISTORY_LIMIT) break;
    if (id === lastId || !allowed.has(id)) continue;
    kept.push(makePlace(id, top));
    lastId = id;
  }
  return kept;
}

/** Clamps to [0, MAX_TOP]; a value that is not a number yields `fallback`. */
function cleanTop(top: number, fallback: number): number {
  const clamped = Math.min(MAX_TOP, Math.max(0, top));
  return Number.isNaN(clamped) ? fallback : clamped;
}

function makePlace(id: string, top: number): Place {
  return Object.freeze({ id, top: cleanTop(top, 0) });
}

/** Freezes the arrays in place: pass only arrays created in this module. */
function makeReading(
  current: Place | null,
  past: readonly Place[],
  future: readonly Place[],
): Reading {
  return Object.freeze({
    current,
    past: Object.freeze(past),
    future: Object.freeze(future),
  });
}

function isDeeplyFrozen(state: Reading): boolean {
  return [state, state.current, state.past, state.future, ...state.past, ...state.future].every(
    (part) => Object.isFrozen(part),
  );
}

function isSameReading(a: Reading, b: Reading): boolean {
  return (
    isSamePlace(a.current, b.current) &&
    isSamePlaces(a.past, b.past) &&
    isSamePlaces(a.future, b.future)
  );
}

function isSamePlaces(a: readonly Place[], b: readonly Place[]): boolean {
  return a.length === b.length && a.every((place, index) => isSamePlace(place, b[index] ?? null));
}

function isSamePlace(a: Place | null, b: Place | null): boolean {
  if (a === null || b === null) return a === b;
  return a.id === b.id && Object.is(a.top, b.top);
}
