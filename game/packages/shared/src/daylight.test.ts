/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 */
import { describe, expect, it } from 'vitest';
import { daylight, observedSky, skyLocalMinute, weatherBulletin, worldSky, type SkySource } from './worldSky.js';

const at = Date.UTC(2027, 0, 1, 21, 33, 7);
const source = (n: number): SkySource => ({ id: 'public', seed: 'private-' + n, climate: 'hot', artificial: false });
const minute = (speed: number) => 60_000 / speed;
function extreme(sunMinutes: number) {
  for (let i = 0; i < 10_000; i++) {
    const w = source(i);
    if (daylight(w.seed).sunMinutes === sunMinutes) return w;
  }
  throw new Error('Unreachable day length ' + sunMinutes);
}

describe('the daylight of a world', () => {
  it('spreads a thousand fixed days over the full interval and keeps noon in the middle', () => {
    const counts = Array<number>(8).fill(0);
    for (let i = 0; i < 1000; i++) {
      const w = source(i), d = daylight(w.seed);
      expect(Number.isInteger(d.dawnMinute)).toBe(true);
      expect(d.sunMinutes).toBeGreaterThanOrEqual(144);
      expect(d.sunMinutes).toBeLessThanOrEqual(1296);
      expect(d.dawnMinute + d.sunsetMinute).toBe(1440);
      expect(d.sunsetMinute - d.dawnMinute).toBe(d.sunMinutes);
      expect(worldSky({ ...w, climate: 'cold', artificial: true }, at, 3600).daylight).toEqual(d);
      counts[Math.min(7, Math.floor((d.sunMinutes - 144) / 144))]!++;
    }
    for (const n of counts) expect(n).toBeGreaterThan(85), expect(n).toBeLessThan(165);
  });
  it.each([[144, 648, 792], [1296, 72, 1368]])('crosses exactly on the minute for %i minutes of sun without a jump', (sunMinutes, dawnMinute, sunsetMinute) => {
    const w = extreme(sunMinutes);
    for (const speed of [1, 4, 3600]) {
      const zero = at - worldSky(w, at, speed).hour * 60 * minute(speed);
      const sun = (m: number) => worldSky(w, zero + m * minute(speed), speed).sun;
      expect(daylight(w.seed)).toEqual({ dawnMinute, sunsetMinute, sunMinutes });
      expect(sun(0).height).toBeLessThan(-0.8);
      expect(sun(720).height).toBeGreaterThan(0.8);
      for (const [m, sign] of [[dawnMinute, 1], [sunsetMinute, -1]] as const) {
        expect(sun(m).height).toBeCloseTo(0, 6);
        expect(sun(m).x).toBeCloseTo(sign, 6);
        expect(sun(m - 1).height * sign).toBeLessThan(0);
        expect(sun(m + 1).height * sign).toBeGreaterThan(0);
        const left = sun(m).height - sun(m - 0.01).height;
        const right = sun(m + 0.01).height - sun(m).height;
        expect(left).toBeCloseTo(right, 6);
      }
      let before = sun(0);
      for (let m = 1; m <= 1440; m++) {
        const s = sun(m);
        expect(Math.hypot(s.x, s.y, s.z)).toBeCloseTo(1, 8);
        expect(Math.hypot(s.x - before.x, s.y - before.y, s.z - before.z)).toBeLessThan(0.034);
        if (m !== dawnMinute && m !== sunsetMinute) expect(s.height > 0).toBe(m > dawnMinute && m < sunsetMinute);
        before = s;
      }
    }
  });
  it('requires private input even for an artificial world and never caches by public identity', () => {
    const a = source(1), b = source(2);
    expect(() => worldSky({ ...a, artificial: true, seed: '' }, at, 4)).toThrow();
    const first = worldSky(a, at, 4);
    expect(worldSky(b, at, 4).daylight).not.toEqual(first.daylight);
    expect(worldSky(b, at, 4).wind).not.toEqual(first.wind);
    expect(worldSky(a, at, 4)).toEqual(first);
  });

  it.each([1, 4, 3600, 7200])('keeps the correct minute and header step at both crossings at speed %i', (speed) => {
    const time = Date.UTC(2027, 0, 1, 1, 2, 3);
    for (let i = 0; i < 100; i++) {
      const w = source(i), reading = worldSky(w, time, speed);
      const midnight = time - reading.hour * 60 * minute(speed);
      for (const m of [reading.daylight.dawnMinute, reading.daylight.sunsetMinute]) {
        const crossing = midnight + m * minute(speed);
        const s = worldSky(w, crossing, speed);
        expect(s.hour).toBe(m / 60);
        expect(s.sun.height).toBe(0);
        expect(observedSky(s).hour).toBe(Math.floor(m / 10) / 6);
        expect(skyLocalMinute(s.hour * 60)).toBe(m);
        // The small allowance for arithmetic noise must never swallow a real millisecond.
        expect(worldSky(w, crossing - 1, speed).hour).toBeLessThan(s.hour);
        expect(worldSky(w, crossing + 1, speed).hour).toBeGreaterThan(s.hour);
      }
    }
  });
});

