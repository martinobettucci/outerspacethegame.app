/** @spec docs/BACKLOG.md#O5-20 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DESIGN_GUIDE.md §16 | docs/DESIGN_SYSTEM.md §§1.5 bis, 6.14 | docs/DESIGN_SYSTEM_APP.md §14.126 | docs/MANUAL_PLAN.md §10.108 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.55, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Pure logic behind ReceiptGuard: which receipt is on display, whether it is
 * still open, whether the lever is up, and what a confirmation may emit.
 *
 * Every function is deterministic: the clock is always an argument. Anything
 * malformed fails closed, so an unreadable receipt can never be armed.
 */
import { isDepositPercent } from '@atg/shared';
import { formatWatch } from '../i18n/displayUnits';

export type GuardLocale = 'fr' | 'en';
export type PlanetCount = 1 | 5;
export type MinimumClass = 'E' | 'D' | 'C' | null;

/** Everything the player agrees to. Any change here requires arming again. */
export interface DocketTerms {
  docket: string;
  createdMs: number;
  expiresMs: number;
  /** Euro cents in the local simulation. */
  totalCents: number;
  count: PlanetCount;
  minimum: MinimumClass;
  /** Share of the ordinary deposits in every world of the docket. */
  depositPercent: number;
}

/** The terms, plus what the parent currently observes. */
export interface DocketReading extends DocketTerms {
  /** Real wall-clock time, never simulation time. May tick coarsely. */
  nowMs: number;
  busy: boolean;
}

export type ReadingDefect = 'docket' | 'window' | 'clock' | 'total' | 'count' | 'minimum' | 'deposits';

export type GuardPhase =
  | 'safe'
  | 'revised'
  | 'armed'
  | 'busy'
  | 'sending'
  | 'sent'
  | 'expired'
  | 'malformed';

export interface GuardState {
  /** Identity of the terms the lever position applies to. */
  readonly fingerprint: string;
  /** Latest valid time ever observed; it never moves backward. */
  readonly observedMs: number | null;
  readonly armed: boolean;
  /** The terms changed since the lever was last raised. */
  readonly revised: boolean;
  /** Dockets already emitted. Each one can be emitted once. */
  readonly sent: readonly string[];
}

export interface ConfirmOutcome {
  readonly state: GuardState;
  /** The docket to emit, or null when the confirmation is refused. */
  readonly docket: string | null;
}

const MINUTE_MS = 60_000;
/** Largest time value representable by Date. */
const MAX_EPOCH_MS = 8.64e15;

export function isEpoch(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_EPOCH_MS;
}

export function isPlanetCount(value: unknown): value is PlanetCount {
  return value === 1 || value === 5;
}

export function isMinimumClass(value: unknown): value is MinimumClass {
  return value === null || value === 'E' || value === 'D' || value === 'C';
}

