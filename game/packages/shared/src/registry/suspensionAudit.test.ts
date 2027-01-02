/** @verifies docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
import { describe, expect, it } from 'vitest';
import {
  auditSuspension,
  type DelayedTask,
  type SuspensionAudit,
  type SuspensionIssueCode,
  type SuspensionList,
} from './suspensionAudit.js';

interface Scenario {
  readonly frozenAtMs: number;
  readonly active: readonly DelayedTask[];
  readonly archived: readonly DelayedTask[];
  readonly wakeMs: number;
  readonly restored: readonly DelayedTask[];
  readonly liveKinds: ReadonlySet<string>;
}

type Located = readonly [SuspensionIssueCode, SuspensionList | null, number | null];

const LIVE_KINDS: ReadonlySet<string> = new Set(['beacon']);
const PAUSED_KINDS = ['shipment', 'mining', 'construction'] as const;
const EPOCH_MS = 946_684_800_000;

function audit(scenario: Scenario): SuspensionAudit {
  return auditSuspension(
    scenario.frozenAtMs,
    scenario.active,
    scenario.archived,
    scenario.wakeMs,
    scenario.restored,
    scenario.liveKinds,
  );
}

function locate(result: SuspensionAudit): Located[] {
  return result.issues.map(({ code, list, row }) => [code, list, row]);
}

/** mulberry32: small seeded generator, so that every failure can be replayed. */
function createRandom(seed: number): (bound: number) => number {
  let state = seed >>> 0;
  return (bound) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return Math.floor((((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296) * bound);
  };
}

function shuffle<T>(rows: readonly T[], random: (bound: number) => number): T[] {
  return rows
    .map((value, position) => ({ value, position, rank: random(1_000_000) }))
    .sort((a, b) => a.rank - b.rank || a.position - b.position)
    .map(({ value }) => value);
}

function byDueThenId(a: DelayedTask, b: DelayedTask): number {
  if (a.dueMs !== b.dueMs) return a.dueMs - b.dueMs;
  const left = BigInt(a.id);
  const right = BigInt(b.id);
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Creates `count` pausable tasks plus one live beacon for every ten of them. Due
 * instants use 50 steps, which produces many ties. The second half of the ids lies
 * beyond 2^53, where a conversion to number would confuse neighbours.
 */
function createTasks(
  random: (bound: number) => number,
  count: number,
  atMs: number,
  scaleMs: number,
): DelayedTask[] {
  const total = count + Math.floor(count / 10);
  const half = Math.floor(total / 2);
  let id = 0n;
  return Array.from({ length: total }, (_, index) => {
    if (index === half) id = 9_007_199_254_740_992n;
    id += BigInt(1 + random(3));
    return {
      id: id.toString(),
      kind: index % 11 === 10 ? 'beacon' : (PAUSED_KINDS[random(3)] ?? 'shipment'),
      entity: `entity:${random(200)}`,
      createdMs: atMs - random(1_000_000),
      dueMs: atMs + 1 + random(50) * scaleMs,
    };
  });
}

/** Reference suspension, written independently of the audit. */
function suspend(active: readonly DelayedTask[], frozenAtMs: number, wakeMs: number): Scenario {
  const archived = active.filter((task) => !LIVE_KINDS.has(task.kind)).map((task) => ({ ...task }));
  const running = active.filter((task) => LIVE_KINDS.has(task.kind) && task.dueMs > wakeMs);
  const restored = [
    ...archived.map((task) => ({ ...task, dueMs: task.dueMs + (wakeMs - frozenAtMs) })),
    ...running,
  ].sort(byDueThenId);
  return { frozenAtMs, active, archived, wakeMs, restored, liveKinds: LIVE_KINDS };
}

interface Stop {
  readonly playMs: number;
  readonly stopMs: number;
}

/** Plays a queue through successive stops and audits each of them. */
function playThrough(tasks: readonly DelayedTask[], startMs: number, stops: readonly Stop[]) {
  const completed: string[] = [];
  const audits: SuspensionAudit[] = [];
  let queue = [...tasks].sort(byDueThenId);
  let nowMs = startMs;

  for (const { playMs, stopMs } of stops) {
    const frozenAtMs = nowMs + playMs;
    for (const task of queue) {
      if (task.dueMs <= frozenAtMs && !LIVE_KINDS.has(task.kind)) completed.push(task.id);
    }
    const active = queue.filter((task) => task.dueMs > frozenAtMs);
    nowMs = frozenAtMs + stopMs;
    const scenario = suspend(active, frozenAtMs, nowMs);
    audits.push(audit(scenario));
    queue = [...scenario.restored];
  }

  return { completed, audits, outstanding: queue, endMs: nowMs };
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function patch(
  rows: readonly DelayedTask[],
  row: number,
  changes: Partial<Record<keyof DelayedTask, unknown>>,
): DelayedTask[] {
  // The cast lets malformed values through on purpose, as an untyped driver would.
  return rows.map((task, index) => (index === row ? ({ ...task, ...changes } as DelayedTask) : task));
}

const ALPHA: DelayedTask = {
  id: '9',
  kind: 'shipment',
  entity: 'ship:alpha',
  createdMs: 1_000,
  dueMs: 12_000,
};
const BETA: DelayedTask = { ...ALPHA, id: '10', entity: 'ship:beta', createdMs: 2_000 };
const GAMMA: DelayedTask = {
  id: '11',
  kind: 'construction',
  entity: 'world:gamma',
  createdMs: 3_000,
  dueMs: 18_000,
};
const BEACON: DelayedTask = {
  id: '12',
  kind: 'beacon',
  entity: 'sector:delta',
  createdMs: 4_000,
  dueMs: 11_000,
};
const STRANGER: DelayedTask = { ...GAMMA, id: '99', dueMs: 40_000 };

const WOKEN_ALPHA: DelayedTask = { ...ALPHA, dueMs: 27_000 };
const WOKEN_BETA: DelayedTask = { ...BETA, dueMs: 27_000 };
const WOKEN_GAMMA: DelayedTask = { ...GAMMA, dueMs: 33_000 };

/** Rows 0 and 1 are tied; "10" sorts before "9" as text but after it as a number. */
const BASE: Scenario = {
  frozenAtMs: 10_000,
  active: [ALPHA, BETA, GAMMA, BEACON],
  archived: [ALPHA, BETA, GAMMA],
  wakeMs: 25_000,
  restored: [WOKEN_ALPHA, WOKEN_BETA, WOKEN_GAMMA],
  liveKinds: LIVE_KINDS,
};

describe('auditSuspension on a faithful suspension', () => {
  it('reports the counts, the deferral and the remaining work', () => {
    expect(audit(BASE)).toEqual({
      ok: true,
      issues: [],
      expected: 3,
      archived: 3,
      restored: 3,
      live: 1,
      deferredMs: 15_000,
      remaining: {
        totalMs: 12_000n,
        soonestMs: 2_000,
        latestMs: 8_000,
        byKind: [
          { kind: 'construction', count: 1, totalMs: 8_000n },
          { kind: 'shipment', count: 2, totalMs: 4_000n },
        ],
      },
    });
  });

  it.each([1, 10, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11])(
    'conserves 1000 tasks at a time scale of %d ms',
    (scaleMs) => {
      const random = createRandom(scaleMs);
      const tasks = createTasks(random, 1_000, EPOCH_MS, scaleMs);
      const wakeMs = EPOCH_MS + 1 + random(100) * scaleMs;
      const scenario = suspend(shuffle(tasks, random), EPOCH_MS, wakeMs);
      const result = audit({ ...scenario, archived: shuffle(scenario.archived, random) });

      expect(result.issues).toEqual([]);
      expect(result).toMatchObject({
        ok: true,
        expected: 1_000,
        archived: 1_000,
        restored: 1_000,
        live: 100,
        deferredMs: wakeMs - EPOCH_MS,
      });
      const leftMs = scenario.restored
        .filter((task) => !LIVE_KINDS.has(task.kind))
        .reduce((total, task) => total + BigInt(task.dueMs - wakeMs), 0n);
      expect(result.remaining.totalMs).toBe(leftMs);
      expect(sum(result.remaining.byKind.map(({ count }) => count))).toBe(1_000);
    },
  );

  it.each([0, 1, 2, 3, 5, 10, 25, 50, 100, 250, 500, 1_000])('conserves a queue of %d tasks', (count) => {
    const tasks = createTasks(createRandom(count + 1), count, EPOCH_MS, 1_000);
    const result = audit(suspend(tasks, EPOCH_MS, EPOCH_MS + 86_400_000));
    expect(result.issues).toEqual([]);
    expect(result).toMatchObject({ ok: true, expected: count, restored: count });
  });

  it('accepts a stop of zero length', () => {
    expect(audit(suspend(BASE.active, 10_000, 10_000))).toMatchObject({ ok: true, deferredMs: 0 });
  });

  it('ignores live rows after the wake, including ones created during the stop', () => {
    const restored = [
      ...BASE.restored,
      { ...BEACON, dueMs: 26_000 },
      { ...BEACON, id: '13', createdMs: 20_000, dueMs: 24_000 },
    ];
    expect(audit({ ...BASE, restored })).toMatchObject({ ok: true, restored: 3 });
  });

  it('imposes no order between different due instants', () => {
    const restored = [WOKEN_ALPHA, WOKEN_GAMMA, WOKEN_BETA];
    expect(audit({ ...BASE, restored }).issues).toEqual([]);
  });
});

describe('one long stop compared with several stops', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])(
    'gives the same outcome for 1000 tasks with seed %d',
    (seed) => {
      const random = createRandom(seed);
      const tasks = createTasks(random, 1_000, EPOCH_MS, 1_000);
      const stops = Array.from({ length: 2 + random(6) }, () => ({
        playMs: 1 + random(5_000),
        stopMs: 1 + random(30_000),
      }));
      const totalStopMs = sum(stops.map(({ stopMs }) => stopMs));
      const totalPlayMs = sum(stops.map(({ playMs }) => playMs));
      const firstPlayMs = stops[0]?.playMs ?? 0;

      const several = playThrough(tasks, EPOCH_MS, stops);
      const single = playThrough(tasks, EPOCH_MS, [
        { playMs: firstPlayMs, stopMs: totalStopMs },
        { playMs: totalPlayMs - firstPlayMs, stopMs: 0 },
      ]);

      for (const result of [...several.audits, ...single.audits]) {
        expect(result.issues).toEqual([]);
      }
      expect(several.completed.length).toBeGreaterThan(0);
      expect(several.outstanding.length).toBeGreaterThan(0);
      expect(several.endMs).toBe(single.endMs);
      expect(several.completed).toEqual(single.completed);
      expect(several.outstanding).toEqual(single.outstanding);
      expect(sum(several.audits.map(({ deferredMs }) => deferredMs))).toBe(totalStopMs);
      expect(sum(single.audits.map(({ deferredMs }) => deferredMs))).toBe(totalStopMs);
      expect(several.audits.at(-1)?.remaining).toEqual(single.audits.at(-1)?.remaining);
    },
  );
});

