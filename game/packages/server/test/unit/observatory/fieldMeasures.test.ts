/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { describe, expect, it } from 'vitest';
import {
  FieldMeasureError,
  GOVERNOR_ARCHETYPES,
  ITEM_CLASSES,
  MAX_PERIODS,
  STREAMS,
  capsulesOpenedSchema,
  foundryDestroyedSchema,
  foundryDismantledSchema,
  foundryFlow,
  foundryProducedSchema,
  foundryTransportedSchema,
  governorAppointedSchema,
  governorShares,
  parseFieldEvent,
  personnelDiedSchema,
  personnelFlow,
  siegeRatios,
  siegeReportedSchema,
} from '../../../src/observatory/fieldMeasures.js';
import type {
  CapsulesOpened,
  Count,
  Coverage,
  FieldEvent,
  FieldSnapshot,
  FoundryProduced,
  GameWindow,
  GovernorAppointed,
  GovernorArchetype,
  PersonnelDied,
  SiegeReported,
  ValueLine,
} from '../../../src/observatory/fieldMeasures.js';

const WINDOW: GameWindow = { startMs: 1_000, endMs: 2_000 };
const FULL_COVERAGE: readonly Coverage[] = STREAMS.map((stream) => ({
  stream,
  startMs: 0,
  endMs: 100_000,
}));
const GAP: Count = { kind: 'count.unknown', reason: 'coverage-gap' };

const known = (value: number): Count => ({ kind: 'count.known', value });

function snapshot(
  events: readonly FieldEvent[],
  coverage: readonly Coverage[] = FULL_COVERAGE,
): FieldSnapshot {
  return { kind: 'field.snapshot', coverage, events };
}

function produced(
  eventId: string,
  quantity: number,
  overrides: Partial<FoundryProduced> = {},
): FoundryProduced {
  return {
    kind: 'foundry.produced',
    eventId,
    atMs: 1_500,
    commanderId: 'private-commander',
    itemClass: 'warship',
    quantity,
    ...overrides,
  };
}

function capsules(eventId: string, atMs: number, quantity: number): CapsulesOpened {
  return {
    kind: 'personnel.capsulesOpened',
    eventId,
    atMs,
    commanderId: 'private-commander',
    quantity,
  };
}

function died(eventId: string, atMs: number, quantity: number): PersonnelDied {
  return {
    kind: 'personnel.died',
    eventId,
    atMs,
    commanderId: 'private-commander',
    quantity,
  };
}

function appointed(eventId: string, archetype: GovernorArchetype, atMs = 1_500): GovernorAppointed {
  return {
    kind: 'governance.appointed',
    eventId,
    atMs,
    commanderId: 'private-commander',
    governorId: 'private-governor',
    archetype,
  };
}

// Attackers are worth 350 minor units and the defense 200.
const ATTACKERS: readonly ValueLine[] = [
  { itemClass: 'warship', quantity: 3, unitCellsMinor: 100 },
  { itemClass: 'armament', quantity: 10, unitCellsMinor: 5 },
];
const DEFENSE: readonly ValueLine[] = [{ itemClass: 'fortification', quantity: 2, unitCellsMinor: 100 }];

function worth(cellsMinor: number): readonly ValueLine[] {
  return [{ itemClass: 'module', quantity: 1, unitCellsMinor: cellsMinor }];
}

function report(eventId: string, overrides: Partial<SiegeReported> = {}): SiegeReported {
  return {
    kind: 'siege.reported',
    eventId,
    atMs: 1_600,
    engagementId: 'private-engagement',
    engagedAtMs: 1_500,
    recipientId: 'private-recipient',
    attackersCommitted: ATTACKERS,
    fortifiedDefense: DEFENSE,
    ...overrides,
  };
}

