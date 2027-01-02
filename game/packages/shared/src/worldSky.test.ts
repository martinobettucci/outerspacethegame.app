/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/DAT.md §14.146 */
import { describe, expect, it } from 'vitest';
import { GAME_DAY_SECONDS, PRODUCTION_TIME_SCALE } from './constants.js';
import { lightning, skyCharacter, SKY_WEATHERS, worldSky, type SkySource, type WorldSky } from './worldSky.js';

const NOW = Date.UTC(2027, 0, 14, 9, 12, 40);
const HOUR = 3_600_000 / PRODUCTION_TIME_SCALE;
const climates = ['temperate', 'cold', 'hot', 'poison'] as const;
const world = (id: string, climate: SkySource['climate'] = 'temperate', artificial = false): SkySource => ({ id, climate, artificial, seed: id });
const sky = (w: SkySource, at = NOW) => worldSky(w, at, PRODUCTION_TIME_SCALE);
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b));

describe('The hour of a world', () => {
  it('is the same for every reader, and nothing but the arguments decides it', () => {
    for (const c of climates) {
      const first = sky(world('w-7', c));
      sky(world('another', c), NOW + 5 * HOUR);
      expect(sky({ artificial: false, climate: c, id: 'w-7', seed: 'w-7' })).toEqual(first);
      expect(JSON.parse(JSON.stringify(first))).toEqual(first);
    }
  });
  it('gives one day a game day, at any speed of the clock', () => {
    for (const speed of [1, 4, 7200]) {
      const day = (GAME_DAY_SECONDS * 1000) / speed;
      const at = (ms: number) => worldSky(world('w-1'), NOW + ms, speed).hour;
      expect(apart(at(day), at(0))).toBeLessThan(1e-3);
      expect(apart(at(day / 4), (at(0) + 6) % 24)).toBeLessThan(1e-3);
    }
  });
  it('keeps a fixed shift between two worlds', () => {
    const gap = (at: number) => (sky(world('w-1'), at).hour - sky(world('w-2'), at).hour + 24) % 24;
    for (let i = 1; i < 40; i++) expect(apart(gap(NOW + i * 7.3 * HOUR), gap(NOW))).toBeLessThan(1e-6);
  });
  it('spreads a thousand worlds over the whole day', () => {
    const hours = Array.from({ length: 1000 }, (_, i) => sky(world('world-' + i)).hour);
    const slices = Array.from({ length: 8 }, (_, k) => hours.filter((h) => Math.floor(h / 3) === k).length);
    for (const n of slices) expect(n).toBeGreaterThan(90), expect(n).toBeLessThan(165);
  });
  it('puts the sun on the horizon at dawn and sunset, and highest at noon', () => {
    const w = world('w-3'), start = NOW - sky(w).hour * HOUR;
    const height = (h: number) => sky(w, start + h * HOUR).sun.height;
    const { dawnMinute, sunsetMinute } = sky(w).daylight;
    expect(height(dawnMinute / 60)).toBeCloseTo(0, 4);
    expect(height(sunsetMinute / 60)).toBeCloseTo(0, 4);
    expect(height(12)).toBeGreaterThan(0.8);
    expect(height(0)).toBeCloseTo(-height(12), 4);
    for (let h = 0; h < 24; h += 0.5) {
      const { x, y, z, height: up } = sky(w, start + h * HOUR).sun;
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
      expect(y).toBe(up);
      expect(height(h)).toBeLessThanOrEqual(height(12) + 1e-9);
    }
  });
});

