/** @verifies docs/BACKLOG.md#O6-19 | docs/OVERHAUL.md §O6.19 | docs/BALANCE_LOG.md §18 | docs/GAME_BOOK.md §10/12 | docs/GAME_BIBLE.md §3 | docs/POP_V2_PLAN.md | docs/DESIGN_GUIDE.md §3.2-v2 */
import { describe, expect, it } from 'vitest';
import { LANES, MAX_AMOUNT, MAX_DAYS, runBlockade } from './blockade.js';
import type { Lane, StressCase } from './blockade.js';

type Amounts = Record<Lane, number>;
const lanes = (parts: number, meals: number, fleet: number): Amounts => ({ parts, meals, fleet });
const all = (amount: number): Amounts => lanes(amount, amount, amount);
const total = (amounts: Amounts): number => amounts.parts + amounts.meals + amounts.fleet;
const never = { parts: null, meals: null, fleet: null };

const base: StressCase = {
  days: 1,
  initial: 0,
  shipments: [],
  demand: all(4),
  buffers: all(0),
  strategy: ['parts', 'meals', 'fleet'],
  capacities: all(10),
};
const run = (patch: Partial<StressCase>) => runBlockade({ ...base, ...patch });
const expectClose = (actual: Amounts, expected: Amounts): void => {
  for (const lane of LANES) expect(actual[lane], lane).toBeCloseTo(expected[lane], 6);
};

/** Seeded generator: random-looking cases that are identical on every run. */
const randomCase = (seed: number): StressCase => {
  let state = seed;
  const next = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const amount = (max: number): number => (next() < 0.15 ? 0 : 0.01 + next() * max);
  const capacities = lanes(amount(30), amount(30), amount(30));
  const policies: StressCase['strategy'][] = ['balanced', ['meals', 'fleet', 'parts'], LANES];
  return {
    days: 1 + Math.floor(next() * 12),
    initial: amount(40),
    shipments: Array.from({ length: 8 }, () => amount(40)),
    demand: lanes(amount(15), amount(15), amount(15)),
    buffers: lanes(next() * capacities.parts, next() * capacities.meals, next() * capacities.fleet),
    strategy: policies[seed % policies.length] ?? 'balanced',
    capacities,
  };
};

describe('zero thresholds and capacity edges', () => {
  it('leaves silicon raw when nothing is demanded', () => {
    const report = run({ initial: 5, demand: all(0) });
    expect(report).toMatchObject({ rawEnd: 5, finalBuffers: all(0), firstShort: never });
    expect(report.timeline[0]?.fraction).toEqual(all(1));
  });

  it('returns the opening state for an empty horizon', () => {
    const report = run({ days: 0, initial: 7, buffers: lanes(1, 2, 3) });
    expect(report).toMatchObject({ rawEnd: 7, finalBuffers: lanes(1, 2, 3), timeline: [] });
  });

  it('cannot serve through a lane without capacity', () => {
    const report = run({ initial: 10, demand: lanes(4, 0, 0), capacities: lanes(0, 10, 10) });
    expect(report).toMatchObject({ rawEnd: 10, missed: lanes(4, 0, 0), served: all(0) });
    expect(report.firstShort).toEqual({ ...never, parts: 0 });
  });

  it('lets others bank what a bottlenecked lane cannot absorb', () => {
    const report = run({ initial: 20, demand: lanes(10, 2, 0), capacities: lanes(6, 5, 5) });
    expect(report).toMatchObject({ served: lanes(6, 2, 0), missed: lanes(4, 0, 0) });
    expect(report).toMatchObject({ rawEnd: 9, finalBuffers: lanes(0, 3, 0) });
  });

  it('treats a buffer equal to demand as a full ration, then runs short', () => {
    expect(run({ days: 2, buffers: all(4) }).firstShort).toEqual(all(1));
  });
});

describe('ordered policies', () => {
  it('protects lanes in order without hoarding while another goes short', () => {
    const report = run({ initial: 10, strategy: ['meals', 'fleet', 'parts'] });
    expect(report).toMatchObject({ rawEnd: 0, served: lanes(2, 4, 4), finalBuffers: all(0) });
  });

  it('banks to capacity, keeps the surplus raw and replenishes in priority order', () => {
    const { timeline } = run({ days: 2, initial: 30, shipments: [5] });
    expect(timeline[0]).toMatchObject({ raw: 5, buffers: all(6), missed: all(0) });
    expect(timeline[1]).toMatchObject({ raw: 0, buffers: lanes(6, 3, 2), missed: all(0) });
  });
});

