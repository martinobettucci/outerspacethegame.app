/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/**
 * The one way to write a number of inhabitants. One person of the simulation
 * reads as one thousand, so the unit is added to the number on screen and
 * nowhere else: values, rules and requests keep the plain number.
 */
import type { Language } from './vocabulary/terms.js';

/** Thousands of inhabitants, the same symbol in both languages. */
export const PEOPLE_UNIT = 'k';

const INVALID = '\u2014';
const LOCALE: Readonly<Record<Language, string>> = { en: 'en-US', fr: 'fr-FR' };
// Imposed rather than read from Intl: older ICU data groups French with U+00A0.
const GROUP: Readonly<Record<Language, string>> = { en: ',', fr: '\u202F' };
const formats = new Map<string, Intl.NumberFormat>();

/**
 * The unit on a figure that the caller has already formatted: an engraved
 * gauge or a server sentence keeps its own digits. A zero and a dash stay bare.
 */
export function peopleUnit(figure: string): string {
  return /[1-9]/.test(figure) ? figure + PEOPLE_UNIT : figure;
}

/** The figure without its unit, rounded as it is shown. */
function figure(count: number, lang: Language, digits: number): string {
  const key = lang + digits;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: digits, useGrouping: true });
    formats.set(key, format);
  }
  return format
    .formatToParts(Math.abs(count))
    .map((part) => (part.type === 'group' ? GROUP[lang] : part.value))
    .join('');
}

/**
 * `12,300k`, `12 300k` in French. Zero reads `0` and an unreadable count a dash.
 * `digits` is the number of decimals the screen keeps at most: none for a head
 * count, one for a daily rate.
 */
export function people(count: number, lang: Language, digits = 0): string {
  if (!Number.isFinite(count)) return INVALID;
  const amount = figure(count, lang, digits);
  const sign = count < 0 && /[1-9]/.test(amount) ? '-' : '';
  return sign + peopleUnit(amount);
}

/**
 * Whether the noun beside a count takes its plural. A count written in thousands
 * is plural; nothing is plural in English and singular in French.
 */
export function peoplePlural(count: number, lang: Language, digits = 0): boolean {
  return lang === 'en' || /[1-9]/.test(figure(count, lang, digits));
}
