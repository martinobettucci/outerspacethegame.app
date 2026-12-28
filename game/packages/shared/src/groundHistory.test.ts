/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { describe, expect, it } from 'vitest';
import { observedSky, SKY_WEATHERS, weatherBulletin, worldSky, type SkySource, type SkyWeather } from './worldSky.js';

const start = Date.UTC(2026, 11, 28, 16);
const bare = { wet: 0, snow: 0, ice: 0, sand: 0, roost: 0 };
const climates = Object.keys(SKY_WEATHERS) as SkySource['climate'][];
const fields = Object.keys(bare) as (keyof typeof bare)[];
function source(climate: SkySource['climate'], i: number): SkySource {
  return { id: 'public', seed: 'private-test-' + i, climate, artificial: false };
}

describe.each([1, 3600])('traces of the served sky at speed %i', speed => {
  const hour = 3600000 / speed;
  function passage(climate: SkySource['climate'], before: SkyWeather, after: SkyWeather) {
    for (let i = 0; i < 1200; i++) {
      const w = source(climate, i);
      const s = worldSky(w, start, speed);
      if (s.weather === before && s.next === after && s.changesAt !== null) {
        const at = s.changesAt;
        return { w, at, read: (hours: number) => worldSky(w, at + hours * hour, speed) };
      }
    }
    throw new Error('Missing passage ' + before + ' to ' + after);
  }

  it.each([
    ['temperate', 'rain', 'wet'], ['poison', 'acid_rain', 'wet'],
    ['cold', 'ice_fog', 'ice'], ['cold', 'snowfall', 'snow'], ['cold', 'blizzard', 'ice'],
    ['hot', 'sandstorm', 'sand'], ['hot', 'dust', 'sand'],
  ] as const)('builds and clears %s %s from the actual past', (climate, weather, layer) => {
    const { read, w, at } = passage(climate, weather, 'clear');
    const full = read(0).ground[layer], later = read(2);
    expect(full).toBeGreaterThan(.2);
    expect(later.ground[layer]).toBeGreaterThan(0);
    expect(later.ground[layer]).toBeLessThan(full);
    expect(later.parts.map(p => p.weather)).toEqual(['clear']);
    for (let i = 0; i < 180; i++) worldSky(source(climate, 2000 + i), start + i * hour, speed);
    expect(read(2).ground).toEqual(later.ground);
    expect(weatherBulletin(w, at + 2 * hour, speed).now.ground).toEqual(later.ground);
    const into = passage(climate, 'clear', weather);
    expect(into.read(2).ground[layer]).toBeGreaterThan(into.read(0).ground[layer]!);
  });

  it.each([['cold', 'blizzard'], ['temperate', 'thunderstorm']] as const)(
    'moves the %s flock to cover before %s without sending the next weather', (climate, storm) => {
      const { read } = passage(climate, 'clear', storm);
      expect(read(-1.5).ground.roost).toBe(0);
      const early = observedSky(read(-.4));
      expect(early.parts.map(p => p.weather)).toEqual(['clear']);
      expect(early.ground.roost).toBeGreaterThan(0);
      expect(early.ground.roost).toBeLessThan(1);
      expect(read(-.01).ground.roost).toBe(1);
      expect(read(2).ground.roost).toBe(1);
      expect(JSON.stringify(early)).not.toContain(storm);
      expect(Object.keys(early.ground).sort()).toEqual([...fields].sort());
      expect(Object.keys(early).sort()).toEqual(['ground', 'hour', 'parts', 'sun', 'weather', 'wind']);
      const out = passage(climate, storm, 'clear');
      expect(out.read(.5).ground.roost).toBeLessThan(1);
      expect(out.read(1.25).ground.roost).toBe(0);
    });

  it('keeps every channel bounded and continuous at changes, including repeated spells', () => {
    for (const climate of climates) {
      const w = source(climate, 23);
      expect(worldSky({ ...w, artificial: true }, start, speed).ground).toEqual(bare);
      let repeated = 0;
      for (let i = 0, t = start; i < 100; i++) {
        const now = worldSky(w, t, speed);
        if (now.spellEndsAt !== now.changesAt) repeated++;
        t = now.spellEndsAt!;
        const a = worldSky(w, t - 1, speed), b = worldSky(w, t + 1, speed);
        for (const k of fields) {
          expect(a.ground[k]).toBeGreaterThanOrEqual(0);
          expect(a.ground[k]).toBeLessThanOrEqual(1);
          expect(Math.abs(a.ground[k]! - b.ground[k]!)).toBeLessThan(.005);
        }
        if (climate === 'hot' || climate === 'poison') expect(a.ground.roost).toBe(0);
        if (climate !== 'hot') expect(a.ground.sand).toBe(0);
        if (climate !== 'cold') expect(a.ground.ice).toBe(0);
      }
      expect(repeated).toBeGreaterThan(0);
    }
  });
});
