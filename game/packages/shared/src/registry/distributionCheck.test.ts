/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { describe, expect, it } from 'vitest';
import { clampGrade, gradeStudy, isResourceCode } from './distributionCheck.js';
import type { Award, Cohort, Floor, Grade, InvalidReason, StudyReport } from './distributionCheck.js';

const GRADES: readonly Grade[] = ['A', 'B', 'C', 'D', 'E', 'F'];

function award(overrides: Partial<Award> = {}): Award {
  const base = overrides.base ?? 'B';
  const floor = overrides.floor ?? null;
  return {
    id: 'award-1',
    owner: 'owner-1',
    pack: 'pack-1',
    index: 0,
    count: 1,
    base,
    granted: clampGrade(base, floor),
    floor,
    distance: 10,
    deposit: { iron: 4 },
    ...overrides,
  };
}

function packOf(pack: string, bases: readonly Grade[], overrides: Partial<Award> = {}): Award[] {
  return bases.map((base, index) =>
    award({ id: `${pack}/${index}`, pack, index, count: 5, base, ...overrides }),
  );
}

const untyped = (...rows: unknown[]): Award[] => rows as Award[];
const reasonCount = (report: StudyReport, reason: InvalidReason): number | undefined =>
  report.packs.invalidReasons.find((entry) => entry.reason === reason)?.packs;
const counts = (shares: Cohort['base']): number[] => shares.map((share) => share.awards);

function cohort(report: StudyReport, label: string): Cohort {
  const match = report.floors.find((entry) => entry.label === label);
  if (match === undefined) throw new Error('Missing cohort.');
  return match;
}

describe('clampGrade', () => {
  it.each<[Floor, string]>([
    [null, 'ABCDEF'],
    ['E', 'ABCDEE'],
    ['D', 'ABCDDD'],
    ['C', 'ABCCCC'],
  ])('with floor %s maps ABCDEF to %s', (floor, expected) => {
    expect(GRADES.map((grade) => clampGrade(grade, floor)).join('')).toBe(expected);
  });
});

describe('isResourceCode', () => {
  it.each(['a', 'iron', 'rare_earth_2', 'a'.repeat(40)])('accepts %s', (code) => {
    expect(isResourceCode(code)).toBe(true);
  });

  it.each([
    '',
    'Iron',
    '2iron',
    '_iron',
    'iron-ore',
    'fér',
    'iron\n',
    'a'.repeat(41),
    '__proto__',
    'constructor',
    'prototype',
    7,
  ])('rejects %j', (code) => {
    expect(isResourceCode(code)).toBe(false);
  });
});

