/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/**
 * Bilingual display of quantities, durations and UTC instants.
 *
 * Every function is total: an input that cannot be displayed yields an em dash
 * instead of throwing or leaking "NaN" into the interface.
 */

import { people } from '@atg/shared';

export type L = 'en' | 'fr';

const INVALID = '\u2014';
const NBSP = '\u00A0';

const LOCALE: Readonly<Record<L, string>> = { en: 'en-US', fr: 'fr-FR' };

// Imposed rather than read from Intl: older ICU data groups French with U+00A0.
const GROUP: Readonly<Record<L, string>> = { en: ',', fr: '\u202F' };

/** Highest precision accepted by every Intl implementation; also bounds the cache. */
const MAX_DIGITS = 20;

/** Filled on demand, indexed by digits: at most MAX_DIGITS + 1 entries per language. */
const numberFormats: Readonly<Record<L, Array<Intl.NumberFormat | undefined>>> = { en: [], fr: [] };

/** Expects a finite value and an integer `digits` between 0 and MAX_DIGITS. */
function formatNumber(l: L, value: number, digits: number): string {
  const format = (numberFormats[l][digits] ??= new Intl.NumberFormat(LOCALE[l], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: true,
  }));
  const magnitude = format
    .formatToParts(Math.abs(value))
    .map((part) => (part.type === 'group' ? GROUP[l] : part.value))
    .join('');
  // Decided on the rounded text, so that -0.004 at two digits reads 0.00.
  return value < 0 && /[1-9]/.test(magnitude) ? `-${magnitude}` : magnitude;
}

/**
 * Fixed-decimal quantity, halves rounded away from zero: `1,234.50 kg`, `1 234,50 kg`.
 *
 * `unit` is displayed as supplied, apart from surrounding whitespace; translating
 * it is the caller's job. An empty unit leaves no trailing space.
 * `digits` must be an integer from 0 to 20.
 */
export function formatMetric(l: L, value: number, unit: string, digits: number): string {
  if (!Number.isFinite(value) || !Number.isInteger(digits) || digits < 0 || digits > MAX_DIGITS) {
    return INVALID;
  }
  const amount = formatNumber(l, value, digits);
  const label = unit.trim();
  return label === '' ? amount : `${amount}${NBSP}${label}`;
}

interface DurationUnit {
  readonly seconds: number;
  readonly short: Readonly<Record<L, string>>;
  /** Singular, then plural. */
  readonly long: Readonly<Record<L, readonly [string, string]>>;
}

const SECOND: DurationUnit = {
  seconds: 1,
  short: { en: 's', fr: 's' },
  long: { en: ['second', 'seconds'], fr: ['seconde', 'secondes'] },
};

/** Largest first; each size is a multiple of the next. */
const DURATION_UNITS: readonly DurationUnit[] = [
  {
    seconds: 86_400,
    short: { en: 'd', fr: 'j' },
    long: { en: ['day', 'days'], fr: ['jour', 'jours'] },
  },
  {
    seconds: 3_600,
    short: { en: 'h', fr: 'h' },
    long: { en: ['hour', 'hours'], fr: ['heure', 'heures'] },
  },
  {
    seconds: 60,
    short: { en: 'min', fr: 'min' },
    long: { en: ['minute', 'minutes'], fr: ['minute', 'minutes'] },
  },
  SECOND,
];

function formatCount(l: L, count: number, unit: DurationUnit, style: 'short' | 'long'): string {
  // Counts are whole: French keeps the singular for 0 and 1, English for 1 only.
  const singular = l === 'fr' ? count < 2 : count === 1;
  const label = style === 'short' ? unit.short[l] : unit.long[l][singular ? 0 : 1];
  return `${formatNumber(l, count, 0)}${NBSP}${label}`;
}

/**
 * Remaining time in its leading unit and the one just below: `1 d 3 h`, `1 jour 3 heures`.
 *
 * Always rounded up, so the text never announces less time than remains and
 * reads zero only when nothing does. A zero second unit is omitted.
 * A negative duration is invalid: clamp it first if it means "expired".
 */
