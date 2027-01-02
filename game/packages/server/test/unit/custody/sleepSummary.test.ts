/** @verifies docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { summarizeWork, workGroupName } from '../../../src/custody/sleepSummary.js';
import type { PauseInput, QueueKind, WorkGroupKey } from '../../../src/custody/sleepSummary.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Written out by hand, not derived from the module: a changed mapping must fail here.
// The Record type also makes a newly added kind a compile error until it is listed.
const EXPECTED_GROUP: Record<QueueKind, WorkGroupKey> = {
  construction_complete: 'sites',
  demolition_complete: 'sites',
  retool_complete: 'factory',
  terraform_complete: 'world',
  work_step: 'sites',
  item_fabricated: 'factory',
  ship_built: 'factory',
  structure_mended: 'sites',
  orbital_step: 'defence',
  combat_ground: 'defence',
  pop_daily: 'people',
  pop_clock: 'people',
};

const EXPECTED_NAMES: [WorkGroupKey, string, string][] = [
  ['people', 'Population', 'Population'],
  ['sites', 'Chantiers', 'Building sites'],
  ['factory', 'Ateliers', 'Workshops'],
  ['defence', 'Défense', 'Defence'],
  ['world', 'Planète', 'Planet'],
  ['other', 'Autres travaux', 'Other work'],
];

function mixedRows(): PauseInput[] {
  return [
    { kind: 'a_future_kind', remainingMs: 9 * HOUR },
    { kind: 'terraform_complete', remainingMs: 8 * HOUR },
    { kind: 'combat_ground', remainingMs: 7 * HOUR },
    { kind: 'ship_built', remainingMs: 6 * HOUR },
    { kind: 'item_fabricated', remainingMs: 15 * MINUTE },
    { kind: 'work_step', remainingMs: 4 * HOUR },
    { kind: 'pop_daily', remainingMs: 3 * HOUR },
  ];
}

const MIXED_SUMMARY = {
  total: 7,
  nextMs: 15 * MINUTE,
  groups: [
    { key: 'people', count: 1, nextMs: 3 * HOUR },
    { key: 'sites', count: 1, nextMs: 4 * HOUR },
    { key: 'factory', count: 2, nextMs: 15 * MINUTE },
    { key: 'defence', count: 1, nextMs: 7 * HOUR },
    { key: 'world', count: 1, nextMs: 8 * HOUR },
    { key: 'other', count: 1, nextMs: 9 * HOUR },
  ],
};

afterEach(() => {
  vi.useRealTimers();
});

describe('summarizeWork', () => {
  it('reports an empty queue without inventing a delay', () => {
    expect(summarizeWork([])).toEqual({ total: 0, nextMs: null, groups: [] });
  });

  it.each(Object.entries(EXPECTED_GROUP))('files %s under %s', (kind, key) => {
    expect(summarizeWork([{ kind, remainingMs: MINUTE }])).toEqual({
      total: 1,
      nextMs: MINUTE,
      groups: [{ key, count: 1, nextMs: MINUTE }],
    });
  });

  it('counts each group and keeps its shortest delay', () => {
    expect(summarizeWork(mixedRows())).toEqual(MIXED_SUMMARY);
  });

  it('gives the same groups in the same order whatever the queue order', () => {
    const rows = mixedRows();
    for (let shift = 0; shift < rows.length; shift += 1) {
      const rotated = [...rows.slice(shift), ...rows.slice(0, shift)];
      expect(summarizeWork(rotated)).toEqual(MIXED_SUMMARY);
      expect(summarizeWork(rotated.reverse())).toEqual(MIXED_SUMMARY);
    }
  });

  it('keeps zero as a real delay, distinct from nothing suspended', () => {
    const rows = [
      { kind: 'ship_built', remainingMs: HOUR },
      { kind: 'ship_built', remainingMs: 0 },
      { kind: 'pop_clock', remainingMs: MINUTE },
    ];
    expect(summarizeWork(rows)).toEqual({
      total: 3,
      nextMs: 0,
      groups: [
        { key: 'people', count: 1, nextMs: MINUTE },
        { key: 'factory', count: 2, nextMs: 0 },
      ],
    });
  });

  it('normalises negative zero', () => {
    expect(Object.is(summarizeWork([{ kind: 'pop_clock', remainingMs: -0 }]).nextMs, 0)).toBe(true);
  });

  it('accepts the largest safe delay and fractional milliseconds', () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(summarizeWork([{ kind: 'work_step', remainingMs: max }]).nextMs).toBe(max);
    expect(summarizeWork([{ kind: 'work_step', remainingMs: 0.5 }]).nextMs).toBe(0.5);
  });

  const invalidDelays: [string, unknown][] = [
    ['a negative number', -1],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['-Infinity', Number.NEGATIVE_INFINITY],
    ['an unsafe number', Number.MAX_SAFE_INTEGER + 1],
    ['a numeric string', '60000'],
    ['a bigint', 60_000n],
    ['null', null],
    ['undefined', undefined],
  ];

  it.each(invalidDelays)('refuses the whole summary for %s', (_label, value) => {
    const bad = { kind: 'ship_built', remainingMs: value as number };
    const badUnknown = { kind: 'a_future_kind', remainingMs: value as number };
    expect(() => summarizeWork([bad, ...mixedRows()])).toThrow(RangeError);
    expect(() => summarizeWork([...mixedRows(), bad])).toThrow(RangeError);
    expect(() => summarizeWork([...mixedRows(), badUnknown])).toThrow(RangeError);
  });

  it('names neither the kind nor the value in its error', () => {
    let message = '';
    try {
      summarizeWork([{ kind: 'secret_kind', remainingMs: -987_654 }]);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).not.toBe('');
    expect(message).not.toContain('secret_kind');
    expect(message).not.toContain('987');
  });

  it('files unknown kinds, including Object.prototype names, under other', () => {
    const kinds = ['constructor', '__proto__', 'toString', '', 'SHIP_BUILT'];
    const summary = summarizeWork(kinds.map((kind) => ({ kind, remainingMs: MINUTE })));
    expect(summary.groups).toEqual([{ key: 'other', count: 5, nextMs: MINUTE }]);
  });

  it('lets no private field or raw kind through', () => {
    const rows = [
      {
        kind: 'ship_built',
        remainingMs: HOUR,
        id: 'event-private-1',
        ownerName: 'Private Governor',
        payload: { shipName: 'Private Ship' },
      },
      { kind: 'private_kind', remainingMs: 2 * HOUR, id: 'event-private-2' },
    ];
    const summary = summarizeWork(rows);
    expect(JSON.stringify(summary)).not.toMatch(/private|ship_built/i);
    expect(Object.keys(summary).sort()).toEqual(['groups', 'nextMs', 'total']);
    for (const group of summary.groups) {
      expect(Object.keys(group).sort()).toEqual(['count', 'key', 'nextMs']);
    }
  });

  it('leaves its input untouched and shares no state between calls', () => {
    const rows = Object.freeze(mixedRows().map((row) => Object.freeze(row)));
    const first = summarizeWork(rows);
    first.groups.length = 0;
    expect(summarizeWork(rows)).toEqual(MIXED_SUMMARY);
    expect(rows).toEqual(mixedRows());
  });

  it('does not count down while the wall clock advances', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2030-01-01T08:00:00Z'));
    const rows = mixedRows();
    const before = summarizeWork(rows);
    vi.setSystemTime(new Date('2030-01-03T08:00:00Z'));
    expect(summarizeWork(rows)).toEqual(before);
  });
});

describe('workGroupName', () => {
  it.each(EXPECTED_NAMES)('names %s in French and English', (key, fr, en) => {
    expect(workGroupName(key, 'fr')).toBe(fr);
    expect(workGroupName(key, 'en')).toBe(en);
  });
});
