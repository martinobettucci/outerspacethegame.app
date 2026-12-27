/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/ANIMATION.md §20 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { observedSky, worldSky } from '@atg/shared';
import { CALM_MS, latestSky, receiveSkies, skyNow, skyPollMs } from './skyClock';

const site = { id: 'public', climate: 'temperate', artificial: false } as const;
const start = Date.UTC(2027, 0, 1, 21, 33);
const frame = (ms: number) => ({
  atMs: start + ms, skies: { public: observedSky(worldSky({ ...site, seed: 'private' }, start + ms, 4)) },
});

afterEach(() => {
  receiveSkies(null);
  vi.useRealTimers();
});

describe('one picture for every reader of an observed world', () => {
  it('blends received light, wind, weather and ground, stops at the last observation and forgets lost sight', () => {
    vi.useFakeTimers();
    vi.setSystemTime(start);
    const interval = skyPollMs(4), a = frame(0), b = frame(interval);
    receiveSkies(a);
    expect(skyNow(site)).toEqual(a.skies.public);
    vi.setSystemTime(start + interval);
    receiveSkies(b);
    expect(latestSky(site.id)).toEqual(b.skies.public);
    expect(skyNow(site).sun).toEqual(a.skies.public.sun);
    vi.setSystemTime(start + interval * 1.5);
    const half = skyNow(site);
    expect(half.sun.x).toBeCloseTo((a.skies.public.sun.x + b.skies.public.sun.x) / 2, 5);
    expect(Math.hypot(half.sun.x, half.sun.y, half.sun.z)).toBeCloseTo(1, 8);
    expect(half.sun.height).toBe(half.sun.y);
    expect(half.wind.speed).toBeCloseTo((a.skies.public.wind.speed + b.skies.public.wind.speed) / 2, 8);
    vi.setSystemTime(start + interval * 10);
    expect(skyNow(site)).toEqual(b.skies.public);
    receiveSkies({ atMs: start + interval * 10, skies: {} });
    expect(latestSky(site.id)).toBeUndefined();
  });

  it('does not replay missed hours after a suspended tab wakes on a fast clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(start);
    receiveSkies(frame(0), 3600);
    vi.setSystemTime(start + 4500);
    const fresh = frame(4500);
    receiveSkies(fresh, 3600);
    expect(skyNow(site)).toEqual(fresh.skies.public);
  });

  it('holds a still picture until the next real minute while the header continues to read the sky', () => {
    vi.useFakeTimers();
    vi.setSystemTime(start);
    receiveSkies(frame(0));
    const first = skyNow(site, true);
    vi.setSystemTime(start + CALM_MS - 1);
    const second = frame(CALM_MS - 1);
    receiveSkies(second);
    expect(skyNow(site, true)).toEqual(first);
    expect(latestSky(site.id)).toEqual(second.skies.public);
    vi.setSystemTime(start + CALM_MS);
    expect(skyNow(site, true)).toEqual(second.skies.public);
  });

  it('never draws the weather of a public identifier or the next account from a missing observation', () => {
    receiveSkies(frame(0));
    receiveSkies(null);
    expect(latestSky(site.id)).toBeUndefined();
    expect(skyNow(site).parts).toEqual([]);
    expect(skyNow(site)).toEqual(skyNow({ ...site, id: 'another' }));
  });
});
