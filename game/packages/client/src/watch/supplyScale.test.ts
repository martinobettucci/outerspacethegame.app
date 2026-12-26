/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.49/14.106 | docs/MANUAL_PLAN.md §10.90 */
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
  toGrams,
} from './supplyScale.js';
import { emptyWatch, type Stores, type Watch } from '@atg/shared';

/** Makes no-break spaces legible in expectations. */
const plain = (text: string): string => text.replace(/[\u00a0\u202f]/g, ' ');

const crewOf = (crew: Partial<Watch>): Watch => ({ ...emptyWatch(), ...crew });
const daysOf = (stores: Stores, crew: Partial<Watch>) =>
  assessSupplies(stores, crewOf(crew)).readings.map(({ key, days }) => [key, days === null ? null : Number(days.toFixed(9))]);
const marksOf = (stores: Stores, crew: Partial<Watch>): readonly string[] => {
  const assessment = assessSupplies(stores, crewOf(crew));
  return assessment.readings.map((reading) => markSupply(reading, assessment));
};

describe('toGrams', () => {
  it.each([
    [1.23, 1_230_000],
    [0.0126, 12_600],
    [0.07, 70_000],
    [0.1 + 0.2, 300_000],
    [0.000001, 1],
  ])('converts %d T without representation noise', (tonnes, grams) => {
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

describe('assessSupplies', () => {
  it('derives exact durations from the rations of the people aboard', () => {
    const stores = { food: 0.123, water: 0.09, oxygen: 0.0126 };
    expect(daysOf(stores, { human: 3 })).toEqual([['food', 41], ['water', 30], ['oxygen', 7]]);
    expect(assessSupplies(stores, crewOf({ human: 3 })).outlook?.next).toMatchObject({ kind: 'crew', key: 'oxygen' });
    expect(marksOf(stores, { human: 3 })).toEqual(['none', 'none', 'limit']);
  });

  it('shows a Forged crew its cells and coolant, never food or air', () => {
    expect(daysOf({ food: 9, water: 0.003, oxygen: 9, cells: 0.001 }, { forged: 1 })).toEqual([['water', 10], ['cells', 4]]);
    expect(marksOf({ food: 0, water: 0.003, oxygen: 0, cells: 0.001 }, { forged: 1 })).toEqual(['none', 'limit']);
    expect(marksOf({ food: 0, water: 0.003, oxygen: 0, cells: 0 }, { forged: 1 })).toEqual(['none', 'empty']);
  });

  it('shows the emergency diet of a Vess once stocked, and when it ends', () => {
    const stores = { food: 0, cultured: 0.008, water: 1, oxygen: 1 };
    expect(daysOf(stores, { vess: 1 }).map(([key]) => key)).toEqual(['cultured', 'water', 'oxygen']);
    expect(daysOf({ ...stores, food: 0.005, silicon: 0.0005 }, { vess: 1 }))
      .toEqual([['food', 15], ['cultured', 10], ['water', 1250], ['oxygen', 3333.333333333], ['silicon', 15]]);
  });

  it('adds up the needs of a mixed crew', () => {
    const stores = { food: 0.01, cultured: 0.008, water: 0.021, oxygen: 0.009, cells: 0.0025 };
    expect(daysOf(stores, { human: 1, forged: 1, vess: 1 }))
      .toEqual([['food', 10], ['cultured', 10], ['water', 10], ['oxygen', 10], ['cells', 10]]);
  });

  it('counts the saving of a fitting', () => {
    const { readings } = assessSupplies({ food: 0.01, water: 0.01, oxygen: 0.006 }, crewOf({ human: 1 }), 0.5);
    expect(readings.map(({ days }) => days)).toEqual([20, 20, 20]);
    expect(readings[0]!.daily).toBeCloseTo(500);
  });

  it('fills cartridges against the shared 30-day reference', () => {
    const { readings } = assessSupplies({ food: 0.015, water: 0.03, oxygen: 1 }, crewOf({ human: 1 }));
    expect(readings.map(({ fill }) => fill)).toEqual([0.5, 1, 1]);
  });

  it('reports a tie across different rations, whatever the floating-point noise', () => {
    expect(marksOf({ food: 0.04, water: 0.04, oxygen: 0.024 }, { human: 4 })).toEqual(['tie', 'tie', 'tie']);
    expect(marksOf({ food: 0.01 + 0.02, water: 0.03, oxygen: 1 }, { human: 1 })).toEqual(['tie', 'tie', 'none']);
  });

  it('does not call a tie when only the rounded durations match', () => {
    expect(marksOf({ food: 0.00401, water: 0.00404, oxygen: 1 }, { human: 1 })).toEqual(['limit', 'none', 'none']);
  });

  it('reports every depleted supply', () => {
    expect(marksOf({ food: 0, water: 2, oxygen: 0 }, { human: 5 })).toEqual(['empty', 'none', 'empty']);
  });

  it('limits its finding to known supplies when oxygen was never recorded', () => {
    const stores = { food: 0.02, water: 0.01, oxygen: null };
    const { readings, unrecorded } = assessSupplies(stores, crewOf({ human: 1 }));
    expect(unrecorded).toEqual(['oxygen']);
    expect(readings[2]).toMatchObject({ key: 'oxygen', sourceTonnes: null, grams: null, days: null, fill: null });
    expect(marksOf(stores, { human: 1 })).toEqual(['none', 'known-limit', 'unrecorded']);
    expect(marksOf({ ...stores, food: 0.01 }, { human: 1 })).toEqual(['known-tie', 'known-tie', 'unrecorded']);
  });

  it('has no duration and no constraint without a crew, and lists what is left', () => {
    expect(assessSupplies({ food: 1, water: 0, oxygen: null }, emptyWatch()).outlook).toBeNull();
    expect(daysOf({ food: 1, water: 0, oxygen: null }, {})).toEqual([['food', null]]);
    expect(daysOf({ food: 0, water: 0, oxygen: 0 }, {}).map(([key]) => key)).toEqual(['food', 'water', 'oxygen']);
    expect(marksOf({ food: 1, water: 0, oxygen: null }, {})).toEqual(['no-demand']);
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
    [1_000_000, '1 T'],
    [1_239_999, '1.23 T'],
    [123_456e6, '123,456 T'],
    [1_234_567e6, '1.23 MT'],
  ])('writes %d g as %s, never rounding up', (grams, expected) => {
    expect(plain(formatMass(grams, 'en'))).toBe(expected);
  });

  it('uses French separators', () => {
    expect(formatMass(1_239_999, 'fr')).toBe('1,23\u00a0T');
    expect(formatMass(123_456e6, 'fr')).toBe('123\u202f456\u00a0T');
  });
});

describe('formatSourceTonnes', () => {
  it.each([
    [0, '0 T'],
    [1.234567891, '1.234567891 T'],
    [1234.5, '1,234.5 T'],
    [1e-7, '0.0000001 T'],
    [1.5e-7, '0.00000015 T'],
    [1e21, '1,000,000,000,000,000,000,000 T'],
    [-0.5, '\u22120.5 T'],
  ])('writes %d in full', (tonnes, expected) => {
    expect(plain(formatSourceTonnes(tonnes, 'en'))).toBe(expected);
  });

  it('uses French separators', () => {
    expect(plain(formatSourceTonnes(1234.5, 'fr'))).toBe('1 234,5 T');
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
