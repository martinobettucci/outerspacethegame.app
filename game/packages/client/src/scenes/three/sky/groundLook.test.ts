/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
import { afterEach, expect, it, vi } from 'vitest';
import { type SkyPicture, type SkyWeather } from '@atg/shared';
import { receiveSkies, skyNow, skyPollMs } from './skyClock';
import { skyLook } from './skyLook';
import { geology } from '../planetRelief';

const world = { id: 'shore', climate: 'temperate', artificial: false } as const;
function picture(weather: SkyWeather, speed: number, strength = 1): SkyPicture {
  return { hour: 12, weather, parts: [{ weather, strength }],
    sun: { x: 0, y: .8, z: -.6, height: .8 }, wind: { heading: 1.6, speed },
    ground: { wet: .4, snow: .3, ice: .6, sand: .8, roost: 1 } };
}
const look = (sky: SkyPicture) => skyLook(sky, geology.temperate, { sun: 5, rim: 1, fill: 1, probe: 1 });
afterEach(() => { receiveSkies(null); vi.useRealTimers(); });

it('blends each received layer, keeps one still pose and takes the real picture on return', () => {
  vi.useFakeTimers();
  const t = Date.UTC(2026, 11, 28), dt = skyPollMs(3600);
  const a = picture('clear', .1), b = picture('blizzard', .94);
  a.ground = { wet: 0, snow: 0 };
  vi.setSystemTime(t);
  receiveSkies({ atMs: t, skies: { shore: a } }, 3600);
  expect(skyNow(world, true)).toEqual(a);
  vi.setSystemTime(t + dt);
  receiveSkies({ atMs: t + dt, skies: { shore: b } }, 3600);
  vi.setSystemTime(t + dt * 1.5);
  expect(look(skyNow(world))).toMatchObject({ wet: .2, snow: .15, ice: .3, sand: .4, roost: .5, heading: 1.6 });
  expect(skyNow(world, true)).toEqual(a);
  receiveSkies(null);
  expect(look(skyNow(world))).toMatchObject({ ice: 0, sand: 0, roost: 0 });
  receiveSkies({ atMs: t + dt, skies: { shore: b } }, 3600);
  expect(look(skyNow(world, true))).toEqual(look(b));
});

it.each(['fog', 'ice_fog', 'low_mist'] as const)('lights the road in daylight %s independently of work', kind => {
  const clear = look(picture('clear', .1)), fog = look(picture(kind, .05));
  expect(fog.roadLights).toBeGreaterThan(.8);
  expect(fog.lamps).toBe(clear.lamps);
  expect(clear.roadLights).toBe(0);
});

it.each(['thunderstorm', 'blizzard', 'sandstorm', 'dry_thunder', 'electric_storm'] as const)(
  'separates shelter, debris and the actual sea state in %s', kind => {
    const heavy = look(picture(kind, .7)), light = look(picture(kind, .2, .2));
    expect(heavy.shelter).toBe(1);
    expect(heavy.squall).toBe(1);
    expect(heavy.shelter).toBeGreaterThan(light.shelter);
    expect(heavy.inPort).toBe(1);
    expect(light.inPort).toBe(0);
    expect(look(picture('wind', .48)).inPort).toBeGreaterThan(0);
    expect(look(picture('wind', .48)).inPort).toBeLessThan(1);
    expect(look(picture('clear', .12)).shelter).toBe(0);
  });
