/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  collectWindow,
  makeWindow,
  WindowCapacityError,
  type CaseRef,
  type EventKind,
  type EventOf,
  type KindSummary,
  type MeasureEvent,
  type WindowReport,
} from '../../../src/observatory/eventWindow.js';

const EPOCH = 1_700_000_000_000;
const REAL_DAY_MS = 86_400_000;

function at(day: number, msPerDay = REAL_DAY_MS): { eventTime: number; gameTime: number } {
  const elapsed = Math.round(day * msPerDay);
  return { eventTime: EPOCH + elapsed, gameTime: elapsed / msPerDay };
}

function receipt(key: string): CaseRef {
  return { by: 'receipt', key };
}

function encounter(key: string): CaseRef {
  return { by: 'encounter', key };
}

function trade(opId: string, day: number, extra: Partial<EventOf<'trade'>> = {}): EventOf<'trade'> {
  return {
    domain: 'economy',
    kind: 'trade',
    opId,
    ...at(day),
    actor: 'user-alice',
    counterpart: 'user-bob',
    metrics: { units: 10, value: 50 },
    ...extra,
  };
}

function launch(opId: string, day: number, ship: string, caseRef: CaseRef): MeasureEvent {
  return {
    domain: 'fleet',
    kind: 'voyage-launched',
    opId,
    ...at(day),
    actor: 'user-alice',
    subject: ship,
    caseRef,
  };
}

function arrive(opId: string, day: number, ship: string, caseRef: CaseRef): MeasureEvent {
  return {
    domain: 'fleet',
    kind: 'voyage-arrived',
    opId,
    ...at(day),
    actor: 'user-alice',
    subject: ship,
    caseRef,
  };
}

function destroy(opId: string, day: number, ship: string | null, caseRef: CaseRef): MeasureEvent {
  return {
    domain: 'fleet',
    kind: 'destruction',
    opId,
    ...at(day),
    actor: 'user-bob',
    counterpart: 'user-alice',
    subject: ship,
    caseRef,
  };
}

/** A short career: a colony, a build, a voyage, a trade and an open store. */
function career(msPerDay = REAL_DAY_MS): MeasureEvent[] {
  const alice = 'user-alice';
  const bob = 'user-bob';
  return [
    {
      domain: 'field',
      kind: 'first-colony',
      opId: 'op-colony',
      ...at(1, msPerDay),
      actor: alice,
      metrics: { population: 100 },
    },
    {
      domain: 'field',
      kind: 'build-begun',
      opId: 'op-build-1',
      ...at(2, msPerDay),
      actor: alice,
      subject: 'mine-7',
      caseRef: receipt('rcpt-build'),
      metrics: { cost: 40 },
    },
    {
      domain: 'field',
      kind: 'build-completed',
      opId: 'op-build-2',
      ...at(4.5, msPerDay),
      actor: alice,
      subject: 'mine-7',
      caseRef: receipt('rcpt-build'),
    },
    {
      domain: 'fleet',
      kind: 'voyage-launched',
      opId: 'op-voyage-1',
      ...at(5, msPerDay),
      actor: alice,
      subject: 'ship-1',
      caseRef: receipt('rcpt-voyage'),
      metrics: { distance: 12 },
    },
    {
      domain: 'fleet',
      kind: 'voyage-arrived',
      opId: 'op-voyage-2',
      ...at(8, msPerDay),
      actor: alice,
      subject: 'ship-1',
      caseRef: receipt('rcpt-voyage'),
    },
    {
      domain: 'economy',
      kind: 'trade',
      opId: 'op-trade',
      ...at(8.25, msPerDay),
      actor: alice,
      counterpart: bob,
      caseRef: receipt('rcpt-trade'),
      metrics: { units: 10, value: 50 },
    },
    {
      domain: 'economy',
      kind: 'storage-opened',
      opId: 'op-storage',
      ...at(9, msPerDay),
      actor: bob,
      subject: 'bay-3',
      caseRef: receipt('rcpt-storage'),
    },
  ];
}

