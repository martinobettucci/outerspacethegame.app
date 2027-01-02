/** @verifies docs/BACKLOG.md#O6-39 | docs/BACKLOG.md#O6-30 | docs/DESIGN_GUIDE.md §3.2-v2 | docs/GAME_BOOK.md §10 | docs/DAT.md §14.62 | docs/SCHEMA.md §096 | docs/DESIGN_SYSTEM_APP.md §14.82 | docs/MANUAL_PLAN.md §10.63 */
import { describe, it, expect } from 'vitest';
import { overfullShifts, survivingShifts } from '../../src/sim/staffing.js';

const crews = (values: readonly number[]) =>
  values.map((workforce, i) => ({ id: String(i).padStart(3, '0'), workforce }));
const sizes = (rows: ReturnType<typeof crews>) =>
  rows
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c) => c.workforce);
const count = (rows: ReturnType<typeof crews>) => rows.reduce((n, r) => n + r.workforce, 0);

describe('The adult share of all shifts', () => {
  it('ignores a stable or growing adult cohort including residual binary noise', () => {
    for (const n of [56, 56 - 1e-10, 56.0002, 56.001, 60])
      expect(survivingShifts(crews([7, 7, 7]), 56, n, 0)).toBeNull();
  });
  it('cuts one shift on the whole planet for the first half-percent loss', () => {
    const result = survivingShifts(crews([35, 7, 7, 3, 1]), 200, 199, 0)!;
    expect(sizes(result.retained)).toEqual([34, 7, 7, 3, 1]);
    expect(result.credit).toBe(735000000);
  });
  it('carries the fraction through a long slide without losing a seat every morning', () => {
    let rows = crews([35, 7, 7, 3, 1]),
      credit = 0;
    for (let day = 1; day <= 100; day++) {
      const r = survivingShifts(rows, 201 - day, 200 - day, credit)!;
      rows = r.retained;
      credit = r.credit;
      const ideal = (53 * (200 - day)) / 200;
      expect(count(rows)).toBe(Math.floor(ideal));
      expect(count(rows) + credit / 1e9).toBeCloseTo(ideal, 7);
    }
    expect(count(rows)).toBe(26);
  });
  it('preserves fractional adults at the seat limit, forever forbids hiring from the carry and clears a closing colony', () => {
    let result = survivingShifts(crews([7, 3]), 10, 9.5, 999999999)!;
    expect(result.credit).toBe(500000000);
    result = survivingShifts(result.retained, 9.5, 9.49, result.credit)!;
    expect(count(result.retained)).toBe(9);
    expect(result.credit).toBe(490000000);
    result = survivingShifts(result.retained, 9.49, 0.999, result.credit)!;
    expect(count(result.retained)).toBe(0);
    expect(result.credit).toBe(0);
    expect(survivingShifts([], 101, 100, 123)).toEqual({ retained: [], credit: 0 });
  });
  it('breaks exact ties by immutable site id and does not depend on row order', () => {
    const pairs = crews([1, 3]);
    for (const ordered of [pairs, pairs.slice().reverse()]) {
      const result = survivingShifts(ordered, 4, 2, 0)!;
      expect(sizes(result.retained)).toEqual([1, 1]);
    }
  });
  it('conserves the aggregate on dense planets, fractional boundaries and exact products beyond double integer precision', () => {
    for (let n = 1; n < 320; n++) {
      const roster = crews(
        Array.from({ length: 1 + (n % 38) }, (_, i) => (n * (i + 5737) * 10391) % 30003),
      );
      const total = count(roster);
      const before = total + n + 0.125;
      const after = (before * (n % 80)) / 80;
      const credit = (n * 127423) % 1e9;
      const ticket = survivingShifts(roster, before, after, credit)!;
      expect(survivingShifts(roster.slice().reverse(), before, after, credit)).toEqual(ticket);
      const seats = count(ticket.retained);
      expect(seats).toBeLessThanOrEqual(Math.floor(Math.round(after * 1000) / 1000));
      const ideal = ((total + credit / 1e9) * Math.round(after * 1000)) / Math.round(before * 1000);
      expect(seats).toBe(Math.floor(ideal + 5e-10));
      for (const row of ticket.retained) {
        const old = roster[Number(row.id)]!.workforce;
        if (
          row.workforce < 0 ||
          row.workforce > old ||
          Math.abs(row.workforce - (seats * old) / total) >= 1
        )
          throw Error('Incorrect apportionment');
      }
    }
  });
  it('rejects invalid counts instead of saving a negative or overflowing balance', () => {
    expect(() => survivingShifts(crews([3]), 3, 2, 1e9)).toThrow();
    expect(() => survivingShifts(crews([3]), 10, Number.NaN, 0)).toThrow();
    expect(() => survivingShifts(crews([-1]), 10, 0, 0)).toThrow();
  });
});

/** @verifies docs/BACKLOG.md#O5-44 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.191 */
describe('Posts after a recycling', () => {
  it('leaves every post while the free adults can take the place of those who left', () => {
    expect(overfullShifts(crews([40, 20]), 100)).toBeNull();
    expect(overfullShifts(crews([40, 20]), 60)).toBeNull();
    expect(overfullShifts(crews([40, 20]), 60.4)).toBeNull();
    expect(overfullShifts([], 0)).toBeNull();
  });
  it('empties only the posts that the adults left cannot hold, shared between the teams', () => {
    const result = overfullShifts(crews([60, 30]), 75.5)!;
    expect(count(result.retained)).toBe(75);
    expect(sizes(result.retained)).toEqual([50, 25]);
    expect(count(overfullShifts(crews([3, 3]), 0)!.retained)).toBe(0);
  });
});
