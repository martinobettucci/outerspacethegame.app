/** @spec docs/BACKLOG.md#O1-115 | docs/DESIGN_SYSTEM_APP.md §14.204 | docs/MANUAL_PLAN.md §10.182 */
/** @spec docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.49/14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
/**
 * Ration arithmetic and number formatting for the supply strip.
 *
 * Pure functions only: no React, no DOM, no clock, no Intl. Numbers are
 * formatted by hand so that server and browser always emit the same characters
 * (ICU versions disagree on the French group separator).
 *
 * Every displayed figure is rounded down, so the strip never overstates a stock.
 */

import {
  crewMeals, crewNeeds, crewOutlook, crewSize, daysUntil, FOODS, mealDays, NEED_KEYS, PEOPLE_NEEDS, scaleWatch,
  type CrewOutlook, type NeedKey, type People, type Stores, type Watch,
} from '@atg/shared';
import { crewNeedKeys } from './crewReserves';
export type SupplyLang = 'en' | 'fr';

/** Ration of one person during one day, in grams. The food is in real meals. */
export function rationGrams(people: People, key: NeedKey): number {
  return Math.round(PEOPLE_NEEDS[people][key] * 1e6);
}

/** Duration represented by a full cartridge, shared by the three supplies. */
export const REFERENCE_DAYS = 30;

/** Number of compartments drawn between the brass separators. */
export const CARTRIDGE_CELLS = 6;

const GRAMS_PER_KILOGRAM = 1e3;
const GRAMS_PER_TONNE = 1e6;
const GRAMS_PER_MEGATONNE = 1e12;

/** Durations this close, relatively, differ only by floating-point noise. */
const TIE_TOLERANCE = 1e-9;

/** Longest duration written in full in the compact row. */
const COMPACT_DAYS_LIMIT = 99_999;

const NO_BREAK_SPACE = '\u00a0';
const NARROW_NO_BREAK_SPACE = '\u202f';
const MINUS = '\u2212';

export interface SupplyReading {
  readonly key: NeedKey;
  /** The value received, untouched, or null when it is not a usable number. */
  readonly sourceTonnes: number | null;
  /** Usable stock in grams: 0 when depleted, null when unrecorded. */
  readonly grams: number | null;
  /** What this crew needs in a day, in grams. For the food, in real meals. */
  readonly daily: number;
  /** Unrounded day on which the ration is short, or null if it never is. */
  readonly days: number | null;
  /** Share of the reference duration from 0 to 1, or null without a duration. */
  readonly fill: number | null;
}

export type SupplyMark = 'unrecorded' | 'empty' | 'no-demand' | 'limit' | 'known-limit' | 'tie' | 'known-tie' | 'none';

export interface SupplyAssessment {
  readonly crew: Watch;
  readonly readings: readonly SupplyReading[];
  /** Null without a crew. */
  readonly outlook: CrewOutlook | null;
  /** Reserves without a usable record: any of them may run out sooner. */
  readonly unrecorded: readonly NeedKey[];
}

/** Removes representation noise (0.07 * 100 = 7.000000000000001), nothing more. */
function snap(value: number): number {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= Math.abs(value) * Number.EPSILON * 4 ? nearest : value;
}

/**
 * Converts a stock to grams. Negative values, usually an underflow after a
 * withdrawal, count as depleted. Anything that is not a finite number is
 * unknown, never zero.
 */
export function toGrams(tonnes: number | null | undefined): number | null {
  if (typeof tonnes !== 'number' || !Number.isFinite(tonnes)) return null;
  if (tonnes <= 0) return 0;
  const grams = snap(tonnes * GRAMS_PER_TONNE);
  return Number.isFinite(grams) ? grams : null;
}

/** Follows the crew aboard until each reserve runs out. `saving` is the share of
 * a ration still used once the fittings of the ship are counted. */
