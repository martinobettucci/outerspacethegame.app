/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import type { SkyWeather } from '@atg/shared';

type Labels = {
  weather: Record<SkyWeather | 'none', string>;
  /** Name of the reading in the header, which opens its page of the Codex. */
  reading: (hour: string, weather: string) => string;
  explain: string;
};
const en: Labels = {
  weather: {
    none: 'No weather',
    clear: 'Clear sky',
    cloudy: 'Cloudy',
    overcast: 'Overcast',
    fog: 'Fog',
    wind: 'Strong wind',
    rain: 'Rain',
    thunderstorm: 'Thunderstorm',
    ice_fog: 'Ice fog',
    snowfall: 'Snowfall',
    blizzard: 'Blizzard',
    heat_haze: 'Heat haze',
    high_cloud: 'High cloud',
    dust: 'Blowing dust',
    sandstorm: 'Sandstorm',
    dry_thunder: 'Dry thunder',
    low_mist: 'Low mist',
    spores: 'Spores',
    acid_rain: 'Acid rain',
    electric_storm: 'Electric storm',
  },
  reading: (hour, weather) => `Local hour ${hour}, ${weather}`,
  explain: 'Hour and weather of this world. Open the Codex.',
};
const fr: Labels = {
  weather: {
    none: 'Sans météo',
    clear: 'Ciel dégagé',
    cloudy: 'Nuageux',
    overcast: 'Couvert',
    fog: 'Brouillard',
    wind: 'Vent fort',
    rain: 'Pluie',
    thunderstorm: 'Orage',
    ice_fog: 'Brume glacée',
    snowfall: 'Neige',
    blizzard: 'Blizzard',
    heat_haze: 'Air brûlant',
    high_cloud: 'Nuages hauts',
    dust: 'Poussière',
    sandstorm: 'Vent de sable',
    dry_thunder: 'Orage sec',
    low_mist: 'Brume basse',
    spores: 'Spores',
    acid_rain: 'Pluie acide',
    electric_storm: 'Orage magnétique',
  },
  reading: (hour, weather) => `Heure locale ${hour}, ${weather}`,
  explain: 'Heure et météo de ce monde. Ouvrir le Codex.',
};
export const skyLabels = { en, fr };

const pad = (n: number) => String(n).padStart(2, '0');
/** Hour of a world, by steps of ten minutes: a sky, not a stopwatch. */
export function skyHour(hour: number) {
  const steps = Math.floor((((hour % 24) + 24) % 24) * 6 + 1e-6) % 144;
  return `${pad(Math.floor(steps / 6))}:${pad((steps % 6) * 10)}`;
}