describe('The weather of a world', () => {
  it('draws only what its climate allows, and everything it allows', () => {
    for (const c of climates) {
      const seen = new Set<string>();
      for (let i = 0; i < 400; i++) for (let k = 0; k < 12; k++) seen.add(sky(world('w' + i, c), NOW + k * 5 * HOUR).weather);
      expect([...seen].sort()).toEqual([...SKY_WEATHERS[c]].sort());
    }
  });
  it('has no weather over an artificial world, but a day and a night', () => {
    const hours = new Set<number>();
    for (let k = 0; k < 24; k++) {
      const s = sky(world('station', 'cold', true), NOW + k * HOUR);
      hours.add(Math.floor(s.hour));
      expect(s).toMatchObject({ weather: 'none', strength: 0, next: null, changesAt: null, wind: { speed: 0 }, ground: { wet: 0, snow: 0 }, parts: [] });
    }
    expect(hours.size).toBeGreaterThanOrEqual(23);
  });
  it('announces the next change at its instant', () => {
    for (let i = 0; i < 60; i++) {
      const w = world('w' + i, climates[i % 4]!), s = sky(w);
      expect(s.changesAt!).toBeGreaterThan(NOW);
      expect(sky(w, s.changesAt! - 2000).weather).toBe(s.weather);
      expect(sky(w, s.changesAt! + 2000).weather).toBe(s.next);
      expect(s.next).not.toBe(s.weather);
    }
  });
  it('lasts a few game hours', () => {
    let changes = 0;
    for (let i = 0; i < 100; i++) {
      const w = world('w' + i, climates[i % 4]!);
      let at = NOW;
      for (let k = 0; k < 6; k++) {
        const until = sky(w, at + 1).changesAt!;
        if (k) expect((until - at) / HOUR).toBeGreaterThan(2.4);
        at = until;
        changes++;
      }
      expect((at - NOW) / HOUR / 6).toBeLessThan(30);
    }
    expect(changes).toBe(600);
  });
  it('never jumps: a minute of the game moves nothing by more than a few hundredths', () => {
    const amounts = (s: WorldSky) => Object.fromEntries(s.parts.map((p) => [p.weather, p.strength]));
    for (const c of climates)
      for (let i = 0; i < 6; i++) {
        let before = sky(world('w' + i, c));
        for (let m = 1; m < 60 * 40; m++) {
          const s = sky(world('w' + i, c), NOW + (m * HOUR) / 60);
          const a = amounts(before), b = amounts(s);
          for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) expect(Math.abs((a[k] ?? 0) - (b[k] ?? 0))).toBeLessThan(0.04);
          expect(Math.abs(s.wind.speed - before.wind.speed)).toBeLessThan(0.04);
          expect(Math.abs(s.wind.heading - before.wind.heading)).toBeLessThan(0.05);
          expect(Math.abs(s.ground.wet - before.ground.wet)).toBeLessThan(0.04);
          expect(Math.abs(s.ground.snow - before.ground.snow)).toBeLessThan(0.04);
          before = s;
        }
      }
  });
  it('gives each world its own frequencies: mostly clear, windy or wet', () => {
    const kinds = { clear: 0, windy: 0, wet: 0 };
    const fair = { clear: 0, windy: 0, wet: 0 }, wind = { ...fair }, rain = { ...fair };
    for (let i = 0; i < 1000; i++) {
      const w = world('world-' + i), kind = skyCharacter(w.seed);
      kinds[kind]++;
      for (let k = 0; k < 24; k++) {
        const { weather } = sky(w, NOW + k * 9 * HOUR);
        fair[kind] += Number(weather === 'clear' || weather === 'cloudy');
        wind[kind] += Number(weather === 'wind');
        rain[kind] += Number(weather === 'rain' || weather === 'thunderstorm');
      }
    }
    for (const n of Object.values(kinds)) expect(n).toBeGreaterThan(250);
    const share = (t: typeof fair, k: keyof typeof kinds) => t[k] / kinds[k] / 24;
    expect(share(fair, 'clear')).toBeGreaterThan(0.6);
    expect(share(wind, 'windy')).toBeGreaterThan(2 * share(wind, 'clear'));
    expect(share(rain, 'wet')).toBeGreaterThan(2 * share(rain, 'clear'));
  });
  it('changes with the climate that a terraformer gives, not with the hour', () => {
    const before = sky(world('w-9', 'poison')), after = sky(world('w-9', 'temperate'));
    expect(after.hour).toBe(before.hour);
    expect(after.sun).toEqual(before.sun);
    expect(SKY_WEATHERS.temperate).toContain(after.weather);
  });
  it('keeps heat haze for the day', () => {
    for (let i = 0; i < 300; i++) for (let k = 0; k < 8; k++) {
      const s = sky(world('w' + i, 'hot'), NOW + k * 3 * HOUR);
      if (s.parts.some((p) => p.weather === 'heat_haze')) expect(s.sun.height).toBeGreaterThan(0);
    }
  });
  it('leaves the ground wet after rain and white after snow, for a while', () => {
    let dried = 0, melted = 0;
    for (let i = 0; i < 200; i++) {
      const w = world('w' + i), s = sky(w);
      if (s.weather === 'rain') {
        const late = sky(w, s.changesAt! - 1000);
        expect(late.ground.wet).toBeGreaterThan(0.4);
        if (!['rain', 'thunderstorm'].includes(s.next!)) dried++, expect(sky(w, s.changesAt! + HOUR).ground.wet).toBeGreaterThan(0.2);
      }
      const c = world('w' + i, 'cold'), t = sky(c);
      if (t.weather === 'snowfall' && t.next !== 'blizzard') melted++, expect(sky(c, t.changesAt! + 2 * HOUR).ground.snow).toBeGreaterThan(0.3);
    }
    expect(dried).toBeGreaterThan(3);
    expect(melted).toBeGreaterThan(3);
  });
  it('refuses a clock that does not run', () => {
    expect(() => worldSky(world('w'), NOW, 0)).toThrow(RangeError);
    expect(() => worldSky(world('w'), Number.NaN, 4)).toThrow(RangeError);
  });
});

describe('Lightning', () => {
  it('flashes at most three times in any second, gently, for everybody at once', () => {
    let peaks: number[] = [], last = 0, rising = false, top = 0;
    for (let ms = 0; ms < 240_000; ms += 10) {
      const { flash } = lightning('storm-world', NOW + ms, 1);
      expect(lightning('storm-world', NOW + ms, 1).flash).toBe(flash);
      expect(Math.abs(flash - last)).toBeLessThan(0.2);
      if (rising && flash < last) peaks.push(ms);
      rising = flash > last;
      top = Math.max(top, flash);
      last = flash;
    }
    expect(top).toBeGreaterThan(0.6);
    expect(top).toBeLessThanOrEqual(1);
    expect(peaks.length).toBeGreaterThan(15);
    for (const p of peaks) expect(peaks.filter((q) => q >= p && q < p + 1000).length).toBeLessThanOrEqual(3);
  });
  it('is dark without a storm', () => {
    for (let ms = 0; ms < 20_000; ms += 50) expect(lightning('storm-world', NOW + ms, 0).flash).toBe(0);
  });
});