export function formatDuration(l: L, seconds: number, style: 'short' | 'long'): string {
  const whole = Math.ceil(seconds);
  if (seconds < 0 || !Number.isSafeInteger(whole)) return INVALID;
  if (whole === 0) return formatCount(l, 0, SECOND, style);

  const leading = DURATION_UNITS.findIndex((unit) => whole >= unit.seconds);
  const step = DURATION_UNITS[leading + 1]?.seconds ?? 1;

  // Remainders stay exact on safe integers, where a quotient could be rounded down.
  const excess = whole % step;
  let rest = excess === 0 ? whole : whole - excess + step;

  // `rest` is now a multiple of `step`, so at most two adjacent units are non-zero.
  // A carry into a larger unit (59 min 59.5 s) needs no special case: it is exact.
  const parts: string[] = [];
  for (const unit of DURATION_UNITS) {
    const remainder = rest % unit.seconds;
    const count = (rest - remainder) / unit.seconds;
    if (count > 0) parts.push(formatCount(l, count, unit, style));
    rest = remainder;
  }
  return parts.join(' ');
}

// Written out because Intl abbreviations change between ICU releases ("Sep", "Sept").
const MONTHS: Readonly<Record<L, readonly string[]>> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
};

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.81
 *
 * The one way to write an instant in the client. Every date and hour a player
 * reads is UTC and says so, whatever the zone of the device: forecasts, daily
 * limits and arrivals can then be compared with each other and between players.
 * `Dec 24, 2026, 14:05 UTC`, `24 déc. 2026, 14:05 UTC`. A countdown a few days
 * long can drop the year.
 *
 * Like any clock it shows the minute or second in progress, never the next one.
 * The text can wrap only between the date and the time.
 */
export function formatWatch(l: L, epochMs: number, showSeconds: boolean, withYear = true): string {
  // Date truncates towards zero, which would run ahead for instants before 1970.
  const date = new Date(Math.floor(epochMs));
  // An out-of-range or non-finite instant has a NaN month, hence no name.
  const month = MONTHS[l][date.getUTCMonth()];
  if (month === undefined) return INVALID;

  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  const calendar =
    l === 'fr'
      ? `${day === 1 ? '1er' : day}${NBSP}${month}${withYear ? NBSP + year : ''}`
      : `${month}${NBSP}${day}${withYear ? ',' + NBSP + year : ''}`;

  const fields = [date.getUTCHours(), date.getUTCMinutes()];
  if (showSeconds) fields.push(date.getUTCSeconds());
  return `${calendar}, ${fields.map(twoDigits).join(':')}${NBSP}UTC`;
}

/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81
 * Residents, workers and seats are whole people. The model keeps fractions;
 * every screen rounds them the same way, as the server rounds the age groups. */
export function formatPeople(l: L, count: number): string {
  return people(count, l);
}

/** @spec docs/BACKLOG.md#O1-71 | docs/DESIGN_SYSTEM_APP.md §14.98
 * The accessible name of a field or dial whose plain number is a head count. */
export function peopleFieldName(l: L, name: string): string {
  return `${name} (${l === 'fr' ? 'milliers' : 'thousands'})`;
}

/** Tank grade names are presentation only. The key on the order stays stable. */
export function tankLabel(lang: L, grade: string): string {
  if (lang === 'en') return grade;
  switch (grade) {
    case 'cold':
      return 'froid';
    case 'hot':
      return 'chaud';
    case 'gas':
      return 'gaz';
    case 'mixed':
      return 'mixte';
    default:
      return grade;
  }
}

export function reserveLabel(lang: L, resource: 'food' | 'water' | 'oxygen') {
  return lang === 'fr' ? { food: 'nourriture', water: 'eau', oxygen: 'oxygène' }[resource] : resource;
}