interface Corruption {
  readonly name: string;
  readonly changes: Partial<Scenario>;
  readonly issues: readonly Located[];
}

const CORRUPTIONS: readonly Corruption[] = [
  {
    name: 'a task missing from the archive',
    changes: { archived: [ALPHA, GAMMA] },
    issues: [['not-archived', 'active', 1]],
  },
  {
    name: 'a task missing after the wake',
    changes: { restored: [WOKEN_ALPHA, WOKEN_GAMMA] },
    issues: [['not-restored', 'active', 1]],
  },
  {
    name: 'an unknown archived row',
    changes: { archived: [...BASE.archived, STRANGER] },
    issues: [['unknown-row', 'archived', 3]],
  },
  {
    name: 'an unknown restored row',
    changes: { restored: [...BASE.restored, STRANGER] },
    issues: [['unknown-row', 'restored', 3]],
  },
  {
    name: 'a live task in the archive',
    changes: { archived: [...BASE.archived, BEACON] },
    issues: [['live-archived', 'archived', 3]],
  },
  {
    name: 'a live task archived under a paused kind',
    changes: { archived: [...BASE.archived, { ...BEACON, kind: 'shipment' }] },
    issues: [['live-archived', 'archived', 3]],
  },
  {
    name: 'a live task that became pausable after the wake',
    changes: { restored: [...BASE.restored, { ...BEACON, kind: 'shipment', dueMs: 50_000 }] },
    issues: [['unknown-row', 'restored', 3]],
  },
  {
    name: 'a duplicate active row',
    changes: { active: [...BASE.active, ALPHA] },
    issues: [['duplicate-id', 'active', 4]],
  },
  {
    name: 'a duplicate archived row',
    changes: { archived: [...BASE.archived, ALPHA] },
    issues: [['duplicate-id', 'archived', 3]],
  },
  {
    name: 'a duplicate restored row',
    changes: { restored: [...BASE.restored, WOKEN_ALPHA] },
    issues: [['duplicate-id', 'restored', 3]],
  },
  {
    name: 'a paused task archived under a live kind',
    changes: { archived: patch(BASE.archived, 0, { kind: 'beacon' }) },
    issues: [['kind-changed', 'archived', 0]],
  },
  {
    name: 'a paused task restored under a live kind',
    changes: { restored: patch(BASE.restored, 0, { kind: 'beacon' }) },
    issues: [['kind-changed', 'restored', 0]],
  },
  {
    name: 'a restored task attached to another entity',
    changes: { restored: patch(BASE.restored, 2, { entity: 'world:other' }) },
    issues: [['entity-changed', 'restored', 2]],
  },
  {
    name: 'a creation instant rewritten at the wake',
    changes: { restored: patch(BASE.restored, 2, { createdMs: 25_000 }) },
    issues: [['created-changed', 'restored', 2]],
  },
  {
    name: 'a due instant altered in the archive',
    changes: { archived: patch(BASE.archived, 1, { dueMs: 12_001 }) },
    issues: [['due-changed', 'archived', 1]],
  },
  {
    name: 'a shift short by one millisecond',
    changes: { restored: patch(BASE.restored, 0, { dueMs: 26_999 }) },
    issues: [['wrong-shift', 'restored', 0]],
  },
  {
    name: 'a due instant that was never shifted',
    changes: { restored: patch(BASE.restored, 0, { dueMs: 12_000 }) },
    issues: [
      ['wrong-shift', 'restored', 0],
      ['due-not-future', 'restored', 0],
    ],
  },
  {
    name: 'tied tasks returned in text order',
    changes: { restored: [WOKEN_BETA, WOKEN_ALPHA, WOKEN_GAMMA] },
    issues: [['equal-due-order', 'restored', 1]],
  },
  {
    name: 'tied tasks out of order around another due instant',
    changes: { restored: [WOKEN_BETA, WOKEN_GAMMA, WOKEN_ALPHA] },
    issues: [['equal-due-order', 'restored', 2]],
  },
  {
    name: 'a task already due at the freeze',
    changes: {
      active: patch(BASE.active, 2, { dueMs: 10_000 }),
      archived: patch(BASE.archived, 2, { dueMs: 10_000 }),
      restored: patch(BASE.restored, 2, { dueMs: 25_000 }),
    },
    issues: [
      ['due-not-future', 'active', 2],
      ['due-not-future', 'restored', 2],
    ],
  },
  {
    name: 'a task created after the freeze',
    changes: {
      active: patch(BASE.active, 0, { createdMs: 10_001 }),
      archived: patch(BASE.archived, 0, { createdMs: 10_001 }),
      restored: patch(BASE.restored, 0, { createdMs: 10_001 }),
    },
    issues: [['created-after-freeze', 'active', 0]],
  },
];

