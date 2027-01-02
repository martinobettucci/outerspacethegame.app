/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  DAY_MS,
  IntervalInputError,
  alliedStorageShare,
  assemblyIntervals,
  escrowShare,
  splitSegments,
  unionSegments,
} from '../../../src/observatory/intervalMeasures.js';
import type {
  AssemblyInput,
  ContributionEvent,
  EmpireInterval,
  EscrowInput,
  EscrowInterval,
  IntervalEvent,
  IntervalQuality,
  ProjectRecord,
  Segment,
  StorageInterval,
  Window,
} from '../../../src/observatory/intervalMeasures.js';

const D = DAY_MS;

type Random = (bound: number) => number;

function createRandom(seed: number): Random {
  let state = seed >>> 0;
  return (bound) => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return Math.floor((state / 4_294_967_296) * bound);
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function replay<T>(items: readonly T[]): T[] {
  return [...items].reverse().concat(items);
}

function codeOf(action: () => unknown): string | null {
  try {
    action();
  } catch (error) {
    if (error instanceof IntervalInputError) return error.code;
    throw error;
  }
  return null;
}

function interval(id: string, subject: string, start: number | null, end: number | null): IntervalEvent {
  return { id, subject, start, end };
}

function storage(
  id: string,
  subject: string,
  start: number | null,
  end: number | null,
  allied: boolean,
): StorageInterval {
  return { id, subject, start, end, allied };
}

function escrow(
  id: string,
  subject: string,
  start: number | null,
  end: number | null,
  returnedAt: number | null = null,
  plunderedAt: number | null = null,
): EscrowInterval {
  return { id, subject, start, end, returnedAt, plunderedAt };
}

function holding(
  id: string,
  subject: string,
  empire: string | null,
  start: number | null,
  end: number | null,
): EmpireInterval {
  return { id, subject, empire, start, end };
}

function payment(
  id: string,
  project: string,
  empire: string | null,
  at: number | null,
  paid = true,
): ContributionEvent {
  return { id, project, empire, at, paid };
}

function randomInterval(random: Random, id: string, subject: string): IntervalEvent {
  const start = random(70);
  const end = start + random(25);
  return {
    id,
    subject,
    start: random(8) === 0 ? null : start,
    end: random(6) === 0 ? null : end,
  };
}

function isKnownAt(event: IntervalEvent, tick: number): boolean {
  return event.start !== null && event.start <= tick && (event.end === null || tick < event.end);
}

function isPossibleAt(event: IntervalEvent, tick: number): boolean {
  return (event.start === null || event.start <= tick) && (event.end === null || tick < event.end);
}

function subjectsOf(events: readonly IntervalEvent[]): string[] {
  return [...new Set(events.map((event) => event.subject))];
}

/** Reference count of known and uncertain subject ticks. */
function countTicks(
  events: readonly IntervalEvent[],
  window: Window,
): { known: number; uncertain: number } {
  let known = 0;
  let uncertain = 0;
  for (const subject of subjectsOf(events)) {
    const own = events.filter((event) => event.subject === subject);
    for (let tick = window.start; tick < window.end; tick += 1) {
      if (own.some((event) => isKnownAt(event, tick))) {
        known += 1;
      } else if (own.some((event) => isPossibleAt(event, tick))) {
        uncertain += 1;
      }
    }
  }
  return { known, uncertain };
}

function expectPartition(quality: IntervalQuality): void {
  expect(
    quality.used +
      quality.withoutOverlap +
      quality.missingStart +
      quality.unidentified +
      quality.conflicting,
  ).toBe(quality.records);
  expect(quality.open).toBeLessThanOrEqual(quality.used);
}

describe('segment operations', () => {
  it('joins overlapping and touching segments and drops empty ones', () => {
    const input = deepFreeze([
      { start: 8, end: 9 },
      { start: 3, end: 5 },
      { start: 0, end: 3 },
      { start: 4, end: 4 },
      { start: 1, end: 2 },
    ]);
    expect(unionSegments(input)).toEqual([
      { start: 0, end: 5 },
      { start: 8, end: 9 },
    ]);
    expect(unionSegments([])).toEqual([]);
  });

  it('splits a source across several masks', () => {
    expect(
      splitSegments(
        [
          { start: 0, end: 10 },
          { start: 12, end: 20 },
        ],
        [
          { start: 2, end: 4 },
          { start: 8, end: 14 },
          { start: 20, end: 25 },
        ],
      ),
    ).toEqual({
      inside: [
        { start: 2, end: 4 },
        { start: 8, end: 10 },
        { start: 12, end: 14 },
      ],
      outside: [
        { start: 0, end: 2 },
        { start: 4, end: 8 },
        { start: 14, end: 20 },
      ],
    });
  });

  it('matches a tick reference for random splits', () => {
    const covers = (segments: readonly Segment[], tick: number): boolean =>
      segments.some((item) => item.start <= tick && tick < item.end);
    for (let seed = 1; seed <= 100; seed += 1) {
      const random = createRandom(seed);
      const build = (): Segment[] =>
        Array.from({ length: random(8) }, () => {
          const start = random(40);
          return { start, end: start + random(12) };
        });
      const source = build();
      const mask = build();
      const split = splitSegments(source, mask);
      for (let tick = 0; tick < 55; tick += 1) {
        const inSource = covers(source, tick);
        const inMask = covers(mask, tick);
        expect(covers(split.inside, tick)).toBe(inSource && inMask);
        expect(covers(split.outside, tick)).toBe(inSource && !inMask);
      }
    }
  });
});

describe('alliedStorageShare', () => {
  const window: Window = { start: 0, end: 10 * D };
  const fixture = deepFreeze([
    storage('a1', 'hull/1', -2 * D, 3 * D, true),
    storage('a2', 'hull/1', 2 * D, 5 * D, false),
    storage('a3', 'hull/1', 5 * D, 6 * D, true),
    storage('a4', 'lot/9', 8 * D, null, false),
    storage('a5', 'lot/7', null, 4 * D, true),
    storage('a6', 'lot/8', 10 * D, 12 * D, true),
    storage('a7', 'lot/8', null, 0, false),
  ]);

  it('measures unique subject-days with exact coverage', () => {
    const result = alliedStorageShare(fixture, window);
    expect(result.stored).toEqual({
      ms: 8 * D,
      days: 8,
      uncertainMs: 4 * D,
      coverage: 8 / 12,
    });
    expect(result.allied).toEqual({
      ms: 4 * D,
      days: 4,
      uncertainMs: 4 * D,
      coverage: 0.5,
    });
    expect(result.share).toBe(0.5);
    expect(result.quality).toEqual({
      records: 7,
      used: 4,
      open: 1,
      withoutOverlap: 2,
      missingStart: 1,
      unidentified: 0,
      conflicting: 0,
      conflictingIds: [],
    });
    expect(result.subjects.map((row) => [row.subject, row.share])).toEqual([
      ['hull/1', 4 / 6],
      ['lot/9', 0],
      ['lot/7', null],
    ]);
  });

  it('counts simultaneous allied and other storage once', () => {
    const result = alliedStorageShare(
      [
        storage('a', 'lot/1', 0, 4 * D, true),
        storage('b', 'lot/1', 0, 4 * D, false),
        storage('c', 'lot/1', D, 3 * D, true),
      ],
      window,
    );
    expect(result.stored.days).toBe(4);
    expect(result.allied.days).toBe(4);
    expect(result.share).toBe(1);
  });

  it('does not report uncertainty already covered by known storage', () => {
    const result = alliedStorageShare(
      [storage('a', 'lot/1', 0, 5 * D, false), storage('b', 'lot/1', null, 5 * D, false)],
      window,
    );
    expect(result.stored.uncertainMs).toBe(0);
    expect(result.stored.coverage).toBe(1);
    expect(result.quality.missingStart).toBe(1);
  });

  it('orders equal rows by subject code units', () => {
    const result = alliedStorageShare(
      [
        storage('1', 'lot/2', 0, D, true),
        storage('2', 'lot/10', 0, D, true),
        storage('3', 'hull/3', 0, D, true),
        storage('4', 'hull/1', 0, D, false),
      ],
      window,
    );
    expect(result.subjects.map((row) => row.subject)).toEqual(['hull/3', 'lot/10', 'lot/2', 'hull/1']);
  });

  it('returns null ratios for empty input and an empty window', () => {
    for (const result of [
      alliedStorageShare([], window),
      alliedStorageShare(fixture, { start: D, end: D }),
    ]) {
      expect(result.share).toBeNull();
      expect(result.stored.ms).toBe(0);
      expect(result.stored.coverage).toBeNull();
      expect(result.subjects).toEqual([]);
    }
  });

  it('isolates contradictory versions of one identifier', () => {
    const result = alliedStorageShare(
      [storage('x', 'lot/1', 0, 2 * D, true), storage('x', 'lot/1', 0, 3 * D, true)],
      window,
    );
    expect(result.stored.ms).toBe(0);
    expect(result.stored.uncertainMs).toBe(3 * D);
    expect(result.stored.coverage).toBe(0);
    expect(result.share).toBeNull();
    expect(result.quality.conflictingIds).toEqual(['x']);
    expectPartition(result.quality);
  });

  it('is stable under replay and reordering of frozen events', () => {
    expect(alliedStorageShare(replay(fixture), window)).toEqual(alliedStorageShare(fixture, window));
  });

  it('uses the requested day length', () => {
    const result = alliedStorageShare(
      [storage('a', 'lot/1', 0, 25, true)],
      { start: 0, end: 100 },
      { dayMs: 10 },
    );
    expect(result.stored.days).toBe(2.5);
    expect(result.dayMs).toBe(10);
  });

  it('matches a tick reference and stays additive across windows', () => {
    const range: Window = { start: 10, end: 60 };
    for (let seed = 1; seed <= 150; seed += 1) {
      const random = createRandom(seed);
      const events = Array.from({ length: random(18) }, (_, index) => ({
        ...randomInterval(random, `s${index}`, `lot/${random(4)}`),
        allied: random(2) === 0,
      }));
      const result = alliedStorageShare(deepFreeze(events), range);
      const stored = countTicks(events, range);
      const allied = countTicks(
        events.filter((event) => event.allied),
        range,
      );
      expect(result.stored.ms).toBe(stored.known);
      expect(result.stored.uncertainMs).toBe(stored.uncertain);
      expect(result.allied.ms).toBe(allied.known);
      expect(result.allied.uncertainMs).toBe(allied.uncertain);
      expect(result.allied.ms).toBeLessThanOrEqual(result.stored.ms);
      expectPartition(result.quality);

      const middle = 10 + random(51);
      const before = alliedStorageShare(events, { start: 10, end: middle });
      const after = alliedStorageShare(events, { start: middle, end: 60 });
      expect(before.stored.ms + after.stored.ms).toBe(result.stored.ms);
      expect(before.allied.ms + after.allied.ms).toBe(result.allied.ms);
      expect(alliedStorageShare(replay(events), range)).toEqual(result);
    }
  });

  it('handles many wide intervals', () => {
    const count = 20_000;
    const events = Array.from({ length: count }, (_, index) =>
      storage(`s${index}`, 'hull/1', index * 1_000_000, index * 1_000_000 + 1_500_000, index % 2 === 0),
    );
    const result = alliedStorageShare(events, { start: 0, end: 10 ** 12 });
    expect(result.stored.ms).toBe(count * 1_000_000 + 500_000);
    expect(result.allied.ms).toBe((count / 2) * 1_500_000);
  });
});

describe('escrowShare', () => {
  const window: Window = { start: 0, end: 10 * D };
  const fixture: EscrowInput = deepFreeze({
    eligible: [
      interval('e1', 'lot/1', 0, 8 * D),
      interval('e2', 'lot/1', 6 * D, 9 * D),
      interval('e3', 'lot/2', 5 * D, null),
    ],
    escrow: [
      escrow('s1', 'lot/1', D, 4 * D, 4 * D),
      escrow('s2', 'lot/1', 3 * D, 5 * D, 6 * D, 5 * D),
      escrow('s3', 'lot/2', 4 * D, 8 * D, 8 * D, 8 * D),
      escrow('s4', 'lot/2', 9 * D, null),
      escrow('s5', 'lot/1', 7 * D, 8 * D),
    ],
  });

  it('limits escrow-days to eligible time', () => {
    const result = escrowShare(fixture, window);
    expect(result.eligible.days).toBe(14);
    expect(result.escrow.days).toBe(9);
    expect(result.escrowOutsideEligibleMs).toBe(D);
    expect(result.share).toBe(9 / 14);
    expect(result.escrow.coverage).toBe(1);
    expect(result.subjects.map((row) => row.subject)).toEqual(['lot/1', 'lot/2']);
  });

  it('classifies the first outcome of each escrow', () => {
    expect(escrowShare(fixture, window).outcomes).toEqual({
      returnedBeforePlunder: 1,
      plunderedBeforeReturn: 1,
      simultaneous: 1,
      unresolved: 1,
      missingOutcome: 1,
      returnRate: 1 / 3,
    });
  });

  it('applies half-open bounds to outcomes', () => {
    const { outcomes } = escrowShare(
      {
        eligible: [],
        escrow: [
          escrow('before', 'lot/1', 0, 9, 9),
          escrow('first', 'lot/2', 0, 10, 10),
          escrow('last', 'lot/3', 0, 20, null, 19),
          escrow('after', 'lot/4', 0, 20, 20),
          escrow('later', 'lot/5', 25, null, 30),
        ],
      },
      { start: 10, end: 20 },
    );
    expect(outcomes).toEqual({
      returnedBeforePlunder: 1,
      plunderedBeforeReturn: 1,
      simultaneous: 0,
      unresolved: 1,
      missingOutcome: 0,
      returnRate: 0.5,
    });
  });

  it('counts a dated return when the escrow origin was missed', () => {
    const result = escrowShare(
      {
        eligible: [interval('e', 'lot/1', 0, 10 * D)],
        escrow: [escrow('s', 'lot/1', null, 4 * D, 4 * D)],
      },
      window,
    );
    expect(result.share).toBe(0);
    expect(result.escrow.uncertainMs).toBe(4 * D);
    expect(result.escrow.coverage).toBe(0);
    expect(result.escrowQuality.missingStart).toBe(1);
    expect(result.outcomes.returnedBeforePlunder).toBe(1);
  });

  it('returns a null share without eligible time', () => {
    const result = escrowShare({ eligible: [], escrow: [escrow('s', 'lot/1', 0, D)] }, window);
    expect(result.share).toBeNull();
    expect(result.escrow.ms).toBe(0);
    expect(result.escrowOutsideEligibleMs).toBe(D);
    expect(result.outcomes.returnRate).toBeNull();
  });

  it('excludes contradictory escrows from duration and outcomes', () => {
    const result = escrowShare(
      {
        eligible: [interval('e', 'lot/1', 0, 10 * D)],
        escrow: [escrow('s', 'lot/1', 0, 2 * D, 2 * D), escrow('s', 'lot/1', 0, 2 * D, null, 2 * D)],
      },
      window,
    );
    expect(result.escrow.ms).toBe(0);
    expect(result.escrow.uncertainMs).toBe(2 * D);
    expect(result.escrowQuality.conflicting).toBe(1);
    expect(result.outcomes.returnRate).toBeNull();
  });

  it('matches a tick reference for random schedules', () => {
    const range: Window = { start: 10, end: 60 };
    for (let seed = 1; seed <= 150; seed += 1) {
      const random = createRandom(seed);
      const build = (prefix: string): IntervalEvent[] =>
        Array.from({ length: random(12) }, (_, index) =>
          randomInterval(random, `${prefix}${index}`, `lot/${random(3)}`),
        );
      const input: EscrowInput = deepFreeze({
        eligible: build('e'),
        escrow: build('s').map((event) => ({
          ...event,
          returnedAt: random(2) === 0 ? event.end : null,
          plunderedAt: null,
        })),
      });

      let inside = 0;
      let outside = 0;
      let possible = 0;
      for (const subject of subjectsOf([...input.eligible, ...input.escrow])) {
        const eligible = input.eligible.filter((e) => e.subject === subject);
        const held = input.escrow.filter((e) => e.subject === subject);
        for (let tick = range.start; tick < range.end; tick += 1) {
          const heldNow = held.some((e) => isKnownAt(e, tick));
          const eligibleNow = eligible.some((e) => isKnownAt(e, tick));
          if (heldNow && eligibleNow) inside += 1;
          if (heldNow && !eligibleNow) outside += 1;
          if (held.some((e) => isPossibleAt(e, tick)) && eligible.some((e) => isPossibleAt(e, tick))) {
            possible += 1;
          }
        }
      }

      const result = escrowShare(input, range);
      const eligible = countTicks(input.eligible, range);
      expect(result.escrow.ms).toBe(inside);
      expect(result.escrow.uncertainMs).toBe(possible - inside);
      expect(result.escrowOutsideEligibleMs).toBe(outside);
      expect(result.eligible.ms).toBe(eligible.known);
      expect(result.eligible.uncertainMs).toBe(eligible.uncertain);
      expectPartition(result.eligibleQuality);
      expectPartition(result.escrowQuality);
      expect(
        escrowShare({ eligible: replay(input.eligible), escrow: replay(input.escrow) }, range),
      ).toEqual(result);
    }
  });
});

describe('assemblyIntervals', () => {
  const window: Window = { start: 10 * D, end: 20 * D };
  const fixture: AssemblyInput = deepFreeze({
    projects: [{ id: 'gate', launchedAt: 15 * D }],
    contributions: [
      payment('c1', 'gate', 'aster', D, false),
      payment('c2', 'gate', null, 5 * D),
      payment('c3', 'gate', 'aster', 7 * D),
      payment('c4', 'gate', 'boreal', 8 * D),
    ],
    refineries: [
      holding('r1', 'refinery/1', 'aster', 0, 10 * D),
      holding('r2', 'refinery/1', 'aster', 9 * D, 12 * D),
      holding('r3', 'refinery/2', 'aster', 11 * D, null),
      holding('r4', 'refinery/3', 'boreal', null, 7 * D),
    ],
    worlds: [
      holding('w1', 'world/1', 'aster', 0, null),
      holding('w2', 'world/2', 'aster', 0, null),
      holding('w3', 'world/3', 'aster', 15 * D, null),
      holding('w4', 'world/4', 'aster', 0, 15 * D),
      holding('w5', 'world/5', 'boreal', 0, null),
      holding('w6', 'world/6', 'boreal', 0, null),
      holding('w7', 'world/7', 'boreal', 0, null),
      holding('w8', 'world/8', 'boreal', 0, null),
      holding('w9', 'world/9', 'boreal', null, null),
    ],
  });

  it('measures from the first project payment to launch', () => {
    const result = assemblyIntervals(fixture, window);
    const [aster, boreal] = result.rows;
    expect(result.rows).toHaveLength(2);
    expect(result.horizon).toEqual({ start: 5 * D, end: 20 * D });
    expect(aster).toMatchObject({
      project: 'gate',
      empire: 'aster',
      start: 5 * D,
      launchedAt: 15 * D,
      assemblyDays: 10,
      meanActiveRefineries: 1.1,
      worldsAtLaunch: { known: 3, uncertain: 0 },
      cohort: 3,
    });
    expect(aster?.refinery.days).toBe(11);
    expect(aster?.active.days).toBe(10);
    expect(boreal?.refinery).toEqual({
      ms: 0,
      days: 0,
      uncertainMs: 2 * D,
      coverage: 0,
    });
    expect(boreal?.worldsAtLaunch).toEqual({ known: 4, uncertain: 1 });
    expect(boreal?.cohort).toBe('unknown');
    expect(result.unknownCohorts).toBe(1);
    expect(result.cohorts.map((item) => item.rows)).toEqual([1, 0, 0]);
    expect(result.refineryQuality).toMatchObject({
      records: 4,
      used: 3,
      open: 1,
      missingStart: 1,
    });
  });

  it('separates cohorts from three through five worlds', () => {
    const sizes = [2, 3, 4, 5, 6];
    const result = assemblyIntervals(
      {
        projects: [{ id: 'ark', launchedAt: 10 * D }],
        contributions: sizes.map((size) => payment(`c${size}`, 'ark', `empire-${size}`, 0)),
        refineries: sizes.map((size) =>
          holding(`r${size}`, `refinery/${size}`, `empire-${size}`, 0, size * D),
        ),
        worlds: sizes.flatMap((size) =>
          Array.from({ length: size }, (_, index) =>
            holding(`w${size}-${index}`, `world/${size}-${index}`, `empire-${size}`, 0, null),
          ),
        ),
      },
      { start: 0, end: 20 * D },
    );
    expect(result.cohorts.map((item) => [item.activeWorlds, item.rows, item.refinery.days])).toEqual([
      [[3], 1, 3],
      [[4], 1, 4],
      [[5], 1, 5],
    ]);
    expect(result.outsideCohorts).toBe(2);
    expect(result.unknownCohorts).toBe(0);
    expect(result.pooled).toMatchObject({
      activeWorlds: [3, 4, 5],
      rows: 3,
      empires: 3,
      projects: 1,
      assemblyDays: 30,
      meanActiveRefineries: 0.4,
      meanRefineryDays: 4,
      medianRefineryDays: 4,
    });
  });

  it('reports each project and contribution exclusion', () => {
    const projects: ProjectRecord[] = [
      { id: 'open', launchedAt: null },
      { id: 'early', launchedAt: 5 * D },
      { id: 'late', launchedAt: 20 * D },
      { id: 'unfunded', launchedAt: 12 * D },
      { id: 'hidden', launchedAt: 12 * D },
      { id: 'anonymous', launchedAt: 12 * D },
      { id: 'disputed', launchedAt: 12 * D },
      { id: 'disputed', launchedAt: 13 * D },
      { id: 'complete', launchedAt: 12 * D },
      { id: 'torn', launchedAt: 12 * D },
    ];
    const result = assemblyIntervals(
      {
        projects,
        contributions: [
          payment('k1', 'unfunded', 'aster', D, false),
          payment('k2', 'hidden', 'aster', null),
          payment('k3', 'anonymous', null, 11 * D),
          payment('k4', 'complete', 'aster', 11 * D),
          payment('k5', 'complete', 'boreal', 12 * D),
          payment('k6', 'ghost', 'aster', D),
          payment('k7', 'torn', 'aster', D),
          payment('k7', 'torn', 'aster', 2 * D),
        ],
        refineries: [],
        worlds: [],
      },
      window,
    );
    expect(result.rows.map((row) => [row.project, row.empire])).toEqual([['complete', 'aster']]);
    expect(result.projectQuality).toEqual({
      records: 9,
      measured: 1,
      notLaunched: 1,
      launchedOutsideWindow: 2,
      missingOrigin: 2,
      withoutPaidContribution: 1,
      withoutIdentifiedEmpire: 1,
      conflicting: 1,
      conflictingIds: ['disputed'],
    });
    expect(result.contributionQuality).toEqual({
      records: 7,
      attributed: 1,
      unpaid: 1,
      missingTime: 1,
      notBeforeLaunch: 1,
      unidentified: 1,
      orphaned: 1,
      conflicting: 1,
      conflictingIds: ['k7'],
    });
    expect(result.outsideCohorts).toBe(1);
  });

  it('keeps a cohort when uncertainty cannot change its classification', () => {
    const build = (known: number, uncertain: number): AssemblyInput => ({
      projects: [{ id: 'p', launchedAt: 12 * D }],
      contributions: [payment('c', 'p', 'aster', 11 * D)],
      refineries: [],
      worlds: Array.from({ length: known + uncertain }, (_, index) =>
        holding(`w${index}`, `world/${index}`, 'aster', index < known ? 0 : null, null),
      ),
    });
    const cohort = (known: number, uncertain: number) =>
      assemblyIntervals(build(known, uncertain), window).rows[0]?.cohort;
    expect(cohort(1, 1)).toBe('outside');
    expect(cohort(2, 1)).toBe('unknown');
    expect(cohort(5, 0)).toBe(5);
    expect(cohort(5, 1)).toBe('unknown');
    expect(cohort(6, 1)).toBe('outside');
  });

  it('counts intervals without an identified empire', () => {
    const result = assemblyIntervals(
      {
        ...fixture,
        refineries: [holding('r', 'refinery/9', null, 0, null)],
        worlds: [holding('w', 'world/9', null, null, null)],
      },
      window,
    );
    expect(result.refineryQuality.unidentified).toBe(1);
    expect(result.worldQuality.unidentified).toBe(1);
    expect(result.pooled.meanActiveRefineries).toBeNull();
    expect(result.pooled.medianRefineryDays).toBeNull();
    expectPartition(result.refineryQuality);
    expectPartition(result.worldQuality);
  });

  it('orders equal launches by project and empire', () => {
    const result = assemblyIntervals(
      {
        projects: [
          { id: 'b', launchedAt: 12 * D },
          { id: 'a', launchedAt: 12 * D },
          { id: 'z', launchedAt: 11 * D },
        ],
        contributions: [
          payment('1', 'b', 'x', D),
          payment('2', 'a', 'y', D),
          payment('3', 'a', 'x', D),
          payment('4', 'z', 'x', D),
        ],
        refineries: [],
        worlds: [],
      },
      window,
    );
    expect(result.rows.map((row) => row.project + row.empire)).toEqual(['zx', 'ax', 'ay', 'bx']);
  });

  it('matches a tick reference and stays stable under replay', () => {
    const range: Window = { start: 20, end: 60 };
    const empires = ['aster', 'boreal'];
    for (let seed = 1; seed <= 100; seed += 1) {
      const random = createRandom(seed);
      const pickEmpire = (): string => empires[random(2)] ?? 'aster';
      const projects = Array.from({ length: 3 }, (_, index) => ({
        id: `p${index}`,
        launchedAt: 20 + random(40),
      }));
      const contributions = projects.flatMap((project) =>
        Array.from({ length: random(4) }, (_, index) =>
          payment(`${project.id}-${index}`, project.id, pickEmpire(), random(50)),
        ),
      );
      const build = (prefix: string, count: number): EmpireInterval[] =>
        Array.from({ length: count }, (_, index) => ({
          ...randomInterval(random, `${prefix}${index}`, `${prefix}/${random(5)}`),
          empire: pickEmpire(),
        }));
      const input: AssemblyInput = deepFreeze({
        projects,
        contributions,
        refineries: build('refinery', 12),
        worlds: build('world', 14),
      });
      const result = assemblyIntervals(input, range);
      let expectedRows = 0;

      for (const project of projects) {
        const valid = contributions.filter(
          (event) => event.project === project.id && event.at !== null && event.at < project.launchedAt,
        );
        const start = Math.min(...valid.map((event) => event.at ?? Infinity));
        for (const empire of new Set(valid.map((event) => event.empire))) {
          expectedRows += 1;
          const row = result.rows.find((item) => item.project === project.id && item.empire === empire);
          const segment: Window = { start, end: project.launchedAt };
          const refineries = input.refineries.filter((event) => event.empire === empire);
          const expected = countTicks(refineries, segment);
          const active = countTicks(
            refineries.map((event) => ({ ...event, subject: 'any' })),
            segment,
          );
          const worlds = countTicks(
            input.worlds.filter((event) => event.empire === empire),
            { start: project.launchedAt, end: project.launchedAt + 1 },
          );
          expect(row?.start).toBe(start);
          expect(row?.refinery.ms).toBe(expected.known);
          expect(row?.refinery.uncertainMs).toBe(expected.uncertain);
          expect(row?.active.ms).toBe(active.known);
          expect(row?.active.uncertainMs).toBe(active.uncertain);
          expect(row?.worldsAtLaunch).toEqual(worlds);
        }
      }

      expect(result.rows).toHaveLength(expectedRows);
      expectPartition(result.refineryQuality);
      expectPartition(result.worldQuality);
      expect(
        assemblyIntervals(
          {
            projects: replay(input.projects),
            contributions: replay(input.contributions),
            refineries: replay(input.refineries),
            worlds: replay(input.worlds),
          },
          range,
        ),
      ).toEqual(result);
    }
  });
});

describe('input validation', () => {
  const window: Window = { start: 0, end: 10 };
  const measureOne = (event: StorageInterval) => () => alliedStorageShare([event], window);

  it('rejects invalid windows and day lengths', () => {
    for (const invalid of [
      { start: 2, end: 1 },
      { start: 0.5, end: 1 },
      { start: 0, end: Infinity },
    ]) {
      expect(codeOf(() => alliedStorageShare([], invalid))).toBe('INVALID_WINDOW');
    }
    for (const dayMs of [0, -1, 1.5, Number.NaN]) {
      expect(codeOf(() => alliedStorageShare([], window, { dayMs }))).toBe('INVALID_DAY_LENGTH');
    }
  });

  it('rejects malformed intervals', () => {
    expect(codeOf(measureOne(storage('', 'lot/1', 0, 1, true)))).toBe('INVALID_IDENTIFIER');
    expect(codeOf(measureOne(storage('a', '', 0, 1, true)))).toBe('INVALID_IDENTIFIER');
    expect(codeOf(measureOne(storage('a', 'lot/1', 0.5, 1, true)))).toBe('INVALID_TIME');
    expect(codeOf(measureOne(storage('a', 'lot/1', 2, 1, true)))).toBe('REVERSED_INTERVAL');
  });

  it('rejects an outcome before the escrow start', () => {
    expect(
      codeOf(() => escrowShare({ eligible: [], escrow: [escrow('s', 'lot/1', 5, 8, 4)] }, window)),
    ).toBe('OUTCOME_BEFORE_START');
  });

  it('rejects malformed assembly records', () => {
    const empty: AssemblyInput = {
      projects: [],
      contributions: [],
      refineries: [],
      worlds: [],
    };
    expect(
      codeOf(() => assemblyIntervals({ ...empty, projects: [{ id: 'p', launchedAt: 1.5 }] }, window)),
    ).toBe('INVALID_TIME');
    expect(
      codeOf(() => assemblyIntervals({ ...empty, contributions: [payment('c', 'p', '', 1)] }, window)),
    ).toBe('INVALID_IDENTIFIER');
  });

  it('rejects totals outside the safe integer range', () => {
    expect(
      codeOf(() =>
        alliedStorageShare([storage('a', 'lot/1', 0, null, true), storage('b', 'lot/2', 0, null, true)], {
          start: 0,
          end: Number.MAX_SAFE_INTEGER,
        }),
      ),
    ).toBe('DURATION_OVERFLOW');
  });
});
