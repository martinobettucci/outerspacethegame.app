/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
import { GAME_DAY_SECONDS } from './constants.js';
import { UNIT_UPKEEP_CELLS_PER_DAY } from './units.js';
import { SKY_DAY, worldSky, type SkyPicture, type SkySource, type WorldSky } from './worldSky.js';

export const GENERATOR_KEYS = ['solar_field', 'wind_turbine'] as const;
export type GeneratorKey = (typeof GENERATOR_KEYS)[number];
export type GeneratorLevel = 1 | 2 | 3;
export const isGenerator = (key: string): key is GeneratorKey => GENERATOR_KEYS.some((k) => k === key);
/** [TUNE] Cells per game day, before the sky or wind. */
export const GENERATOR_CELLS = [0.25, 0.35, 0.42] as const;
export const SOLAR_HOURS = 6;
export const SOLAR_SKY = {
  none: 1, clear: 1, heat_haze: 1, wind: 1,
  high_cloud: .7, low_mist: .7, cloudy: .7,
  overcast: .4, fog: .4, ice_fog: .4, spores: .4, rain: .4, snowfall: .4, acid_rain: .4,
  thunderstorm: .15, dry_thunder: .15, electric_storm: .15, blizzard: .15, dust: .15, sandstorm: .15,
} as const satisfies Record<SkyPicture['weather'], number>;

export type PowerStop = 'sealed' | 'stopped' | 'storage_full' | 'paused' | 'no_wind' | null;
export interface PowerSky {
  sunMinutes: number;
  weather: SkyPicture['weather'];
  windSpeed: number;
}
export interface GeneratorSite {
  buildingId: string;
  key: GeneratorKey;
  level: GeneratorLevel;
  stop: PowerStop;
}
export interface Generation {
  sky: PowerSky;
  sites: readonly GeneratorSite[];
}

/** Full storage is a stop. A crew efficiency or a slow governor is not. */
export function powerStop(site: PowerStop, inhabited: boolean, storageU: number): PowerStop {
  return site ?? (!inhabited ? 'stopped' : storageU >= 1 ? 'storage_full' : null);
}

export interface PowerForecast {
  day: PowerPeriod[];
  sites: GeneratorSite[];
  /** A prospective site is already built for the purpose of this reading. */
  placementStop: PowerStop;
}

export interface PowerPeriod extends PowerSky {
  fromMinute: number;
  toMinute: number;
}

export function powerSky(sky: WorldSky): PowerSky {
  return { sunMinutes: sky.daylight.sunMinutes, weather: sky.weather, windSpeed: sky.spellWind };
}

/** A reason is data, never a sentence in the language of the server. */
export function powerReasons(key: GeneratorKey, sky: PowerSky, stop: PowerStop = null) {
  const sun = Math.max(0, Math.min(1, sky.sunMinutes / (60 * SOLAR_HOURS)));
  const cover = SOLAR_SKY[sky.weather];
  const wind = sky.weather === 'none' ? 0 : Math.max(0, Math.min(1, sky.windSpeed));
  const held: PowerStop = stop ?? (key === 'wind_turbine' && !wind ? 'no_wind' : null);
  const factor = held ? 0 : key === 'solar_field' ? sun * cover : wind;
  return { sun, cover, wind, stop: held, factor };
}

export function solarOutput(level: GeneratorLevel, sky: PowerSky, stop: PowerStop = null): number {
  return GENERATOR_CELLS[level - 1]! * powerReasons('solar_field', sky, stop).factor;
}
export function turbineOutput(level: GeneratorLevel, sky: PowerSky, stop: PowerStop = null): number {
  return GENERATOR_CELLS[level - 1]! * powerReasons('wind_turbine', sky, stop).factor;
}
export const generatorOutput = { solar_field: solarOutput, wind_turbine: turbineOutput };

/** Climate alone does not give the wind. Retain every private spell, even
 * when two adjacent spells make one block in the visible weather strip. */
export function powerDay(world: SkySource, atMs: number, timeScale: number): PowerPeriod[] {
  const minuteMs = GAME_DAY_SECONDS * 1000 / timeScale / SKY_DAY.minutes;
  const periods: PowerPeriod[] = [];
  let fromMinute = 0, at = atMs;
  while (fromMinute < SKY_DAY.minutes) {
    const sky = worldSky(world, at, timeScale);
    const end = sky.spellEndsAt;
    const toMinute = end === null ? SKY_DAY.minutes : Math.min(SKY_DAY.minutes, (end - atMs) / minuteMs);
    if (!(toMinute > fromMinute)) throw new RangeError('A wind change must advance the clock');
    periods.push({ ...powerSky(sky), fromMinute, toMinute });
    if (end === null) break;
    at = end;
    fromMinute = toMinute;
  }
  return periods;
}

export function averagePower(key: GeneratorKey, level: GeneratorLevel, day: readonly PowerPeriod[], stop: PowerStop = null): number {
  return day.reduce((sum, p) => sum + generatorOutput[key](level, p, stop) * (p.toMinute - p.fromMinute), 0) / SKY_DAY.minutes;
}

export function powerReading(key: GeneratorKey, level: GeneratorLevel, day: readonly PowerPeriod[], stop: PowerStop = null) {
  const sky = day[0]!;
  const average = averagePower(key, level, day, stop);
  return { now: generatorOutput[key](level, sky, stop), average, units: average / UNIT_UPKEEP_CELLS_PER_DAY,
    reasons: powerReasons(key, sky, stop) };
}

export type PowerReading = ReturnType<typeof powerReading>;
export interface PowerSiteSummary extends GeneratorSite {
  weather: PowerSky['weather'];
  sunMinutes: number;
  reading: PowerReading;
  next?: PowerReading;
}
export interface PowerSummary {
  preview: Record<GeneratorKey, PowerReading>;
  sites: PowerSiteSummary[];
}

/** Keep the sequence of spells in the private bulletin. A card needs three
 * figures. Only an installed machine needs the causes and the next level. */
export function powerSummary({ day, sites, placementStop }: PowerForecast): PowerSummary {
  const { sunMinutes, weather } = day[0]!;
  return {
    preview: {
      solar_field: powerReading('solar_field', 1, day, placementStop),
      wind_turbine: powerReading('wind_turbine', 1, day, placementStop),
    },
    sites: sites.map(site => ({
      ...site, sunMinutes, weather,
      reading: powerReading(site.key, site.level, day, site.stop),
      ...(site.level < GENERATOR_CELLS.length && {
        next: powerReading(site.key, site.level === 1 ? 2 : 3, day, site.stop),
      }),
    })),
  };
}
