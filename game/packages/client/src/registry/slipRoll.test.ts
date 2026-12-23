/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTER,
  buildRoll,
  filterRoll,
  formatMoment,
  formatSimulated,
  isFilterActive,
  resolveSelection,
  titleState,
  toGradeFilter,
  toPhaseFilter,
} from './slipRoll.js';
import type { RollEntry, RollItem, Slip, SlipItem } from './slipRoll.js';

const OPENED = Date.UTC(2026, 11, 23, 14, 5, 9);

function world(over: Partial<SlipItem> = {}): SlipItem {
  return { id: 'w-1', name: 'Vega Minor', grade: 'B', climate: 'cold', current: true, ...over };
}

function slip(over: Partial<Slip> = {}): Slip {
  return {
    id: 's-1',
    opened: OPENED,
    closed: OPENED + 60_000,
    totalCents: 1_250,
    count: 1,
    floor: null,
    phase: 'awarded',
    items: [world()],
    ...over,
  };
}

function readOne(raw: unknown): RollEntry {
  const [entry] = buildRoll([raw]).entries;
  if (entry === undefined) throw new Error('expected a readable entry');
  return entry;
}

function ids(entries: readonly RollEntry[]): readonly string[] {
  return entries.map((entry) => entry.id);
}

describe('buildRoll', () => {
  it('reads a sound slip without faults', () => {
    expect(readOne(slip())).toEqual({ ...slip(), floor: 'none', faults: [] });
  });

  it.each([null, undefined, 'rows', {}, []])('gives an empty roll for %j', (rows) => {
    expect(buildRoll(rows)).toEqual({ entries: [], unreadable: 0, repeated: 0 });
  });

  it('counts rows without a usable id instead of showing them', () => {
    const roll = buildRoll([null, 7, [], {}, { id: '  ' }, { id: 4 }, slip()]);
    expect(ids(roll.entries)).toEqual(['s-1']);
    expect(roll.unreadable).toBe(6);
  });

  it('keeps an incomplete slip and names every gap', () => {
    const entry = readOne({ id: 'bare' });
    expect(entry).toMatchObject({
      opened: null,
      closed: null,
      totalCents: null,
      count: null,
      floor: null,
      phase: null,
      items: [],
    });
    expect(entry.faults).toEqual(['opened', 'closed', 'amount', 'count', 'floor', 'phase', 'items']);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 0, -1, 8.64e15 + 2, '1700000000000'])(
    'refuses %s as a time',
    (opened) => {
      expect(readOne({ ...slip(), opened }).opened).toBeNull();
    },
  );

  it.each([Number.NaN, -1, 12.5, Number.MAX_SAFE_INTEGER + 1, '1250'])(
    'refuses %s as an amount',
    (totalCents) => {
      const entry = readOne({ ...slip(), totalCents });
      expect(entry.totalCents).toBeNull();
      expect(entry.faults).toEqual(['amount']);
    },
  );

  it('accepts a zero amount', () => {
    expect(readOne(slip({ totalCents: 0 }))).toMatchObject({ totalCents: 0, faults: [] });
  });

  it('flags a missing closing time and a reversed interval', () => {
    expect(readOne(slip({ closed: null })).faults).toEqual(['closed']);
    expect(readOne(slip({ closed: OPENED - 1 })).faults).toEqual(['order']);
  });

  it('distinguishes no floor from an unreadable floor', () => {
    expect(readOne(slip({ floor: null })).floor).toBe('none');
    expect(readOne(slip({ floor: 'D' })).floor).toBe('D');
    expect(readOne({ ...slip(), floor: 'A' })).toMatchObject({ floor: null, faults: ['floor'] });
  });

  it('expects a full set of worlds from awards only', () => {
    expect(readOne(slip({ count: 5 })).faults).toEqual(['tally']);
    expect(readOne(slip({ count: 5, phase: 'cancelled', items: [] })).faults).toEqual([]);
  });

  it('drops worlds without id or repeated, and keeps partly readable ones', () => {
    const entry = readOne({
      ...slip({ count: 5 }),
      items: [world(), world({ name: 'Copy' }), { name: 'No id' }, null, { id: 'w-2', grade: 'Z' }],
    });
    expect(entry.items).toEqual([
      world(),
      { id: 'w-2', name: null, grade: null, climate: null, current: null },
    ]);
    expect(entry.faults).toEqual(['items', 'tally']);
  });

  it('collapses blanks in names', () => {
    expect(readOne(slip({ items: [world({ name: '  Vega \n Minor ' })] })).items[0]?.name).toBe(
      'Vega Minor',
    );
  });

  it('orders by opening time, then closing time, then id, undated last', () => {
    const roll = buildRoll([
      { ...slip({ id: 'undated' }), opened: null },
      slip({ id: 'old', opened: OPENED - 1_000 }),
      slip({ id: 'b' }),
      slip({ id: 'a' }),
      slip({ id: 'closed-later', closed: OPENED + 90_000 }),
    ]);
    expect(ids(roll.entries)).toEqual(['closed-later', 'a', 'b', 'old', 'undated']);
  });

  it('merges identical copies silently', () => {
    const roll = buildRoll([slip(), slip()]);
    expect(roll.entries).toHaveLength(1);
    expect(roll.repeated).toBe(1);
    expect(roll.entries[0]?.faults).toEqual([]);
  });

  it('prefers the last copy when both are equally sound, and flags the conflict', () => {
    const roll = buildRoll([slip(), slip({ items: [world({ current: false })] })]);
    expect(roll.entries[0]?.items[0]?.current).toBe(false);
    expect(roll.entries[0]?.faults).toEqual(['conflict']);
  });

  it('prefers the sounder copy whatever the order', () => {
    for (const rows of [
      [slip(), { id: 's-1' }],
      [{ id: 's-1' }, slip()],
    ]) {
      expect(buildRoll(rows).entries[0]).toMatchObject({
        totalCents: 1_250,
        faults: ['conflict'],
      });
    }
  });

  it('does not modify its input', () => {
    const rows = Object.freeze([
      Object.freeze(slip({ id: 'old', opened: OPENED - 1 })),
      Object.freeze(slip()),
    ]);
    expect(ids(buildRoll(rows).entries)).toEqual(['s-1', 'old']);
    expect(rows.map((row) => row.id)).toEqual(['old', 's-1']);
  });
});

