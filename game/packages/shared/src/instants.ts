/** @spec docs/BACKLOG.md#O6-71 | docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.81 | docs/DAT.md §14.100 */
/** Written instants, the same in the client and in the sentences of the server. */
const INVALID = '\u2014';
const NBSP = '\u00A0';

// Written out because Intl abbreviations change between ICU releases ("Sep", "Sept").
const MONTHS: Readonly<Record<'en' | 'fr', readonly string[]>> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
};

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.45, 14.81
 *
 * The one way to write an instant. Every date and hour a player
 * reads is UTC and says so, whatever the zone of the device: forecasts, daily
 * limits and arrivals can then be compared with each other and between players.
 * `Dec 24, 2026, 14:05 UTC`, `24 déc. 2026, 14:05 UTC`. A countdown a few days
 * long can drop the year.
 *
 * Like any clock it shows the minute or second in progress, never the next one.
 * The text can wrap only between the date and the time.
 */
export function formatWatch(l: 'en' | 'fr', epochMs: number, showSeconds: boolean, withYear = true): string {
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