/** Reproducible Fisher-Yates shuffle driven by a small linear generator. */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const pool = [...items];
  const result: T[] = [];
  let state = seed;
  while (pool.length > 0) {
    state = (state * 48_271) % 2_147_483_647;
    result.push(...pool.splice(state % pool.length, 1));
  }
  return result;
}

function kindOf(report: WindowReport, kind: EventKind): KindSummary {
  const summary = report.kinds.find((row) => row.kind === kind);
  if (summary === undefined) throw new Error(`No summary for ${kind}`);
  return summary;
}

function expectBalancedIntake({ input }: WindowReport): void {
  expect(
    input.accepted +
      input.duplicatesSuppressed +
      input.conflictingCopies +
      input.outsideWindow +
      input.malformed,
  ).toBe(input.read);
  expect(Object.values(input.rejected).reduce((sum, count) => sum + count, 0)).toBe(input.malformed);
}

const TEN_DAYS = makeWindow(0, 10);

describe('makeWindow', () => {
  it('describes a frozen window with its length', () => {
    const window = makeWindow(2, 9.5);
    expect(window).toEqual({ startDay: 2, endDay: 9.5, days: 7.5 });
    expect(Object.isFrozen(window)).toBe(true);
  });

  it.each([
    [5, 5],
    [6, 5],
    [-1, 5],
    [Number.NaN, 5],
    [0, Number.POSITIVE_INFINITY],
    [1, 1 + 1e-9],
  ])('refuses the window %d to %d', (start, end) => {
    expect(() => makeWindow(start, end)).toThrow(RangeError);
  });

  it('includes the first instant and excludes the last', () => {
    const report = collectWindow(
      [trade('a', 1.999), trade('b', 2), trade('c', 4.999), trade('d', 5)],
      makeWindow(2, 5),
    );
    expect(report.cases.map((row) => row.firstDay)).toEqual([2, 4.999]);
    expect(report.input.outsideWindow).toBe(2);
  });

  it('counts a boundary event exactly once across adjacent windows', () => {
    const events = [trade('a', 3), trade('b', 5), trade('c', 7)];
    const first = collectWindow(events, makeWindow(0, 5));
    const second = collectWindow(events, makeWindow(5, 10));
    expect(first.input.accepted).toBe(1);
    expect(second.input.accepted).toBe(2);
  });
});

