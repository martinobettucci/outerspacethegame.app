/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.162 | docs/MANUAL_PLAN.md §10.139 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 | docs/DAT.md §14.90 */
/** @verifies docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @verifies docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
import { tankLabel, weight } from './displayUnits';
import { describe, expect, it } from 'vitest';

import { formatDuration, formatMetric, formatPeople, formatWatch } from './displayUnits.js';
import type { L } from './displayUnits.js';

const DASH = '\u2014';
/** No-break space: before units, and inside a date. */
const N = '\u00A0';
/** Narrow no-break space: French digit groups. */
const T = '\u202F';

const LANGUAGES: readonly L[] = ['en', 'fr'];

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('formatMetric', () => {
  it('applies the separators of each language', () => {
    expect(formatMetric('en', 1_234_567.891, 'kg', 2)).toBe(`1,234,567.89${N}kg`);
    expect(formatMetric('fr', 1_234_567.891, 'kg', 2)).toBe(`1${T}234${T}567,89${N}kg`);
  });

  it('groups from four digits and not below', () => {
    expect(formatMetric('en', 999, '', 0)).toBe('999');
    expect(formatMetric('fr', 999, '', 0)).toBe('999');
    expect(formatMetric('en', 1_000, '', 0)).toBe('1,000');
    expect(formatMetric('fr', 1_000, '', 0)).toBe(`1${T}000`);
  });

  it('keeps the requested number of decimals', () => {
    expect(formatMetric('en', 12, 't', 2)).toBe(`12.00${N}t`);
    expect(formatMetric('fr', 12, 't', 2)).toBe(`12,00${N}t`);
    expect(formatMetric('en', 0.5, '', 20)).toBe(`0.5${'0'.repeat(19)}`);
  });

  it('rounds halves away from zero', () => {
    // These halves are exact in binary.
    expect(formatMetric('en', 2.5, '', 0)).toBe('3');
    expect(formatMetric('en', -2.5, '', 0)).toBe('-3');
    expect(formatMetric('fr', 0.125, '', 2)).toBe('0,13');
  });

  it('groups a number that gains a digit through rounding', () => {
    expect(formatMetric('en', 999.96, '', 1)).toBe('1,000.0');
    expect(formatMetric('fr', 999.96, '', 1)).toBe(`1${T}000,0`);
  });

  it('never shows a negative zero', () => {
    expect(formatMetric('en', -0, 'kg', 0)).toBe(`0${N}kg`);
    expect(formatMetric('en', -0.004, 'kg', 2)).toBe(`0.00${N}kg`);
    expect(formatMetric('fr', -0.004, 'kg', 2)).toBe(`0,00${N}kg`);
  });

  it('keeps the sign of a value that does not round to zero', () => {
    expect(formatMetric('en', -0.006, 'kg', 2)).toBe(`-0.01${N}kg`);
    expect(formatMetric('fr', -1_234.5, 'kg', 1)).toBe(`-1${T}234,5${N}kg`);
  });

  it('leaves no trailing space without a unit and never doubles it', () => {
    expect(formatMetric('en', 7, '', 0)).toBe('7');
    expect(formatMetric('en', 7, '  ', 0)).toBe('7');
    expect(formatMetric('fr', 7, ' m³ ', 0)).toBe(`7${N}m³`);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'shows a lone dash for the value %s',
    (value) => {
      for (const l of LANGUAGES) expect(formatMetric(l, value, 'kg', 2)).toBe(DASH);
    },
  );

  it.each([-1, 1.5, 21, Number.NaN, Number.POSITIVE_INFINITY])(
    'shows a lone dash for %s digits',
    (digits) => {
      for (const l of LANGUAGES) expect(formatMetric(l, 1, 'kg', digits)).toBe(DASH);
    },
  );

  it('does not let one language or precision affect another', () => {
    const render = (): string[] =>
      LANGUAGES.flatMap((l) => [0, 1, 2].map((digits) => formatMetric(l, 1_234.5, '', digits)));
    const expected = ['1,235', '1,234.5', '1,234.50', `1${T}235`, `1${T}234,5`, `1${T}234,50`];
    expect(render()).toEqual(expected);
    expect(render()).toEqual(expected);
  });
});

describe('formatDuration', () => {
  it.each([
    [1, `1${N}s`, `1${N}s`],
    [MINUTE + 5, `1${N}min 5${N}s`, `1${N}min 5${N}s`],
    [2 * HOUR + 30 * MINUTE, `2${N}h 30${N}min`, `2${N}h 30${N}min`],
    [3 * DAY + 4 * HOUR, `3${N}d 4${N}h`, `3${N}j 4${N}h`],
  ])('abbreviates %d s', (seconds, en, fr) => {
    expect(formatDuration('en', seconds, 'short')).toBe(en);
    expect(formatDuration('fr', seconds, 'short')).toBe(fr);
  });

  it.each([
    [0, `0${N}seconds`, `0${N}seconde`],
    [1, `1${N}second`, `1${N}seconde`],
    [2, `2${N}seconds`, `2${N}secondes`],
    [MINUTE + 1, `1${N}minute 1${N}second`, `1${N}minute 1${N}seconde`],
    [2 * MINUTE + 2, `2${N}minutes 2${N}seconds`, `2${N}minutes 2${N}secondes`],
    [HOUR + MINUTE, `1${N}hour 1${N}minute`, `1${N}heure 1${N}minute`],
    [DAY + HOUR, `1${N}day 1${N}hour`, `1${N}jour 1${N}heure`],
    [2 * DAY + 2 * HOUR, `2${N}days 2${N}hours`, `2${N}jours 2${N}heures`],
  ])('agrees the words in number for %d s', (seconds, en, fr) => {
    expect(formatDuration('en', seconds, 'long')).toBe(en);
    expect(formatDuration('fr', seconds, 'long')).toBe(fr);
  });

  it('reads zero only when no time remains', () => {
    expect(formatDuration('en', 0, 'short')).toBe(`0${N}s`);
    expect(formatDuration('en', -0, 'short')).toBe(`0${N}s`);
    expect(formatDuration('en', 0.001, 'short')).toBe(`1${N}s`);
    expect(formatDuration('en', Number.MIN_VALUE, 'short')).toBe(`1${N}s`);
  });

  it.each([
    ['a fraction of a second', 4.2, `5${N}s`],
    ['seconds under hours', HOUR + 1, `1${N}h 1${N}min`],
    ['minutes under days', DAY + 5 * MINUTE, `1${N}d 1${N}h`],
    ['a single second under days', DAY + 1, `1${N}d 1${N}h`],
  ])('rounds up %s', (_case, seconds, expected) => {
    expect(formatDuration('en', seconds, 'short')).toBe(expected);
  });

  it.each([
    ['seconds into a minute', 59.2, `1${N}min`],
    ['seconds into the next minute', MINUTE + 59.5, `2${N}min`],
    ['seconds into an hour', HOUR - 0.5, `1${N}h`],
    ['minutes into the next hour', 2 * HOUR - 59, `2${N}h`],
    ['minutes into a day', DAY - 59, `1${N}d`],
    ['hours into the next day', 2 * DAY - 1, `2${N}d`],
  ])('carries %s', (_case, seconds, expected) => {
    expect(formatDuration('en', seconds, 'short')).toBe(expected);
  });

  it('omits a zero second unit', () => {
    expect(formatDuration('en', MINUTE, 'long')).toBe(`1${N}minute`);
    expect(formatDuration('fr', 2 * HOUR, 'long')).toBe(`2${N}heures`);
    expect(formatDuration('fr', DAY, 'long')).toBe(`1${N}jour`);
  });

  it('groups large day counts', () => {
    expect(formatDuration('en', 1_234 * DAY, 'long')).toBe(`1,234${N}days`);
    expect(formatDuration('fr', 1_234 * DAY, 'long')).toBe(`1${T}234${N}jours`);
  });

  it('never understates, and overstates by less than the smaller unit', () => {
    const unitSeconds: Readonly<Record<string, number>> = { d: DAY, h: HOUR, min: MINUTE, s: 1 };
    const readBack = (text: string): number =>
      text.split(' ').reduce((total, part) => {
        const [count = '', label = ''] = part.split(N);
        return total + Number(count) * (unitSeconds[label] ?? Number.NaN);
      }, 0);

    const failures: string[] = [];
    // Quarter seconds are exact in binary; the sweep covers more than four days.
    for (let index = 0; index < 30_000; index += 1) {
      const seconds = index * 12.25;
      const text = formatDuration('en', seconds, 'short');
      const excess = readBack(text) - seconds;
      const tolerance = seconds < HOUR ? 1 : seconds < DAY ? MINUTE : HOUR;
      if (!(excess >= 0 && excess < tolerance)) failures.push(`${seconds} -> ${text}`);
    }
    expect(failures).toEqual([]);
  });

  it.each([
    -1,
    -0.4,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ])('shows a dash for %s', (seconds) => {
    for (const l of LANGUAGES) {
      expect(formatDuration(l, seconds, 'short')).toBe(DASH);
      expect(formatDuration(l, seconds, 'long')).toBe(DASH);
    }
  });
});

describe('formatWatch', () => {
  // Expected texts are literal UTC fields, so any host time zone leak fails here
  // as soon as the suite runs outside UTC.
  const instant = Date.UTC(2026, 11, 24, 14, 5, 9, 999);

  it('orders the date by language and names UTC', () => {
    expect(formatWatch('en', instant, false)).toBe(`Dec${N}24,${N}2026, 14:05${N}UTC`);
    expect(formatWatch('fr', instant, false)).toBe(`24${N}déc.${N}2026, 14:05${N}UTC`);
  });

  it('shows the second in progress on request', () => {
    expect(formatWatch('en', instant, true)).toBe(`Dec${N}24,${N}2026, 14:05:09${N}UTC`);
    expect(formatWatch('fr', instant, true)).toBe(`24${N}déc.${N}2026, 14:05:09${N}UTC`);
  });

  it('drops the year of a near deadline, never the zone', () => {
    expect(formatWatch('en', instant, false, false)).toBe(`Dec${N}24, 14:05${N}UTC`);
    expect(formatWatch('fr', instant, true, false)).toBe(`24${N}déc., 14:05:09${N}UTC`);
  });

  it('uses a 24-hour cycle starting at 00', () => {
    const at = (hour: number): string => formatWatch('en', Date.UTC(2026, 5, 15, hour, 0), false);
    expect(at(0)).toBe(`Jun${N}15,${N}2026, 00:00${N}UTC`);
    expect(at(12)).toBe(`Jun${N}15,${N}2026, 12:00${N}UTC`);
    expect(at(23)).toBe(`Jun${N}15,${N}2026, 23:00${N}UTC`);
  });

  it('names every month', () => {
    const names = (l: L): (string | undefined)[] =>
      Array.from({ length: 12 }, (_, month) => {
        const words = formatWatch(l, Date.UTC(2026, month, 15), false).split(N);
        return l === 'fr' ? words[1] : words[0];
      });
    expect(names('en')).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]);
    expect(names('fr')).toEqual([
      'janv.',
      'févr.',
      'mars',
      'avr.',
      'mai',
      'juin',
      'juil.',
      'août',
      'sept.',
      'oct.',
      'nov.',
      'déc.',
    ]);
  });

  it('writes the first of the month as a French ordinal', () => {
    const first = Date.UTC(2026, 4, 1, 8, 30);
    expect(formatWatch('fr', first, false)).toBe(`1er${N}mai${N}2026, 08:30${N}UTC`);
    expect(formatWatch('en', first, false)).toBe(`May${N}1,${N}2026, 08:30${N}UTC`);
  });

  it.each([
    ['a year', Date.UTC(2027, 0, 1), `Dec${N}31,${N}2026`, `Jan${N}1,${N}2027`],
    ['a leap February', Date.UTC(2028, 2, 1), `Feb${N}29,${N}2028`, `Mar${N}1,${N}2028`],
    ['a common February', Date.UTC(2027, 2, 1), `Feb${N}28,${N}2027`, `Mar${N}1,${N}2027`],
    ['a 30-day month', Date.UTC(2026, 4, 1), `Apr${N}30,${N}2026`, `May${N}1,${N}2026`],
  ])('crosses the end of %s on the exact millisecond', (_case, boundary, before, after) => {
    expect(formatWatch('en', boundary - 1, true)).toBe(`${before}, 23:59:59${N}UTC`);
    expect(formatWatch('en', boundary, true)).toBe(`${after}, 00:00:00${N}UTC`);
  });

  it('does not run ahead on fractional instants before 1970', () => {
    expect(formatWatch('en', -0.5, true)).toBe(`Dec${N}31,${N}1969, 23:59:59${N}UTC`);
    expect(formatWatch('en', 0.5, true)).toBe(`Jan${N}1,${N}1970, 00:00:00${N}UTC`);
  });

  it('accepts the last representable instant and refuses the next', () => {
    expect(formatWatch('en', 8.64e15, false)).toBe(`Sep${N}13,${N}275760, 00:00${N}UTC`);
    expect(formatWatch('en', 8.64e15 + 1, false)).toBe(DASH);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'shows a dash for %s',
    (epochMs) => {
      for (const l of LANGUAGES) expect(formatWatch(l, epochMs, true)).toBe(DASH);
    },
  );
});

