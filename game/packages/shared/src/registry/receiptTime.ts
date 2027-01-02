/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
/** @spec docs/BACKLOG.md#O6-54 | docs/OPTIONAL_SERVICES.md §3 | docs/DESIGN_GUIDE.md §1 */
/**
 * Pure time projection for warehouse receipts.
 *
 * Every instant is an integer count of UTC milliseconds since the Unix epoch,
 * issued by the server. The caller supplies `nowMs`, its best estimate of the
 * server clock; nothing here reads a clock. Reaching a deadline never changes
 * the phase: only a new authoritative state can do that. See Times.md.
 */

/** Packing time, in game hours. */
export const PACK_HOURS = 48;

/** How long the first holder must keep a sealed receipt, in real days. */
export const FIRST_HOLDER_DAYS = 60;
/** Real days an account must have lived before it may seal a holding. The
 * recruitment wait is counted in game days (O6.54); this one is not. */
export const MIN_ACCOUNT_AGE_DAYS = 45;

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Last instant an ECMAScript Date can represent; below MAX_SAFE_INTEGER. */
const MAX_INSTANT_MS = 8_640_000_000_000_000;

/** Longer setTimeout delays overflow a signed 32-bit integer and fire at once. */
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export interface PackingReceipt {
  readonly phase: 'packing';
  readonly orderedMs: number;
  readonly dueMs: number;
}

export interface SealedReceipt {
  readonly phase: 'sealed';
  readonly sealedMs: number;
  readonly unlockMs: number;
}

export type EndedPhase = 'interrupted' | 'released' | 'lost' | 'conquered';

export interface EndedReceipt {
  readonly phase: EndedPhase;
  readonly endedMs: number;
}

export type ReceiptState = PackingReceipt | SealedReceipt | EndedReceipt;

interface ProjectionFigures {
  /** Real milliseconds left in the current window, never negative. */
  readonly remainingMs: number;
  /** Real milliseconds spent in the current window, never beyond its length. */
  readonly elapsedMs: number;
  /** Progress from 0 to 1. While a window exists, 1 means exactly at or past its end. */
  readonly fraction: number;
  readonly canRelease: boolean;
  /** An offer to display; the server still has to accept the command. */
  readonly canTransfer: boolean;
  /** The packing deadline has passed but no newer state has arrived. */
  readonly waitingForSettlement: boolean;
}

export interface PackingProjection extends ProjectionFigures {
  readonly phase: 'packing';
  readonly canRelease: false;
  readonly canTransfer: false;
}

export interface SealedProjection extends ProjectionFigures {
  readonly phase: 'sealed';
  readonly canRelease: true;
  readonly waitingForSettlement: false;
}

/** Ended receipts have no running window, so every figure is a constant. */
export interface EndedProjection extends ProjectionFigures {
  readonly phase: EndedPhase;
  readonly remainingMs: 0;
  readonly elapsedMs: 0;
  readonly fraction: 0;
  readonly canRelease: false;
  readonly canTransfer: false;
  readonly waitingForSettlement: false;
}

export type ReceiptProjection = PackingProjection | SealedProjection | EndedProjection;

export type ReceiptLanguage = 'en' | 'fr';

function assertInstant(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_INSTANT_MS) {
    throw new RangeError(
      `${name} must be an integer UTC timestamp in milliseconds between 0 and ${MAX_INSTANT_MS}; received ${String(value)}`,
    );
  }
}

/**
 * Wall-clock deadline of a packing order. `timeScale` is the number of game
 * seconds that pass per real second. The duration is rounded up to a whole
 * millisecond, so an order always lasts at least 1 ms.
 */
export function packingDue(orderedMs: number, timeScale: number): number {
  assertInstant(orderedMs, 'orderedMs');
  if (!Number.isFinite(timeScale) || timeScale <= 0) {
    throw new RangeError(`timeScale must be finite and positive; received ${String(timeScale)}`);
  }
  const dueMs = orderedMs + Math.ceil((PACK_HOURS * HOUR_MS) / timeScale);
  assertInstant(dueMs, 'dueMs');
  return dueMs;
}

/** Transfer opens after 60 periods of exactly 24 real hours, whatever the time scale. */
export function transferUnlock(sealedMs: number): number {
  assertInstant(sealedMs, 'sealedMs');
  const unlockMs = sealedMs + FIRST_HOLDER_DAYS * DAY_MS;
  assertInstant(unlockMs, 'unlockMs');
  return unlockMs;
}