function isTotal(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isWindow(createdMs: unknown, expiresMs: unknown): boolean {
  return isEpoch(createdMs) && isEpoch(expiresMs) && expiresMs > createdMs;
}

/** First reason the reading cannot be trusted, or null when it is sound. */
export function inspectReading(reading: DocketReading): ReadingDefect | null {
  if (typeof reading.docket !== 'string' || reading.docket.trim() === '') return 'docket';
  if (!isWindow(reading.createdMs, reading.expiresMs)) return 'window';
  if (!isEpoch(reading.nowMs)) return 'clock';
  if (!isTotal(reading.totalCents)) return 'total';
  if (!isPlanetCount(reading.count)) return 'count';
  if (!isMinimumClass(reading.minimum)) return 'minimum';
  if (!isDepositPercent(reading.depositPercent)) return 'deposits';
  return null;
}

export function fingerprintOf(terms: DocketTerms): string {
  return JSON.stringify([
    terms.docket,
    terms.createdMs,
    terms.expiresMs,
    terms.totalCents,
    terms.count,
    terms.minimum,
    terms.depositPercent,
  ]);
}

/** Moves the observed clock forward only; malformed values are ignored. */
export function advanceClock(observedMs: number | null, nowMs: number): number | null {
  if (!isEpoch(nowMs)) return observedMs;
  return observedMs === null ? nowMs : Math.max(observedMs, nowMs);
}

export function phaseOf(state: GuardState, reading: DocketReading): GuardPhase {
  if (state.sent.includes(reading.docket)) return reading.busy ? 'sending' : 'sent';
  if (inspectReading(reading) !== null || state.observedMs === null) return 'malformed';
  // The closing instant itself is already closed.
  if (state.observedMs >= reading.expiresMs) return 'expired';
  if (reading.busy) return 'busy';
  if (state.armed) return 'armed';
  return state.revised ? 'revised' : 'safe';
}

export function isArmable(phase: GuardPhase): boolean {
  return phase === 'safe' || phase === 'revised' || phase === 'armed';
}

export function initialGuard(reading: DocketReading): GuardState {
  return {
    fingerprint: fingerprintOf(reading),
    observedMs: advanceClock(null, reading.nowMs),
    armed: false,
    revised: false,
    sent: [],
  };
}

function isSameState(a: GuardState, b: GuardState): boolean {
  return (
    a.fingerprint === b.fingerprint &&
    a.observedMs === b.observedMs &&
    a.armed === b.armed &&
    a.revised === b.revised &&
    a.sent === b.sent
  );
}

/**
 * Reconciles the state with a new reading. The lever drops when the terms
 * change, the receipt closes, the parent is busy or the reading is malformed.
 *
 * Idempotent, and returns the same reference when nothing changed: the
 * component relies on both to call it while rendering.
 */
export function observe(state: GuardState, reading: DocketReading): GuardState {
  const fingerprint = fingerprintOf(reading);
  const changed = fingerprint !== state.fingerprint;
  const candidate: GuardState = {
    fingerprint,
    observedMs: advanceClock(state.observedMs, reading.nowMs),
    armed: state.armed && !changed,
    revised: state.revised || changed,
    sent: state.sent,
  };
  const next =
    candidate.armed && phaseOf(candidate, reading) !== 'armed'
      ? { ...candidate, armed: false }
      : candidate;
  return isSameState(state, next) ? state : next;
}

/** Lowering always works; raising works only on an open, sound receipt. */
export function setLever(state: GuardState, reading: DocketReading, raised: boolean): GuardState {
  const current = observe(state, reading);
  if (current.armed === raised) return current;
  if (!raised) return { ...current, armed: false };
  if (!isArmable(phaseOf(current, reading))) return current;
  return { ...current, armed: true, revised: false };
}

/** Emits the docket at most once, and only from the armed phase. */
export function requestConfirm(state: GuardState, reading: DocketReading): ConfirmOutcome {
  const current = observe(state, reading);
  if (phaseOf(current, reading) !== 'armed') return { state: current, docket: null };
  return {
    state: { ...current, armed: false, sent: [...current.sent, reading.docket] },
    docket: reading.docket,
  };
}

/** Elapsed share of the window, from 0 to 1. An unreadable window reads as 1. */
export function elapsedFraction(createdMs: number, expiresMs: number, observedMs: number | null): number {
  if (!isWindow(createdMs, expiresMs) || !isEpoch(observedMs)) return 1;
  return Math.min(1, Math.max(0, (observedMs - createdMs) / (expiresMs - createdMs)));
}

/**
 * Whole minutes left, rounded up. With a clock that ticks by the minute this
 * is an honest upper bound, where a seconds countdown would appear frozen.
 */
export function remainingMinutes(
  createdMs: number,
  expiresMs: number,
  observedMs: number | null,
): number | null {
  if (!isWindow(createdMs, expiresMs) || !isEpoch(observedMs)) return null;
  // A minute-floored clock may read slightly before the creation time.
  const fromMs = Math.max(createdMs, observedMs);
  return Math.max(0, Math.ceil((expiresMs - fromMs) / MINUTE_MS));
}

export function formatRemaining(locale: GuardLocale, minutes: number | null): string {
  const french = locale === 'fr';
  if (minutes === null) return french ? 'Délai inconnu' : 'Time left unknown';
  if (minutes <= 0) return french ? 'Délai écoulé' : 'Time is up';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} h`);
  if (rest > 0) parts.push(`${rest} min`);
  const duration = parts.join(' ');
  return french ? `Reste ${duration} au plus` : `At most ${duration} left`;
}

const LANGUAGE_TAG: Record<GuardLocale, string> = { fr: 'fr-FR', en: 'en-GB' };

export interface ClosingTime {
  /** 24-hour UTC time with seconds and the name of the clock. */
  readonly time: string;
  readonly date: string;
  readonly iso: string;
}

/** The shared UTC instant, split so that the hour can be set in larger type. */
export function formatClosing(locale: GuardLocale, expiresMs: number): ClosingTime | null {
  if (!isEpoch(expiresMs)) return null;
  const text = formatWatch(locale, expiresMs, true);
  const cut = text.lastIndexOf(', ');
  return {
    time: text.slice(cut + 2),
    date: text.slice(0, cut),
    iso: new Date(expiresMs).toISOString(),
  };
}

/** Amount without a currency symbol. Integer arithmetic keeps it exact. */
export function formatCredits(locale: GuardLocale, totalCents: number): string | null {
  if (!isTotal(totalCents)) return null;
  const hundredths = totalCents % 100;
  const whole = (totalCents - hundredths) / 100;
  const separator = locale === 'fr' ? ',' : '.';
  const grouped = new Intl.NumberFormat(LANGUAGE_TAG[locale], {
    maximumFractionDigits: 0,
  }).format(whole);
  return `${grouped}${separator}${String(hundredths).padStart(2, '0')}`;
}
