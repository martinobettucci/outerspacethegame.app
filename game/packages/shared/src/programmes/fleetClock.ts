/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/**
 * Deterministic departure scheduling for interstellar fleets.
 *
 * Every instant is derived from the anchor with exact BigInt rationals.
 * Rounding happens once, at the final conversion to whole milliseconds.
 * No function reads the system clock or keeps state.
 */

/** Real milliseconds in one game day at scale 1. */
export const MS_PER_DAY = 86_400_000;

/** Shortest accepted period, in game days. */
export const MIN_PERIOD_DAYS = 1;

/** Longest accepted period, in game days. */
export const MAX_PERIOD_DAYS = 365;

/** Slowest accepted simulation speed. */
export const MIN_SCALE = 0.001;

/** Fastest accepted simulation speed, equal to one game day per real second. */
export const MAX_SCALE = 86_400;

/** Recurring departure plan. */
export type Cadence = {
  /** Epoch milliseconds of slot zero. */
  anchorMs: number;
  /** Whole game days between two consecutive slots. */
  periodDays: number;
  /** Global simulation speed multiplier, read as its shortest decimal form. */
  scale: number;
};

/** Slot selected for a launch. */
export type Departure = {
  /** Slot index counted from the anchor. */
  slot: number;
  /** Launch instant in epoch milliseconds. */
  atMs: number;
};

/** Positive rational number of real milliseconds. */
type Ratio = {
  readonly num: bigint;
  readonly den: bigint;
};

/** Validated plan expressed with exact integers. */
type ExactClock = {
  readonly anchor: bigint;
  readonly day: Ratio;
  readonly period: Ratio;
};

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function requireCount(name: string, value: number): bigint {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer, received ${String(value)}`);
  }
  return BigInt(value);
}

function requirePeriod(value: number): bigint {
  if (!Number.isSafeInteger(value) || value < MIN_PERIOD_DAYS || value > MAX_PERIOD_DAYS) {
    throw new RangeError(
      `periodDays must be an integer from ${MIN_PERIOD_DAYS} to ${MAX_PERIOD_DAYS}, received ${String(value)}`,
    );
  }
  return BigInt(value);
}

/**
 * Converts a scale to the rational written by its shortest decimal form.
 * A configured value of 0.3 therefore means exactly 3/10.
 * The accepted range never produces exponent notation in String output.
 */
function requireScale(value: number): Ratio {
  if (!Number.isFinite(value) || value < MIN_SCALE || value > MAX_SCALE) {
    throw new RangeError(
      `scale must be a finite number from ${MIN_SCALE} to ${MAX_SCALE}, received ${String(value)}`,
    );
  }
  const [whole = '0', fraction = ''] = String(value).split('.');
  return {
    num: BigInt(whole + fraction),
    den: 10n ** BigInt(fraction.length),
  };
}

function compile(plan: Cadence): ExactClock {
  const anchor = requireCount('anchorMs', plan.anchorMs);
  const periodDays = requirePeriod(plan.periodDays);
  const scale = requireScale(plan.scale);
  const day: Ratio = {
    num: BigInt(MS_PER_DAY) * scale.den,
    den: scale.num,
  };
  return {
    anchor,
    day,
    period: { num: day.num * periodDays, den: day.den },
  };
}

/** Ceiling division for a non-negative numerator and a positive denominator. */
function ceilDiv(num: bigint, den: bigint): bigint {
  return (num + den - 1n) / den;
}

/**
 * Smallest n >= 0 for which ceil(n * step) >= elapsed.
 *
 * For a positive integer elapsed, ceil(x) >= elapsed is equivalent to
 * x > elapsed - 1. The answer is the first integer strictly above
 * (elapsed - 1) / step, obtained with one floor division.
 */
function firstStepReaching(elapsed: bigint, step: Ratio): bigint {
  if (elapsed <= 0n) {
    return 0n;
  }
  return ((elapsed - 1n) * step.den) / step.num + 1n;
}

/**
 * Launch instant of a slot, rejected beyond the safe integer range.
 * The shortest period lasts 1000 ms, so a safe instant implies a safe index.
 */
function instantOf(clock: ExactClock, slot: bigint): number {
  const at = clock.anchor + ceilDiv(slot * clock.period.num, clock.period.den);
  if (at > MAX_SAFE) {
    throw new RangeError(`slot ${slot} falls beyond the largest safe timestamp`);
  }
  return Number(at);
}

/** First index allowed after lastSlot, with null meaning no launch yet. */
function nextAllowedSlot(clock: ExactClock, lastSlot: number | null): bigint {
  if (lastSlot === null) {
    return 0n;
  }
  const last = requireCount('lastSlot', lastSlot);
  instantOf(clock, last);
  return last + 1n;
}

/**
 * Returns the launch instant of a slot in epoch milliseconds.
 *
 * The result is anchorMs + ceil(slot * periodDays * MS_PER_DAY / scale).
 *
 * @throws RangeError when an input is invalid or the instant is unsafe.
 */
export function slotTime(plan: Cadence, slot: number): number {
  const clock = compile(plan);
  return instantOf(clock, requireCount('slot', slot));
}

/**
 * Selects the earliest slot at or after readyAtMs and strictly after lastSlot.
 *
 * Runs with a fixed number of arithmetic operations, whatever the delay.
 *
 * @param readyAtMs Completion instant of the fleet, in epoch milliseconds.
 * @param lastSlot Index of the previous launch, or null before the first one.
 * @throws RangeError when an input is invalid or no safe slot remains.
 */
export function departure(plan: Cadence, readyAtMs: number, lastSlot: number | null): Departure {
  const clock = compile(plan);
  const ready = requireCount('readyAtMs', readyAtMs);
  const allowed = nextAllowedSlot(clock, lastSlot);
  const reachable = firstStepReaching(ready - clock.anchor, clock.period);
  const slot = reachable > allowed ? reachable : allowed;
  const atMs = instantOf(clock, slot);
  return { slot: Number(slot), atMs };
}

/**
 * Counts unused slots after lastSlot whose instant is strictly before nowMs.
 *
 * A slot due exactly at nowMs can still launch and is excluded.
 * The count equals the number of slots departure skips for the same inputs.
 *
 * @throws RangeError when an input is invalid or lastSlot has no safe instant.
 */
export function missedSlots(plan: Cadence, nowMs: number, lastSlot: number | null): number {
  const clock = compile(plan);
  const now = requireCount('nowMs', nowMs);
  const allowed = nextAllowedSlot(clock, lastSlot);
  const reachable = firstStepReaching(now - clock.anchor, clock.period);
  return reachable > allowed ? Number(reachable - allowed) : 0;
}

/**
 * Returns the whole game days needed to reach atMs from nowMs.
 *
 * The result is the smallest count whose duration, rounded up to a whole
 * millisecond, covers the remaining time. A past or current target gives 0.
 * Two slots separated by n periods are always n * periodDays days apart.
 *
 * @throws RangeError when an input is invalid.
 */
export function dayEta(plan: Cadence, nowMs: number, atMs: number): number {
  const clock = compile(plan);
  const now = requireCount('nowMs', nowMs);
  const at = requireCount('atMs', atMs);
  return Number(firstStepReaching(at - now, clock.day));
}
