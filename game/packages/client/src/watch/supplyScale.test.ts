/** @verifies docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import { describe, expect, it } from 'vitest';
import {
  assessSupplies,
  describeDays,
  formatCount,
  formatDays,
  formatMass,
  formatSourceTonnes,
  markSupply,
  normalizeCrew,
  toGrams,
} from './supplyScale.js';
import type { SupplyStores } from './supplyScale.js';

/** Makes no-break spaces legible in expectations. */
const plain = (text: string): string => text.replace(/[\u00a0\u202f]/g, ' ');

const daysOf = (stores: SupplyStores, crew: number): readonly (number | null)[] =>
  assessSupplies(stores, crew).readings.map(({ days }) => days);

const marksOf = (stores: SupplyStores, crew: number): readonly string[] => {
  const { outlook, readings } = assessSupplies(stores, crew);
  return readings.map((reading) => markSupply(reading, outlook));
};

describe('toGrams', () => {
  it.each([
    [1.23, 1_230_000],
    [0.0126, 12_600],
    [0.07, 70_000],
    [0.1 + 0.2, 300_000],
    [0.000001, 1],
  ])('converts %d t without representation noise', (tonnes, grams) => {
    expect(toGrams(tonnes)).toBe(grams);
  });

  it('keeps a stock below one gram distinct from zero', () => {
    expect(toGrams(1e-9)).toBeGreaterThan(0);
  });

  it('reads zero and underflow as depleted', () => {
    expect(toGrams(0)).toBe(0);
    expect(toGrams(-1e-17)).toBe(0);
  });

  it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY])(
    'treats %s as unknown, not as zero',
    (value) => {
      expect(toGrams(value)).toBeNull();
    },
  );
});

describe('normalizeCrew', () => {
  it('keeps whole crews and rounds partial people up', () => {
    expect(normalizeCrew(0)).toBe(0);
    expect(normalizeCrew(-0)).toBe(0);
    expect(normalizeCrew(4)).toBe(4);
    expect(normalizeCrew(3.2)).toBe(4);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, 1e300])('rejects %d', (crew) => {
    expect(normalizeCrew(crew)).toBeNull();
  });
});

describe('assessSupplies', () => {
  it('derives exact durations from the rations and the crew', () => {
    const stores = { food: 1.23, water: 0.9, oxygen: 0.0126 };
    expect(daysOf(stores, 3)).toEqual([41, 30, 7]);
    expect(assessSupplies(stores, 3).outlook).toEqual({
      kind: 'limited',
      keys: ['oxygen'],
      days: 7,
      unrecorded: [],
    });
    expect(marksOf(stores, 3)).toEqual(['none', 'none', 'limit']);
  });

  it('uses 10 kg of food, 10 kg of water and 600 g of oxygen per person', () => {
    expect(daysOf({ food: 0.01, water: 0.01, oxygen: 0.0006 }, 1)).toEqual([1, 1, 1]);
  });

  it('fills cartridges against the shared 30-day reference', () => {
    const { readings } = assessSupplies({ food: 0.15, water: 0.3, oxygen: 1 }, 1);
    expect(readings.map(({ fill }) => fill)).toEqual([0.5, 1, 1]);
  });

  it('reports a tie across different rations', () => {
    const stores = { food: 0.4, water: 0.4, oxygen: 0.024 };
    expect(assessSupplies(stores, 4).outlook).toMatchObject({
      kind: 'limited',
      keys: ['food', 'water', 'oxygen'],
      days: 10,
    });
    expect(marksOf(stores, 4)).toEqual(['tie', 'tie', 'tie']);
  });

  it('ignores floating-point noise when looking for a tie', () => {
    expect(marksOf({ food: 0.1 + 0.2, water: 0.3, oxygen: 1 }, 1)).toEqual(['tie', 'tie', 'none']);
  });

  it('does not call a tie when only the rounded durations match', () => {
    const stores = { food: 0.0401, water: 0.0404, oxygen: 1 };
    const { readings } = assessSupplies(stores, 1);
    expect(readings.slice(0, 2).map(({ days }) => plain(formatDays(days ?? 0, 'en')))).toEqual([
      '4 d',
      '4 d',
    ]);
    expect(marksOf(stores, 1)).toEqual(['limit', 'none', 'none']);
  });

  it('reports every depleted supply', () => {
    const stores = { food: 0, water: 2, oxygen: 0 };
    expect(assessSupplies(stores, 5).outlook).toEqual({
      kind: 'depleted',
      keys: ['food', 'oxygen'],
      days: 0,
      unrecorded: [],
    });
    expect(marksOf(stores, 5)).toEqual(['empty', 'none', 'empty']);
  });

  it('limits its finding to known supplies when oxygen was never recorded', () => {
    const stores = { food: 0.2, water: 0.1, oxygen: null };
    const { outlook, readings } = assessSupplies(stores, 1);
    expect(outlook).toEqual({
      kind: 'limited',
      keys: ['water'],
      days: 10,
      unrecorded: ['oxygen'],
    });
    expect(readings[2]).toEqual({
      key: 'oxygen',
      sourceTonnes: null,
      grams: null,
      days: null,
      fill: null,
    });
    expect(marksOf(stores, 1)).toEqual(['none', 'known-limit', 'unrecorded']);
    expect(marksOf({ ...stores, food: 0.1 }, 1)).toEqual(['known-tie', 'known-tie', 'unrecorded']);
  });

  it('has no duration and no constraint without a crew', () => {
    const stores = { food: 1, water: 0, oxygen: null };
    expect(daysOf(stores, 0)).toEqual([null, null, null]);
    expect(assessSupplies(stores, 0).outlook).toEqual({ kind: 'no-demand' });
    expect(marksOf(stores, 0)).toEqual(['no-demand', 'empty', 'unrecorded']);
  });

  it('predicts nothing from an unusable crew or unusable stores', () => {
    expect(assessSupplies({ food: 1, water: 1, oxygen: 1 }, Number.NaN).outlook).toEqual({
      kind: 'unknown-crew',
    });
    expect(
      assessSupplies({ food: Number.NaN, water: Number.NaN, oxygen: null }, 2).outlook,
    ).toEqual({ kind: 'unknown-stores' });
  });
});