describe('collectWindow on a small career', () => {
  it('groups facts into cases numbered by first event', () => {
    const report = collectWindow(career(), TEN_DAYS);
    expect(
      report.cases.map(({ caseId, groupedBy, status, events }) => [
        caseId,
        groupedBy,
        status,
        events.map(({ kind }) => kind),
      ]),
    ).toEqual([
      ['case-000001', 'operation', 'complete', ['first-colony']],
      ['case-000002', 'receipt', 'complete', ['build-begun', 'build-completed']],
      ['case-000003', 'receipt', 'complete', ['voyage-launched', 'voyage-arrived']],
      ['case-000004', 'receipt', 'complete', ['trade']],
      ['case-000005', 'receipt', 'censored', ['storage-opened']],
    ]);
    expectBalancedIntake(report);
  });

  it('measures finished spans and censors the open one at the window end', () => {
    const report = collectWindow(career(), TEN_DAYS);
    expect(report.cases.flatMap(({ spans }) => spans)).toEqual([
      { span: 'build', outcome: 'completed', startDay: 2, endDay: 4.5, observedDays: 2.5 },
      { span: 'voyage', outcome: 'completed', startDay: 5, endDay: 8, observedDays: 3 },
      { span: 'storage', outcome: 'end-not-observed', startDay: 9, endDay: null, observedDays: 1 },
    ]);
    expect(report.cases.at(-1)?.censoring).toEqual(['end-not-observed']);
  });

  it.each([
    ['one hour per day', 3_600_000],
    ['one minute per day', 60_000],
    ['one second per day', 1_000],
  ])('gives the same report on a faster clock: %s', (_name, msPerDay) => {
    const options = { exposure: [{ actor: 'user-alice', fromDay: 0 }] };
    const reference = collectWindow(career(), TEN_DAYS, options);
    const accelerated = collectWindow(career(msPerDay), TEN_DAYS, options);
    expect(JSON.stringify(accelerated)).toBe(JSON.stringify(reference));
  });

  it('gives the same report whatever the arrival order', () => {
    const events = [
      ...career(),
      ...career(), // second recipient
      trade('op-clash', 3),
      trade('op-clash', 3, { metrics: { units: 11, value: 50 } }),
      trade('op-clash', 12),
      trade('op-late', 11, { caseRef: receipt('rcpt-trade') }),
      { kind: 'nonsense' },
    ];
    const reference = JSON.stringify(collectWindow(events, TEN_DAYS));
    for (let seed = 1; seed <= 25; seed += 1) {
      expect(JSON.stringify(collectWindow(shuffled(events, seed), TEN_DAYS))).toBe(reference);
    }
  });

  it('reads one-pass iterables and leaves its input untouched', () => {
    const events = career().map((event) => Object.freeze(event));
    function* stream(): Generator<MeasureEvent> {
      yield* events;
    }
    expect(collectWindow(stream(), TEN_DAYS)).toEqual(collectWindow(events, TEN_DAYS));
  });

  it('returns an explicit empty report for an empty history', () => {
    const report = collectWindow([], TEN_DAYS);
    expect(report.cases).toEqual([]);
    expect(report.conflicts).toEqual([]);
    expect(report.kinds).toHaveLength(20);
    expect(report.kinds.every(({ events, perWindowDay }) => events + perWindowDay === 0)).toBe(true);
  });
});

describe('duplicates', () => {
  it('keeps one fact when several recipients report it', () => {
    const report = collectWindow([trade('a', 1), trade('a', 1), trade('a', 1)], TEN_DAYS);
    expect(report.input).toMatchObject({ read: 3, accepted: 1, duplicatesSuppressed: 2 });
    expect(kindOf(report, 'trade').metrics[1]).toMatchObject({ metric: 'value', total: 50 });
    expect(report.conflicts).toEqual([]);
    expectBalancedIntake(report);
  });

  it('ignores null versus absent fields, metric order and rounding noise', () => {
    const { eventTime } = at(0.3);
    const report = collectWindow(
      [
        trade('a', 0.3, { eventTime, gameTime: 0.3 }),
        trade('a', 0.3, {
          eventTime,
          gameTime: 0.1 + 0.2,
          subject: null,
          caseRef: null,
          metrics: { value: 50, units: 10, fee: null },
        }),
      ],
      TEN_DAYS,
    );
    expect(report.input).toMatchObject({ accepted: 1, duplicatesSuppressed: 1 });
  });

  it('keeps equal facts that carry different identifiers', () => {
    expect(collectWindow([trade('a', 1), trade('b', 1)], TEN_DAYS).input.accepted).toBe(2);
  });
});

