/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import { describe, expect, it } from 'vitest';
import { JUNK_DECAY_KEEP_PER_DAY, JUNK_FIELD_EPSILON_T, type LegBend } from '@atg/shared';
import { crossingWindows, debrisEndMs, trackPoint, type Track } from '../../src/sim/probePassages.js';

const zero = 1_800_000_000_000;
const fixed = { x: 0, y: 0 };
function path(x: number, toX: number, y = 0, start = 0, end = 1000, bends: LegBend[] = []): Track {
  return { x, y, flight: { to: { x: toX, y }, departMs: zero + start, arriveMs: zero + end, bends } };
}

describe('the last instant inside a moving circle', () => {
  it('finds the whole visit even if both endpoints are dark', () => {
    expect(crossingWindows(path(-500, 500), fixed, 60, zero)).toEqual([
      { first: zero + 440, last: zero + 560 },
    ]);
  });

  it('uses the relative velocity and records the target at the exit, in either direction', () => {
    const probe = path(-500, 500), other = path(500, -500);
    const visits = crossingWindows(probe, other, 60, zero);
    expect(visits).toEqual([{ first: zero + 470, last: zero + 530 }]);
    expect(trackPoint(other, visits[0]!.last!)).toEqual({ x: -30, y: 0 });
    expect(crossingWindows(other, probe, 60, zero)).toEqual(visits);
    expect(crossingWindows(fixed, other, 60, zero)).toEqual([{ first: zero + 440, last: zero + 560 }]);
  });

  it('keeps tangencies and the boundary, rejects a near miss and co-moving outsiders', () => {
    expect(crossingWindows(path(-500, 500, 60), fixed, 60, zero)).toEqual([
      { first: zero + 500, last: zero + 500 },
    ]);
    expect(crossingWindows(path(-500, 500, 60.000001), fixed, 60, zero)).toEqual([]);
    expect(crossingWindows(path(0, 1000), path(0, 1000, 60), 60, zero)).toEqual([{ first: zero, last: null }]);
    expect(crossingWindows(path(0, 1000), path(0, 1000, 61), 60, zero)).toEqual([]);
  });

  it('cuts a visit at a turn, a loss or a late creation, without a future crossing', () => {
    const leg = path(-500, 500);
    expect(crossingWindows(leg, fixed, 60, zero + 490, zero + 510)).toEqual([
      { first: zero + 490, last: zero + 510 },
    ]);
    expect(crossingWindows(leg, fixed, 60, zero, zero + 439)).toEqual([]);
    expect(crossingWindows(leg, fixed, 60, zero + 560.1)).toEqual([]);
    expect(crossingWindows(leg, fixed, 60, zero, zero)).toEqual([]);
  });

  it('splits at the bends of both courses, including a second visit', () => {
    const probe = path(0, 1000, 0, 0, 1000, [{ atMs: zero + 400, share: 0.6 }]);
    const target = path(0, 1000, 0, 0, 1000, [{ atMs: zero + 600, share: 0.4 }]);
    expect(crossingWindows(probe, target, 50, zero)).toEqual([
      { first: zero, last: zero + 60 }, { first: zero + 940, last: null },
    ]);
  });

  it('waits before departure, keeps watch at arrival and handles sub-millisecond light', () => {
    expect(crossingWindows(path(0, 200, 0, 500, 1500), fixed, 60, zero)).toEqual([
      { first: zero, last: zero + 800 },
    ]);
    expect(crossingWindows(fixed, path(-1000, 0), 60, zero)).toEqual([{ first: zero + 940, last: null }]);
    expect(crossingWindows(fixed, path(-1000, 1000, 0, 0, 1), 60, zero)).toEqual([
      { first: zero + 0.47, last: zero + 0.53 },
    ]);
  });

  it('matches direct positions between staggered, oblique bends', () => {
    const p = path(-400, 400, -125, 50, 900, [{ atMs: zero + 200, share: 0.35 }]);
    p.flight!.to.y = 125;
    const t = path(80, -130, 300, 150, 1001, [{ atMs: zero + 600, share: 0.65 }]);
    t.flight!.to.y = -300;
    const windows = crossingWindows(p, t, 155, zero);
    expect(windows.length).toBeGreaterThan(0);
    for (let time = zero; time <= zero + 1100; time++) {
      const a = trackPoint(p, time), b = trackPoint(t, time);
      expect(windows.some(w => w.first <= time && (!w.last || time <= w.last)))
        .toBe(Math.hypot(a.x - b.x, a.y - b.y) <= 155);
    }
  });

  it.each([1, 3600])('clips fading debris before the exit at speed %i', scale => {
    const oneDay = JUNK_FIELD_EPSILON_T / JUNK_DECAY_KEEP_PER_DAY;
    expect(debrisEndMs(oneDay, zero, scale)).toBeCloseTo(zero + 86_400_000 / scale, 2);
    expect(debrisEndMs(JUNK_FIELD_EPSILON_T, zero, scale)).toBe(zero);
  });
});