describe('present picture and private bulletin', () => {
  it('shows only what has started, including during the hour of passage', () => {
    const w = source(3), s = worldSky(w, at, 1), boundary = s.changesAt!;
    const before = observedSky(worldSky(w, boundary - minute(1), 1));
    expect(Object.keys(before).sort()).toEqual(['ground', 'hour', 'parts', 'sun', 'weather', 'wind']);
    expect(before.hour * 6).toBeCloseTo(Math.round(before.hour * 6), 8);
    expect(before.parts.map((p) => p.weather)).toEqual([s.weather]);
    const during = observedSky(worldSky(w, boundary + 30 * minute(1), 1));
    expect(during.weather).toBe(s.next);
    expect(during.parts.map((p) => p.weather)).toEqual([s.next, s.weather]);
    expect(during.parts.every((p) => p.strength > 0)).toBe(true);
  });
  it.each([1, 3600])('clips consecutive spells to exactly one day at speed %i', (speed) => {
    for (let i = 0; i < 100; i++) {
      const w = source(i), b = weatherBulletin(w, at, speed);
      expect(b.id).toBe(w.id);
      expect(b.atMs).toBe(at);
      expect(b.daylight).toEqual(daylight(w.seed));
      expect(b.now.weather).toBe(worldSky(w, at, speed).weather);
      let from = 0, previous;
      for (const p of b.spells) {
        expect(p.fromMinute).toBe(from);
        expect(p.toMinute).toBeGreaterThan(from);
        expect(p.weather).not.toBe(previous);
        for (const f of [0.01, 0.5, 0.99]) {
          const t = at + (from + (p.toMinute - from) * f) * minute(speed);
          expect(p.weather).toBe(worldSky(w, t, speed).weather);
        }
        from = p.toMinute;
        previous = p.weather;
      }
      expect(from).toBe(1440);
      expect(JSON.stringify(b)).not.toContain(w.seed);
    }
  });
  it.each([1, 4, 3600, 7200])('opens the right spell at the exact announced instant at speed %i', (speed) => {
    for (let i = 0; i < 100; i++) {
      const w = source(i), first = worldSky(w, Date.UTC(2027, 0, 1, 1, 2, 3), speed);
      if (first.changesAt === null) continue;
      const b = weatherBulletin(w, first.changesAt, speed);
      expect(b.now.weather).toBe(first.next);
      expect(b.spells[0]!.weather).toBe(first.next);
      expect(b.spells[0]!.toMinute).toBeGreaterThan(0);
    }
  });

  it('keeps the light strip and no weather over an artificial world', () => {
    const b = weatherBulletin({ ...extreme(144), artificial: true }, at, 4);
    expect(b.now.weather).toBe('none');
    expect(b.daylight.sunMinutes).toBe(144);
    expect(b.spells).toEqual([{ fromMinute: 0, toMinute: 1440, weather: 'none' }]);
  });
});