describe('conflicts', () => {
  it('excludes a disputed fact from totals but keeps its case visible', () => {
    const report = collectWindow(
      [
        trade('a', 1),
        trade('a', 1),
        trade('a', 1, { metrics: { units: 10, value: 9_999 } }),
        trade('b', 2),
      ],
      TEN_DAYS,
    );
    expect(report.conflicts).toEqual([
      {
        conflictId: 'conflict-000001',
        caseIds: ['case-000001'],
        kinds: ['trade'],
        fields: ['metrics'],
        copies: 3,
        versions: 2,
        crossesWindow: false,
      },
    ]);
    expect(report.cases[0]).toMatchObject({
      status: 'censored',
      censoring: ['conflicting-record'],
      firstDay: null,
      events: [],
    });
    expect(kindOf(report, 'trade').events).toBe(1);
    expect(JSON.stringify(report)).not.toContain('9999');
    expectBalancedIntake(report);
  });

  it('flags every case claimed by the disputed versions', () => {
    const report = collectWindow(
      [
        trade('steady', 1, { caseRef: receipt('one') }),
        trade('a', 2, { caseRef: receipt('one') }),
        trade('a', 3, { caseRef: receipt('two'), actor: 'user-carol' }),
      ],
      TEN_DAYS,
    );
    expect(report.conflicts[0]).toMatchObject({
      caseIds: ['case-000001', 'case-000002'],
      fields: ['eventTime', 'gameTime', 'actor', 'caseRef'],
    });
    expect(report.cases.map(({ events, censoring }) => [events.length, censoring])).toEqual([
      [1, ['conflicting-record']],
      [0, ['conflicting-record']],
    ]);
  });

  it.each([
    ['inside first', [3, 30]],
    ['outside first', [30, 3]],
  ])('detects a fact dated on both sides of the window, %s', (_name, days) => {
    const report = collectWindow(
      days.map((day) => trade('a', day)),
      TEN_DAYS,
    );
    expect(report.input).toMatchObject({ accepted: 0, conflictingCopies: 1, outsideWindow: 1 });
    expect(report.conflicts[0]).toMatchObject({ fields: ['gameTime'], crossesWindow: true });
    expectBalancedIntake(report);
  });

  it('ignores a disagreement that lies entirely outside the window', () => {
    const report = collectWindow([trade('a', 20), trade('a', 30)], TEN_DAYS);
    expect(report.conflicts).toEqual([]);
    expect(report.cases).toEqual([]);
  });

  it('does not let a malformed copy taint a valid one', () => {
    const report = collectWindow([trade('a', 1), { ...trade('a', 1), actor: 7 }], TEN_DAYS);
    expect(report.input).toMatchObject({ accepted: 1, malformed: 1 });
    expect(report.conflicts).toEqual([]);
  });

  it('leaves a span open when its end is disputed', () => {
    const ref = receipt('voyage');
    const report = collectWindow(
      [launch('go', 1, 'ship', ref), arrive('land', 4, 'ship', ref), arrive('land', 5, 'ship', ref)],
      TEN_DAYS,
    );
    expect(report.cases[0]?.censoring).toEqual(['end-not-observed', 'conflicting-record']);
  });
});