export function assessSupplies(stores: Stores, crew: Watch, saving = 1): SupplyAssessment {
  const watch = scaleWatch(crew, saving);
  const manned = crewSize(watch) > 0;
  /** The three foods are one reserve. */
  const aboard = (key: NeedKey): number | null | undefined =>
    key === 'food' ? FOODS.reduce((sum, food) => sum + Math.max(0, Number(stores[food] ?? 0)), 0) : stores[key];
  const stocked = NEED_KEYS.filter((key) => Number(aboard(key) ?? 0) > 0);
  const keys = manned ? crewNeedKeys(watch)
    : stocked.length ? stocked : (['food', 'water', 'oxygen'] as const);
  const needs = crewNeeds(watch);
  const readings = keys.map((key): SupplyReading => {
    const tonnes = aboard(key);
    const grams = key === 'oxygen' && tonnes === null ? null : toGrams(tonnes ?? 0);
    const daily = needs[key];
    // Once the Forged stop, nothing empties their water any more: count its days at the ration.
    const days = grams === null || !manned ? null
      : key === 'food' ? mealDays(stores, crewMeals(watch))
      : daysUntil(stores, watch, key, 0) ?? (daily > 0 ? (tonnes ?? 0) / daily : null);
    return {
      key, grams, days,
      sourceTonnes: grams === null ? null : tonnes ?? 0,
      daily: daily * GRAMS_PER_TONNE,
      fill: days === null ? null : Math.min(1, days / REFERENCE_DAYS),
    };
  });
  return {
    crew, readings,
    outlook: manned ? crewOutlook(stores, watch) : null,
    unrecorded: readings.filter(({ grams }) => grams === null).map(({ key }) => key),
  };
}

/** The days of the first loss, for a line that names it. Null when the reserve
 * that causes it already reads the same days beside that line. */
export function lossDaysApart(
  next: CrewOutlook['next'], readings: readonly SupplyReading[], lang: SupplyLang,
): string | null {
  if (!next) return null;
  const said = formatDays(next.days, lang);
  const row = readings.find(({ key }) => key === next.key);
  return row?.days != null && formatDays(row.days, lang) === said ? null : said;
}

/** The single short mark shown beside a stock. Facts about the stock win. */
export function markSupply(reading: SupplyReading, { outlook, readings, unrecorded }: SupplyAssessment): SupplyMark {
  if (reading.grams === null) return 'unrecorded';
  if (reading.grams === 0) return 'empty';
  if (!outlook) return 'no-demand';
  const first = outlook.next?.days;
  if (!first) return 'none';
  const limits = ({ days }: SupplyReading) => days !== null && Math.abs(days - first) <= first * TIE_TOLERANCE;
  if (!limits(reading)) return 'none';
  const partial = unrecorded.length > 0;
  if (readings.filter(limits).length > 1) return partial ? 'known-tie' : 'tie';
  return partial ? 'known-limit' : 'limit';
}

function joinNumber(whole: string, fraction: string, lang: SupplyLang): string {
  const separator = lang === 'fr' ? NARROW_NO_BREAK_SPACE : ',';
  const grouped = whole.replace(/\B(?=(?:\d{3})+$)/g, separator);
  if (fraction === '') return grouped;
  return `${grouped}${lang === 'fr' ? ',' : '.'}${fraction}`;
}

interface FlooredNumber {
  readonly value: number;
  readonly text: string;
}

/** Rounds a non-negative number down and drops trailing decimal zeros. */
function floorNumber(value: number, decimals: number, lang: SupplyLang): FlooredNumber {
  const factor = 10 ** decimals;
  const units = Math.floor(snap(value * factor));
  const digits = BigInt(units).toString().padStart(decimals + 1, '0');
  const point = digits.length - decimals;
  const fraction = digits.slice(point).replace(/0+$/, '');
  return { value: units / factor, text: joinNumber(digits.slice(0, point), fraction, lang) };
}

export function formatCount(count: number, lang: SupplyLang): string {
  return floorNumber(count, 0, lang).text;
}