interface Countdown {
  readonly totalMs: number;
  readonly elapsedMs: number;
  readonly remainingMs: number;
  /** Time before the window opens, non-zero only when `nowMs` lags the server. */
  readonly leadMs: number;
}

function countdown(
  startMs: number,
  startName: string,
  endMs: number,
  endName: string,
  nowMs: number,
): Countdown {
  assertInstant(startMs, startName);
  assertInstant(endMs, endName);
  if (endMs <= startMs) {
    throw new RangeError(`${endName} must be later than ${startName}`);
  }
  const totalMs = endMs - startMs;
  const elapsedMs = Math.min(Math.max(nowMs - startMs, 0), totalMs);
  return {
    totalMs,
    elapsedMs,
    remainingMs: totalMs - elapsedMs,
    leadMs: Math.max(startMs - nowMs, 0),
  };
}

/** Validates the whole input. Returns null when the receipt has ended. */
function readCountdown(state: ReceiptState, nowMs: number): Countdown | null {
  assertInstant(nowMs, 'nowMs');
  switch (state.phase) {
    case 'packing':
      return countdown(state.orderedMs, 'orderedMs', state.dueMs, 'dueMs', nowMs);
    case 'sealed':
      return countdown(state.sealedMs, 'sealedMs', state.unlockMs, 'unlockMs', nowMs);
    case 'interrupted':
    case 'released':
    case 'lost':
    case 'conquered':
      assertInstant(state.endedMs, 'endedMs');
      return null;
    default: {
      const unknownState: never = state;
      throw new RangeError(`Unknown receipt phase: ${String((unknownState as { phase: unknown }).phase)}`);
    }
  }
}

/**
 * Projects an authoritative state onto `nowMs`. An instant outside the window,
 * as clock skew can produce, is clamped to it. Malformed values throw a
 * RangeError.
 */
export function projectReceipt(state: ReceiptState, nowMs: number): ReceiptProjection {
  const clock = readCountdown(state, nowMs);

  if (clock !== null && state.phase === 'packing') {
    return {
      phase: 'packing',
      remainingMs: clock.remainingMs,
      elapsedMs: clock.elapsedMs,
      fraction: clock.elapsedMs / clock.totalMs,
      canRelease: false,
      canTransfer: false,
      waitingForSettlement: clock.remainingMs === 0,
    };
  }

  if (clock !== null && state.phase === 'sealed') {
    return {
      phase: 'sealed',
      remainingMs: clock.remainingMs,
      elapsedMs: clock.elapsedMs,
      fraction: clock.elapsedMs / clock.totalMs,
      canRelease: true,
      canTransfer: clock.remainingMs === 0,
      waitingForSettlement: false,
    };
  }

  return {
    // Both windowed phases returned above, which the compiler cannot infer.
    phase: state.phase as EndedPhase,
    remainingMs: 0,
    elapsedMs: 0,
    fraction: 0,
    canRelease: false,
    canTransfer: false,
    waitingForSettlement: false,
  };
}

/**
 * Delay in milliseconds before the UI should project again, or null when time
 * alone can no longer change anything. The result can go straight to setTimeout.
 *
 * Ticks are anchored to the deadline: they fall where the remaining time is a
 * multiple of `resolutionMs`, the last one exactly on the deadline. Once a
 * packing deadline has passed, the delay is the polling interval at which to
 * ask the server for the settled state.
 */
export function nextChange(state: ReceiptState, nowMs: number, resolutionMs: number): number | null {
  if (!Number.isSafeInteger(resolutionMs) || resolutionMs < 1) {
    throw new RangeError(`resolutionMs must be a positive safe integer; received ${String(resolutionMs)}`);
  }
  const clock = readCountdown(state, nowMs);
  if (clock === null) return null;

  if (clock.remainingMs === 0) {
    return state.phase === 'packing' ? Math.min(resolutionMs, MAX_TIMER_DELAY_MS) : null;
  }

  // Zero remainder means we are on a tick, and the next is a full step away.
  const stepMs = clock.remainingMs % resolutionMs || resolutionMs;
  return Math.min(clock.leadMs + stepMs, MAX_TIMER_DELAY_MS);
}

type UnitName = 'day' | 'hour' | 'minute' | 'second' | 'gameHour';

interface Copy {
  readonly numbers: Intl.NumberFormat;
  /** Singular and plural. Counts are always at least 1, so both languages agree. */
  readonly units: Readonly<Record<UnitName, readonly [one: string, other: string]>>;
  readonly packing: (realTime: string, gameTime: string) => string;
  readonly settling: string;
  readonly locked: (realTime: string) => string;
  readonly unlocked: string;
  readonly ended: Readonly<Record<EndedPhase, string>>;
}