describe('censoring', () => {
  it('flags an encounter cut by both edges of the window', () => {
    const ref = encounter('battle');
    const report = collectWindow(
      [
        {
          domain: 'fleet',
          kind: 'combat-committed',
          opId: 'commit',
          ...at(1),
          actor: 'user-bob',
          caseRef: ref,
          metrics: { hulls: 3 },
        } satisfies MeasureEvent,
        destroy('loss', 3, 'ship', ref),
        {
          domain: 'field',
          kind: 'pod',
          opId: 'pod',
          ...at(6),
          actor: 'user-alice',
          caseRef: ref,
        } satisfies MeasureEvent,
      ],
      makeWindow(2, 5),
    );
    expect(report.cases).toHaveLength(1);
    expect(report.cases[0]).toMatchObject({
      groupedBy: 'encounter',
      censoring: ['begins-before-window', 'continues-after-window'],
    });
  });

  it('flags an end whose start was never recorded', () => {
    const report = collectWindow([arrive('land', 4, 'ship', receipt('voyage'))], TEN_DAYS);
    expect(report.cases[0]).toMatchObject({
      censoring: ['start-not-observed'],
      spans: [{ outcome: 'start-not-observed', startDay: null, endDay: 4, observedDays: null }],
    });
  });

  it('refuses to pair an end that precedes its start', () => {
    const ref = receipt('voyage');
    const report = collectWindow([launch('go', 6, 'ship', ref), arrive('land', 4, 'ship', ref)], TEN_DAYS);
    expect(report.cases[0]?.censoring).toEqual(['start-not-observed', 'end-not-observed']);
  });

  it('pairs simultaneous starts and ends as an instant span', () => {
    const ref = receipt('voyage');
    const report = collectWindow(
      [arrive('a-land', 4, 'ship', ref), launch('z-go', 4, 'ship', ref)],
      TEN_DAYS,
    );
    expect(report.cases[0]).toMatchObject({ status: 'complete', spans: [{ observedDays: 0 }] });
  });

  it('pairs ships of one encounter separately', () => {
    const ref = encounter('convoy');
    const report = collectWindow(
      [
        launch('go-1', 1, 'ship-1', ref),
        launch('go-2', 2, 'ship-2', ref),
        arrive('land-2', 3, 'ship-2', ref),
        arrive('land-1', 7, 'ship-1', ref),
      ],
      TEN_DAYS,
    );
    expect(report.cases[0]?.spans.map(({ observedDays }) => observedDays)).toEqual([6, 1]);
  });

  it('ends a voyage when its own ship is destroyed', () => {
    const ref = encounter('ambush');
    const report = collectWindow(
      [launch('go', 1, 'ship', ref), destroy('loss', 3, 'ship', ref)],
      TEN_DAYS,
    );
    expect(report.cases[0]).toMatchObject({
      status: 'complete',
      spans: [{ outcome: 'destroyed', observedDays: 2 }],
    });
  });

  it.each([
    ['another ship', 'ship-9'],
    ['an unnamed ship', null],
  ] as const)('keeps a voyage open when the loss concerns %s', (_name, lost) => {
    const ref = encounter('ambush');
    const report = collectWindow([launch('go', 1, 'ship', ref), destroy('loss', 3, lost, ref)], TEN_DAYS);
    expect(report.cases[0]?.censoring).toEqual(['end-not-observed']);
  });

  it('separates missing expected metrics from missing optional ones', () => {
    const report = collectWindow([trade('a', 1), trade('b', 2, { metrics: { units: 4 } })], TEN_DAYS);
    expect(report.cases.map(({ censoring }) => censoring)).toEqual([[], ['missing-metric']]);
    expect(report.cases[1]?.events[0]?.metrics).toEqual({ units: 4, value: null, fee: null });
    expect(kindOf(report, 'trade').metrics).toMatchObject([
      { metric: 'units', observed: 2, missing: 0, total: 14 },
      { metric: 'value', observed: 1, missing: 1, total: 50 },
      { metric: 'fee', observed: 0, missing: 2, total: 0 },
    ]);
  });
});