describe('titleState', () => {
  const held: RollItem = world();

  it('gives title only on awarded slips', () => {
    expect(titleState('awarded', held)).toBe('held');
    expect(titleState('expired', held)).toBe('none');
    expect(titleState('cancelled', held)).toBe('none');
  });

  it('marks lost and undetermined rights', () => {
    expect(titleState('awarded', { ...held, current: false })).toBe('lost');
    expect(titleState('awarded', { ...held, current: null })).toBe('unknown');
    expect(titleState(null, held)).toBe('unknown');
  });
});

describe('filterRoll', () => {
  const { entries } = buildRoll([
    slip({
      id: 'SV-100',
      opened: OPENED + 3,
      count: 5,
      items: [
        world({ id: 'w-1', name: 'Étoile Brisée', grade: 'F' }),
        world({ id: 'w-2', name: 'Harbour', grade: 'A' }),
      ],
    }),
    slip({ id: 'SV-200', opened: OPENED + 2, items: [world({ id: 'w-3', name: 'Harbour Two' })] }),
    slip({ id: 'SV-300', opened: OPENED + 1, phase: 'cancelled', items: [] }),
    { id: 'SV-400' },
  ]);

  it('returns everything when inactive', () => {
    expect(filterRoll(entries, EMPTY_FILTER)).toHaveLength(4);
    expect(filterRoll(entries, { ...EMPTY_FILTER, text: '   ' })).toHaveLength(4);
  });

  it.each([
    ['etoile', ['SV-100']],
    ['HARBOUR', ['SV-100', 'SV-200']],
    ['two harbour', ['SV-200']],
    ['sv-300', ['SV-300']],
    ['w-3', ['SV-200']],
    ['nowhere', []],
  ])('finds %s by name or id', (text, expected) => {
    expect(ids(filterRoll(entries, { ...EMPTY_FILTER, text }))).toEqual(expected);
  });

  it('filters by outcome, leaving unreadable outcomes to "all"', () => {
    expect(ids(filterRoll(entries, { ...EMPTY_FILTER, phase: 'cancelled' }))).toEqual(['SV-300']);
    expect(filterRoll(entries, { ...EMPTY_FILTER, phase: 'expired' })).toEqual([]);
  });

  it('filters by world grade', () => {
    expect(ids(filterRoll(entries, { ...EMPTY_FILTER, grade: 'B' }))).toEqual(['SV-200']);
  });

  it('applies name and grade to the same world', () => {
    const grade = 'A';
    expect(filterRoll(entries, { ...EMPTY_FILTER, text: 'etoile', grade })).toEqual([]);
    expect(ids(filterRoll(entries, { ...EMPTY_FILTER, text: 'harbour', grade }))).toEqual(['SV-100']);
  });
});

