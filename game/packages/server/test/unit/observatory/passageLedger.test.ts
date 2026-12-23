/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { describe, expect, it } from 'vitest';
import { passageSummary, type Passage, type TickQuote } from '../../../src/observatory/passageLedger.js';

const DAY = 86_400_000;
const END = 10 * DAY;

/** A one-day transport passage earning 10 cells, on its own vessel. */
const trip = (id: string, over: Partial<Passage> = {}): Passage => ({
  id,
  vessel: `vessel-${id}`,
  from: 'A',
  to: 'B',
  depart: 0,
  land: DAY,
  role: 'transport',
  paid: {},
  collected: { fuel_cells: 10 },
  used: {},
  complete: true,
  ...over,
});
const claim = (id: string, over: Partial<Passage> = {}) => trip(id, { role: 'claimant', ...over });
const cells = (amount: number) => ({ fuel_cells: amount });

function stats(trips: readonly Passage[], quotes: readonly TickQuote[] = []) {
  const result = passageSummary(trips, quotes, 0, END);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

describe('comparison', () => {
  it('divides pooled totals and never averages corridor ratios', () => {
    const result = stats([
      claim('a', { collected: cells(30) }),
      trip('b'),
      claim('c', { from: 'C', to: 'D', land: 4 * DAY }),
      trip('d', { from: 'C', to: 'D', collected: cells(20) }),
    ]);
    expect(result.claimant).toEqual({ passages: 2, profit: 40, days: 5, profitPerDay: 8 });
    expect(result.transport).toEqual({ passages: 2, profit: 30, days: 2, profitPerDay: 15 });
    expect(result.ratio).toBeCloseTo(8 / 15, 12);
    expect(result).toMatchObject({ corridors: 2, included: 4 });
  });

  it('keeps the two directions of a corridor apart', () => {
    const result = stats([claim('a'), trip('b', { from: 'B', to: 'A' })]);
    expect(result).toMatchObject({ ratio: null, included: 0, corridors: 0 });
    expect(result.excluded.unmatched).toBe(2);
    expect(result.claimant).toEqual({ passages: 0, profit: 0, days: 0, profitPerDay: null });
  });

  it.each([0, -5])('excludes corridors whose transport baseline nets %d', (net) => {
    const result = stats([claim('a'), trip('b', { used: cells(10 - net) })]);
    expect(result.excluded.nonPositiveTransport).toBe(2);
    expect(result.ratio).toBeNull();
  });

  it('keeps claimant losses', () => {
    expect(stats([claim('a', { used: cells(15) }), trip('b')]).ratio).toBe(-0.5);
  });
});

describe('valuation', () => {
  const priced = (quotes: readonly TickQuote[], over: Partial<Passage> = {}) =>
    stats([claim('a', { depart: 10, collected: { iron: 2 }, ...over }), trip('b')], quotes);
  const iron = (at: number, unit: number): TickQuote => ({ at, resource: 'iron', unit });

  it('uses the latest rate at or before departure, never a later one', () => {
    expect(priced([iron(11, 1000), iron(10, 4), iron(9, 7)]).claimant.profit).toBe(8);
    expect(priced([iron(11, 1000)]).excluded.unknownRate).toBe(1);
  });

  it('takes the median of simultaneous rates in any order', () => {
    const odd = [iron(5, 9), iron(5, 1), iron(5, 3)];
    expect(priced(odd).claimant.profit).toBe(6);
    expect(priced([...odd].reverse()).claimant.profit).toBe(6);
    expect(priced([iron(5, 5), iron(5, 1)]).claimant.profit).toBe(6);
  });

  it('values all three accounts at departure', () => {
    const quotes = [iron(0, 3), iron(20, 90), { at: 0, resource: 'ore', unit: 4 }];
    const goods = { collected: { iron: 10 }, paid: { iron: 2 }, used: { ore: 1 } };
    expect(priced(quotes, goods).claimant.profit).toBe(20);
  });

  it('fixes fuel cells at one and needs no rate for a zero amount', () => {
    const quotes = [{ at: 0, resource: 'fuel_cells', unit: 50 }];
    expect(priced(quotes, { collected: { fuel_cells: 7, iron: 0 } }).claimant.profit).toBe(7);
  });

  it.each([0, -1, NaN, Infinity])('does not fall back to an older rate past an invalid %d', (unit) => {
    const result = priced([iron(1, 3), iron(5, unit)]);
    expect(result.excluded.unknownRate).toBe(1);
    expect(result.rejectedQuotes).toBe(1);
  });

  it('does not find rates on inherited property names', () => {
    expect(priced([], { collected: { constructor: 1 } }).excluded.unknownRate).toBe(1);
  });
});

describe('receipts', () => {
  it('collapses copies whatever their key order and rejects conflicting ids', () => {
    const original = trip('b', { used: { fuel_cells: 1, iron: 0 } });
    const copy = Object.fromEntries(Object.entries(original).reverse()) as unknown as Passage;
    const reordered = { ...copy, used: { iron: 0, fuel_cells: 1 } };
    const same = stats([claim('a'), original, reordered]);
    expect(same).toMatchObject({ duplicates: 1, included: 2 });
    expect(same.transport.profit).toBe(9);
    const clash = stats([claim('a'), original, { ...original, used: {} }]);
    expect(clash.excluded).toMatchObject({ conflicting: 2, unmatched: 1 });
  });

  it('rejects malformed rows, along with the valid row sharing their id', () => {
    const faults: Record<string, unknown>[] = [
      { paid: { iron: -1 } },
      { paid: { iron: NaN } },
      { used: [] },
      { used: new Map() },
      { collected: undefined },
      { depart: 0.5 },
      { depart: 5, land: 4 },
      { land: Infinity },
      { role: 'pirate' },
      { vessel: '' },
      { id: 7 },
      { complete: 'yes' },
    ];
    for (const fault of faults) {
      const bad = { ...trip('bad'), ...fault } as unknown as Passage;
      expect(stats([claim('a'), trip('b'), bad])).toMatchObject({
        included: 2,
        excluded: { malformed: 1 },
      });
    }
    expect(stats([null as unknown as Passage]).excluded.malformed).toBe(1);
    const shared = stats([trip('b'), trip('b', { paid: { iron: -1 } })]);
    expect(shared.excluded).toMatchObject({ malformed: 1, conflicting: 1 });
  });

  it('excludes every overlapping passage of a vessel, across corridors', () => {
    const result = stats([
      trip('long', { vessel: 'v', land: 4 * DAY }),
      claim('inner', { vessel: 'v', from: 'C', depart: DAY, land: 2 * DAY }),
      trip('later', { vessel: 'v', depart: 3 * DAY, land: 4 * DAY }),
      claim('next', { vessel: 'v', depart: 4 * DAY, land: 5 * DAY }),
      trip('b'),
    ]);
    expect(result.excluded.overlapping).toBe(3);
    expect(result.included).toBe(2);
    expect(result.coverage.exposure).toBeCloseTo(2 / 6, 12);
  });

  it('names each reason for leaving a passage out of the window', () => {
    const result = stats([
      claim('a', { depart: END - DAY, land: END }),
      trip('b'),
      trip('before', { depart: -DAY, land: 0 }),
      trip('after', { depart: END, land: END + 1 }),
      trip('left', { depart: -1 }),
      trip('right', { land: END + 1 }),
      trip('open', { land: null, complete: false }),
      trip('unclosed', { complete: false }),
      trip('instant', { land: 0 }),
      trip('role', { role: null }),
      trip('goods', { used: null }),
    ]);
    expect(result).toMatchObject({ included: 2, outside: 2 });
    expect(result.excluded).toMatchObject({
      clipped: 2,
      inProgress: 1,
      incomplete: 1,
      noExposure: 1,
      unknownRole: 1,
      unknownGoods: 1,
    });
    const excluded = Object.values(result.excluded).reduce((sum, count) => sum + count, 0);
    expect(result.duplicates + result.outside + result.included + excluded).toBe(result.received);
    expect(result.coverage.passages).toBeCloseTo(2 / 9, 12);
  });
});

describe('structure', () => {
  const trips = [
    claim('a', { depart: 3, land: 2 * DAY, collected: { iron: 0.3, ore: 7.1 }, used: cells(0.1) }),
    claim('c', { depart: DAY, land: 3 * DAY, collected: cells(0.2) }),
    trip('b', { depart: 9, paid: { iron: 0.7 } }),
    trip('open', { land: null }),
    trip('lone', { to: 'Z' }),
  ];
  const quotes = [
    { at: 1, resource: 'iron', unit: 1.7 },
    { at: 1, resource: 'iron', unit: 1.9 },
    { at: 2, resource: 'ore', unit: 0.3 },
    { at: 8, resource: 'iron', unit: 5 },
  ];
  const retimed = (map: (time: number) => number, day = DAY) =>
    passageSummary(
      trips.map((row) => ({
        ...row,
        depart: map(row.depart),
        land: row.land === null ? null : map(row.land),
      })),
      quotes.map((quote) => ({ ...quote, at: map(quote.at) })),
      map(0),
      map(END),
      day,
    );

  it('is invariant under translation, time scaling and input order', () => {
    const reference = stats(trips, quotes);
    expect(reference.included).toBe(3);
    expect(retimed((time) => time + 7 * DAY + 13)).toEqual(reference);
    expect(retimed((time) => time * 6, DAY * 6)).toEqual(reference);
    expect(stats([...trips].reverse(), [...quotes].reverse())).toEqual(reference);
  });

  it('returns no identifier, corridor or resource name', () => {
    const secret = (id: string) =>
      trip(id, { vessel: 'SECRET', from: 'SECRET', to: 'SECRET', used: { SECRET: 1 } });
    const result = stats(
      [secret('SECRET'), secret('SECRET-2')],
      [{ at: 0, resource: 'SECRET', unit: NaN }],
    );
    expect(JSON.stringify(result)).not.toContain('SECRET');
  });

  it('reports empty input, invalid parameters and overflow without throwing', () => {
    expect(stats([])).toMatchObject({ ratio: null, coverage: { passages: null, exposure: null } });
    expect(passageSummary([], [], 5, 5)).toEqual({ ok: false, reason: 'invalid_window' });
    expect(passageSummary([], [], 0, 0.5)).toEqual({ ok: false, reason: 'invalid_window' });
    expect(passageSummary([], [], 0, 5, 0)).toEqual({ ok: false, reason: 'invalid_day' });
    const rich = { collected: cells(1.7e308) };
    expect(stats([trip('x', { used: rich.collected, paid: rich.collected })]).excluded.overflow).toBe(1);
    expect(passageSummary([claim('a', rich), claim('c', rich), trip('b')], [], 0, END)).toEqual({
      ok: false,
      reason: 'overflow',
    });
  });
});