it('translates all shipboard grades and the limiting consumable independently of their API keys', () => {
  const grades = ['hot', 'cold', 'gas', 'mixed'];
  expect(grades.map((k) => tankLabel('en', k))).toEqual(grades);
  expect(grades.map((k) => tankLabel('fr', k))).toEqual(['chaud', 'froid', 'gaz', 'mixte']);
});

/** @verifies docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 */
describe('formatPeople', () => {
  it('rounds to whole people and groups thousands', () => {
    expect(formatPeople('en', 343.7)).toBe('344k');
    expect(formatPeople('en', 343.4)).toBe('343k');
    expect(formatPeople('en', 12_345.2)).toBe('12,345k');
    expect(formatPeople('fr', 12_345.2)).toBe(`12${T}345k`);
    expect(formatPeople('en', 0.4)).toBe('0');
    expect(formatPeople('en', Number.NaN)).toBe(DASH);
  });
});

it('keeps a signed counter mass visible at the gram, at one tonne and below a gram', () => {
  expect(weight('en', 0, 'trade')).toBe('0' + N + 'kg');
  expect(weight('en', 0.999999, 'trade')).toBe('999.999' + N + 'kg');
  expect(weight('fr', 1, 'trade')).toBe('1' + N + 'T');
  expect(weight('fr', 1.000001, 'trade')).toBe('1' + N + 'T');
  expect(weight('fr', 1.430034474074, 'trade')).toBe('1,43' + N + 'T');
  expect(weight('en', 1234.5678, 'trade')).toBe('1,234.568' + N + 'T');
  expect(weight('en', 0.01375033148148, 'trade')).toBe('13.75' + N + 'kg');
  expect(weight('en', 0.000008125497222222, 'trade')).toBe('0.00813' + N + 'kg');
  expect(weight('fr', 1e-6, 'trade')).toBe('0,001' + N + 'kg');
  expect(weight('en', 0.1 * 0.025, 'trade')).toBe('2.5' + N + 'kg');
  expect(weight('en', 1e-12, 'trade')).toBe('0.000000001' + N + 'kg');
  expect(weight('en', 5e-16, 'trade')).toBe('0.0000000000005' + N + 'kg');
  expect(weight('fr', NaN, 'trade')).toBe(DASH);
  expect(weight('en', Infinity, 'trade')).toBe(DASH);
});
