/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  observeSupply,
  type Census,
  type Registration,
  type SupplyInput,
  type SupplyReport,
  type UnavailableReason,
} from '../../../src/observatory/moneySupply.js';

const UNIVERSE = 'orion';
const FROM = 100;
const UNTIL = 200;

function world(
  id: string,
  at: number,
  deposits: Readonly<Record<string, number>>,
  universe = UNIVERSE,
): Registration {
  return { universe, id, at, deposits };
}

function census(at: number, cells: number, residents: number, overrides: Partial<Census> = {}): Census {
  return { universe: UNIVERSE, at, cells, residents, complete: true, ...overrides };
}

function observe(overrides: Partial<SupplyInput> = {}): SupplyReport {
  return observeSupply({
    universe: UNIVERSE,
    worlds: [],
    from: FROM,
    until: UNTIL,
    opening: census(FROM, 1000, 10),
    closing: census(UNTIL, 1000, 10),
    ...overrides,
  });
}

/** Observes a money supply going from one amount to another, 10 residents. */
function observeCells(before: number, after: number, tolerancePercent = 20): SupplyReport {
  return observe({
    opening: census(FROM, before, 10),
    closing: census(UNTIL, after, 10),
    tolerancePercent,
  });
}

function known<T>(value: T): { available: true; value: T } {
  return { available: true, value };
}

function missing(reason: UnavailableReason): { available: false; reason: UnavailableReason } {
  return { available: false, reason };
}

/** Lets a test pass what an unchecked JSON source could contain. */
function untyped<T>(value: unknown): T {
  return value as T;
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) {
    return [[...items]];
  }
  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  );
}