describe('exposure', () => {
  it('never guesses actor exposure from events', () => {
    const report = collectWindow(career(), TEN_DAYS);
    expect(report.exposure).toEqual({
      basis: 'window-only',
      windowDays: 10,
      actors: null,
      actorDays: null,
      unexposedEvents: null,
    });
    expect(kindOf(report, 'trade')).toMatchObject({ perWindowDay: 0.1, perActorDay: null });
  });

  it('clips and merges spans, and counts silent actors', () => {
    const report = collectWindow([trade('a', 1)], TEN_DAYS, {
      exposure: [
        { actor: 'user-alice', fromDay: 0, toDay: 6 },
        { actor: 'user-alice', fromDay: 4, toDay: 99 },
        { actor: 'user-bob', fromDay: 5 },
        { actor: 'user-silent', fromDay: 0, toDay: null },
        { actor: 'user-later', fromDay: 40 },
      ],
    });
    expect(report.exposure).toMatchObject({ basis: 'declared', actors: 3, actorDays: 25 });
    expect(kindOf(report, 'trade').perActorDay).toBeCloseTo(1 / 25, 12);
    expect(kindOf(report, 'trade').metrics[1]?.perActorDay).toBeCloseTo(50 / 25, 12);
  });

  it('keeps events without matching exposure out of actor rates only', () => {
    const report = collectWindow([trade('a', 1), trade('b', 8)], TEN_DAYS, {
      exposure: [{ actor: 'user-alice', fromDay: 0, toDay: 4 }],
    });
    expect(report.exposure.unexposedEvents).toBe(1);
    expect(kindOf(report, 'trade')).toMatchObject({ events: 2, perActorDay: 0.25 });
    expect(report.cases.map(({ events }) => events[0]?.exposed)).toEqual([true, false]);
  });

  it('attributes the event that ends an observation to it', () => {
    const death: MeasureEvent = {
      domain: 'field',
      kind: 'death',
      opId: 'death',
      ...at(4),
      actor: 'user-alice',
    };
    const report = collectWindow([death], TEN_DAYS, {
      exposure: [{ actor: 'user-alice', fromDay: 0, toDay: 4 }],
    });
    expect(kindOf(report, 'death').perActorDay).toBe(0.25);
  });

  it('reports no rate when nobody was observed', () => {
    const report = collectWindow([trade('a', 1)], TEN_DAYS, { exposure: [] });
    expect(report.exposure.actorDays).toBe(0);
    expect(kindOf(report, 'trade').perActorDay).toBeNull();
  });

  it('refuses an invalid span without revealing its actor', () => {
    const run = () =>
      collectWindow([], TEN_DAYS, { exposure: [{ actor: 'user-alice', fromDay: 5, toDay: 1 }] });
    expect(run).toThrow(RangeError);
    expect(run).not.toThrow(/user-alice/);
  });
});

describe('malformed input', () => {
  const cases: readonly (readonly [string, unknown])[] = [
    ['not-an-object', null],
    ['not-an-object', 'trade'],
    ['unknown-kind', []],
    ['unknown-kind', { ...trade('a', 1), kind: 'constructor' }],
    ['domain-mismatch', { ...trade('a', 1), domain: 'fleet' }],
    ['invalid-op-id', { ...trade('a', 1), opId: '' }],
    ['invalid-op-id', { ...trade('a', 1), opId: 'x'.repeat(257) }],
    ['invalid-event-time', { ...trade('a', 1), eventTime: '2026-01-01' }],
    ['invalid-event-time', { ...trade('a', 1), eventTime: 1.5 }],
    ['invalid-game-time', { ...trade('a', 1), gameTime: Number.NaN }],
    ['invalid-game-time', { ...trade('a', 1), gameTime: -1 }],
    ['invalid-actor', { ...trade('a', 1), actor: undefined }],
    ['invalid-counterpart', { ...trade('a', 1), counterpart: 12 }],
    ['invalid-subject', { ...trade('a', 1), subject: {} }],
    ['invalid-case-ref', { ...trade('a', 1), caseRef: { by: 'player', key: 'x' } }],
    ['invalid-metrics', { ...trade('a', 1), metrics: { units: 1, value: Infinity } }],
    ['invalid-metrics', { ...trade('a', 1), metrics: { units: -1 } }],
    ['invalid-metrics', { ...trade('a', 1), metrics: { 'user-alice': 1 } }],
    ['invalid-metrics', { ...trade('a', 1), metrics: [1, 2] }],
  ];

  it.each(cases)('counts %s and carries on (%#)', (reason, record) => {
    const report = collectWindow([record, trade('good', 2)], TEN_DAYS);
    expect(report.input).toMatchObject({ accepted: 1, malformed: 1, rejected: { [reason]: 1 } });
    expectBalancedIntake(report);
  });

  it('survives a record that throws when read', () => {
    const hostile = {
      get kind(): string {
        throw new Error('user-alice');
      },
    };
    const report = collectWindow([hostile, trade('good', 2)], TEN_DAYS);
    expect(report.input.rejected.unreadable).toBe(1);
    expect(report.input.accepted).toBe(1);
  });

  it('accepts a loss as negative income', () => {
    const loss: MeasureEvent = {
      domain: 'economy',
      kind: 'income',
      opId: 'loss',
      ...at(1),
      actor: 'user-alice',
      metrics: { amount: -20 },
    };
    expect(kindOf(collectWindow([loss], TEN_DAYS), 'income').metrics[0]?.total).toBe(-20);
  });

  it('signals a wall clock that runs against game time', () => {
    const report = collectWindow(
      [trade('a', 1, { eventTime: EPOCH + 2_000 }), trade('b', 2, { eventTime: EPOCH + 1_000 })],
      TEN_DAYS,
    );
    expect(report.clockInversions).toBe(1);
    expect(report.cases.map(({ firstDay }) => firstDay)).toEqual([1, 2]);
  });
});