describe('balanced policy', () => {
  const fair: Partial<StressCase> = { strategy: 'balanced', demand: all(10), capacities: all(100) };
  const rations: [string, Partial<StressCase>, Amounts][] = [
    ['raises the least covered lanes', { initial: 6, buffers: lanes(8, 2, 0) }, lanes(8, 4, 4)],
    ['adds nothing to a full ration', { initial: 10, buffers: lanes(15, 0, 0) }, lanes(10, 5, 5)],
    ['equalises fractions, not mass', { initial: 14, demand: lanes(10, 20, 40) }, lanes(2, 4, 8)],
    ['goes around a capped lane', { initial: 12, capacities: lanes(2, 20, 20) }, lanes(2, 5, 5)],
    ['splits ties into equal fractional shares', { initial: 1 }, all(1 / 3)],
  ];
  it.each(rations)('%s', (_label, patch, served) => {
    expectClose(run({ ...fair, ...patch }).served, served);
  });

  it('banks equal days of cover', () => {
    const report = run({ ...fair, initial: 18, demand: lanes(1, 2, 3) });
    expectClose(report.finalBuffers, lanes(2, 4, 6));
  });

  it('matches an independent bisection of the max-min optimum', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const input: StressCase = { ...randomCase(seed), strategy: 'balanced', days: 1, shipments: [] };
      const { demand, buffers, capacities, initial } = input;
      const held = (level: number, lane: Lane): number =>
        Math.max(buffers[lane], Math.min(level * demand[lane], capacities[lane]));
      let [low, high] = [0, 1];
      for (let step = 0; step < 60; step += 1) {
        const middle = (low + high) / 2;
        const cost = LANES.reduce((sum, lane) => sum + held(middle, lane) - buffers[lane], 0);
        if (cost <= initial) low = middle;
        else high = middle;
      }
      const best = (lane: Lane): number => Math.min(demand[lane], held(low, lane));
      expectClose(runBlockade(input).served, lanes(best('parts'), best('meals'), best('fleet')));
    }
  });
});

describe('invariants', () => {
  it('conserves silicon, respects capacities and never hoards during a shortage', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const input = randomCase(seed);
      const { demand, capacities } = input;
      let balance = input.initial + total(input.buffers);
      let previous: Amounts = input.buffers;
      for (const { day, raw, buffers, served, missed } of runBlockade(input).timeline) {
        balance += (input.shipments[day] ?? 0) - total(served);
        expect(raw + total(buffers)).toBeCloseTo(balance, 6);
        expect(raw).toBeGreaterThanOrEqual(0);
        const reachable = (lane: Lane): number => Math.min(demand[lane], capacities[lane]);
        const starved = LANES.some((lane) => served[lane] < reachable(lane) - 1e-6);
        if (starved) expect(raw).toBeCloseTo(0, 6);
        for (const lane of LANES) {
          expect(served[lane] + missed[lane]).toBeCloseTo(demand[lane], 6);
          expect(buffers[lane]).toBeGreaterThanOrEqual(0);
          expect(buffers[lane]).toBeLessThanOrEqual(capacities[lane]);
          const untouched = Math.max(0, previous[lane] - demand[lane]);
          if (starved) expect(buffers[lane]).toBeCloseTo(untouched, 6);
        }
        previous = buffers;
      }
    }
  });

  it('does not report a shortage caused only by decimal rounding', () => {
    const report = run({ initial: 0.3, demand: all(0.1) });
    expect(report).toMatchObject({ missed: all(0), firstShort: never });
  });

  it('survives a long shortage and recovers when shipments resume', () => {
    const report = run({
      days: 8,
      shipments: [0, 0, 0, 0, 0, 10, 4, 4],
      demand: lanes(2, 1, 1),
      buffers: lanes(4, 2, 2),
      capacities: lanes(8, 4, 4),
      strategy: 'balanced',
    });
    expect(report.firstShort).toEqual(all(2));
    expect(report.timeline.map((day) => day.fraction.meals)).toEqual([1, 1, 0, 0, 0, 1, 1, 1]);
    expectClose(report.missed, lanes(6, 3, 3));
    expectClose(report.served, lanes(10, 5, 5));
    expectClose(report.finalBuffers, lanes(3, 1.5, 1.5));
  });

  it('is repeatable and leaves the input untouched', () => {
    const input = randomCase(7);
    const before = JSON.stringify(input);
    expect(runBlockade(input)).toEqual(runBlockade(input));
    expect(JSON.stringify(input)).toBe(before);
  });
});

const refused: [string, unknown][] = [
  ['a missing case', null],
  ['negative days', { ...base, days: -1 }],
  ['fractional days', { ...base, days: 1.5 }],
  ['an unbounded horizon', { ...base, days: MAX_DAYS + 1 }],
  ['a negative stock', { ...base, initial: -1 }],
  ['an excessive stock', { ...base, initial: MAX_AMOUNT * 2 }],
  ['a NaN shipment', { ...base, shipments: [0, NaN] }],
  ['a hole in shipments', { ...base, shipments: new Array<number>(2) }],
  ['a missing lane', { ...base, demand: { parts: 1, meals: 1 } }],
  ['a demand too small to resolve', { ...base, demand: all(1e-9) }],
  ['an infinite capacity', { ...base, capacities: all(Infinity) }],
  ['a buffer above its capacity', { ...base, buffers: all(11) }],
  ['a duplicate priority', { ...base, strategy: ['parts', 'parts', 'meals'] }],
  ['an incomplete priority', { ...base, strategy: ['parts', 'meals'] }],
  ['an unknown policy', { ...base, strategy: 'fair' }],
];
it.each(refused)('refuses %s', (_label, input) => {
  expect(() => runBlockade(input as StressCase)).toThrow(/must/);
});