/** Writes a stock in MT, T, kg or g; tonnes start at exactly one tonne. */
export function formatMass(grams: number, lang: SupplyLang): string {
  if (grams <= 0) return `0${NO_BREAK_SPACE}kg`;
  if (grams < 1) return `<1${NO_BREAK_SPACE}g`;

  let unit = 'g';
  let size = 1;
  if (grams >= GRAMS_PER_MEGATONNE) {
    unit = 'MT';
    size = GRAMS_PER_MEGATONNE;
  } else if (grams >= GRAMS_PER_TONNE) {
    unit = 'T';
    size = GRAMS_PER_TONNE;
  } else if (grams >= GRAMS_PER_KILOGRAM) {
    unit = 'kg';
    size = GRAMS_PER_KILOGRAM;
  }

  const amount = grams / size;
  const decimals = amount < 100 ? 2 : amount < 1000 ? 1 : 0;
  return `${floorNumber(amount, decimals, lang).text}${NO_BREAK_SPACE}${unit}`;
}

/** A stock in tonnes, written in the unit that suits it. */
export const massOf = (tonnes: number, lang: SupplyLang) => formatMass(toGrams(tonnes) ?? 0, lang);

/** Writes the source value with all its digits, without exponent or rounding. */
export function formatSourceTonnes(tonnes: number, lang: SupplyLang): string {
  const [mantissa = '0', exponent = '0'] = String(Math.abs(tonnes)).split('e');
  const [whole = '0', fraction = ''] = mantissa.split('.');
  const digits = whole + fraction;
  const point = whole.length + Number(exponent);
  const padded = point <= 0 ? '0'.repeat(1 - point) + digits : digits.padEnd(point, '0');
  const split = Math.max(point, 1);
  const sign = tonnes < 0 ? MINUS : '';
  const number = joinNumber(padded.slice(0, split), padded.slice(split), lang);
  return `${sign}${number}${NO_BREAK_SPACE}T`;
}

export type DaysPrecision = 'compact' | 'detail';

interface DaysFigure extends FlooredNumber {
  readonly bound: 'below' | 'above' | 'none';
}

function daysFigure(days: number, lang: SupplyLang, precision: DaysPrecision): DaysFigure {
  const compact = precision === 'compact';
  const smallest = compact ? 0.1 : 0.01;
  if (days > 0 && days < smallest) {
    return { ...floorNumber(smallest, 2, lang), bound: 'below' };
  }
  if (compact && days >= COMPACT_DAYS_LIMIT + 1) {
    return { ...floorNumber(COMPACT_DAYS_LIMIT, 0, lang), bound: 'above' };
  }
  const decimals = compact ? (days < 10 ? 1 : 0) : 2;
  return { ...floorNumber(days, decimals, lang), bound: 'none' };
}

/** Short duration, such as "7.5 d", "<0.1 j" or ">99,999 d". */
export function formatDays(
  days: number,
  lang: SupplyLang,
  precision: DaysPrecision = 'compact',
): string {
  const { bound, text } = daysFigure(days, lang, precision);
  const prefix = bound === 'below' ? '<' : bound === 'above' ? '>' : '';
  return `${prefix}${text}${NO_BREAK_SPACE}${lang === 'fr' ? 'j' : 'd'}`;
}

/** The compact duration in words, for sentences and screen readers. */
export function describeDays(days: number, lang: SupplyLang): string {
  const { bound, text, value } = daysFigure(days, lang, 'compact');
  if (lang === 'fr') {
    const prefix = bound === 'below' ? 'moins de ' : bound === 'above' ? 'plus de ' : '';
    return `${prefix}${text}${NO_BREAK_SPACE}${value >= 2 ? 'jours' : 'jour'}`;
  }
  const prefix = bound === 'below' ? 'less than ' : bound === 'above' ? 'more than ' : '';
  const singular = value === 1 || bound === 'below';
  return `${prefix}${text}${NO_BREAK_SPACE}${singular ? 'day' : 'days'}`;
}
