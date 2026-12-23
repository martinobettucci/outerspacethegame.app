/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { describe, expect, it } from 'vitest';
import {
  appraise,
  compareCosts,
  dailyIncome,
  estimateQuotes,
  type ExchangePrint,
} from '../../../src/observatory/costBasis.js';

const sale = (id: string, price: number, volume: number, good = 'ore', at = 5): ExchangePrint => ({
  id,
  at,
  give: good,
  take: 'credits',
  given: volume,
  taken: price * volume,
});
const quotes = (prints: readonly ExchangePrint[], min?: number) =>
  estimateQuotes(prints, 'credits', 0, 10, min);
const book = quotes([sale('o', 2, 1), sale('f', 5, 1, 'fuel')]);

describe('estimateQuotes', () => {
  it('reads both orientations, weights by good volume and splits ties at the midpoint', () => {
    const buy: ExchangePrint = { id: 'b', at: 1, give: 'credits', take: 'ore', given: 30, taken: 10 };
    const tie = quotes([sale('a', 5, 10), buy]);
    expect([tie.values.get('ore'), tie.volumes.get('ore'), tie.samples.get('ore'), tie.asOf]).toEqual([
      4, 20, 2, 10,
    ]);
    expect(quotes([sale('a', 2, 1), sale('b', 3, 1), sale('c', 10, 5)]).values.get('ore')).toBe(10);
    const decimal = quotes([sale('a', 1, 0.1), sale('b', 2, 0.2), sale('c', 4, 0.3)]);
    expect(decimal.values.get('ore')).toBeCloseTo(3, 12);
  });
  it('is independent of input order and does not mutate it', () => {
    const [a, b, c] = [sale('a', 1, 0.1), sale('b', 7, 0.7, 'fuel'), sale('c', 3, 0.2)];
    const expected = quotes([a, b, c]);
    for (const order of [
      [a, c, b],
      [b, a, c],
      [b, c, a],
      [c, a, b],
      [c, b, a],
    ]) {
      const result = quotes(Object.freeze(order));
      expect(result).toEqual(expected);
      expect([...result.values.keys()]).toEqual(['fuel', 'ore']);
    }
  });
  it('uses a half-open window', () => {
    const result = quotes([
      sale('x', 90, 1, 'ore', -1),
      sale('y', 3, 1, 'ore', 0),
      sale('z', 80, 1, 'ore', 10),
    ]);
    expect([result.values.get('ore'), result.samples.get('ore'), result.excluded]).toEqual([3, 1, 0]);
  });
  it('counts retries once and rejects conflicts in any order, even outside the window', () => {
    const first = sale('a', 2, 1);
    expect(quotes([first, { ...first }, sale('b', 4, 1)])).toEqual(quotes([first, sale('b', 4, 1)]));
    const swapped = { ...first, give: first.take, take: first.give };
    for (const other of [{ ...first, taken: 3 }, { ...first, at: 50 }, swapped]) {
      expect(() => quotes([first, other])).toThrow(/Conflicting.*"a"/);
      expect(() => quotes([other, first])).toThrow(/Conflicting.*"a"/);
    }
  });
  it('ignores barter and withholds sparse prices while keeping their evidence', () => {
    const barter: ExchangePrint = { id: 'x', at: 1, give: 'ore', take: 'fuel', given: 1, taken: 9 };
    const self: ExchangePrint = { ...barter, id: 'y', give: 'credits', take: 'credits' };
    const result = quotes([barter, self, sale('a', 2, 1), sale('b', 2, 1), sale('c', 9, 4, 'fuel')], 2);
    expect([...result.values]).toEqual([['ore', 2]]);
    expect([result.samples.get('fuel'), result.volumes.get('fuel'), result.excluded]).toEqual([1, 4, 3]);
  });
  it('rejects malformed prints, options and oversized input', () => {
    const invalid: Partial<ExchangePrint>[] = [
      { id: '' },
      { id: ' ' },
      { id: 'x'.repeat(257) },
      { give: '' },
      { take: '' },
      { at: NaN },
      { at: Infinity },
      { given: 0 },
      { taken: 0 },
      { given: -1 },
      { taken: NaN },
      { given: Infinity },
    ];
    for (const patch of invalid) expect(() => quotes([{ ...sale('a', 2, 1), ...patch }])).toThrow();
    for (const min of [0, 1.5, NaN]) expect(() => quotes([], min)).toThrow(RangeError);
    expect(() => estimateQuotes([], 'credits', 5, 5)).toThrow(RangeError);
    expect(() => estimateQuotes([], '', 0, 5)).toThrow(TypeError);
    expect(() => quotes(new Array(1_000_001))).toThrow(RangeError);
    expect(() => quotes(new Array(1))).toThrow(TypeError);
  });
  it('refuses overflowing or vanishing arithmetic', () => {
    expect(() => quotes([{ ...sale('a', 1, 1), given: 1e-308, taken: 1e308 }])).toThrow(RangeError);
    expect(() => quotes([{ ...sale('a', 1, 1), given: 1e308, taken: 1e-308 }])).toThrow(RangeError);
    expect(() => quotes([sale('a', 1, 1e308), sale('b', 1, 1e308)])).toThrow(RangeError);
  });
});

