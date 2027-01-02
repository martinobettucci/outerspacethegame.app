/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
/**
 * Formats the game time still owed to work whose clock is stopped.
 *
 * Pure: no clock is read here, so the same input always gives the same text.
 * Durations are rounded UP to the last unit shown. A task that still has time
 * to run therefore never reads as zero, and never reads as less than it needs.
 */

export type HeldLanguage = 'en' | 'fr';

export interface HeldDuration {
  /** Short text for the panel, e.g. `2 d 04 h`. */
  readonly compact: string;
  /** Full words for assistive technology, e.g. `2 days 4 hours`. */
  readonly spoken: string;
  /** Value for `<time dateTime>`, or null when no exact duration is stated. */
  readonly dateTime: string | null;
}

type Unit = 'day' | 'hour' | 'minute' | 'second';

interface UnitTerms {
  readonly short: string;
  readonly one: string;
  readonly many: string;
}

interface Terms {
  readonly units: Readonly<Record<Unit, UnitTerms>>;
  readonly unknown: string;
  readonly moreThan: string;
}

interface Part {
  readonly value: number;
  readonly unit: Unit;
}

const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;
const DAY_S = 24 * HOUR_S;

/** From this many days on, hours are noise and are dropped. */
const WHOLE_DAYS_FROM = 100;
/** Largest day count written out; anything above reads "more than". */
const MAX_DAYS = 9_999;

/** Keeps a number and its unit together; the two parts may still wrap. */
const NBSP = '\u00a0';

const TERMS: Readonly<Record<HeldLanguage, Terms>> = {
  en: {
    units: {
      day: { short: 'd', one: 'day', many: 'days' },
      hour: { short: 'h', one: 'hour', many: 'hours' },
      minute: { short: 'min', one: 'minute', many: 'minutes' },
      second: { short: 's', one: 'second', many: 'seconds' },
    },
    unknown: 'time unknown',
    moreThan: 'more than',
  },
  fr: {
    units: {
      day: { short: 'j', one: 'jour', many: 'jours' },
      hour: { short: 'h', one: 'heure', many: 'heures' },
      minute: { short: 'min', one: 'minute', many: 'minutes' },
      second: { short: 's', one: 'seconde', many: 'secondes' },
    },
    unknown: 'durée inconnue',
    moreThan: 'plus de',
  },
};

const ISO_DESIGNATOR: Readonly<Record<Unit, string>> = {
  day: 'D',
  hour: 'H',
  minute: 'M',
  second: 'S',
};

/**
 * Converts real milliseconds to game milliseconds.
 *
 * @param realMs real milliseconds remaining when time was frozen
 * @param scale  game milliseconds that pass per real millisecond
 * @returns null if either input cannot describe a duration; overdue work is 0
 */
export function toGameMs(realMs: number, scale: number): number | null {
  if (!Number.isFinite(realMs) || !Number.isFinite(scale) || scale <= 0) {
    return null;
  }
  if (realMs <= 0) return 0;

  const gameMs = realMs * scale;
  return Number.isFinite(gameMs) ? gameMs : null;
}

/** Formats a real remaining time as a game duration in the given language. */
export function formatHeldDuration(realMs: number, scale: number, language: HeldLanguage): HeldDuration {
  const terms = TERMS[language];
  const gameMs = toGameMs(realMs, scale);

  if (gameMs === null) {
    return { compact: '—', spoken: terms.unknown, dateTime: null };
  }

  const seconds = wholeSeconds(gameMs);

  if (seconds < MINUTE_S) {
    return compose(language, { value: seconds, unit: 'second' });
  }

  if (seconds < HOUR_S) {
    return compose(
      language,
      { value: Math.floor(seconds / MINUTE_S), unit: 'minute' },
      { value: seconds % MINUTE_S, unit: 'second' },
    );
  }

  // Each tier is tested after rounding, so 23 h 59 min 01 s becomes
  // 1 d 00 h rather than 24 h 00 min.
  const minutes = Math.ceil(seconds / MINUTE_S);
  if (minutes < DAY_S / MINUTE_S) {
    return compose(
      language,
      { value: Math.floor(minutes / 60), unit: 'hour' },
      { value: minutes % 60, unit: 'minute' },
    );
  }

  const hours = Math.ceil(seconds / HOUR_S);
  if (hours < WHOLE_DAYS_FROM * 24) {
    return compose(
      language,
      { value: Math.floor(hours / 24), unit: 'day' },
      { value: hours % 24, unit: 'hour' },
    );
  }

  const days = Math.ceil(seconds / DAY_S);
  if (days <= MAX_DAYS) {
    return compose(language, { value: days, unit: 'day' });
  }

  return {
    compact: `>${NBSP}${MAX_DAYS}${NBSP}${terms.units.day.short}`,
    spoken: `${terms.moreThan} ${MAX_DAYS} ${terms.units.day.many}`,
    dateTime: null,
  };
}

/**
 * Rounds up to whole seconds. Snapping to the millisecond first stops a
 * floating-point residue from the scale multiplication adding a second.
 */
function wholeSeconds(gameMs: number): number {
  if (gameMs === 0) return 0;
  return Math.ceil(Math.max(1, Math.round(gameMs)) / 1_000);
}

function compose(language: HeldLanguage, lead: Part, tail?: Part): HeldDuration {
  const { units } = TERMS[language];

  let compact = `${lead.value}${NBSP}${units[lead.unit].short}`;
  let spoken = speak(language, lead);
  let dateTime = `${lead.unit === 'day' ? 'P' : 'PT'}${isoPart(lead)}`;

  if (tail !== undefined) {
    const padded = String(tail.value).padStart(2, '0');
    compact += ` ${padded}${NBSP}${units[tail.unit].short}`;

    // The panel keeps "00" for alignment; speech and markup do not need it.
    if (tail.value > 0) {
      spoken += ` ${speak(language, tail)}`;
      dateTime += `${lead.unit === 'day' ? 'T' : ''}${isoPart(tail)}`;
    }
  }

  return { compact, spoken, dateTime };
}

function speak(language: HeldLanguage, { value, unit }: Part): string {
  const terms = TERMS[language].units[unit];
  // French keeps the singular for zero; English does not.
  const singular = language === 'fr' ? value < 2 : value === 1;
  return `${value} ${singular ? terms.one : terms.many}`;
}

function isoPart({ value, unit }: Part): string {
  return `${value}${ISO_DESIGNATOR[unit]}`;
}
