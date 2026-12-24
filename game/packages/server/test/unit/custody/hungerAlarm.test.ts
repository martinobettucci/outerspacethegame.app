/** @verifies docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
import { describe, expect, it } from 'vitest';
import {
  DeadlineError,
  isCurrentAlarm,
  parseDeadlines,
  parseDeadlinesJson,
  shiftDeadlines,
  type Deadlines,
  type Family,
} from '../../../src/custody/hungerAlarm.js';

const EPOCH = '1970-01-01T00:00:00.000Z';
const BILLION = '2001-09-09T01:46:40.000Z';
const BILLION_MS = 1_000_000_000_000;
const LAST = '9999-12-31T23:59:59.999Z';
const LAST_MS = 253_402_300_799_999;
const DAY_MS = 86_400_000;

/** Passes deliberately invalid runtime data through the typed API. */
const untyped = (value: unknown): Deadlines => value as Deadlines;

function codeOf(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof DeadlineError) return error.code;
    throw error;
  }
  return 'no error';
}

/** Calendar oracle that uses integer arithmetic only, never Date. */
function oracleIso(epochMs: number): string {
  const isLeap = (year: number): boolean =>
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const yearLength = (year: number): number => (isLeap(year) ? 366 : 365);
  const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

  let days = Math.floor(epochMs / DAY_MS);
  const rest = epochMs - days * DAY_MS;
  let year = 1970;
  while (days >= yearLength(year)) {
    days -= yearLength(year);
    year += 1;
  }
  let month = 1;
  for (const length of [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]) {
    if (days < length) break;
    days -= length;
    month += 1;
  }
  const hours = Math.floor(rest / 3_600_000);
  const minutes = Math.floor(rest / 60_000) % 60;
  const seconds = Math.floor(rest / 1_000) % 60;
  const date = `${pad(year, 4)}-${pad(month)}-${pad(days + 1)}`;
  return `${date}T${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(rest % 1_000, 3)}Z`;
}

const malformedTimestamps: ReadonlyArray<{ name: string; value: unknown }> = [
  { name: 'empty string', value: '' },
  { name: 'date only', value: '2026-01-01' },
  { name: 'missing milliseconds', value: '2026-01-01T00:00:00Z' },
  { name: 'microseconds', value: '2026-01-01T00:00:00.000000Z' },
  { name: 'numeric offset', value: '2026-01-01T00:00:00.000+00:00' },
  { name: 'no zone', value: '2026-01-01T00:00:00.000' },
  { name: 'lowercase markers', value: '2026-01-01t00:00:00.000z' },
  { name: 'leading space', value: ' 2026-01-01T00:00:00.000Z' },
  { name: 'trailing newline', value: '2026-01-01T00:00:00.000Z\n' },
  { name: '29 February outside a leap year', value: '2023-02-29T00:00:00.000Z' },
  { name: '30 February', value: '2024-02-30T00:00:00.000Z' },
  { name: 'month 13', value: '2026-13-01T00:00:00.000Z' },
  { name: 'hour 24', value: '2026-01-01T24:00:00.000Z' },
  { name: 'leap second', value: '2016-12-31T23:59:60.000Z' },
  { name: 'before 1970', value: '1969-12-31T23:59:59.999Z' },
  { name: 'after 9999', value: '+010000-01-01T00:00:00.000Z' },
  { name: 'null', value: null },
  { name: 'number', value: 0 },
  { name: 'boolean', value: true },
  { name: 'Date', value: new Date(0) },
  { name: 'boxed string', value: new String(EPOCH) },
  { name: 'nested object', value: { water: EPOCH } },
];

const malformedShapes: ReadonlyArray<{ name: string; make: () => unknown }> = [
  { name: 'null', make: () => null },
  { name: 'undefined', make: () => undefined },
  { name: 'string', make: () => EPOCH },
  { name: 'number', make: () => 1 },
  { name: 'array', make: () => [] },
  { name: 'function', make: () => () => EPOCH },
  { name: 'Date', make: () => new Date(0) },
  { name: 'Map', make: () => new Map([['water', EPOCH]]) },
  { name: 'inherited deadline', make: () => Object.create({ water: EPOCH }) as unknown },
];