describe('bounded memory', () => {
  it('fails rather than truncating, and closes its source', () => {
    let closed = false;
    function* endless(): Generator<MeasureEvent> {
      try {
        for (let index = 0; ; index += 1) yield trade(`op-${index}`, 1);
      } finally {
        closed = true;
      }
    }
    expect(() => collectWindow(endless(), TEN_DAYS, { maxRetained: 50 })).toThrow(WindowCapacityError);
    expect(closed).toBe(true);
  });

  it('spends nothing on repeated copies or malformed records', () => {
    const events = Array.from({ length: 500 }, (_, index) => (index % 2 === 0 ? trade('a', 1) : null));
    expect(collectWindow(events, TEN_DAYS, { maxRetained: 1 }).input).toMatchObject({
      accepted: 1,
      duplicatesSuppressed: 249,
      malformed: 250,
    });
  });

  it('counts distinct conflicting versions and outside records', () => {
    const versions = [1, 2, 3].map((units) => trade('a', 1, { metrics: { units, value: 1 } }));
    const outside = [trade('a', 20), trade('b', 20), trade('c', 20)];
    for (const events of [versions, outside]) {
      expect(() => collectWindow(events, TEN_DAYS, { maxRetained: 2 })).toThrow(WindowCapacityError);
      expect(() => collectWindow(events, TEN_DAYS, { maxRetained: 3 })).not.toThrow();
    }
  });

  it.each([0, 1.5, Number.NaN, 1_000_000])('refuses the limit %d', (maxRetained) => {
    expect(() => collectWindow([], TEN_DAYS, { maxRetained })).toThrow(RangeError);
  });
});

describe('privacy', () => {
  it('keeps internal keys, stray fields and wall-clock times out of the report', () => {
    const events = [
      ...career().map((event) => ({ ...event, playerName: 'Ada Example' })),
      trade('op-clash', 3, { caseRef: encounter('enc-secret') }),
      trade('op-clash', 3, { caseRef: encounter('enc-secret'), actor: 'user-carol' }),
    ];
    const text = JSON.stringify(
      collectWindow(events, TEN_DAYS, { exposure: [{ actor: 'user-alice', fromDay: 0 }] }),
    );
    // The rejection counter "invalid-op-id" is public. Scan every actual
    // input key as well as the prefix at the start of any serialized value.
    const secrets = [
      ...events.map((event) => event.opId),
      'user-',
      '"op-',
      'rcpt-',
      'enc-',
      'mine-7',
      'ship-1',
      'bay-3',
      'Ada',
      '17000',
    ];
    for (const secret of secrets) expect(text).not.toContain(secret);
  });

  it('restarts participant labels in every case', () => {
    const report = collectWindow(
      [trade('a', 1), trade('b', 2, { actor: 'user-bob', counterpart: 'user-alice' })],
      TEN_DAYS,
    );
    expect(report.cases.map(({ events }) => [events[0]?.actor, events[0]?.counterpart])).toEqual([
      ['p1', 'p2'],
      ['p1', 'p2'],
    ]);
  });
});
