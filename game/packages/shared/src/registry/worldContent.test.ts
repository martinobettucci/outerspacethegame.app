/** @verifies docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
import { describe, expect, it } from 'vitest';
import {
  CELLS_TOLERANCE_PERCENT,
  DEPOSIT_FLOOR_PERCENT,
  depositRanges,
  depositShare,
  isDepositPercent,
  shareOf,
} from './worldContent.js';
import { quoteCharter } from './worldCharter.js';
import { GRADE_TICKETS, reviewedDocket, type CharterDocket } from './charterOffice.js';

describe('Share of the deposits of a world sold during an inflation', () => {
  it('leaves the deposits whole up to the target, and starts without a jump', () => {
    for (const growth of [-80, 0, 12, CELLS_TOLERANCE_PERCENT]) expect(depositShare(growth)).toBe(100);
    expect(depositShare(20.000001)).toBe(100);
    expect(depositShare(22)).toBe(99);
  });
  it('follows the growth, rounded in favour of the buyer', () => {
    expect(depositShare(25)).toBe(96);
    expect(depositShare(50)).toBe(80);
    expect(depositShare(60)).toBe(75);
    expect(depositShare(61)).toBe(75);
    expect(depositShare(100)).toBe(60);
  });
  it('never goes under the floor, whatever the reading', () => {
    expect(depositShare(140)).toBe(DEPOSIT_FLOOR_PERCENT);
    expect(depositShare(1e9)).toBe(DEPOSIT_FLOOR_PERCENT);
  });
  it('never falls when the growth falls', () => {
    let last = 0;
    for (let growth = 400; growth >= -50; growth -= 0.25) {
      expect(depositShare(growth)).toBeGreaterThanOrEqual(last);
      last = depositShare(growth);
    }
  });
  it('refuses to read a growth that is not a number', () => {
    for (const bad of [NaN, Infinity, -Infinity]) expect(() => depositShare(bad)).toThrow(RangeError);
  });
  it('accepts only a whole percent between the floor and the whole deposit', () => {
    for (const good of [DEPOSIT_FLOOR_PERCENT, 75, 100]) expect(isDepositPercent(good)).toBe(true);
    for (const bad of [DEPOSIT_FLOOR_PERCENT - 1, 101, 80.5, NaN, '80', null, undefined])
      expect(isDepositPercent(bad)).toBe(false);
  });
});

describe('What the quote says of the worlds', () => {
  it('gives the smallest and the largest deposit of each size', () => {
    expect(depositRanges(null, 100)).toEqual([
      { size: 's', low: 1200, high: 11200 },
      { size: 'm', low: 3600, high: 33600 },
      { size: 'l', low: 12000, high: 112000 },
    ]);
  });
  it('raises the smallest deposit with the minimum grade and lowers both with the share', () => {
    expect(depositRanges('C', 100)[0]).toEqual({ size: 's', low: 2640, high: 11200 });
    expect(depositRanges('C', 50)[0]).toEqual({ size: 's', low: 1320, high: 5600 });
  });
  it('writes the share in the terms, and reads an older docket as whole', () => {
    const quote = quoteCharter({ worlds: 1, minimumGrade: null }, GRADE_TICKETS, 80);
    if (!quote.ok) throw Error(quote.message);
    expect(quote.value.depositPercent).toBe(80);
    expect(quoteCharter({ worlds: 1, minimumGrade: null }, GRADE_TICKETS, 49).ok).toBe(false);
    expect(quoteCharter({ worlds: 1, minimumGrade: null }, GRADE_TICKETS, 101).ok).toBe(false);
    const docket = { id: 'a', quote: quote.value } as CharterDocket;
    expect(reviewedDocket(docket).depositPercent).toBe(80);
    const { depositPercent: _, ...older } = quote.value;
    expect(shareOf(older)).toBe(100);
    expect(shareOf(quote.value)).toBe(80);
  });
});