describe('gradeStudy', () => {
  it('returns an explicit empty report', () => {
    const report = gradeStudy([]);
    expect(report.clamp.verdict).toBe('no-data');
    expect(report.packs).toMatchObject({ seen: 0, complete: 0, incomplete: 0, invalid: 0 });
    expect(report.floors.map((entry) => entry.label)).toEqual([
      'No floor',
      'Floor E',
      'Floor D',
      'Floor C',
    ]);
    expect(report.total).toMatchObject({ awards: 0, uplift: null, distance: null, tonnes: [] });
    expect(report.total.granted.every((share) => share.awards === 0 && share.percent === null)).toBe(true);
  });

  it('rejects a non-array input', () => {
    expect(() => gradeStudy(null as unknown as Award[])).toThrow(TypeError);
  });

  it('pairs each draw with its grant and reports a Wilson interval', () => {
    const report = gradeStudy(packOf('p', ['A', 'B', 'C', 'D', 'F'], { floor: 'D' }));
    const floorD = cohort(report, 'Floor D');
    expect(counts(floorD.base)).toEqual([1, 1, 1, 1, 0, 1]);
    expect(counts(floorD.granted)).toEqual([1, 1, 1, 2, 0, 0]);
    expect(floorD.transitions).toEqual([{ from: 'F', to: 'D', awards: 1 }]);
    expect(floorD.uplift).toMatchObject({
      awards: 5,
      uplifted: 1,
      method: 'wilson',
      use: 'descriptive-only',
    });
    expect(floorD.uplift?.percent).toBeCloseTo(20, 10);
    expect(floorD.uplift?.low95).toBeCloseTo(3.62, 1);
    expect(floorD.uplift?.high95).toBeCloseTo(62.45, 1);
  });

  it('pins the interval to its bounds when none or all are uplifted', () => {
    const none = gradeStudy(packOf('p', ['A', 'A', 'B', 'B', 'C'], { floor: 'C' })).total.uplift;
    const all = gradeStudy(packOf('p', ['F', 'F', 'F', 'F', 'F'], { floor: 'C' })).total.uplift;
    expect(none).toMatchObject({ percent: 0, low95: 0 });
    expect(none?.high95).toBeCloseTo(43.45, 1);
    expect(all).toMatchObject({ percent: 100, high95: 100 });
    expect(all?.low95).toBeCloseTo(56.55, 1);
  });

  it('computes distance quantiles with interpolation and ties', () => {
    const rows = packOf('p', ['A', 'B', 'C', 'D', 'E']);
    const varied = gradeStudy(rows.map((row, i) => ({ ...row, distance: [50, 10, 40, 20, 30][i] ?? 0 })));
    expect(varied.total.distance?.p10).toBeCloseTo(14, 10);
    expect(varied.total.distance?.median).toBeCloseTo(30, 10);
    expect(varied.total.distance?.p90).toBeCloseTo(46, 10);
    expect(gradeStudy(rows).total.distance).toEqual({ p10: 10, median: 10, p90: 10 });
  });

  it('counts absent resources as zero and keeps currencies out of tonnes', () => {
    const deposits: readonly Award['deposit'][] = [
      { iron: 10, credits: 999 },
      { iron: 20 },
      {},
      { ice: 0 },
      { iron: 0 },
    ];
    const rows = packOf('p', ['A', 'B', 'C', 'D', 'E']).map(
      (row, i): Award => ({ ...row, deposit: deposits[i] ?? {} }),
    );
    const report = gradeStudy(rows);
    expect(report.total.tonnes.map((entry) => entry.resource)).toEqual(['ice', 'iron']);
    expect(report.total.tonnes[0]).toEqual({
      resource: 'ice',
      present: 0,
      p10: 0,
      median: 0,
      p90: 0,
      max: 0,
    });
    expect(report.total.tonnes[1]).toMatchObject({ present: 2, p10: 0, median: 0, max: 20 });
    expect(report.total.tonnes[1]?.p90).toBeCloseTo(16, 10);
    expect(report.rows.currencyEntriesExcluded).toBe(1);
  });

  it('collapses identical rows whatever the deposit key order', () => {
    const report = gradeStudy([
      award({ deposit: { iron: 1, ice: 2 } }),
      award({ deposit: { ice: 2, iron: 1 } }),
    ]);
    expect(report.rows.duplicatesCollapsed).toBe(1);
    expect(report.packs).toMatchObject({ complete: 1, invalid: 0 });
    expect(report.total.awards).toBe(1);
  });

  it('separates incomplete packs from complete ones', () => {
    const report = gradeStudy([
      ...packOf('p', ['A', 'B', 'C', 'D', 'E']),
      ...packOf('q', ['F', 'F', 'F']),
    ]);
    expect(report.packs).toMatchObject({
      seen: 2,
      complete: 1,
      incomplete: 1,
      missingSlots: 2,
      invalid: 0,
    });
    expect(counts(report.total.granted)).toEqual([1, 1, 1, 1, 1, 0]);
    expect(counts(report.total.observed.granted)).toEqual([1, 1, 1, 1, 1, 3]);
  });

  it.each<[InvalidReason, Award[]]>([
    ['contradictory', [award(), award({ distance: 11 })]],
    ['contradictory', [...packOf('p', ['A', 'B']), award({ id: 'other', pack: 'p', count: 5 })]],
    ['owner-changed', [award(), award({ owner: 'owner-2' })]],
    ['option-changed', [award({ count: 5 }), award({ id: 'award-2', index: 1, count: 5, floor: 'C' })]],
    ['excess', [award({ index: 1 })]],
    ['excess', [...packOf('p', ['A', 'B', 'C', 'D', 'E']), award({ id: 'sixth', pack: 'p', count: 5 })]],
    ['clamp-mismatch', [award({ base: 'F', granted: 'D', floor: 'C' })]],
    ['malformed', [award(), award({ distance: Number.NaN })]],
  ])('refuses a pack for reason %s', (reason, rows) => {
    const report = gradeStudy(rows);
    expect(reasonCount(report, reason)).toBe(1);
    expect(report.packs).toMatchObject({ seen: 1, complete: 0, incomplete: 0, invalid: 1 });
    expect(report.total.awards).toBe(0);
  });

  it('refuses both packs that claim the same award', () => {
    const report = gradeStudy([
      award(),
      award({ pack: 'pack-2' }),
      award({ id: 'clean', pack: 'pack-3' }),
    ]);
    expect(report.packs).toMatchObject({ complete: 1, invalid: 2 });
    expect(reasonCount(report, 'contradictory')).toBe(2);
  });

  it('exposes top-rank changes even when they cancel out for one owner', () => {
    const [first, second, ...rest] = packOf('p', ['A', 'B', 'C', 'C', 'C'], { floor: 'C' });
    if (first === undefined || second === undefined) throw new Error('Missing rows.');
    const report = gradeStudy([{ ...first, granted: 'B' }, { ...second, granted: 'A' }, ...rest]);
    expect(report.clamp).toEqual({
      verdict: 'broken',
      checked: 5,
      mismatches: 2,
      topRankChanges: 2,
      ownersWithTopRankChange: 1,
    });
  });

  it('counts malformed rows without letting them through', () => {
    const { deposit: _deposit, ...withoutDeposit } = award();
    const accessor: unknown = Object.defineProperty({ ...award() }, 'base', { get: () => 'A' });
    const report = gradeStudy(
      untyped(
        null,
        undefined,
        3,
        'row',
        [],
        { ...award(), pack: '' },
        withoutDeposit,
        accessor,
        { ...award(), index: 0.5 },
        { ...award(), index: -1 },
        { ...award(), count: 2 },
        { ...award(), base: 'S' },
        { ...award(), floor: 'B' },
        { ...award(), distance: Infinity },
        { ...award(), deposit: { iron: -1 } },
        { ...award(), deposit: { Iron: 1 } },
      ),
    );
    expect(report.rows).toMatchObject({ received: 16, malformed: 16, unattributable: 6 });
    expect(report.packs).toMatchObject({ seen: 1, invalid: 1 });
    expect(report.clamp.verdict).toBe('no-data');
  });

  it('rejects prototype pollution attempts', () => {
    const report = gradeStudy(
      untyped(
        { ...award(), deposit: JSON.parse('{"__proto__":{"polluted":1}}') as unknown },
        { ...award(), deposit: JSON.parse('{"constructor":1}') as unknown },
        { ...award(), deposit: Object.create({ iron: 1 }) as unknown },
        Object.create(award()),
      ),
    );
    expect(report.rows).toMatchObject({ malformed: 4, unattributable: 1 });
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false);
  });

  it('compares Unicode identifiers exactly and never prints any identifier', () => {
    const names = ['caf\u00e9', 'cafe\u0301', '星🚀', '__proto__'];
    const report = gradeStudy(
      names.map((name) => award({ id: `id-${name}`, owner: `own-${name}`, pack: name })),
    );
    expect(report.packs).toMatchObject({ seen: 4, complete: 4, invalid: 0 });
    const output = JSON.stringify(report);
    for (const name of [...names, 'id-', 'own-']) expect(output).not.toContain(name);
  });
});