function errorCode(action: () => unknown): string {
  try {
    action();
  } catch (error) {
    if (error instanceof FieldMeasureError) return error.code;
    throw error;
  }
  return 'no-error';
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

describe('schemas and validation', () => {
  it('exports one schema per distinct event kind', () => {
    const kinds = [
      foundryProducedSchema.kind,
      foundryDestroyedSchema.kind,
      foundryTransportedSchema.kind,
      foundryDismantledSchema.kind,
      siegeReportedSchema.kind,
      capsulesOpenedSchema.kind,
      personnelDiedSchema.kind,
      governorAppointedSchema.kind,
    ];
    expect(new Set(kinds).size).toBe(8);
  });

  it('accepts one valid event of every kind', () => {
    const base = produced('e', 1);
    const events: readonly FieldEvent[] = [
      base,
      { ...base, kind: 'foundry.destroyed' },
      { ...base, kind: 'foundry.transported' },
      { ...base, kind: 'foundry.dismantled' },
      report('e'),
      capsules('e', 0, 1),
      died('e', 0, 1),
      appointed('e', 'diplomatic'),
    ];
    for (const event of events) expect(parseFieldEvent(event)).toEqual(event);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['an array', []],
    ['a string', 'foundry.produced'],
    ['an unknown kind', { ...produced('e', 1), kind: 'foundry.melted' }],
    ['a prototype key as kind', { ...produced('e', 1), kind: '__proto__' }],
    ['an empty identifier', produced('', 1)],
    ['a zero quantity', produced('e', 0)],
    ['a negative quantity', produced('e', -1)],
    ['a fractional quantity', produced('e', 1.5)],
    ['a NaN quantity', produced('e', Number.NaN)],
    ['an unsafe quantity', produced('e', Number.MAX_SAFE_INTEGER + 1)],
    ['a textual quantity', { ...produced('e', 1), quantity: '1' }],
    ['a negative instant', produced('e', 1, { atMs: -1 })],
    ['a fractional instant', produced('e', 1, { atMs: 1.5 })],
    ['an unknown item class', { ...produced('e', 1), itemClass: 'toString' }],
    ['an unknown archetype', { ...appointed('e', 'diplomatic'), archetype: 'tyrant' }],
    ['an extra property', { ...produced('e', 1), note: 'extra' }],
    ['a missing property', { kind: 'foundry.produced', eventId: 'e', atMs: 1 }],
    ['a report before its engagement', report('e', { atMs: 1_499 })],
    ['value lines given as text', { ...report('e'), fortifiedDefense: 'none' }],
    ['a sparse value line list', { ...report('e'), fortifiedDefense: new Array(1) }],
    ['a negative price', report('e', { fortifiedDefense: worth(-1) })],
    [
      'an undefined price',
      {
        ...report('e'),
        fortifiedDefense: [{ itemClass: 'module', quantity: 1, unitCellsMinor: undefined }],
      },
    ],
    [
      'a value line without a price field',
      { ...report('e'), fortifiedDefense: [{ itemClass: 'module', quantity: 1 }] },
    ],
  ])('rejects %s', (_label, candidate) => {
    expect(errorCode(() => parseFieldEvent(candidate))).toBe('invalid-event');
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['a wrong kind', { ...snapshot([]), kind: 'snapshot' }],
    ['missing coverage', { kind: 'field.snapshot', events: [] }],
    ['events that are not a list', { ...snapshot([]), events: {} }],
    ['an unknown stream', { ...snapshot([]), coverage: [{ stream: 'rumor', startMs: 0, endMs: 1 }] }],
    [
      'an empty coverage window',
      { ...snapshot([]), coverage: [{ stream: 'siege', startMs: 1, endMs: 1 }] },
    ],
  ])('rejects a snapshot with %s', (_label, candidate) => {
    const input = [candidate] as unknown as readonly FieldSnapshot[];
    expect(errorCode(() => foundryFlow(input, WINDOW))).toBe('invalid-snapshot');
  });

  it.each<[string, GameWindow]>([
    ['empty', { startMs: 5, endMs: 5 }],
    ['reversed', { startMs: 6, endMs: 5 }],
    ['negative', { startMs: -1, endMs: 5 }],
    ['fractional', { startMs: 0, endMs: 5.5 }],
    ['infinite', { startMs: 0, endMs: Number.POSITIVE_INFINITY }],
  ])('rejects a window that is %s in every measure', (_label, window) => {
    expect(errorCode(() => foundryFlow([], window))).toBe('invalid-window');
    expect(errorCode(() => siegeRatios([], window))).toBe('invalid-window');
    expect(errorCode(() => personnelFlow([], window, 1))).toBe('invalid-window');
    expect(errorCode(() => governorShares([], window))).toBe('invalid-window');
  });
});

describe('event deduplication', () => {
  it('counts an identical event once within and across snapshots', () => {
    const event = produced('e', 4);
    const flow = foundryFlow([snapshot([event, { ...event }]), snapshot([event])], WINDOW);
    expect(flow.rows[0]?.produced).toEqual(known(4));
  });

  it('ignores property order when comparing duplicates', () => {
    const event = produced('e', 4);
    const reordered = Object.fromEntries(Object.entries(event).reverse()) as unknown as FoundryProduced;
    const flow = foundryFlow([snapshot([event, reordered])], WINDOW);
    expect(flow.rows[0]?.produced).toEqual(known(4));
  });

  it('ignores value line order when comparing duplicates', () => {
    const reordered = report('e', { attackersCommitted: [...ATTACKERS].reverse() });
    const result = siegeRatios([snapshot([report('e'), reordered])], WINDOW);
    expect(result.engagements).toEqual(known(1));
  });

  it.each<[string, FieldEvent]>([
    ['quantity', produced('e', 5)],
    ['private account', produced('e', 4, { commanderId: 'private-other' })],
    ['instant', produced('e', 4, { atMs: 1_501 })],
    ['kind', { ...produced('e', 4), kind: 'foundry.destroyed' }],
    ['event family', appointed('e', 'diplomatic')],
  ])('rejects one identifier with a different %s', (_label, conflicting) => {
    const input = [snapshot([produced('e', 4)]), snapshot([conflicting])];
    expect(errorCode(() => foundryFlow(input, WINDOW))).toBe('conflicting-event');
    expect(errorCode(() => siegeRatios(input, WINDOW))).toBe('conflicting-event');
    expect(errorCode(() => personnelFlow(input, WINDOW, 100))).toBe('conflicting-event');
    expect(errorCode(() => governorShares(input, WINDOW))).toBe('conflicting-event');
  });

  it('rejects conflicts located outside the window', () => {
    const input = [snapshot([produced('e', 1, { atMs: 9_000 }), produced('e', 2, { atMs: 9_000 })])];
    expect(errorCode(() => foundryFlow(input, WINDOW))).toBe('conflicting-event');
  });
});

describe('foundryFlow', () => {
  it('totals production and destruction by class and excludes other movements', () => {
    const base = produced('base', 9);
    const flow = foundryFlow(
      [
        snapshot([
          produced('a', 2),
          produced('b', 3),
          produced('c', 7, { itemClass: 'module' }),
          { ...base, eventId: 'd', kind: 'foundry.destroyed', quantity: 4 },
          { ...base, eventId: 'f', kind: 'foundry.transported' },
          { ...base, eventId: 'g', kind: 'foundry.dismantled' },
        ]),
      ],
      WINDOW,
    );
    expect(flow.rows).toEqual([
      { itemClass: 'warship', produced: known(5), destroyed: known(4) },
      { itemClass: 'fortification', produced: known(0), destroyed: known(0) },
      { itemClass: 'armament', produced: known(0), destroyed: known(0) },
      { itemClass: 'module', produced: known(7), destroyed: known(0) },
      { itemClass: 'freight', produced: known(0), destroyed: known(0) },
    ]);
  });

  it('includes the start and excludes the end', () => {
    const events = [
      produced('before', 1, { atMs: 999 }),
      produced('start', 10, { atMs: 1_000 }),
      produced('last', 100, { atMs: 1_999 }),
      produced('end', 1_000, { atMs: 2_000 }),
    ];
    const input = [snapshot(events)];
    expect(foundryFlow(input, WINDOW).rows[0]?.produced).toEqual(known(110));
    const next = foundryFlow(input, { startMs: 2_000, endMs: 3_000 });
    expect(next.rows[0]?.produced).toEqual(known(1_000));
  });

  it('returns a known zero for a covered quiet window', () => {
    const flow = foundryFlow([snapshot([])], WINDOW);
    expect(flow.rows.map((row) => row.itemClass)).toEqual([...ITEM_CLASSES]);
    for (const row of flow.rows) {
      expect(row.produced).toEqual(known(0));
      expect(row.destroyed).toEqual(known(0));
    }
  });

  it('returns unknown without any snapshot', () => {
    for (const row of foundryFlow([], WINDOW).rows) {
      expect(row.produced).toEqual(GAP);
      expect(row.destroyed).toEqual(GAP);
    }
  });

  it('joins touching coverage windows from different snapshots', () => {
    const input = [
      snapshot([], [{ stream: 'foundry', startMs: 1_400, endMs: 2_000 }]),
      snapshot([produced('e', 2)], [{ stream: 'foundry', startMs: 1_000, endMs: 1_400 }]),
    ];
    expect(foundryFlow(input, WINDOW).rows[0]?.produced).toEqual(known(2));
  });

  it('keeps a large coverage window that contains a smaller one', () => {
    const coverage: readonly Coverage[] = [
      { stream: 'foundry', startMs: 0, endMs: 5_000 },
      { stream: 'foundry', startMs: 100, endMs: 200 },
    ];
    expect(foundryFlow([snapshot([], coverage)], WINDOW).rows[0]?.produced).toEqual(known(0));
  });

  it('detects a gap of one millisecond', () => {
    const coverage: readonly Coverage[] = [
      { stream: 'foundry', startMs: 1_000, endMs: 1_400 },
      { stream: 'foundry', startMs: 1_401, endMs: 2_000 },
    ];
    const flow = foundryFlow([snapshot([produced('e', 2)], coverage)], WINDOW);
    expect(flow.rows[0]?.produced).toEqual(GAP);
  });

  it('does not borrow coverage from another stream', () => {
    const coverage: readonly Coverage[] = [{ stream: 'siege', startMs: 0, endMs: 5_000 }];
    expect(foundryFlow([snapshot([], coverage)], WINDOW).rows[0]?.produced).toEqual(GAP);
  });

  it('accepts the largest safe total and rejects the next one', () => {
    const largest = produced('a', Number.MAX_SAFE_INTEGER);
    expect(foundryFlow([snapshot([largest])], WINDOW).rows[0]?.produced).toEqual(
      known(Number.MAX_SAFE_INTEGER),
    );
    expect(errorCode(() => foundryFlow([snapshot([largest, produced('b', 1)])], WINDOW))).toBe(
      'arithmetic-overflow',
    );
  });
});

describe('siegeRatios', () => {
  it('counts one engagement once across several recipients', () => {
    const result = siegeRatios(
      [
        snapshot([report('a'), report('b', { recipientId: 'private-second' })]),
        snapshot([report('c', { recipientId: 'private-third', atMs: 1_900 })]),
      ],
      WINDOW,
    );
    const ratio = { kind: 'ratio.known', numerator: 350, denominator: 200, value: 1.75 };
    expect(result.engagements).toEqual(known(1));
    expect(result.rows).toEqual([
      {
        ordinal: 1,
        engagedAtMs: 1_500,
        attackersCommitted: { kind: 'amount.known', cellsMinor: 350 },
        fortifiedDefense: { kind: 'amount.known', cellsMinor: 200 },
        ratio,
      },
    ]);
    expect(result.pooled).toEqual(ratio);
  });

  it('pools values instead of averaging ratios', () => {
    const result = siegeRatios(
      [
        snapshot([
          report('a', {
            engagementId: 'one',
            attackersCommitted: worth(100),
            fortifiedDefense: worth(100),
          }),
          report('b', {
            engagementId: 'two',
            attackersCommitted: worth(100),
            fortifiedDefense: worth(300),
          }),
        ]),
      ],
      WINDOW,
    );
    expect(result.pooled).toEqual({
      kind: 'ratio.known',
      numerator: 200,
      denominator: 400,
      value: 0.5,
    });
  });

  it('assigns the window from the engagement instant', () => {
    const input = [
      snapshot([
        report('late', { engagementId: 'inside', atMs: 50_000 }),
        report('start', { engagementId: 'start', engagedAtMs: 1_000 }),
        report('old', { engagementId: 'outside', engagedAtMs: 999 }),
        report('end', { engagementId: 'end', engagedAtMs: 2_000, atMs: 2_000 }),
      ]),
    ];
    const result = siegeRatios(input, WINDOW);
    expect(result.rows.map((row) => row.engagedAtMs)).toEqual([1_000, 1_500]);
  });

  it.each<[string, Partial<SiegeReported>]>([
    ['unobserved attackers', { attackersCommitted: null }],
    ['unobserved defense', { fortifiedDefense: null }],
    [
      'one unpriced line',
      {
        attackersCommitted: [...ATTACKERS, { itemClass: 'module', quantity: 1, unitCellsMinor: null }],
      },
    ],
  ])('keeps the ratio unknown with %s', (_label, overrides) => {
    const result = siegeRatios([snapshot([report('a', overrides)])], WINDOW);
    const unknown = { kind: 'ratio.unknown', reason: 'incomplete-valuation' };
    expect(result.rows[0]?.ratio).toEqual(unknown);
    expect(result.pooled).toEqual(unknown);
    expect(result.rows[0]?.ratio).not.toHaveProperty('value');
  });

  it('keeps the pooled ratio unknown when one engagement is incomplete', () => {
    const result = siegeRatios(
      [
        snapshot([
          report('a', { engagementId: 'one' }),
          report('b', { engagementId: 'two', fortifiedDefense: null }),
        ]),
      ],
      WINDOW,
    );
    expect(result.rows[0]?.ratio.kind).toBe('ratio.known');
    expect(result.pooled).toEqual({
      kind: 'ratio.unknown',
      reason: 'incomplete-valuation',
    });
  });

  it('distinguishes a known zero numerator from a zero denominator', () => {
    const zero = siegeRatios([snapshot([report('a', { attackersCommitted: [] })])], WINDOW);
    expect(zero.rows[0]?.ratio).toEqual({
      kind: 'ratio.known',
      numerator: 0,
      denominator: 200,
      value: 0,
    });

    const undefended = siegeRatios([snapshot([report('a', { fortifiedDefense: [] })])], WINDOW);
    expect(undefended.rows[0]?.fortifiedDefense).toEqual({
      kind: 'amount.known',
      cellsMinor: 0,
    });
    expect(undefended.rows[0]?.ratio).toEqual({
      kind: 'ratio.unknown',
      reason: 'zero-denominator',
    });
    expect(undefended.pooled).toEqual({
      kind: 'ratio.unknown',
      reason: 'zero-denominator',
    });
  });

  it('accepts an explicit price of zero as a complete valuation', () => {
    const result = siegeRatios([snapshot([report('a', { attackersCommitted: worth(0) })])], WINDOW);
    expect(result.rows[0]?.attackersCommitted).toEqual({
      kind: 'amount.known',
      cellsMinor: 0,
    });
  });

  it('lets a complete report resolve partial reports in any order', () => {
    const partial = report('a', {
      attackersCommitted: [
        { itemClass: 'warship', quantity: 3, unitCellsMinor: 100 },
        { itemClass: 'armament', quantity: 10, unitCellsMinor: null },
      ],
    });
    const blind = report('b', { attackersCommitted: null, fortifiedDefense: null });
    const complete = report('c');
    const orders = [
      [partial, blind, complete],
      [complete, partial, blind],
      [blind, complete, partial],
    ];
    for (const events of orders) {
      const result = siegeRatios([snapshot(events)], WINDOW);
      expect(result.pooled).toMatchObject({ numerator: 350, denominator: 200 });
    }
  });

  it('never adds two partial reports into a complete value', () => {
    const result = siegeRatios(
      [
        snapshot([
          report('a', { attackersCommitted: null }),
          report('b', {
            attackersCommitted: [{ itemClass: 'warship', quantity: 1, unitCellsMinor: null }],
          }),
        ]),
      ],
      WINDOW,
    );
    expect(result.rows[0]?.attackersCommitted).toEqual({
      kind: 'amount.unknown',
      reason: 'incomplete-valuation',
    });
  });

  it.each<[string, Partial<SiegeReported>]>([
    ['attacker totals', { attackersCommitted: worth(351) }],
    ['defense totals', { fortifiedDefense: worth(199) }],
    ['engagement instants', { engagedAtMs: 1_501 }],
    [
      'a priced subtotal above the full value',
      {
        attackersCommitted: [...worth(351), { itemClass: 'module', quantity: 1, unitCellsMinor: null }],
      },
    ],
  ])('rejects recipients that disagree on %s', (_label, overrides) => {
    const first = report('a');
    const second = report('b', overrides);
    for (const events of [
      [first, second],
      [second, first],
    ]) {
      expect(errorCode(() => siegeRatios([snapshot(events)], WINDOW))).toBe('conflicting-engagement');
    }
  });

  it('separates an empty covered window from a coverage gap', () => {
    const quiet = siegeRatios([snapshot([])], WINDOW);
    expect(quiet.engagements).toEqual(known(0));
    expect(quiet.pooled).toEqual({ kind: 'ratio.unknown', reason: 'no-observation' });

    const partial = siegeRatios([snapshot([report('a')], [])], WINDOW);
    expect(partial.engagements).toEqual(GAP);
    expect(partial.rows).toHaveLength(1);
    expect(partial.pooled).toEqual({ kind: 'ratio.unknown', reason: 'coverage-gap' });
  });

  it('breaks equal instants by engagement identifier', () => {
    const first = report('x', { engagementId: 'alpha', attackersCommitted: worth(1) });
    const second = report('y', { engagementId: 'beta', attackersCommitted: worth(2) });
    const forward = siegeRatios([snapshot([first, second])], WINDOW);
    const backward = siegeRatios([snapshot([second, first])], WINDOW);
    expect(backward).toEqual(forward);
    expect(forward.rows.map((row) => row.ordinal)).toEqual([1, 2]);
    expect(forward.rows[0]?.attackersCommitted).toEqual({
      kind: 'amount.known',
      cellsMinor: 1,
    });
  });

  it('rejects products and pooled sums outside the safe range', () => {
    const product = report('a', {
      attackersCommitted: [{ itemClass: 'warship', quantity: Number.MAX_SAFE_INTEGER, unitCellsMinor: 2 }],
    });
    expect(errorCode(() => siegeRatios([snapshot([product])], WINDOW))).toBe('arithmetic-overflow');

    const large = report('b', {
      engagementId: 'one',
      attackersCommitted: worth(Number.MAX_SAFE_INTEGER),
    });
    const small = report('c', { engagementId: 'two', attackersCommitted: worth(1) });
    expect(errorCode(() => siegeRatios([snapshot([large, small])], WINDOW))).toBe('arithmetic-overflow');
  });
});

describe('personnelFlow', () => {
  it('assigns events to half-open periods and shortens the last one', () => {
    const flow = personnelFlow(
      [
        snapshot([
          capsules('a', 0, 2),
          capsules('b', 399, 3),
          capsules('c', 400, 5),
          died('d', 799, 7),
          died('e', 999, 11),
          died('f', 1_000, 13),
          appointed('g', 'diplomatic', 800),
          appointed('h', 'militarist', 801),
        ]),
      ],
      { startMs: 0, endMs: 1_000 },
      400,
    );
    expect(flow.rows).toEqual([
      {
        startMs: 0,
        endMs: 400,
        capsulesOpened: known(5),
        deaths: known(0),
        governorAppointments: known(0),
      },
      {
        startMs: 400,
        endMs: 800,
        capsulesOpened: known(5),
        deaths: known(7),
        governorAppointments: known(0),
      },
      {
        startMs: 800,
        endMs: 1_000,
        capsulesOpened: known(0),
        deaths: known(11),
        governorAppointments: known(2),
      },
    ]);
  });

  it('aligns periods with the window start', () => {
    const flow = personnelFlow(
      [snapshot([capsules('a', 1_049, 1), capsules('b', 1_050, 2)])],
      { startMs: 950, endMs: 1_150 },
      100,
    );
    expect(flow.rows.map((row) => row.capsulesOpened)).toEqual([known(1), known(2)]);
  });

  it('tracks coverage separately by period and stream', () => {
    const coverage: readonly Coverage[] = [
      { stream: 'personnel', startMs: 1_000, endMs: 1_500 },
      { stream: 'governance', startMs: 1_500, endMs: 2_000 },
    ];
    const flow = personnelFlow([snapshot([], coverage)], WINDOW, 500);
    expect(flow.rows).toEqual([
      {
        startMs: 1_000,
        endMs: 1_500,
        capsulesOpened: known(0),
        deaths: known(0),
        governorAppointments: GAP,
      },
      {
        startMs: 1_500,
        endMs: 2_000,
        capsulesOpened: GAP,
        deaths: GAP,
        governorAppointments: known(0),
      },
    ]);
  });

  it('uses one shortened row when the period exceeds the window', () => {
    const flow = personnelFlow([snapshot([])], WINDOW, Number.MAX_SAFE_INTEGER);
    expect(flow.rows).toHaveLength(1);
    expect(flow.rows[0]).toMatchObject(WINDOW);
  });

  it('places events exactly near the end of the safe clock range', () => {
    const endMs = Number.MAX_SAFE_INTEGER;
    const flow = personnelFlow(
      [snapshot([capsules('a', endMs - 1, 1)], [])],
      { startMs: endMs - 4, endMs },
      2,
    );
    expect(flow.rows.map((row) => [row.startMs, row.endMs])).toEqual([
      [endMs - 4, endMs - 2],
      [endMs - 2, endMs],
    ]);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])('rejects the period %s', (periodMs) => {
    expect(errorCode(() => personnelFlow([], WINDOW, periodMs))).toBe('invalid-period');
  });

  it('enforces the row limit at its exact boundary', () => {
    const allowed = personnelFlow([], { startMs: 0, endMs: MAX_PERIODS }, 1);
    expect(allowed.rows).toHaveLength(MAX_PERIODS);
    expect(errorCode(() => personnelFlow([], { startMs: 0, endMs: MAX_PERIODS + 1 }, 1))).toBe(
      'invalid-period',
    );
  });
});

describe('governorShares', () => {
  it('returns exact shares and a strict majority', () => {
    const result = governorShares(
      [snapshot([appointed('a', 'diplomatic'), appointed('b', 'diplomatic'), appointed('c', 'civic')])],
      WINDOW,
    );
    expect(result.appointments).toEqual(known(3));
    expect(result.rows[0]).toEqual({
      archetype: 'diplomatic',
      appointments: known(2),
      share: { kind: 'ratio.known', numerator: 2, denominator: 3, value: 2 / 3 },
    });
    expect(result.rows[2]?.share).toEqual({
      kind: 'ratio.known',
      numerator: 0,
      denominator: 3,
      value: 0,
    });
    expect(result.dominant).toEqual({ kind: 'dominance.archetype', archetype: 'diplomatic' });
  });

  it('finds no dominant archetype at exactly half', () => {
    const result = governorShares(
      [
        snapshot([
          appointed('a', 'militarist'),
          appointed('b', 'militarist'),
          appointed('c', 'diplomatic'),
          appointed('d', 'civic'),
        ]),
      ],
      WINDOW,
    );
    expect(result.rows[0]?.share).toMatchObject({ value: 0.5 });
    expect(result.dominant).toEqual({ kind: 'dominance.none' });
  });

  it('keeps catalogue order for ties whatever the input order', () => {
    const events = [
      appointed('a', 'scientific'),
      appointed('b', 'industrialist'),
      appointed('c', 'militarist'),
    ];
    const expected = ['militarist', 'industrialist', 'scientific', 'mercantile', 'civic', 'diplomatic'];
    for (const ordered of [events, [...events].reverse()]) {
      const result = governorShares([snapshot(ordered)], WINDOW);
      expect(result.rows.map((row) => row.archetype)).toEqual(expected);
    }
  });

  it('counts repeated appointments of one governor as separate appointments', () => {
    const result = governorShares(
      [snapshot([appointed('a', 'diplomatic', 1_100), appointed('b', 'diplomatic', 1_200)])],
      WINDOW,
    );
    expect(result.appointments).toEqual(known(2));
  });

  it('excludes appointments at the window end', () => {
    const result = governorShares(
      [snapshot([appointed('a', 'diplomatic', 1_000), appointed('b', 'militarist', 2_000)])],
      WINDOW,
    );
    expect(result.appointments).toEqual(known(1));
    expect(result.dominant).toEqual({ kind: 'dominance.archetype', archetype: 'diplomatic' });
  });

  it('keeps shares unknown when no appointment was made', () => {
    const result = governorShares([snapshot([])], WINDOW);
    expect(result.appointments).toEqual(known(0));
    expect(result.dominant).toEqual({
      kind: 'dominance.unknown',
      reason: 'no-observation',
    });
    for (const row of result.rows) {
      expect(row.appointments).toEqual(known(0));
      expect(row.share).toEqual({ kind: 'ratio.unknown', reason: 'no-observation' });
    }
  });

  it('hides partial counts and partial ranking behind a coverage gap', () => {
    const result = governorShares([snapshot([appointed('a', 'scientific')], [])], WINDOW);
    expect(result.appointments).toEqual(GAP);
    expect(result.dominant).toEqual({ kind: 'dominance.unknown', reason: 'coverage-gap' });
    expect(result.rows.map((row) => row.archetype)).toEqual([...GOVERNOR_ARCHETYPES]);
    for (const row of result.rows) {
      expect(row.appointments).toEqual(GAP);
      expect(row.share).toEqual({ kind: 'ratio.unknown', reason: 'coverage-gap' });
    }
  });
});

describe('shared guarantees', () => {
  const events: readonly FieldEvent[] = [
    produced('private-event-1', 2),
    report('private-event-2'),
    report('private-event-3', { recipientId: 'private-second' }),
    capsules('private-event-4', 1_100, 3),
    died('private-event-5', 1_200, 1),
    appointed('private-event-6', 'industrialist'),
  ];

  const measureAll = (snapshots: readonly FieldSnapshot[]) => [
    foundryFlow(snapshots, WINDOW),
    siegeRatios(snapshots, WINDOW),
    personnelFlow(snapshots, WINDOW, 250),
    governorShares(snapshots, WINDOW),
  ];

  it('returns the same result for any event order or snapshot split', () => {
    const expected = measureAll([snapshot(events)]);
    for (let shift = 0; shift < events.length; shift += 1) {
      const rotated = [...events.slice(shift), ...events.slice(0, shift)];
      expect(measureAll([snapshot(rotated)])).toEqual(expected);
      expect(measureAll([snapshot(events.slice(shift)), snapshot(events.slice(0, shift))])).toEqual(
        expected,
      );
    }
  });

  it('reads frozen snapshots without mutation', () => {
    const input = deepFreeze([snapshot(structuredClone(events), structuredClone(FULL_COVERAGE))]);
    const before = JSON.stringify(input);
    expect(measureAll(input)).toEqual(measureAll(input));
    expect(JSON.stringify(input)).toBe(before);
  });

  it('returns a window detached from the caller object', () => {
    const window = { startMs: 1_000, endMs: 2_000 };
    const result = foundryFlow([], window);
    window.endMs = 9_999;
    expect(result.window).toEqual(WINDOW);
  });

  it('omits every private identifier from outputs', () => {
    expect(JSON.stringify(measureAll([snapshot(events)]))).not.toContain('private-');
  });

  it('omits private identifiers from error messages', () => {
    const input = [snapshot([produced('private-event', 1), produced('private-event', 2)])];
    let message = '';
    try {
      foundryFlow(input, WINDOW);
    } catch (error) {
      message = error instanceof Error ? error.message : '';
    }
    expect(message).not.toBe('');
    expect(message).not.toContain('private-');
  });
});