describe('registered deposits', () => {
  it('counts worlds and totals each resource in name order', () => {
    const report = observe({
      worlds: [world('a', 110, { water: 5, iron: 1.5 }), world('b', 120, { iron: 2.25 })],
    });
    expect(report.registeredWorlds).toEqual(known(2));
    expect(report.deposits).toEqual(
      known([
        { resource: 'iron', tonnes: '3.75' },
        { resource: 'water', tonnes: '5' },
      ]),
    );
  });

  it('includes the first tick and excludes the last', () => {
    const report = observe({
      worlds: [
        world('early', 99, { iron: 1 }),
        world('first', 100, { iron: 10 }),
        world('last', 199, { iron: 100 }),
        world('late', 200, { iron: 1000 }),
      ],
    });
    expect(report.registeredWorlds).toEqual(known(2));
    expect(report.deposits).toEqual(known([{ resource: 'iron', tonnes: '110' }]));
  });

  it('reports an empty period as a known zero, not as a gap', () => {
    const report = observe();
    expect(report.registeredWorlds).toEqual(known(0));
    expect(report.deposits).toEqual(known([]));
  });

  it('counts duplicate rows once, whatever their key order', () => {
    const report = observe({
      worlds: [
        world('a', 110, { iron: 1, water: 2 }),
        world('a', 110, { water: 2, iron: 1 }),
        world('a', 110, { water: 2, iron: 1, gold: 0 }),
      ],
    });
    expect(report.registeredWorlds).toEqual(known(1));
    expect(report.deposits).toEqual(
      known([
        { resource: 'iron', tonnes: '1' },
        { resource: 'water', tonnes: '2' },
      ]),
    );
  });

  it.each([
    ['another quantity', world('a', 110, { iron: 2 })],
    ['another date', world('a', 111, { iron: 1 })],
    ['a date outside the period', world('a', 99, { iron: 1 })],
  ])('refuses one id registered with %s', (_label, rival) => {
    const report = observe({ worlds: [world('a', 110, { iron: 1 }), rival] });
    expect(report.registeredWorlds).toEqual(missing('conflicting-registration'));
    expect(report.deposits).toEqual(missing('conflicting-registration'));
  });

  it('is identical for every permutation of the rows', () => {
    const rows = [
      world('a', 110, { iron: 1e16, water: 0.1 }),
      world('b', 120, { iron: 0.000001 }),
      world('c', 130, { water: 0.2, iron: 0.3 }),
      world('c', 130, { iron: 0.3, water: 0.2 }),
      world('d', 140, { iron: 7 }, 'vega'),
    ];
    const orders = permutations(rows);
    expect(orders).toHaveLength(120);
    for (const worlds of orders) {
      const report = observe({ worlds });
      expect(report.registeredWorlds).toEqual(known(3));
      expect(report.deposits).toEqual(
        known([
          { resource: 'iron', tonnes: '10000000000000000.300001' },
          { resource: 'water', tonnes: '0.3' },
        ]),
      );
    }
  });

  it('gives the same reason for every permutation of several faults', () => {
    const rows = [
      world('a', 110, { iron: 1 }),
      world('a', 110, { iron: 2 }),
      world('b', 110, { iron: -1 }),
      world('c', Number.NaN, { iron: 1 }),
    ];
    for (const worlds of permutations(rows)) {
      expect(observe({ worlds }).deposits).toEqual(missing('invalid-registration-date'));
    }
  });

  it('does not lose microtonnes next to very large quantities', () => {
    const huge = observe({
      worlds: [world('a', 110, { iron: 1e300 }), world('b', 110, { iron: 1e300 })],
    });
    expect(huge.deposits).toEqual(known([{ resource: 'iron', tonnes: `2${'0'.repeat(300)}` }]));

    const mixed = observe({
      worlds: [world('a', 110, { iron: Number.MAX_SAFE_INTEGER }), world('b', 110, { iron: 0.000001 })],
    });
    expect(mixed.deposits).toEqual(known([{ resource: 'iron', tonnes: '9007199254740991.000001' }]));
  });

  it('rounds each quantity to the nearest microtonne', () => {
    const report = observe({
      worlds: [world('a', 110, { below: 0.0000004, half: 0.0000005, above: 0.0000014 })],
    });
    expect(report.deposits).toEqual(
      known([
        { resource: 'above', tonnes: '0.000001' },
        { resource: 'half', tonnes: '0.000001' },
      ]),
    );
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, '5', null, 5n, {}])(
    'refuses the deposit quantity %s',
    (quantity) => {
      const worlds = [
        world('sound', 110, { iron: 1 }),
        world('broken', 120, { iron: untyped<number>(quantity) }),
      ];
      expect(observe({ worlds }).deposits).toEqual(missing('invalid-deposit-quantity'));
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, 110.5, 2 ** 53, '110', null])(
    'refuses the registration date %s',
    (at) => {
      const worlds = [world('a', untyped<number>(at), { iron: 1 })];
      expect(observe({ worlds }).registeredWorlds).toEqual(missing('invalid-registration-date'));
    },
  );

  it.each([
    ['a null row', null],
    ['a row without universe', { id: 'a', at: 110, deposits: {} }],
    ['an empty id', world('', 110, {})],
    ['array deposits', { ...world('a', 110, {}), deposits: [5] }],
    ['map deposits', { ...world('a', 110, {}), deposits: new Map([['iron', 5]]) }],
  ])('refuses %s', (_label, row) => {
    const report = observe({ worlds: [untyped<Registration>(row)] });
    expect(report.deposits).toEqual(missing('malformed-registration'));
  });

  it('refuses a registry that is not a list', () => {
    const report = observe({ worlds: untyped<Registration[]>(null) });
    expect(report.deposits).toEqual(missing('malformed-registration'));
  });
});

describe('resource names', () => {
  it('treats prototype names as ordinary data', () => {
    const deposits: Record<string, number> = JSON.parse(
      '{"__proto__": 5, "constructor": 2, "toString": 1}',
    );
    const report = observe({
      worlds: [world('a', 110, deposits), world('b', 120, deposits)],
    });
    expect(report.deposits).toEqual(
      known([
        { resource: '__proto__', tonnes: '10' },
        { resource: 'constructor', tonnes: '4' },
        { resource: 'toString', tonnes: '2' },
      ]),
    );
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    expect(typeof {}.toString).toBe('function');
  });

  it('does not count inherited properties', () => {
    const deposits: Record<string, number> = Object.create({ iron: 5 });
    deposits['water'] = 1;
    expect(observe({ worlds: [world('a', 110, deposits)] }).deposits).toEqual(
      known([{ resource: 'water', tonnes: '1' }]),
    );
  });

  it.each([
    ['empty', ''],
    ['padded', ' iron'],
    ['multi-line', 'iron\nforged log line'],
    ['bidirectional', 'iron\u202e'],
    ['oversized', 'x'.repeat(65)],
  ])('refuses an %s name', (_label, name) => {
    const report = observe({ worlds: [world('a', 110, { [name]: 1 })] });
    expect(report.deposits).toEqual(missing('invalid-resource-name'));
  });
});

