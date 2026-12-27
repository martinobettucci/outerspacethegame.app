/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/ANIMATION.md §20 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/ANIMATION.md §20 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM_APP.md §§14.143, 14.145 | docs/ANIMATION.md §20 */
import { describe, expect, it } from 'vitest';
import { SKY_WEATHERS, worldSky, type SkyWeather, type SkySource } from '@atg/shared';
import { geology } from '../planetRelief';
import { AIRS, skyLook, type SkyLook } from './skyLook';

const RIG = { sun: 5.3, rim: 1.84, fill: 1.16, probe: 0.76 };
const MINUTE = 60_000;
const climates = ['temperate', 'cold', 'hot', 'poison'] as const;
const path: SkySource = { id: 'path', seed: 'private-783', climate: 'temperate', artificial: true };
const start = worldSky(path, 0, 1);
const evening = start.daylight.sunsetMinute / 60 - 0.6;
const sunAt = (hour: number) => worldSky(path, (hour - start.hour) * 60 * MINUTE, 1).sun;
const at = (hour: number, weather: SkyWeather, climate: (typeof climates)[number] = 'temperate') =>
  skyLook(
    { sun: sunAt(hour), parts: [{ weather, strength: 1 }], wind: { speed: 0.5, heading: 0 }, ground: { wet: 0, snow: 0 } },
    geology[climate],
    RIG,
  );
/** All the light that reaches a plain surface. */
const light = (look: SkyLook) => look.light.power * 0.6 + look.rim.power * 0.3 + look.fill + look.probe;

describe('the light of an hour', () => {
  it('goes from a bright noon to a dark night, by way of a red evening', () => {
    const noon = at(12, 'clear'), dusk = at(evening, 'clear'), night = at(0, 'clear');
    expect(light(noon)).toBeGreaterThan(1.2 * light(dusk));
    expect(light(dusk)).toBeGreaterThan(light(night));
    const warmth = ({ light: { colour } }: SkyLook) => colour[0] / colour[2];
    expect(warmth(dusk)).toBeGreaterThan(2 * warmth(noon));
    expect(warmth(night)).toBeLessThan(1);
    expect(dusk.twilight).toBeGreaterThan(0.5);
    expect(noon.twilight).toBe(0);
  });
  it('raises the lamps at night and in the dark of a storm', () => {
    expect(at(12, 'clear').lamps).toBe(0);
    expect(at(0, 'clear').lamps).toBe(1);
    expect(at(12, 'thunderstorm').lamps).toBeGreaterThan(0.5);
  });
  it('hands the sun over to the moon without any light, so no shadow jumps', () => {
    let last: SkyLook | undefined;
    for (let m = 0; m < 1440; m += 2) {
      const sky = worldSky(path, m * MINUTE, 1);
      const look = skyLook({ ...sky, parts: [{ weather: 'clear', strength: 1 }] }, geology.temperate, RIG);
      const { x, y, z, power } = look.light;
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
      expect(y).toBeGreaterThan(0.16);
      if (last) {
        const turned = Math.hypot(x - last.light.x, z - last.light.z);
        if (turned > 0.1) expect(Math.max(power, last.light.power)).toBeLessThan(0.08);
        expect(Math.abs(power - last.light.power)).toBeLessThan(0.35);
        expect(Math.abs(look.lamps - last.lamps)).toBeLessThan(0.06);
      }
      last = look;
    }
  });
  it('gives no red sky to a world without air', () => {
    const look = skyLook({ sun: sunAt(evening), parts: [], wind: { speed: 0, heading: 0 }, ground: { wet: 0, snow: 0 } }, { sun: 0xffefd7, ambient: 0x6889cd, haze: 0x030916, airless: true }, RIG);
    expect(look.twilight).toBe(0);
    expect(look.light.colour[0] / look.light.colour[2]).toBeLessThan(1.7);
  });
});

describe('the weather over it', () => {
  it('has an air for each weather of each climate', () => {
    for (const climate of climates)
      for (const weather of SKY_WEATHERS[climate]) {
        const air = AIRS[weather];
        for (const value of Object.values(air)) expect(value >= 0 && value <= 1, weather).toBe(true);
      }
  });
  it('dims the sun under a cover and never puts the scene out', () => {
    for (const climate of climates)
      for (const weather of SKY_WEATHERS[climate]) {
        const day = at(12, weather, climate), night = at(0, weather, climate);
        expect(day.light.power).toBeLessThanOrEqual(at(12, 'clear', climate).light.power + 1e-9);
        // The floor that keeps plots and buildings readable in the worst night.
        expect(light(night), climate + ' ' + weather).toBeGreaterThan(1.4);
      }
    expect(at(12, 'overcast').light.power).toBeLessThan(0.55 * at(12, 'clear').light.power);
  });
  it('passes from one weather to the next without a jump of the picture', () => {
    const world: SkySource = { id: 'passage', seed: 'test-passage', climate: 'temperate', artificial: false };
    let last: SkyLook | undefined;
    for (let m = 0; m < 6 * 1440; m += 3) {
      const look = skyLook(worldSky(world, m * MINUTE, 1), geology.temperate, RIG);
      if (last) for (const k of ['cover', 'patches', 'mist', 'fall', 'wet', 'snow'] as const) expect(Math.abs(look[k] - last[k]), k + ' ' + m).toBeLessThan(0.12);
      last = look;
    }
  });
});