describe('filter values', () => {
  it('knows when a filter is active', () => {
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    expect(isFilterActive({ ...EMPTY_FILTER, text: ' ' })).toBe(false);
    expect(isFilterActive({ ...EMPTY_FILTER, text: 'x' })).toBe(true);
    expect(isFilterActive({ ...EMPTY_FILTER, phase: 'expired' })).toBe(true);
    expect(isFilterActive({ ...EMPTY_FILTER, grade: 'C' })).toBe(true);
  });

  it('falls back to "all" for unknown values', () => {
    expect(toPhaseFilter('expired')).toBe('expired');
    expect(toPhaseFilter('refunded')).toBe('all');
    expect(toGradeFilter('F')).toBe('F');
    expect(toGradeFilter('')).toBe('all');
  });
});

describe('resolveSelection', () => {
  const { entries } = buildRoll([slip({ id: 'a' }), slip({ id: 'b' })]);
  const visible = entries.filter((entry) => entry.id === 'a');

  it('tells the four cases apart', () => {
    expect(resolveSelection(null, entries, visible)).toEqual({ kind: 'none' });
    expect(resolveSelection('', entries, visible)).toEqual({ kind: 'none' });
    expect(resolveSelection('a', entries, visible)).toEqual({ kind: 'shown', id: 'a' });
    expect(resolveSelection('b', entries, visible)).toEqual({ kind: 'filtered', id: 'b' });
    expect(resolveSelection('gone', entries, visible)).toEqual({ kind: 'missing', id: 'gone' });
  });
});

describe('formatSimulated', () => {
  it('always labels the amount and keeps two digits', () => {
    expect(formatSimulated(0, 'en')).toBe('0.00 (simulation)');
    expect(formatSimulated(5, 'en')).toBe('0.05 (simulation)');
    expect(formatSimulated(123_456, 'en')).toBe('1,234.56 (simulation)');
  });

  it('uses French separators', () => {
    expect(formatSimulated(123_456, 'fr').replace(/\s/gu, ' ')).toBe('1 234,56 (simulation)');
  });

  it('stays exact up to the largest safe integer', () => {
    expect(formatSimulated(Number.MAX_SAFE_INTEGER, 'en')).toBe('90,071,992,547,409.91 (simulation)');
  });
});

describe('formatMoment', () => {
  it('prints date and time, without seconds by default', () => {
    const text = formatMoment(OPENED, 'en', { timeZone: 'UTC' });
    expect(text).toContain('23 Dec 2026');
    expect(text).toContain('14:05');
    expect(text).not.toContain('14:05:09');
  });

  it('adds seconds and time zone when precise', () => {
    const text = formatMoment(OPENED, 'fr', { precise: true, timeZone: 'UTC' });
    expect(text).toContain('14:05:09');
    expect(text).toContain('UTC');
  });

  it('prints midnight as 00', () => {
    const midnight = Date.UTC(2026, 0, 2);
    expect(formatMoment(midnight, 'en', { timeZone: 'UTC' })).toContain('00:00');
  });
});