// \u00A0 is the no-break space French typography requires before a colon.
const COPY: Readonly<Record<ReceiptLanguage, Copy>> = {
  en: {
    numbers: new Intl.NumberFormat('en'),
    units: {
      day: ['day', 'days'],
      hour: ['hour', 'hours'],
      minute: ['minute', 'minutes'],
      second: ['second', 'seconds'],
      gameHour: ['game hour', 'game hours'],
    },
    packing: (realTime, gameTime) => `Packing: ${realTime} remaining in real time, about ${gameTime}.`,
    settling: 'Packing time has elapsed. Waiting for the server to confirm.',
    locked: (realTime) => `Sealed: transfer opens in ${realTime} of real time.`,
    unlocked: 'Sealed: transfer is open.',
    ended: {
      interrupted: 'Receipt status: interrupted.',
      released: 'Receipt status: released.',
      lost: 'Receipt status: lost.',
      conquered: 'Receipt status: conquered.',
    },
  },
  fr: {
    numbers: new Intl.NumberFormat('fr'),
    units: {
      day: ['jour', 'jours'],
      hour: ['heure', 'heures'],
      minute: ['minute', 'minutes'],
      second: ['seconde', 'secondes'],
      gameHour: ['heure de jeu', 'heures de jeu'],
    },
    packing: (realTime, gameTime) =>
      `Conditionnement\u00A0: encore ${realTime} en temps réel, soit environ ${gameTime}.`,
    settling: 'Délai de conditionnement écoulé. En attente de confirmation du serveur.',
    locked: (realTime) => `Scellé\u00A0: transfert possible dans ${realTime} en temps réel.`,
    unlocked: 'Scellé\u00A0: le transfert est ouvert.',
    ended: {
      interrupted: 'État du récépissé\u00A0: interrompu.',
      released: 'État du récépissé\u00A0: libéré.',
      lost: 'État du récépissé\u00A0: perdu.',
      conquered: 'État du récépissé\u00A0: conquis.',
    },
  },
};

function quantity(copy: Copy, count: number, unit: UnitName): string {
  const [one, other] = copy.units[unit];
  return `${copy.numbers.format(count)} ${(copy === COPY.fr ? count < 2 : count === 1) ? one : other}`;
}

/** Integer division rounded up, without going through an inexact quotient. */
function divideUp(value: number, divisor: number): number {
  const rest = value % divisor;
  return (value - rest) / divisor + (rest === 0 ? 0 : 1);
}

/**
 * A unit is used only above two of itself. This avoids labels such as
 * "2 hours" for 61 minutes, where rounding up would nearly double the wait.
 */
function realTimeText(copy: Copy, remainingMs: number): string {
  if (remainingMs > 2 * DAY_MS) return quantity(copy, divideUp(remainingMs, DAY_MS), 'day');
  if (remainingMs > 2 * HOUR_MS) return quantity(copy, divideUp(remainingMs, HOUR_MS), 'hour');
  if (remainingMs > 2 * MINUTE_MS) {
    return quantity(copy, divideUp(remainingMs, MINUTE_MS), 'minute');
  }
  return quantity(copy, divideUp(remainingMs, SECOND_MS), 'second');
}

/**
 * Remaining game hours, rounded up. The share of the window still to run gives
 * the answer without knowing the time scale. BigInt keeps the product exact
 * for windows whose length times 48 exceeds the safe integer range.
 */
function gameHoursLeft(clock: Countdown): number {
  const total = BigInt(clock.totalMs);
  const scaled = BigInt(PACK_HOURS) * BigInt(clock.remainingMs);
  return Number((scaled + total - 1n) / total);
}

/**
 * Complete sentence for sighted and screen-reader users alike. Real time is
 * rounded up to one unit, so the label never promises an earlier end. Game
 * time is an estimate and appears only while packing.
 */
export function timeText(state: ReceiptState, nowMs: number, language: ReceiptLanguage): string {
  const copy = COPY[language];
  const clock = readCountdown(state, nowMs);

  if (clock !== null && state.phase === 'packing') {
    if (clock.remainingMs === 0) return copy.settling;
    return copy.packing(
      realTimeText(copy, clock.remainingMs),
      quantity(copy, gameHoursLeft(clock), 'gameHour'),
    );
  }

  if (clock !== null && state.phase === 'sealed') {
    if (clock.remainingMs === 0) return copy.unlocked;
    return copy.locked(realTimeText(copy, clock.remainingMs));
  }

  return copy.ended[state.phase as EndedPhase];
}