describe('currency per resident', () => {
  it('measures both ends and the relative drift', () => {
    const report = observe({
      opening: census(FROM, 1000, 10),
      closing: census(UNTIL, 1100, 20),
    });
    expect(report.coverage).toEqual(known('entire-period'));
    expect(report.perResident.opening).toEqual(known('100'));
    expect(report.perResident.closing).toEqual(known('55'));
    expect(report.driftPercent).toEqual(known('-45'));
    expect(report.alert).toEqual(known('below-tolerance'));
  });

  it('finds no drift when currency and population grow together', () => {
    const report = observe({
      opening: census(FROM, 0.1, 3),
      closing: census(UNTIL, 0.3, 9),
      tolerancePercent: 0,
    });
    expect(report.perResident.opening).toEqual(known('0.033333333333'));
    expect(report.driftPercent).toEqual(known('0'));
    expect(report.alert).toEqual(known('within-tolerance'));
  });

  it('keeps the sign of a change lost to cancellation in floating point', () => {
    const rise = observeCells(2 ** 53, 2 ** 53 + 2, 0);
    expect(rise.driftPercent).toEqual(known('0'));
    expect(rise.alert).toEqual(known('above-tolerance'));

    const fall = observeCells(2 ** 53 + 2, 2 ** 53, 0);
    expect(fall.driftPercent).toEqual(known('0'));
    expect(fall.alert).toEqual(known('below-tolerance'));
  });

  it('handles very large supplies', () => {
    const report = observeCells(1e300, 1.2e300);
    expect(report.perResident.opening).toEqual(known(`1${'0'.repeat(299)}`));
    expect(report.driftPercent).toEqual(known('20'));
    expect(report.alert).toEqual(known('within-tolerance'));
  });
});

describe('alert tolerance', () => {
  it.each([
    [1000, 1200, '20', 'within-tolerance'],
    [1000, 1200.000001, '20.0000001', 'above-tolerance'],
    [1000, 1199.999999, '19.9999999', 'within-tolerance'],
    [1000, 800, '-20', 'within-tolerance'],
    [1000, 799.999999, '-20.0000001', 'below-tolerance'],
    [0.1, 0.12, '20', 'within-tolerance'],
    [0.7, 0.84, '20', 'within-tolerance'],
  ])('from %d to %d cells: drift %s, %s', (before, after, percent, level) => {
    const report = observeCells(before, after);
    expect(report.driftPercent).toEqual(known(percent));
    expect(report.alert).toEqual(known(level));
  });

  it('decides on the exact drift even when its display rounds to the threshold', () => {
    const report = observeCells(1_000_000_000, 1_200_000_000.000001);
    expect(report.driftPercent).toEqual(known('20'));
    expect(report.alert).toEqual(known('above-tolerance'));
  });

  it('defaults to 20 percent', () => {
    const opening = census(FROM, 1000, 10);
    expect(observe({ opening, closing: census(UNTIL, 1200, 10) }).alert).toEqual(
      known('within-tolerance'),
    );
    expect(observe({ opening, closing: census(UNTIL, 1201, 10) }).alert).toEqual(known('above-tolerance'));
  });

  it('accepts another tolerance, without rounding it', () => {
    expect(observeCells(1000, 1125, 12.5).alert).toEqual(known('within-tolerance'));
    expect(observeCells(1000, 1125, 12.4999999999).alert).toEqual(known('above-tolerance'));
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, '20', null])(
    'refuses the tolerance %s but keeps the drift',
    (tolerance) => {
      const report = observe({ tolerancePercent: untyped<number>(tolerance) });
      expect(report.driftPercent).toEqual(known('0'));
      expect(report.alert).toEqual(missing('invalid-tolerance'));
    },
  );
});