describe('seeded cohort', () => {
  const weights: readonly number[] = [0.02, 0.08, 0.15, 0.2, 0.25, 0.3];
  const packsPerFloor = 4000;

  function generator(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let mixed = Math.imul(state ^ (state >>> 15), state | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    };
  }

  function draw(random: () => number): Grade {
    let remaining = random();
    for (const [rank, weight] of weights.entries()) {
      remaining -= weight;
      if (remaining < 0) return GRADES[rank] ?? 'F';
    }
    return 'F';
  }

  const random = generator(20_261_223);
  const draws = Array.from({ length: packsPerFloor }, () => Array.from({ length: 5 }, () => draw(random)));
  const floors: readonly Floor[] = [null, 'E', 'D', 'C'];
  // Every floor replays the very same draws, which makes the cohorts exactly comparable.
  const rows = floors.flatMap((floor) =>
    draws.flatMap((bases, pack) =>
      packOf(`${floor ?? 'none'}-${pack}`, bases, { floor, owner: `owner-${pack % 500}` }),
    ),
  );
  const report = gradeStudy(rows);
  const reference = counts(cohort(report, 'No floor').base);

  it('draws ranks close to their configured weights', () => {
    weights.forEach((weight, rank) => {
      const share = (reference[rank] ?? 0) / (packsPerFloor * 5);
      expect(Math.abs(share - weight)).toBeLessThan(0.02);
    });
  });

  it('only moves mass from below the floor onto the floor', () => {
    expect(report.clamp).toMatchObject({
      verdict: 'holds',
      topRankChanges: 0,
      ownersWithTopRankChange: 0,
    });
    for (const floor of floors) {
      const entry = cohort(report, floor === null ? 'No floor' : `Floor ${floor}`);
      const limit = floor === null ? 5 : GRADES.indexOf(floor);
      const below = reference.slice(limit + 1).reduce((sum, value) => sum + value, 0);
      const expected = reference.map((value, rank) =>
        rank < limit ? value : rank === limit ? value + below : 0,
      );
      expect(entry).toMatchObject({ packs: packsPerFloor, awards: packsPerFloor * 5 });
      expect(counts(entry.base)).toEqual(reference);
      expect(counts(entry.granted)).toEqual(expected);
      expect(entry.uplift?.uplifted).toBe(below);
    }
  });

  it('does not depend on row order', () => {
    expect(gradeStudy([...rows].reverse())).toEqual(report);
  });
});
