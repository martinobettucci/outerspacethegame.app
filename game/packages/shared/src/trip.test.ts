/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 26 | docs/FLIGHT.md §8/20 | docs/SCHEMA.md §095 */
import { describe, expect, it } from 'vitest';
import {
  canKeepPace, legInstant, legProgress, legRate, legWindow, pacesAfter, planTrip, slowestPaces, tripReach, type TripPace,
} from './trip.js';

const boosted: TripPace[] = [{ speed: 36, days: 1 }, { speed: 24, days: null }];
const steady = (speed: number): TripPace[] => [{ speed, days: null }];

describe('Planning a trip', () => {
  it('ends the boost with its window and flies the rest at ordinary speed', () => {
    expect(planTrip(60, boosted)).toEqual({ days: 2, bends: [{ days: 1, share: 0.6 }] });
    expect(planTrip(48, steady(24))).toEqual({ days: 2, bends: [] });
  });
  it('has no bend when the boost covers the trip, even to the exact instant', () => {
    expect(planTrip(18, boosted)).toEqual({ days: 0.5, bends: [] });
    expect(planTrip(36, boosted)).toEqual({ days: 1, bends: [] });
    expect(planTrip(0, boosted)).toEqual({ days: 0, bends: [] });
  });
  it('reproduces the month of Round 26 after an hour of charge', () => {
    // 300 pc at 10 pc/day. The boost lasts three hours. The hour of charge comes first.
    const { days } = planTrip(300, [{ speed: 15, days: 3 / 24 }, { speed: 10, days: null }]);
    expect(1 / 24 + days).toBeCloseTo(29.98, 2);
  });
  it('reaches the distance it plans', () => {
    for (const pc of [1, 35.9, 36, 36.1, 300]) expect(tripReach(boosted, planTrip(pc, boosted).days)).toBeCloseTo(pc, 9);
    expect(tripReach(boosted, 0)).toBe(0);
    expect(tripReach(boosted, 0.5)).toBe(18);
  });
});

describe('Keeping a fleet together', () => {
  it('flies at the slowest hull of each moment', () => {
    // A boosted freighter, a steady scout and a corvette whose boost is shorter.
    expect(slowestPaces([boosted, steady(30), [{ speed: 40, days: 0.25 }, { speed: 28, days: null }]])).toEqual([
      { speed: 30, days: 0.25 }, { speed: 28, days: 0.75 }, { speed: 24, days: null },
    ]);
  });
  it('merges stretches that share a speed and keeps a lone hull unchanged', () => {
    expect(slowestPaces([boosted, steady(20)])).toEqual(steady(20));
    expect(slowestPaces([boosted])).toEqual(boosted);
  });
  it('refuses a pace that one hull cannot hold at some moment', () => {
    expect(canKeepPace(boosted, slowestPaces([boosted, steady(30)]))).toBe(true);
    expect(canKeepPace(boosted, steady(24))).toBe(true);
    expect(canKeepPace(boosted, steady(30))).toBe(false);
    expect(canKeepPace(steady(24), boosted)).toBe(false);
    expect(canKeepPace(steady(24), steady(0))).toBe(false);
  });
  it('shortens the boost of a departure that waits', () => {
    expect(pacesAfter(boosted, 0)).toEqual(boosted);
    expect(pacesAfter(boosted, 0.25)).toEqual([{ speed: 36, days: 0.75 }, { speed: 24, days: null }]);
    expect(pacesAfter(boosted, 1)).toEqual(steady(24));
    expect(pacesAfter(boosted, 9)).toEqual(steady(24));
  });
});

describe('Reading a recorded leg', () => {
  // 60 pc: 36 pc in the first 1 000 ms, 24 pc in the next 1 000 ms.
  const bends = [{ atMs: 2000, share: 0.6 }];
  it('is a straight line without bends, as every leg recorded before the rule', () => {
    expect(legProgress(100, 300, 150)).toBe(0.25);
    expect(legProgress(100, 300, 150, undefined)).toBe(0.25);
    expect(legInstant(100, 300, 0.25)).toBe(150);
    expect(legRate(100, 300, 150)).toBe(1 / 200);
  });
  it('covers each stretch at its own speed and clamps both ends', () => {
    expect([0, 1000, 1500, 2000, 2500, 3000, 4000].map((t) => legProgress(1000, 3000, t, bends)))
      .toEqual([0, 0, 0.3, 0.6, 0.8, 1, 1]);
    expect(legRate(1000, 3000, 1500, bends) * 60_000).toBeCloseTo(36, 9);
    expect(legRate(1000, 3000, 2000, bends) * 60_000).toBeCloseTo(24, 9);
    expect(legRate(1000, 3000, 3000, bends) * 60_000).toBeCloseTo(24, 9);
  });
  it('gives the instant of every share back', () => {
    for (const share of [0, 0.1, 0.6, 0.75, 1]) {
      expect(legProgress(1000, 3000, legInstant(1000, 3000, share, bends), bends)).toBeCloseTo(share, 12);
    }
  });
  it('cuts a leg into parts that read the same positions', () => {
    const from = 1500, to = 2500;
    const part = legWindow(1000, 3000, bends, from, to);
    expect(part).toEqual([{ atMs: 2000, share: expect.closeTo(0.6, 12) }]);
    for (const at of [1500, 1700, 2000, 2300, 2500]) {
      const whole = legProgress(1000, 3000, from, bends) + 0.5 * legProgress(from, to, at, part);
      expect(whole).toBeCloseTo(legProgress(1000, 3000, at, bends), 12);
    }
    expect(legWindow(1000, 3000, bends, 2000, 2500)).toEqual([]);
    expect(legWindow(1000, 3000, bends, 1000, 1500)).toEqual([]);
    expect(legWindow(1000, 3000, undefined, 1000, 1500)).toEqual([]);
  });
});
