/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DevClockReading } from '@atg/shared';
import { durationPair, remainingPair } from './durations';
import { formatDeadline, pauseWords } from '../i18n/devClock';
import { formatWatch } from '@atg/shared';
import {
  acceptReading, clockSetting, forgetClock, gameNow, onClockChange, scheduleCalendar,
  wallDelay, wallNow, wallDeadline,
} from './devClock';

const first: DevClockReading = {
  revision: 1, base: 60, speed: 60, nowMs: 1800000000000, wallMs: 1790000000000, remainder: 0,
};

afterEach(() => {
  forgetClock();
  vi.useRealTimers();
});

describe('the bridge follows the server', () => {
  it('keeps the fixed path and ignores delayed readings and late orders after sign-out', () => {
    vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(101);
    expect(gameNow()).toBe(101);
    expect(wallDelay(5000)).toBe(5000);
    const changed = vi.fn();
    const leave = onClockChange(changed);
    const installed = acceptReading('pilot', first);
    expect(installed).toEqual(first);
    const second = { ...first, revision: 2, speed: 3600, wallMs: first.wallMs + 100, nowMs: first.nowMs + 100 };
    acceptReading('pilot', second);
    acceptReading('pilot', { ...first, wallMs: first.wallMs + 200 });
    acceptReading('pilot', { ...second, wallMs: first.wallMs });
    expect(clockSetting()).toEqual(second);
    expect(changed).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(600);
    expect(gameNow()).toBe(second.nowMs + 36000);
    expect(wallNow()).toBe(second.wallMs + 600);
    expect(wallDeadline(second.nowMs + 96000)).toBe(second.wallMs + 1600);
    forgetClock();
    acceptReading('pilot', second, installed);
    expect(clockSetting()).toBeUndefined();
    leave();
  });

  it('keeps the promised real millisecond stable, including a partial tick and a late delivery', () => {
    vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout', 'clearTimeout'] });
    acceptReading('pilot', { ...first, speed: 4, remainder: 56 });
    const target = first.nowMs + 2;
    expect(wallDeadline(target)).toBe(first.wallMs + 16);
    vi.advanceTimersByTime(3);
    expect(wallDeadline(target)).toBe(first.wallMs + 16);
    vi.advanceTimersByTime(100);
    expect(wallDeadline(target)).toBe(first.wallMs + 16);
  });

  it('shows a real UTC forecast for a dated order and no promised date while stopped', () => {
    acceptReading('captain', { ...first, speed: 600 });
    for (const lang of ['en', 'fr'] as const) {
      expect(formatDeadline(lang, first.nowMs + 600000, true)).toBe(formatWatch(lang, first.wallMs + 60000, true));
    }
    acceptReading('captain', { ...first, revision: 2, speed: 0 });
    for (const lang of ['en', 'fr'] as const) {
      expect(formatDeadline(lang, first.nowMs + 600000, true)).toBe(pauseWords[lang]);
    }
  });

  it('recomputes game and real readings without dividing by zero', () => {
    vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout', 'clearTimeout'] });
    acceptReading('captain', { ...first, speed: 3600 });
    for (const lang of ['en', 'fr'] as const) {
      expect(remainingPair(60000, 60, lang)).toBe(durationPair(3600000, 60, lang));
      expect(durationPair(3600000, 60, lang)).toContain('1 s');
    }
    acceptReading('captain', { ...first, revision: 2, speed: 0 });
    vi.advanceTimersByTime(5_000_000);
    expect(gameNow()).toBe(first.nowMs);
    expect(wallNow()).toBe(first.wallMs + 5_000_000);
    expect(wallDeadline(first.nowMs + 1000)).toBeNull();
    expect(remainingPair(60000, 60, 'fr')).toMatch(/1 h en jeu · (En pause|Pause)/);
    expect(durationPair(3600000, 60, 'en')).toMatch(/1 h in game · Paused/);
  });

  it('re-arms the same work one time on resume and cleans up a closed view', () => {
    vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout', 'clearTimeout'] });
    acceptReading('pilot', first);
    const receive = vi.fn();
    const cancel = scheduleCalendar(first.nowMs + 61000, receive, 180);
    const other = scheduleCalendar(first.nowMs + 61000, receive, 180);
    other();
    vi.advanceTimersByTime(1000);
    const stopped = { ...first, revision: 2, speed: 0, wallMs: wallNow(), nowMs: gameNow() };
    acceptReading('pilot', stopped);
    vi.advanceTimersByTime(500000);
    expect(receive).not.toHaveBeenCalled();
    acceptReading('pilot', { ...stopped, revision: 3, speed: 3600, wallMs: wallNow() });
    vi.advanceTimersByTime(1179);
    expect(receive).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(receive).toHaveBeenCalledTimes(1);
    acceptReading('pilot', { ...stopped, revision: 4, speed: 4, wallMs: wallNow() });
    vi.advanceTimersByTime(1e6);
    expect(receive).toHaveBeenCalledTimes(1);
    cancel();
  });
});
