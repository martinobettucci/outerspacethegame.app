/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
import { describe, expect, it } from 'vitest';
import { colonyGraceUntilMs } from './colonization.js';
import { shieldDeadlineMs } from './combat.js';
import { FLEET_REVIEW_MS, flightDelay } from './expeditions.js';
import { groundAllowed } from './groundLanding.js';
import { advanceClock, devClockStops, type DevClockReading } from './devClock.js';

const start = (base: number): DevClockReading => ({
  base, speed: base, revision: 1, nowMs: 1_800_000_000_000, wallMs: 1_800_000_000_000, remainder: 0,
});

describe('one calendar, many speeds', () => {
  it('adds a custom starting stop once and preserves the order', () => {
    expect(devClockStops(60)).toEqual([0, 1, 4, 60, 240, 600, 1200, 3600]);
    expect(devClockStops(12)).toEqual([0, 1, 4, 12, 60, 240, 600, 1200, 3600]);
  });

  for (const base of [1, 4, 60, 3600]) {
    it(`conserves every game millisecond across ten turns, including pause, on base ${base}`, () => {
      const first = start(base);
      let clock = first;
      let elapsed = 0;
      for (const [i, speed] of [1, 4, 60, 0, 240, 600, 1200, 3600, 1, base].entries()) {
        const duration = i + 1;
        elapsed += speed * duration;
        clock = advanceClock({ ...clock, speed, revision: clock.revision + 1 }, clock.wallMs + duration);
        expect((clock.nowMs - first.nowMs) * base + clock.remainder).toBe(elapsed);
      }
      const fixed = advanceClock({ ...first, speed: 1 }, first.wallMs + elapsed);
      expect([clock.nowMs, clock.remainder]).toEqual([fixed.nowMs, fixed.remainder]);
      expect(advanceClock(clock, first.wallMs)).toEqual(clock);
    });
  }

  it('keeps the fraction through a long stop and a large product', () => {
    const slow = advanceClock({ ...start(3600), speed: 1 }, start(3600).wallMs + 3599);
    const paused = advanceClock({ ...slow, speed: 0 }, slow.wallMs + 5_000_000_000_000);
    const fast = advanceClock({ ...paused, speed: 3600 }, paused.wallMs + 5_000_000_000_000);
    expect(fast.remainder).toBe(3599);
    expect(advanceClock({ ...fast, speed: 1 }, fast.wallMs + 1).nowMs).toBe(slow.nowMs + 5_000_000_000_001);
  });
});

describe('calendar edges shared by command previews and the server', () => {
  it('lets the human bond expire through a pause while preserving game grace', () => {
    const createdMs = start(60).wallMs;
    const end = shieldDeadlineMs(createdMs);
    const data = {
      account: { createdMs, voided: false, distancePc: 0 }, scale: 60,
      worlds: 2, authority: true, sanctuary: false, truce: false, pendingTruce: false, siege: false,
      nowMs: end + 1000000, wallMs: end - 1,
    };
    expect(groundAllowed(data)).toBe(false);
    const entitled = { ...data, starter: { boundUntilMs: end + 1 }, wallMs: end, nowMs: createdMs };
    expect(groundAllowed(entitled)).toBe(false);
    const free = { ...entitled, wallMs: end + 1 };
    expect(groundAllowed(free)).toBe(true);
    const settled = { ...free, colonizedMs: createdMs };
    expect(groundAllowed(settled)).toBe(false);
    const nowMs = colonyGraceUntilMs(createdMs, data.scale);
    expect(groundAllowed({ ...settled, nowMs })).toBe(true);
  });

  it('lets a boost wind down on the calendar even when the signature follows UTC', () => {
    const reviewedAt = start(60).nowMs;
    const review = {
      reviewedAt, expiresAt: reviewedAt - 10000000 + FLEET_REVIEW_MS,
      distance: 24, delayMs: 875, paces: [{ speed: 36, days: .25 }, { speed: 24, days: null }],
    };
    expect(flightDelay(review, reviewedAt)).toBeCloseTo(875);
    expect(flightDelay(review, reviewedAt + 125)).toBeCloseTo(937.5);
    expect(flightDelay(review, reviewedAt + 250)).toBeCloseTo(1000);
  });
});
