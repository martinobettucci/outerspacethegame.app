/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies This test file verifies: docs/BACKLOG.md §P1 “Deterministic sim core”; docs/GAME_BOOK.md §15; docs/DESIGN_GUIDE.md §1. */
import { describe, expect, it } from 'vitest';
import { describeRemaining, formatWallTime } from './useGameClock.ts';

describe('describeRemaining', () => {
  it('formats multi-day operation windows with a stable clock layout', () => {
    const now = Date.UTC(2026, 6, 13, 12, 0, 0);
    const deadline = now + (((1 * 24 + 2) * 60 + 3) * 60 + 4) * 1_000;

    expect(describeRemaining(deadline, now)).toMatchObject({
      overdue: false,
      display: '1d 02:03:04',
      accessible: '1 day, 2 hours, 3 minutes, 4 seconds remaining',
    });
  });

  it('rounds upward so the UI never reaches zero before the deadline', () => {
    expect(describeRemaining(10_001, 10_000)?.display).toBe('00:00:01');
  });

  it('uses the finalizing state at and after the authoritative deadline', () => {
    expect(describeRemaining(10_000, 10_000)).toMatchObject({
      milliseconds: 0,
      overdue: true,
      display: 'FINALIZING',
    });
  });

  it('rejects invalid timestamps instead of displaying a false ETA', () => {
    expect(describeRemaining('not-a-date', Date.now())).toBeNull();
  });
});
describe('formatWallTime', () => {
  it.each([
    [0, '0 s'], [0.1, '1 ms'], [500, '500 ms'], [1000, '1 s'],
    [24_000, '24 s'], [168_000, '2 min 48 s'], [86_400_000, '1 d'],
    [3_660_000, '1 h 1 min'], [Infinity, '—'],
  ])('renders %s ms as %s', (ms, expected) => {
    expect(formatWallTime(ms)).toBe(expected);
  });
});
