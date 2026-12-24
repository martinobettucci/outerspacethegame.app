/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/**
 * Health pulse of one simulation worker: aggregates its passes in memory and hands back
 * a summary when its state changes, when a time window elapses, or when it stops.
 * Pure: no clock, no logging, no I/O. After construction, no method throws.
 */

/** What one pass did. Every field is a non-negative safe integer. */
export interface PassObservation {
  /** Events whose batch transaction committed during this pass. */
  readonly committed: number;
  /** Events whose type the worker did not recognise, committed or not. */
  readonly unknown: number;
  /** Failures met during this pass. */
  readonly errors: number;
}

export type PulseState = 'starting' | 'ok' | 'degraded' | 'failing';
export type PulseReason = 'transition' | 'period' | 'shutdown' | 'late';

interface PulseCounts {
  /** Time covered since the previous summary, in whole ms. */
  windowMs: number;
  /** Longest time between two consecutive clock readings, in whole ms. */
  longestGapMs: number;
  /** Calls to `record`, valid or not. */
  passes: number;
  /** Valid passes that committed at least one event. */
  batches: number;
  committed: number;
  unknown: number;
  errors: number;
  /** Valid passes with nothing committed, unknown or failed. */
  emptyPolls: number;
  /** Passes whose observation was malformed; none of their counts are included. */
  invalidPasses: number;
  /** Clock readings that were unusable or went backwards. */
  clockAnomalies: number;
}

export interface PulseSummary extends Readonly<PulseCounts> {
  /** Starts at 1 and grows by 1 per summary, so a gap reveals a lost one. */
  readonly sequence: number;
  readonly reason: PulseReason;
  readonly state: PulseState;
  /** True when a value was capped at Number.MAX_SAFE_INTEGER: it is then a lower bound. */
  readonly saturated: boolean;
}

export interface PulseOptions {
  /** Time between two periodic summaries, in ms. Default 60 000. */
  readonly windowMs?: number;
  /** Failed passes without any commit in between before `failing`. Default 3. */
  readonly failAfter?: number;
  /** Consecutive clean passes before returning to `ok`. Default 5. */
  readonly recoverAfter?: number;
}

export interface Pulse {
  /** Call once per pass, after its transaction settled. Report any non-null result. */
  record(nowMs: number, pass: PassObservation): PulseSummary | null;
  /** Call once the drain has ended. Returns the last summary, then null if repeated. */
  stop(nowMs: number): PulseSummary | null;
}

const LIMIT = Number.MAX_SAFE_INTEGER;
const PASS_FIELDS = ['committed', 'unknown', 'errors'] as const;
const emptyCounts = (): PulseCounts => ({
  windowMs: 0,
  longestGapMs: 0,
  passes: 0,
  batches: 0,
  committed: 0,
  unknown: 0,
  errors: 0,
  emptyPolls: 0,
  invalidPasses: 0,
  clockAnomalies: 0,
});
const isCount = (value: unknown): boolean =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

function positiveInteger(name: string, value: number): number {
  if (!isCount(value) || value === 0) throw new RangeError(`${name} must be a positive safe integer`);
  return value;
}

/** Reads each field once, so a hostile accessor can neither throw nor change its answer. */
function readPass(pass: PassObservation): PassObservation | null {
  try {
    const { committed, unknown, errors } = pass;
    return [committed, unknown, errors].every(isCount) ? { committed, unknown, errors } : null;
  } catch {
    return null;
  }
}

export function createPulse(options: PulseOptions = {}): Pulse {
  const windowMs = positiveInteger('windowMs', options.windowMs ?? 60_000);
  const failAfter = positiveInteger('failAfter', options.failAfter ?? 3);
  const recoverAfter = positiveInteger('recoverAfter', options.recoverAfter ?? 5);
  let counts = emptyCounts();
  let saturated = false;
  let state: PulseState = 'starting';
  let sequence = 0;
  let lastMs: number | null = null;
  let stalledPasses = 0;
  let cleanPasses = 0;
  let stopped = false;

  function add(key: keyof PulseCounts, amount = 1): void {
    const sum = counts[key] + amount;
    if (sum > LIMIT) saturated = true;
    counts[key] = Math.min(sum, LIMIT);
  }

  /** Advances the window; returns false when the reading cannot be trusted. */
  function advance(nowMs: number): boolean {
    const usable = typeof nowMs === 'number' && nowMs >= 0 && nowMs <= LIMIT;
    const gap = usable && lastMs !== null ? nowMs - lastMs : 0;
    // A clock that went back becomes the new origin: waiting for it to catch up
    // could silence periodic summaries for as long as the step was large.
    if (usable) lastMs = nowMs;
    const trusted = usable && gap >= 0;
    if (!trusted) add('clockAnomalies');
    add('windowMs', Math.max(gap, 0));
    counts.longestGapMs = Math.max(counts.longestGapMs, gap);
    return trusted;
  }

  function nextState(pass: PassObservation | null, clockOk: boolean): PulseState {
    const clean = clockOk && pass !== null && pass.unknown === 0 && pass.errors === 0;
    cleanPasses = clean ? Math.min(cleanPasses + 1, recoverAfter) : 0;
    // Empty polls leave the stall count alone: a retry delay must not hide a stuck batch.
    if (pass !== null && pass.committed > 0) stalledPasses = 0;
    else if (pass !== null && pass.errors > 0) stalledPasses = Math.min(stalledPasses + 1, failAfter);
    if (clean && (state === 'starting' || state === 'ok' || cleanPasses >= recoverAfter)) {
      stalledPasses = 0;
      return 'ok';
    }
    return stalledPasses >= failAfter ? 'failing' : 'degraded';
  }

  function flush(reason: PulseReason): PulseSummary {
    sequence = Math.min(sequence + 1, LIMIT);
    const rounded = {
      windowMs: Math.round(counts.windowMs),
      longestGapMs: Math.round(counts.longestGapMs),
    };
    const summary = Object.freeze({ sequence, reason, state, saturated, ...counts, ...rounded });
    counts = emptyCounts();
    saturated = false;
    return summary;
  }

  return {
    record(nowMs, observation) {
      const clockOk = advance(nowMs);
      const pass = readPass(observation);
      add('passes');
      for (const field of PASS_FIELDS) add(field, pass?.[field] ?? 0);
      if (pass === null) add('invalidPasses');
      else if (pass.committed > 0) add('batches');
      else if (pass.unknown === 0 && pass.errors === 0) add('emptyPolls');
      const previous = state;
      state = nextState(pass, clockOk);
      if (stopped) return flush('late');
      if (state !== previous) return flush('transition');
      return counts.windowMs >= windowMs ? flush('period') : null;
    },
    stop(nowMs) {
      if (stopped) return null;
      stopped = true;
      advance(nowMs);
      return flush('shutdown');
    },
  };
}
