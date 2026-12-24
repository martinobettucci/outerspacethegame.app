/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { describe, expect, it } from 'vitest';

import { formatHeldDuration, toGameMs } from './heldDuration.js';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact text with ordinary spaces, so expectations stay readable. */
function compact(realMs: number, scale = 1, language: 'en' | 'fr' = 'en'): string {
  return formatHeldDuration(realMs, scale, language).compact.replaceAll('\u00a0', ' ');
}

describe('toGameMs', () => {
  it('multiplies real time by the scale', () => {
    expect(toGameMs(MINUTE, 60)).toBe(HOUR);
    expect(toGameMs(HOUR, 0.5)).toBe(30 * MINUTE);
  });

  it('treats overdue work as having nothing left', () => {
    expect(toGameMs(0, 60)).toBe(0);
    expect(toGameMs(-5 * MINUTE, 60)).toBe(0);
  });

  it.each([
    ['NaN time', Number.NaN, 1],
    ['infinite time', Number.POSITIVE_INFINITY, 1],
    ['negative infinite time', Number.NEGATIVE_INFINITY, 1],
    ['NaN scale', MINUTE, Number.NaN],
    ['infinite scale', MINUTE, Number.POSITIVE_INFINITY],
    ['zero scale', MINUTE, 0],
    ['negative scale', MINUTE, -1],
    ['overflowing product', Number.MAX_VALUE, 2],
  ])('returns null for %s', (_label, realMs, scale) => {
    expect(toGameMs(realMs, scale)).toBeNull();
  });
});

describe('formatHeldDuration, compact text', () => {
  it.each([
    [0, '0 s'],
    [SECOND, '1 s'],
    [59 * SECOND, '59 s'],
    [MINUTE, '1 min 00 s'],
    [7 * MINUTE + 5 * SECOND, '7 min 05 s'],
    [59 * MINUTE + 59 * SECOND, '59 min 59 s'],
    [HOUR, '1 h 00 min'],
    [23 * HOUR + 59 * MINUTE, '23 h 59 min'],
    [DAY, '1 d 00 h'],
    [2 * DAY + 4 * HOUR, '2 d 04 h'],
    [99 * DAY + 23 * HOUR, '99 d 23 h'],
    [100 * DAY, '100 d'],
    [9_999 * DAY, '9999 d'],
    [9_999 * DAY + SECOND, '> 9999 d'],
  ])('formats %d ms as %s', (gameMs, expected) => {
    expect(compact(gameMs)).toBe(expected);
  });

  it('applies the scale before choosing units', () => {
    expect(compact(MINUTE, 60)).toBe('1 h 00 min');
    expect(compact(HOUR, 24)).toBe('1 d 00 h');
    expect(compact(HOUR, 0.5)).toBe('30 min 00 s');
  });

  it('uses the French day symbol', () => {
    expect(compact(2 * DAY + 4 * HOUR, 1, 'fr')).toBe('2 j 04 h');
    expect(compact(10_000 * DAY, 1, 'fr')).toBe('> 9999 j');
  });

  it('keeps each number with its unit and lets the two parts wrap', () => {
    expect(formatHeldDuration(2 * DAY + 4 * HOUR, 1, 'en').compact).toBe('2\u00a0d 04\u00a0h');
  });
});

describe('formatHeldDuration, rounding', () => {
  it('never shows zero while time remains', () => {
    expect(compact(1)).toBe('1 s');
    expect(compact(0.2)).toBe('1 s');
  });

  it('rounds up to the last unit shown', () => {
    expect(compact(SECOND + 1)).toBe('2 s');
    expect(compact(HOUR + SECOND)).toBe('1 h 01 min');
    expect(compact(DAY + SECOND)).toBe('1 d 01 h');
    expect(compact(100 * DAY + SECOND)).toBe('101 d');
  });

  it('carries into the next unit instead of overflowing the current one', () => {
    expect(compact(59 * SECOND + 1)).toBe('1 min 00 s');
    expect(compact(59 * MINUTE + 59 * SECOND + 1)).toBe('1 h 00 min');
    expect(compact(23 * HOUR + 59 * MINUTE + SECOND)).toBe('1 d 00 h');
    expect(compact(99 * DAY + 23 * HOUR + SECOND)).toBe('100 d');
  });

  it('ignores floating-point residue below one millisecond', () => {
    expect(compact(SECOND + 0.0001)).toBe('1 s');
    expect(compact(HOUR + 0.0001)).toBe('1 h 00 min');
  });
});

describe('formatHeldDuration, spoken text', () => {
  it.each([
    [0, '0 seconds', '0 seconde'],
    [SECOND, '1 second', '1 seconde'],
    [2 * SECOND, '2 seconds', '2 secondes'],
    [MINUTE + SECOND, '1 minute 1 second', '1 minute 1 seconde'],
    [HOUR, '1 hour', '1 heure'],
    [3 * HOUR + 20 * MINUTE, '3 hours 20 minutes', '3 heures 20 minutes'],
    [DAY + HOUR, '1 day 1 hour', '1 jour 1 heure'],
    [2 * DAY + 4 * HOUR, '2 days 4 hours', '2 jours 4 heures'],
    [10_000 * DAY, 'more than 9999 days', 'plus de 9999 jours'],
  ])('speaks %d ms in both languages', (gameMs, english, french) => {
    expect(formatHeldDuration(gameMs, 1, 'en').spoken).toBe(english);
    expect(formatHeldDuration(gameMs, 1, 'fr').spoken).toBe(french);
  });
});

describe('formatHeldDuration, dateTime', () => {
  it.each([
    [0, 'PT0S'],
    [42 * SECOND, 'PT42S'],
    [7 * MINUTE + 5 * SECOND, 'PT7M5S'],
    [3 * HOUR, 'PT3H'],
    [3 * HOUR + 20 * MINUTE, 'PT3H20M'],
    [2 * DAY, 'P2D'],
    [2 * DAY + 4 * HOUR, 'P2DT4H'],
    [120 * DAY, 'P120D'],
  ])('writes %d ms as %s', (gameMs, expected) => {
    expect(formatHeldDuration(gameMs, 1, 'en').dateTime).toBe(expected);
  });

  it('is null when no exact duration is stated', () => {
    expect(formatHeldDuration(10_000 * DAY, 1, 'en').dateTime).toBeNull();
    expect(formatHeldDuration(Number.NaN, 1, 'en').dateTime).toBeNull();
  });
});

describe('formatHeldDuration, unusable input', () => {
  it('shows a dash and says so in words', () => {
    expect(formatHeldDuration(Number.POSITIVE_INFINITY, 1, 'en')).toEqual({
      compact: '—',
      spoken: 'time unknown',
      dateTime: null,
    });
    expect(formatHeldDuration(MINUTE, 0, 'fr')).toEqual({
      compact: '—',
      spoken: 'durée inconnue',
      dateTime: null,
    });
  });
});