describe('gaps', () => {
  it('names an absent baseline and keeps what is known', () => {
    const report = observe({ opening: null, worlds: [world('a', 110, { iron: 1 })] });
    expect(report.coverage).toEqual(missing('absent-baseline'));
    expect(report.perResident.opening).toEqual(missing('absent-baseline'));
    expect(report.perResident.closing).toEqual(known('100'));
    expect(report.driftPercent).toEqual(missing('absent-baseline'));
    expect(report.alert).toEqual(missing('absent-baseline'));
    expect(report.registeredWorlds).toEqual(known(1));
  });

  it('names an absent closing census', () => {
    const report = observe({ closing: null });
    expect(report.coverage).toEqual(missing('absent-closing'));
    expect(report.perResident.opening).toEqual(known('100'));
    expect(report.perResident.closing).toEqual(missing('absent-closing'));
    expect(report.driftPercent).toEqual(missing('absent-closing'));
  });

  it('distinguishes an empty population from missing coverage', () => {
    const report = observe({ opening: census(FROM, 1000, 0) });
    expect(report.coverage).toEqual(known('entire-period'));
    expect(report.perResident.opening).toEqual(missing('empty-population'));
    expect(report.driftPercent).toEqual(missing('empty-population'));
  });

  it('does not compute a relative drift from a zero supply', () => {
    const report = observeCells(0, 1000);
    expect(report.perResident.opening).toEqual(known('0'));
    expect(report.driftPercent).toEqual(missing('zero-baseline'));
    expect(report.alert).toEqual(missing('zero-baseline'));
  });

  it.each<[string, Partial<Census>, UnavailableReason]>([
    ['an incomplete census', { complete: false }, 'incomplete-census'],
    ['a census one tick late', { at: FROM + 1 }, 'census-off-boundary'],
    ['a fractional census date', { at: FROM + 0.5 }, 'invalid-census-date'],
    ['an unspecified completeness', { complete: untyped<boolean>('yes') }, 'malformed-census'],
    ['a negative population', { residents: -1 }, 'invalid-population'],
    ['a non-numeric population', { residents: untyped<number>('10') }, 'invalid-population'],
  ])('refuses %s', (_label, overrides, reason) => {
    const report = observe({ opening: census(FROM, 1000, 10, overrides) });
    expect(report.coverage).toEqual(missing(reason));
    expect(report.perResident.opening).toEqual(missing(reason));
    expect(report.driftPercent).toEqual(missing(reason));
  });

  it.each(['1000', null, undefined, Number.NaN, Number.POSITIVE_INFINITY, -1, 10n])(
    'refuses the currency amount %s',
    (cells) => {
      const report = observe({ closing: census(UNTIL, untyped<number>(cells), 10) });
      expect(report.perResident.closing).toEqual(missing('invalid-currency'));
      expect(report.driftPercent).toEqual(missing('invalid-currency'));
    },
  );

  it('keeps the money supply when the registry is refused', () => {
    const report = observe({ worlds: [world('a', 110, { iron: -1 })] });
    expect(report.deposits).toEqual(missing('invalid-deposit-quantity'));
    expect(report.driftPercent).toEqual(known('0'));
  });

  it.each([
    [Number.NaN, UNTIL],
    [FROM, Number.POSITIVE_INFINITY],
    [100.5, UNTIL],
    [FROM, 2 ** 53],
    [FROM, FROM],
    [UNTIL, FROM],
  ])('refuses the period from %d until %d as a whole', (from, until) => {
    const refused = missing('invalid-period');
    expect(observe({ from, until })).toEqual({
      coverage: refused,
      registeredWorlds: refused,
      deposits: refused,
      perResident: { opening: refused, closing: refused },
      driftPercent: refused,
      alert: refused,
    });
  });

  it('refuses an empty universe name', () => {
    expect(observe({ universe: '' }).coverage).toEqual(missing('invalid-universe'));
  });
});

describe('universe isolation', () => {
  it('ignores foreign rows, even malformed or sharing an id', () => {
    const report = observe({
      worlds: [
        world('a', 110, { iron: 1 }),
        world('a', 150, { iron: 999 }, 'vega'),
        world('b', Number.NaN, { iron: -1 }, 'vega'),
      ],
    });
    expect(report.registeredWorlds).toEqual(known(1));
    expect(report.deposits).toEqual(known([{ resource: 'iron', tonnes: '1' }]));
  });

  it('treats a foreign census as absent', () => {
    const foreign = { universe: 'vega' };
    expect(observe({ opening: census(FROM, 1, 1, foreign) }).perResident.opening).toEqual(
      missing('absent-baseline'),
    );
    expect(observe({ closing: census(UNTIL, 1, 1, foreign) }).perResident.closing).toEqual(
      missing('absent-closing'),
    );
  });

  it('exposes neither world nor universe identifiers', () => {
    const sound = world('hidden-world', 110, { iron: 1 });
    const rival = world('hidden-world', 110, { iron: 2 });
    for (const worlds of [[sound], [sound, rival]]) {
      const text = JSON.stringify(observe({ worlds }));
      expect(text).not.toContain('hidden-world');
      expect(text).not.toContain(UNIVERSE);
    }
  });

  it('leaves its input untouched', () => {
    const worlds = Object.freeze([
      Object.freeze(world('b', 120, Object.freeze({ water: 1, iron: 2 }))),
      Object.freeze(world('a', 110, Object.freeze({ iron: 1 }))),
    ]);
    const before = JSON.stringify(worlds);
    observe({ worlds });
    expect(JSON.stringify(worlds)).toBe(before);
  });
});