describe('auditSuspension on a faulty suspension', () => {
  it.each(CORRUPTIONS)('detects $name', ({ changes, issues }) => {
    const result = audit({ ...BASE, ...changes });
    expect(result.ok).toBe(false);
    expect(locate(result)).toEqual(issues);
  });

  it('distinguishes neighbouring ids beyond the safe integer range', () => {
    const low = { ...ALPHA, id: '9007199254740992' };
    const high = { ...ALPHA, id: '9007199254740993' };
    const scenario = suspend([low, high], 10_000, 25_000);
    expect(audit(scenario).ok).toBe(true);
    expect(locate(audit({ ...scenario, restored: [...scenario.restored].reverse() }))).toEqual([
      ['equal-due-order', 'restored', 1],
    ]);
  });

  it('detects any single fault injected into a random queue', () => {
    const faults: readonly {
      readonly code: SuspensionIssueCode;
      readonly apply: (task: DelayedTask) => readonly DelayedTask[];
    }[] = [
      { code: 'not-restored', apply: () => [] },
      { code: 'duplicate-id', apply: (task) => [task, task] },
      { code: 'wrong-shift', apply: (task) => [{ ...task, dueMs: task.dueMs + 1 }] },
      { code: 'entity-changed', apply: (task) => [{ ...task, entity: 'entity:other' }] },
      { code: 'kind-changed', apply: (task) => [{ ...task, kind: 'research' }] },
      { code: 'created-changed', apply: (task) => [{ ...task, createdMs: task.createdMs + 1 }] },
    ];

    for (let seed = 1; seed <= 50; seed += 1) {
      const random = createRandom(seed);
      const tasks = createTasks(random, 100, EPOCH_MS, 1_000);
      const scenario = suspend(tasks, EPOCH_MS, EPOCH_MS + 1 + random(100_000));
      const victim = scenario.archived[random(scenario.archived.length)]?.id;
      for (const { code, apply } of faults) {
        const restored = scenario.restored.flatMap((task) => (task.id === victim ? apply(task) : [task]));
        const result = audit({ ...scenario, restored });
        expect(result.ok, `seed ${seed}, ${code}`).toBe(false);
        expect(result.issues.map((issue) => issue.code)).toContain(code);
      }
    }
  });
});

