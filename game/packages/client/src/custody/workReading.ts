/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Pure readings of a production clock that is either live or stopped by a seal.
 *
 * `startedAtMs` and `endsAtMs` are the schedule as stored, NOT yet shifted for a
 * seal still in force. Time spent under seal is never counted as work.
 * See Reading.md for the full contract.
 */
export interface PhaseClock {
  /** Instant the clock was stopped, or null while it is live. */
  sealedAtMs: number | null;
  /** Server time of this observation. */
  serverNowMs: number;
  startedAtMs: number;
  endsAtMs: number;
}

export type WorkPhase = 'incoming' | 'running' | 'paused' | 'due' | 'invalid';

export interface WorkReading {
  phase: WorkPhase;
  /** Real milliseconds of live clock left before completion, any wait to start included. */
  remainingRealMs: number;
  /** Whole percent, rounded down: 100 is reported only once the work is due. */
  percent: number;
  /** Completion instant; while paused, the one obtained if the seal were lifted now. */
  wouldEndAtMs: number | null;
}

export type WorkLanguage = 'en' | 'fr';

function isInstant(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Checks at runtime what the type promises, since clocks usually come from a payload. */
function isUsableClock(value: unknown): value is PhaseClock {
  if (typeof value !== 'object' || value === null) return false;
  const clock = value as Partial<Record<keyof PhaseClock, unknown>>;
  return (
    (clock.sealedAtMs === null || isInstant(clock.sealedAtMs)) &&
    isInstant(clock.serverNowMs) &&
    isInstant(clock.startedAtMs) &&
    isInstant(clock.endsAtMs) &&
    clock.endsAtMs >= clock.startedAtMs
  );
}

/** The instant up to which work counts. `??` keeps a seal placed at 0. */
function countedUntil(clock: PhaseClock): number {
  return clock.sealedAtMs ?? clock.serverNowMs;
}

/** BigInt keeps the floor exact where `elapsed * 100` would leave the safe range. */
function wholePercent(elapsedMs: number, durationMs: number): number {
  return Number((BigInt(elapsedMs) * 100n) / BigInt(durationMs));
}

function invalidReading(): WorkReading {
  return { phase: 'invalid', remainingRealMs: 0, percent: 0, wouldEndAtMs: null };
}

export function workReading(clock: PhaseClock): WorkReading {
  if (!isUsableClock(clock)) return invalidReading();

  const { sealedAtMs, serverNowMs, startedAtMs, endsAtMs } = clock;
  const instant = countedUntil(clock);

  if (instant >= endsAtMs) {
    return { phase: 'due', remainingRealMs: 0, percent: 100, wouldEndAtMs: endsAtMs };
  }

  // From here instant < endsAtMs, so a started phase always has a positive duration.
  const remainingRealMs = endsAtMs - instant;
  const started = instant >= startedAtMs;
  const percent = started ? wholePercent(instant - startedAtMs, endsAtMs - startedAtMs) : 0;

  if (sealedAtMs === null) {
    return {
      phase: started ? 'running' : 'incoming',
      remainingRealMs,
      percent,
      wouldEndAtMs: endsAtMs,
    };
  }

  // An observation older than the seal cannot release it before it was placed.
  const wouldEndAtMs = Math.max(serverNowMs, sealedAtMs) + remainingRealMs;
  if (!Number.isSafeInteger(wouldEndAtMs)) return invalidReading();
  return { phase: 'paused', remainingRealMs, percent, wouldEndAtMs };
}

const NBSP = '\u00a0';
const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;
const DAY_S = 24 * HOUR_S;

interface DurationUnits {
  day: string;
  hour: string;
  minute: string;
  second: string;
}

interface WorkMessages {
  units: DurationUnits;
  unavailable: string;
  due: string;
  frozenDue: string;
  incoming(untilStart: string, untilEnd: string): string;
  running(percent: number, remaining: string): string;
  frozen(percent: number, remaining: string): string;
  frozenBeforeStart(untilStart: string, untilEnd: string): string;
}

const ENGLISH: WorkMessages = {
  units: { day: 'd', hour: 'h', minute: 'm', second: 's' },
  unavailable: 'Work status unavailable.',
  due: 'Due: work time is complete, awaiting settlement.',
  frozenDue:
    'Frozen at 100%: work time was already complete when the clock was sealed, awaiting settlement.',
  incoming: (untilStart, untilEnd) =>
    `Scheduled: starts in ${untilStart}, finishes in ${untilEnd} (game time).`,
  running: (percent, remaining) =>
    `In progress: ${percent}% complete, ${remaining} remaining (game time).`,
  frozen: (percent, remaining) =>
    `Frozen: ${percent}% complete, ${remaining} remaining (game time). ` +
    `No work accrues while sealed; if released now, it would finish in ${remaining}.`,
  frozenBeforeStart: (untilStart, untilEnd) =>
    `Frozen before starting: if released now, it would start in ${untilStart} ` +
    `and finish in ${untilEnd} (game time). No work accrues while sealed.`,
};

const FRENCH: WorkMessages = {
  units: {
    day: `${NBSP}j`,
    hour: `${NBSP}h`,
    minute: `${NBSP}min`,
    second: `${NBSP}s`,
  },
  unavailable: 'État des travaux indisponible.',
  due: `À terme${NBSP}: le temps de travail est écoulé, en attente de règlement.`,
  frozenDue:
    `Figé à 100${NBSP}%${NBSP}: le temps de travail était déjà écoulé ` +
    'lors de la mise sous scellé, en attente de règlement.',
  incoming: (untilStart, untilEnd) =>
    `Programmé${NBSP}: début dans ${untilStart}, fin dans ${untilEnd} (temps de jeu).`,
  running: (percent, remaining) =>
    `En cours${NBSP}: avancement ${percent}${NBSP}%, reste ${remaining} (temps de jeu).`,
  frozen: (percent, remaining) =>
    `Figé${NBSP}: avancement ${percent}${NBSP}%, reste ${remaining} (temps de jeu). ` +
    `Aucun travail n’avance sous scellé${NBSP}; ` +
    `si le scellé était levé maintenant, la fin viendrait dans ${remaining}.`,
  frozenBeforeStart: (untilStart, untilEnd) =>
    `Figé avant le début${NBSP}: si le scellé était levé maintenant, ` +
    `le début viendrait dans ${untilStart} et la fin dans ${untilEnd} (temps de jeu). ` +
    'Aucun travail n’avance sous scellé.',
};

/** Strict comparison: a lookup by key would accept names such as `toString`. */
function messagesFor(language: unknown): WorkMessages | null {
  if (language === 'en') return ENGLISH;
  if (language === 'fr') return FRENCH;
  return null;
}

/**
 * Converts positive real time to game time, or null if it cannot be represented.
 * Rounding to the millisecond absorbs floating-point noise before formatting rounds up.
 */
function toGameMs(realMs: number, scale: number): number | null {
  const gameMs = Math.max(1, Math.round(realMs * scale));
  return Number.isSafeInteger(gameMs) ? gameMs : null;
}

/**
 * Shows at most two units, rounded up to the smaller one, so a countdown never
 * promises an earlier finish. Rounding carries over: 23 h 59 min 1 s reads 1 day.
 */
function formatDuration(gameMs: number, units: DurationUnits): string {
  let seconds = Math.ceil(gameMs / 1000);
  if (seconds > HOUR_S) seconds = Math.ceil(seconds / MINUTE_S) * MINUTE_S;
  if (seconds > DAY_S) seconds = Math.ceil(seconds / HOUR_S) * HOUR_S;

  const parts: string[] = [];
  const add = (amount: number, unit: string): void => {
    if (amount > 0) parts.push(`${amount}${unit}`);
  };
  add(Math.floor(seconds / DAY_S), units.day);
  add(Math.floor((seconds % DAY_S) / HOUR_S), units.hour);
  add(Math.floor((seconds % HOUR_S) / MINUTE_S), units.minute);
  add(seconds % MINUTE_S, units.second);
  return parts.join(' ');
}

/**
 * Self-contained sentence for a tooltip or an accessible description.
 *
 * @param scale game milliseconds elapsing per real millisecond; finite and > 0.
 * Unusable clocks or scales read as unavailable, in English if the language is unknown.
 */
export function readWork(clock: PhaseClock, language: WorkLanguage, scale: number): string {
  const messages = messagesFor(language);
  if (messages === null) return ENGLISH.unavailable;
  if (typeof scale !== 'number' || !Number.isFinite(scale) || scale <= 0) {
    return messages.unavailable;
  }

  const reading = workReading(clock);
  if (reading.phase === 'invalid') return messages.unavailable;
  if (reading.phase === 'due') {
    return clock.sealedAtMs === null ? messages.due : messages.frozenDue;
  }

  const remainingMs = toGameMs(reading.remainingRealMs, scale);
  if (remainingMs === null) return messages.unavailable;
  const remaining = formatDuration(remainingMs, messages.units);

  const waitRealMs = clock.startedAtMs - countedUntil(clock);
  if (waitRealMs > 0) {
    // The wait is no longer than the remaining time, so it is representable too.
    const waitMs = toGameMs(waitRealMs, scale);
    if (waitMs === null) return messages.unavailable;
    const wait = formatDuration(waitMs, messages.units);
    return reading.phase === 'paused'
      ? messages.frozenBeforeStart(wait, remaining)
      : messages.incoming(wait, remaining);
  }

  return reading.phase === 'paused'
    ? messages.frozen(reading.percent, remaining)
    : messages.running(reading.percent, remaining);
}