describe('formatMass', () => {
  it.each([
    [0, '0 kg'],
    [0.4, '<1 g'],
    [1, '1 g'],
    [12.5, '12.5 g'],
    [999, '999 g'],
    [1_000, '1 kg'],
    [99_999.9, '99.99 kg'],
    [999_999, '999.9 kg'],
    [1_000_000, '1 t'],
    [1_239_999, '1.23 t'],
    [123_456e6, '123,456 t'],
    [1_234_567e6, '1.23 Mt'],
  ])('writes %d g as %s, never rounding up', (grams, expected) => {
    expect(plain(formatMass(grams, 'en'))).toBe(expected);
  });

  it('uses French separators', () => {
    expect(formatMass(1_239_999, 'fr')).toBe('1,23\u00a0t');
    expect(formatMass(123_456e6, 'fr')).toBe('123\u202f456\u00a0t');
  });
});

describe('formatSourceTonnes', () => {
  it.each([
    [0, '0 t'],
    [1.234567891, '1.234567891 t'],
    [1234.5, '1,234.5 t'],
    [1e-7, '0.0000001 t'],
    [1.5e-7, '0.00000015 t'],
    [1e21, '1,000,000,000,000,000,000,000 t'],
    [-0.5, '\u22120.5 t'],
  ])('writes %d in full', (tonnes, expected) => {
    expect(plain(formatSourceTonnes(tonnes, 'en'))).toBe(expected);
  });

  it('uses French separators', () => {
    expect(plain(formatSourceTonnes(1234.5, 'fr'))).toBe('1 234,5 t');
  });
});

describe('formatDays', () => {
  it.each([
    [0, '0 d'],
    [0.05, '<0.1 d'],
    [0.1, '0.1 d'],
    [7, '7 d'],
    [9.99999, '9.9 d'],
    [10.99, '10 d'],
    [99_999.9, '99,999 d'],
    [100_000, '>99,999 d'],
  ])('writes %d days as %s in the row', (days, expected) => {
    expect(plain(formatDays(days, 'en'))).toBe(expected);
  });

  it('gives two decimals and no upper bound in the details', () => {
    expect(plain(formatDays(30.869, 'en', 'detail'))).toBe('30.86 d');
    expect(plain(formatDays(0.004, 'fr', 'detail'))).toBe('<0,01 j');
    expect(plain(formatDays(1e8, 'fr', 'detail'))).toBe('100 000 000 j');
  });
});

describe('describeDays', () => {
  it.each([
    [0, '0 days', '0 jour'],
    [0.05, 'less than 0.1 day', 'moins de 0,1 jour'],
    [1, '1 day', '1 jour'],
    [1.5, '1.5 days', '1,5 jour'],
    [2, '2 days', '2 jours'],
    [1e6, 'more than 99,999 days', 'plus de 99 999 jours'],
  ])('agrees in number for %d', (days, english, french) => {
    expect(plain(describeDays(days, 'en'))).toBe(english);
    expect(plain(describeDays(days, 'fr'))).toBe(french);
  });
});

describe('formatCount', () => {
  it('groups thousands', () => {
    expect(formatCount(12_345, 'en')).toBe('12,345');
    expect(formatCount(12_345, 'fr')).toBe('12\u202f345');
  });
});