describe('auditSuspension on malformed data', () => {
  const badFields: readonly { readonly field: keyof DelayedTask; readonly value: unknown }[] = [
    { field: 'id', value: '' },
    { field: 'id', value: '01' },
    { field: 'id', value: '-1' },
    { field: 'id', value: '1.5' },
    { field: 'id', value: ' 7' },
    { field: 'id', value: '7\n' },
    { field: 'id', value: '9223372036854775808' },
    { field: 'id', value: 7 },
    { field: 'kind', value: '' },
    { field: 'kind', value: 3 },
    { field: 'entity', value: '   ' },
    { field: 'entity', value: null },
    { field: 'createdMs', value: Number.NaN },
    { field: 'createdMs', value: -1 },
    { field: 'createdMs', value: '1000' },
    { field: 'dueMs', value: 1.5 },
    { field: 'dueMs', value: Number.POSITIVE_INFINITY },
    { field: 'dueMs', value: 2 ** 53 },
    { field: 'dueMs', value: undefined },
  ];

  it.each(badFields)('rejects $field = $value in every list', ({ field, value }) => {
    for (const list of ['active', 'archived', 'restored'] as const) {
      const result = audit({ ...BASE, [list]: patch(BASE[list], 0, { [field]: value }) });
      expect(result.ok).toBe(false);
      expect(result.issues[0]).toMatchObject({ code: 'malformed-row', list, row: 0 });
      expect(result.issues[0]?.reason).toContain(`Invalid fields: ${field}.`);
    }
  });

  it('does not also call a malformed but identifiable row missing or unknown', () => {
    for (const list of ['active', 'archived', 'restored'] as const) {
      const result = audit({ ...BASE, [list]: patch(BASE[list], 0, { entity: '' }) });
      expect(locate(result)).toEqual([['malformed-row', list, 0]]);
    }
  });

  // Wrapped in objects because it.each would spread a bare array into arguments.
  const badRows: readonly { readonly row: unknown }[] = [
    { row: null },
    { row: undefined },
    { row: 42 },
    { row: 'row' },
    { row: [] },
    { row: {} },
  ];

  it.each(badRows)('rejects $row as a row', ({ row }) => {
    const restored = [...BASE.restored, row] as unknown as readonly DelayedTask[];
    expect(locate(audit({ ...BASE, restored }))).toEqual([['malformed-row', 'restored', 3]]);
  });

  const badInputs: readonly {
    readonly code: SuspensionIssueCode;
    readonly changes: Partial<Record<keyof Scenario, unknown>>;
  }[] = [
    { code: 'invalid-freeze', changes: { frozenAtMs: Number.NaN } },
    { code: 'invalid-wake', changes: { wakeMs: 25_000.5 } },
    { code: 'wake-before-freeze', changes: { wakeMs: 9_999 } },
    { code: 'invalid-live-kinds', changes: { liveKinds: ['beacon'] } },
    { code: 'invalid-live-kinds', changes: { liveKinds: new Set(['']) } },
    { code: 'invalid-list', changes: { active: null } },
    { code: 'invalid-list', changes: { archived: undefined } },
    { code: 'invalid-list', changes: { restored: {} } },
  ];

  it.each(badInputs)('stops before the rows on $code', ({ code, changes }) => {
    const result = audit({ ...BASE, ...changes } as Scenario);
    expect(result.issues.map((issue) => issue.code)).toEqual([code]);
    expect(result).toMatchObject({ ok: false, expected: 0, restored: 0, deferredMs: 0 });
  });
});