const malformedProperties: ReadonlyArray<{ name: string; make: () => unknown }> = [
  { name: 'unknown family', make: () => ({ water: EPOCH, air: EPOCH }) },
  { name: 'metadata', make: () => ({ water: EPOCH, version: 1 }) },
  { name: 'own constructor', make: () => ({ constructor: EPOCH }) },
  { name: 'own __proto__', make: () => JSON.parse('{"__proto__":{"water":"x"}}') as unknown },
  { name: 'symbol', make: () => ({ water: EPOCH, [Symbol('note')]: 1 }) },
  { name: 'hidden metadata', make: () => Object.defineProperty({}, 'note', { value: 1 }) },
  { name: 'hidden deadline', make: () => Object.defineProperty({}, 'water', { value: EPOCH }) },
];

describe('shiftDeadlines', () => {
  it.each([
    { from: EPOCH, pause: 0, to: EPOCH },
    { from: EPOCH, pause: 1, to: '1970-01-01T00:00:00.001Z' },
    { from: '1999-12-31T23:59:59.999Z', pause: 1, to: '2000-01-01T00:00:00.000Z' },
    { from: '2024-02-28T23:59:59.999Z', pause: 1, to: '2024-02-29T00:00:00.000Z' },
    { from: '2023-02-28T23:59:59.999Z', pause: 1, to: '2023-03-01T00:00:00.000Z' },
    { from: '2100-02-28T12:00:00.000Z', pause: DAY_MS, to: '2100-03-01T12:00:00.000Z' },
    { from: '2000-02-29T00:00:00.000Z', pause: 366 * DAY_MS, to: '2001-03-01T00:00:00.000Z' },
    { from: '2026-03-29T00:59:59.999Z', pause: 1, to: '2026-03-29T01:00:00.000Z' },
    { from: '9999-12-31T23:59:59.998Z', pause: 1, to: LAST },
    { from: EPOCH, pause: LAST_MS, to: LAST },
  ])('moves $from by $pause ms to $to', ({ from, pause, to }) => {
    expect(shiftDeadlines({ water: from }, pause)).toStrictEqual({ water: to });
    expect(shiftDeadlines({ food: from }, pause)).toStrictEqual({ food: to });
  });

  it('agrees with an independent calendar from 1970 to 9999', () => {
    expect(oracleIso(0)).toBe(EPOCH);
    expect(oracleIso(BILLION_MS)).toBe(BILLION);
    expect(oracleIso(LAST_MS)).toBe(LAST);

    const samples = 1_500;
    const stride = Math.floor(LAST_MS / samples);
    for (let index = 0; index < samples; index += 1) {
      const epochMs = index * stride + index;
      const expected = oracleIso(epochMs);
      expect(shiftDeadlines({ water: EPOCH }, epochMs)).toStrictEqual({ water: expected });
      expect(isCurrentAlarm({ water: expected }, 'water', epochMs)).toBe(true);
    }
  });

  it('returns a new object and leaves a frozen input unchanged', () => {
    const input: Deadlines = Object.freeze({ water: EPOCH, food: BILLION });
    const output = shiftDeadlines(input, 0);
    expect(output).toStrictEqual({ water: EPOCH, food: BILLION });
    expect(output).not.toBe(input);
    expect(shiftDeadlines(input, 5)).toStrictEqual({
      water: '1970-01-01T00:00:00.005Z',
      food: '2001-09-09T01:46:40.005Z',
    });
    expect(input).toStrictEqual({ water: EPOCH, food: BILLION });
  });

  it.each([-1, 0.5, Number.NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects a pause of %s, even without deadlines',
    (pause) => {
      expect(codeOf(() => shiftDeadlines({}, pause))).toBe('pause');
    },
  );

  it('rejects a pause that is not a number', () => {
    expect(codeOf(() => shiftDeadlines({}, '1' as unknown as number))).toBe('pause');
  });

  it('rejects overflow in either family instead of returning a partial result', () => {
    expect(codeOf(() => shiftDeadlines({ water: EPOCH, food: LAST }, 1))).toBe('range');
    expect(codeOf(() => shiftDeadlines({ water: EPOCH }, Number.MAX_SAFE_INTEGER))).toBe('range');
  });

  it.each(malformedTimestamps)('rejects a malformed timestamp: $name', ({ value }) => {
    expect(codeOf(() => shiftDeadlines(untyped({ water: EPOCH, food: value }), 0))).toBe(
      'timestamp',
    );
  });

  it.each(malformedShapes)('rejects a malformed container: $name', ({ make }) => {
    expect(codeOf(() => shiftDeadlines(untyped(make()), 0))).toBe('shape');
  });

  it.each(malformedProperties)('rejects a malformed property: $name', ({ make }) => {
    expect(codeOf(() => shiftDeadlines(untyped(make()), 0))).toBe('property');
  });

  it('rejects an accessor without running it', () => {
    let reads = 0;
    const clocks: Deadlines = {
      get water() {
        reads += 1;
        return EPOCH;
      },
    };
    expect(codeOf(() => shiftDeadlines(clocks, 0))).toBe('property');
    expect(isCurrentAlarm(clocks, 'water', 0)).toBe(false);
    expect(reads).toBe(0);
  });

  it('ignores a polluted Object.prototype', () => {
    let carried = true;
    let current = true;
    Object.defineProperty(Object.prototype, 'water', {
      value: EPOCH,
      configurable: true,
      writable: true,
    });
    try {
      carried = Object.hasOwn(shiftDeadlines({}, 0), 'water');
      current = isCurrentAlarm({}, 'water', 0);
    } finally {
      Reflect.deleteProperty(Object.prototype, 'water');
    }
    expect(carried).toBe(false);
    expect(current).toBe(false);
  });
});

describe('isCurrentAlarm', () => {
  it.each([
    { stored: EPOCH, due: 0, expected: true },
    { stored: EPOCH, due: -0, expected: true },
    { stored: EPOCH, due: 0.999, expected: true },
    { stored: EPOCH, due: -0.001, expected: false },
    { stored: EPOCH, due: 1, expected: false },
    { stored: BILLION, due: BILLION_MS, expected: true },
    { stored: BILLION, due: BILLION_MS + 0.25, expected: true },
    { stored: BILLION, due: BILLION_MS + 0.999, expected: true },
    { stored: BILLION, due: BILLION_MS - 0.001, expected: false },
    { stored: BILLION, due: BILLION_MS - 1, expected: false },
    { stored: BILLION, due: BILLION_MS + 1, expected: false },
    { stored: LAST, due: LAST_MS + 0.5, expected: true },
    { stored: LAST, due: LAST_MS + 1, expected: false },
    { stored: EPOCH, due: Number.NaN, expected: false },
    { stored: EPOCH, due: Infinity, expected: false },
  ])('compares $stored with $due: $expected', ({ stored, due, expected }) => {
    expect(isCurrentAlarm({ water: stored }, 'water', due)).toBe(expected);
    expect(isCurrentAlarm({ food: stored }, 'food', due)).toBe(expected);
  });

  it('keeps families separate', () => {
    expect(isCurrentAlarm({ water: EPOCH }, 'food', 0)).toBe(false);
    expect(isCurrentAlarm({ water: EPOCH, food: BILLION }, 'food', 0)).toBe(false);
  });

  it('still recognizes a valid family beside a damaged one', () => {
    const clocks = untyped({ water: EPOCH, food: 'damaged' });
    expect(isCurrentAlarm(clocks, 'water', 0)).toBe(true);
    expect(isCurrentAlarm(clocks, 'food', 0)).toBe(false);
  });

  it.each(malformedTimestamps)('returns false for a malformed timestamp: $name', ({ value }) => {
    expect(isCurrentAlarm(untyped({ water: value }), 'water', 0)).toBe(false);
  });

  it.each(malformedShapes)('returns false for a malformed container: $name', ({ make }) => {
    expect(isCurrentAlarm(untyped(make()), 'water', 0)).toBe(false);
  });

  it('returns false for hostile proxies', () => {
    const revocable = Proxy.revocable({ water: EPOCH }, {});
    revocable.revoke();
    const throwing = new Proxy(
      { water: EPOCH },
      {
        getOwnPropertyDescriptor() {
          throw new Error('hostile trap');
        },
      },
    );
    expect(isCurrentAlarm(revocable.proxy, 'water', 0)).toBe(false);
    expect(isCurrentAlarm(throwing, 'water', 0)).toBe(false);
  });

  it('returns false for untyped arguments', () => {
    for (const family of ['air', '__proto__', '', null, undefined, Symbol('water')]) {
      const clocks = untyped({ water: EPOCH, air: EPOCH });
      expect(isCurrentAlarm(clocks, family as unknown as Family, 0)).toBe(false);
    }
    for (const due of ['0', null, undefined, 0n, Symbol('due'), {}]) {
      expect(isCurrentAlarm({ water: EPOCH }, 'water', due as unknown as number)).toBe(false);
    }
  });
});

describe('JSON boundary', () => {
  it.each([
    { text: '{}', expected: {} },
    { text: `{"water":"${EPOCH}"}`, expected: { water: EPOCH } },
    { text: `{"food":"${LAST}","water":"${EPOCH}"}`, expected: { water: EPOCH, food: LAST } },
  ])('accepts $text', ({ text, expected }) => {
    expect(parseDeadlinesJson(text)).toStrictEqual(expected);
  });

  it.each([
    { text: '', code: 'json' },
    { text: '{"water":', code: 'json' },
    { text: 'null', code: 'shape' },
    { text: '[]', code: 'shape' },
    { text: '"water"', code: 'shape' },
    { text: '{"water":null}', code: 'timestamp' },
    { text: '{"water":0}', code: 'timestamp' },
    { text: '{"air":"x"}', code: 'property' },
    { text: `{"__proto__":{"water":"${EPOCH}"}}`, code: 'property' },
  ])('rejects $text with code $code', ({ text, code }) => {
    expect(codeOf(() => parseDeadlinesJson(text))).toBe(code);
  });

  it('keeps the syntax error as the cause', () => {
    let caught: unknown;
    try {
      parseDeadlinesJson('{');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DeadlineError);
    expect((caught as DeadlineError).cause).toBeInstanceOf(SyntaxError);
  });

  it('accepts decoded values, including null-prototype records', () => {
    const record: unknown = Object.assign(Object.create(null) as object, { food: BILLION });
    expect(parseDeadlines(record)).toStrictEqual({ food: BILLION });
  });

  it('omits an explicitly undefined deadline', () => {
    const result = parseDeadlines({ water: undefined, food: EPOCH });
    expect(Object.keys(result)).toEqual(['food']);
  });
});

describe('pause and rollback loop', () => {
  it('never drifts, and only the committed alarm stays current', () => {
    let seed = 20_261_224;
    const nextInteger = (limit: number): number => {
      seed = (seed * 1_664_525 + 1_013_904_223) % 2 ** 32;
      return seed % limit;
    };

    let committed: Deadlines = Object.freeze({ water: BILLION, food: EPOCH });
    let waterMs = BILLION_MS;
    let foodMs = 0;
    let commits = 0;
    let rollbacks = 0;

    for (let attempt = 0; attempt < 600; attempt += 1) {
      // Every tenth attempt resumes in the same tick as the pause.
      const pause = attempt % 10 === 0 ? 0 : 1 + nextInteger(10 * DAY_MS);
      const candidate = shiftDeadlines(committed, pause);
      expect(isCurrentAlarm(candidate, 'water', waterMs + pause)).toBe(true);
      expect(isCurrentAlarm(candidate, 'food', foodMs + pause)).toBe(true);
      expect(isCurrentAlarm(candidate, 'water', waterMs)).toBe(pause === 0);
      expect(isCurrentAlarm(candidate, 'food', foodMs)).toBe(pause === 0);

      if (attempt % 3 === 0) {
        committed = Object.freeze(candidate);
        waterMs += pause;
        foodMs += pause;
        commits += 1;
      } else {
        // The candidate is dropped, so its alarms must not match the stored row.
        expect(isCurrentAlarm(committed, 'water', waterMs + pause)).toBe(pause === 0);
        expect(isCurrentAlarm(committed, 'food', foodMs + pause)).toBe(pause === 0);
        rollbacks += 1;
      }

      expect(committed).toStrictEqual({ water: oracleIso(waterMs), food: oracleIso(foodMs) });
      expect(isCurrentAlarm(committed, 'water', waterMs)).toBe(true);
      expect(isCurrentAlarm(committed, 'food', foodMs)).toBe(true);
    }

    expect({ commits, rollbacks }).toEqual({ commits: 200, rollbacks: 400 });
    expect(waterMs - foodMs).toBe(BILLION_MS);
  });
});