describe('appraise and compareCosts', () => {
  it('accepts zero holdings and reports all missing prices beside the partial sum', () => {
    expect(appraise({ credits: 3, ore: 2, relic: 0 }, book)).toEqual({
      amount: 7,
      unknown: [],
      priced: 7,
    });
    expect(appraise({}, book)).toEqual({ amount: 0, unknown: [], priced: 0 });
    expect(appraise({ zinc: 1, ore: 2, alloy: 1 }, book)).toEqual({
      amount: null,
      unknown: ['alloy', 'zinc'],
      priced: 4,
    });
  });
  it('handles names that collide with Object.prototype', () => {
    const names = ['__proto__', 'constructor', 'toString'];
    const bundle = JSON.parse('{"toString":1,"constructor":3,"__proto__":2}') as Record<string, number>;
    expect(appraise(bundle, book)).toEqual({ amount: null, unknown: names, priced: 0 });
    expect(appraise(bundle, quotes(names.map((name) => sale(name, 2, 1, name)))).amount).toBe(12);
  });
  it('rejects invalid amounts, book prices and overflow', () => {
    for (const ore of [-1, NaN, Infinity, 1.7e308])
      expect(() => appraise({ ore }, book)).toThrow(RangeError);
    expect(() => appraise({ '': 1 }, book)).toThrow(TypeError);
    expect(() => appraise({ ore: 1 }, { ...book, values: new Map([['ore', 0]]) })).toThrow(RangeError);
  });
  it('computes a ratio only when it is defined', () => {
    expect(compareCosts({ ore: 10 }, { fuel: 2 }, book).ratio).toBe(2);
    expect(compareCosts({}, { fuel: 2 }, book).ratio).toBe(0);
    expect(compareCosts({ ore: 1 }, {}, book).ratio).toBeNull();
    const partial = compareCosts({ ore: 1, relic: 1 }, { fuel: 2 }, book);
    expect([partial.ratio, partial.attack.priced, partial.defense.amount]).toEqual([null, 2, 10]);
  });
});

describe('dailyIncome', () => {
  const profit = { gain: { ore: 5 }, expense: { credits: 4 }, days: 2 };
  const loss = { gain: { credits: 1 }, expense: { ore: 10 }, days: 3 };
  it('pools profits and losses over exposure, in any order', () => {
    const result = dailyIncome([profit, loss], book);
    expect(result).toEqual({ net: -13, days: 5, rate: -2.6, included: 2, excluded: 0, missing: [] });
    expect(dailyIncome([loss, profit], book)).toEqual(result);
  });
  it('leaves out unexposed episodes together with their missing prices', () => {
    const idle = { gain: { relic: 1 }, expense: {}, days: 0 };
    expect(dailyIncome([profit, idle, { ...idle, days: -1 }], book)).toEqual({
      net: 6,
      days: 2,
      rate: 3,
      included: 1,
      excluded: 2,
      missing: [],
    });
    expect(dailyIncome([idle], book)).toMatchObject({ net: null, days: 0, rate: null, excluded: 1 });
  });
  it('distinguishes an observed zero from a cohort with missing prices', () => {
    expect(dailyIncome([{ gain: {}, expense: {}, days: 1 }], book)).toMatchObject({ net: 0, rate: 0 });
    const gap = { gain: { zinc: 1 }, expense: { alloy: 1, zinc: 2 }, days: 1 };
    expect(dailyIncome([profit, gap], book)).toEqual({
      net: null,
      days: 3,
      rate: null,
      included: 2,
      excluded: 0,
      missing: ['alloy', 'zinc'],
    });
  });
  it('rejects malformed episodes, including unexposed ones', () => {
    for (const days of [NaN, Infinity, 5e-324])
      expect(() => dailyIncome([{ ...profit, days }], book)).toThrow(RangeError);
    expect(() => dailyIncome([{ gain: { ore: -1 }, expense: {}, days: 0 }], book)).toThrow(RangeError);
  });
});