describe('auditSuspension guarantees', () => {
  it('leaves frozen inputs untouched and returns the same result twice', () => {
    const tasks = createTasks(createRandom(77), 200, EPOCH_MS, 1_000);
    const scenario = suspend(tasks, EPOCH_MS, EPOCH_MS + 5_000);
    for (const rows of [scenario.active, scenario.archived, scenario.restored]) {
      rows.forEach((task) => Object.freeze(task));
      Object.freeze(rows);
    }
    const snapshot = JSON.stringify(scenario);

    const first = audit(scenario);
    expect(audit(scenario)).toEqual(first);
    expect(JSON.stringify(scenario)).toBe(snapshot);
    expect([...LIVE_KINDS]).toEqual(['beacon']);
  });

  it('never quotes an id or an entity in its issues', () => {
    const secret: DelayedTask = {
      id: '7770001112223',
      kind: 'shipment',
      entity: 'captain:confidential',
      createdMs: 1_000,
      dueMs: 12_000,
    };
    const result = audit({
      ...BASE,
      active: [secret, secret],
      archived: [{ ...secret, entity: 'captain:confidential-2' }],
      restored: [
        { ...secret, id: '7770001112224' },
        { ...secret, dueMs: -7_770_001_112_223 },
      ],
    });
    const narrative = JSON.stringify(result.issues);
    expect(result.issues.length).toBeGreaterThan(3);
    expect(narrative).not.toContain('777000111');
    expect(narrative).not.toContain('confidential');
  });
});
