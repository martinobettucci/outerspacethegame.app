/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { ENVIRONMENT_TRIM, seededFloat, type Climate, type SkyPart, type SkyWeather } from '@atg/shared';
import { dayShare } from '../scenes/three/sky/skyLook';

const layers: Record<SkyWeather, string | null> = {
  clear: null, cloudy: null, overcast: null, fog: null, ice_fog: null,
  heat_haze: null, high_cloud: null, low_mist: null, spores: null,
  rain: 'rain', thunderstorm: 'rain', wind: 'wind', dry_thunder: 'wind',
  snowfall: 'snow-wind', blizzard: 'snow-wind', dust: 'sand', sandstorm: 'sand',
  acid_rain: 'acid-rain', electric_storm: 'acid-rain',
};

const STORMS: ReadonlySet<SkyWeather> = new Set(
  ['thunderstorm', 'electric_storm', 'dry_thunder', 'blizzard', 'sandstorm']);

/** Storm recordings measured 0.7 dB under a calm day. With 60 % of the power
 * in the weather, 0.4 + 0.6 × 3.24 = 2.34: +3.7 dB, so 3 dB above calm [TUNE]. */
const STORM_POWER = 3.24;

export const skyLevel = (climate: Climate, sites: number) =>
  0.5 * ENVIRONMENT_TRIM[climate] / Math.sqrt(1 + 0.22 * sites);

/** The public reading has up to two parts. During interpolation merge tails
 * of the same kind before keeping the two strongest distinct recordings. */
export function skyMix(climate: Climate, height: number, parts: readonly SkyPart[], missing = new Set<string>()) {
  const weather = new Map<string, number>(), storms = new Map<string, number>();
  for (const { weather: name, strength } of parts) {
    const layer = layers[name], file = 'sky/' + layer;
    if (!layer || strength <= 0 || missing.has(file)) continue;
    weather.set(file, (weather.get(file) ?? 0) + strength);
    if (STORMS.has(name)) storms.set(file, (storms.get(file) ?? 0) + strength);
  }
  const wet = [...weather].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const total = wet.reduce((sum, [, share]) => sum + share, 0);
  const scale = 0.6 / Math.max(1, total);
  const dry = 1 - total * scale, day = dayShare(height);
  const power = new Map<string, number>();
  for (const [period, share] of [['day', day], ['night', 1 - day]] as const) {
    if (share <= 0) continue;
    const file = 'sky/' + climate + '-' + period;
    const bed = missing.has(file) ? 'environment/' + climate : file;
    power.set(bed, (power.get(bed) ?? 0) + share * dry);
  }
  for (const [file, share] of wet) power.set(file, scale * (share + (storms.get(file) ?? 0) * (STORM_POWER - 1)));
  for (const [file, value] of power) power.set(file, Math.sqrt(value));
  return power;
}

/** No distance travels with the picture. Give both pulses and every
 * observer the same one, without using the world's private seed. */
export function thunder(id: string, struckAt: number) {
  const index = Math.floor(seededFloat(id, 'thunder.' + struckAt) * 3);
  return { file: 'sky/thunder-' + (index + 1), delay: [0.45, 1.25, 2.25][index]! };
}
