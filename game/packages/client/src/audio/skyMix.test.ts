/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { describe, expect, it } from 'vitest';
import { SKY_WEATHERS, worldSky, type Climate, type SkyPart, type SkyWeather } from '@atg/shared';
import { skyMix, thunder } from './skyMix';

const weather = {
  clear: '', cloudy: '', overcast: '', fog: '', ice_fog: '', heat_haze: '', high_cloud: '', low_mist: '', spores: '',
  wind: 'wind', rain: 'rain', thunderstorm: 'rain', snowfall: 'snow-wind', blizzard: 'snow-wind',
  dust: 'sand', sandstorm: 'sand', dry_thunder: 'wind', electric_storm: 'acid-rain', acid_rain: 'acid-rain',
};
const storms = ['thunderstorm', 'electric_storm', 'dry_thunder', 'blizzard', 'sandstorm'];
/** A storm layer weighs 3.24 times an ordinary one: 0.6 × 2.24 more power. */
const expected = (parts: readonly SkyPart[]) =>
  1 + 1.344 * parts.reduce((s, p) => s + (storms.includes(p.weather) ? p.strength : 0), 0);
const power = (mix: Map<string, number>) => [...mix.values()].reduce((s, g) => s + g * g, 0);
describe('the sound of the public sky', () => {
  for (const climate of Object.keys(SKY_WEATHERS) as Climate[]) {
    const day = 'sky/' + climate + '-day', night = 'sky/' + climate + '-night';
    it(climate + ' follows every hour, dawn and sunset, even with unequal days', () => {
      const site = { id: 'shore', climate, artificial: false, seed: climate };
      const start = worldSky(site, 0, 1);
      const at = (minute: number) => worldSky(site, (minute - start.hour * 60) * 60000, 1);
      for (let h = 0; h < 24; h++) {
        const sky = at(h * 60);
        const mix = skyMix(climate, sky.sun.height, sky.parts);
        expect(power(mix)).toBeCloseTo(expected(sky.parts), 10);
        expect(mix.has(day)).toBe(sky.sun.height > -0.16);
        expect(mix.has(night)).toBe(sky.sun.height < 0.24);
      }
      for (const minute of [start.daylight.dawnMinute, start.daylight.sunsetMinute]) {
        const fade = [-1, 0, 1].map(m => skyMix(climate, at(minute + m).sun.height, []).get(day)!);
        expect(fade[1]).toBeCloseTo(Math.sqrt(0.352));
        expect(Math.sign(fade[2]! - fade[0]!)).toBe(minute < 720 ? 1 : -1);
      }
    });
    it(climate + ' shares power at every weather crossing, even at dusk', () => {
      for (const a of SKY_WEATHERS[climate]) for (const b of SKY_WEATHERS[climate]) {
        for (const t of [0, 0.01, 0.5, 0.99, 1]) {
          const parts: SkyPart[] = [{ weather: a, strength: 1 - t }, { weather: b, strength: t }];
          const mix = skyMix(climate, 0, parts);
          expect(power(mix)).toBeCloseTo(expected(parts), 10);
          const wet = [...new Set([weather[a], weather[b]].filter(Boolean))];
          for (const key of wet) {
            const amount = parts.reduce((s, p) => s + (weather[p.weather] === key ? p.strength * (storms.includes(p.weather) ? 3.24 : 1) : 0), 0);
            expect(mix.get('sky/' + key) ?? 0).toBeCloseTo(Math.sqrt(0.6 * amount), 8);
          }
          expect(mix.size).toBe(2 + new Set(parts.filter(p => p.strength && weather[p.weather]).map(p => weather[p.weather])).size);
        }
      }
    });
  }
  it('raises only the weather of a storm, 3.7 dB over an ordinary sky', () => {
    const at = (name: SkyWeather, strength: number) => skyMix('temperate', 1, [{ weather: name, strength }]);
    const ordinary: SkyWeather[] = ['rain', 'acid_rain', 'wind', 'snowfall', 'dust'];
    storms.forEach((storm, i) => {
      for (const strength of [0.3, 1]) {
        const loud = at(storm as SkyWeather, strength), calm = at(ordinary[i]!, strength);
        expect(power(calm)).toBeCloseTo(1, 10);
        expect(power(loud)).toBeCloseTo(1 + 1.344 * strength, 10);
        expect([...loud.keys()].filter(key => !calm.has(key))).toEqual([]);
        expect(loud.get('sky/temperate-day')).toBeCloseTo(calm.get('sky/temperate-day')!, 10);
      }
    });
  });
  it('keeps the same distance at both pulses and delays the distant rolls the most', () => {
    const seen = new Map<string, number>();
    for (let at = 0; at < 500000; at += 5000) {
      const hit = thunder('shore', at);
      expect(thunder('shore', at)).toEqual(hit);
      seen.set(hit.file, hit.delay);
    }
    expect([...seen].sort()).toEqual([['sky/thunder-1', 0.45], ['sky/thunder-2', 1.25], ['sky/thunder-3', 2.25]]);
  });
});
