/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { WEATHER_TELESCOPE_LEVEL, SKY_DAY, skyLocalMinute, skyReadingHour, type SkyPicture, type SkyWeather } from '@atg/shared';

type Labels = {
  weather: Record<SkyWeather | 'none', string>;
  title: string;
  close: string;
  localHour: string;
  today: string;
  tomorrow: string;
  dawn: string;
  sunset: string;
  next: (event: 'dawn' | 'sunset') => string;
  day: string;
  night: string;
  sunHours: string;
  forecast: string;
  now: string;
  calm: string;
  wind: readonly string[];
  directions: readonly string[];
  loading: string;
  unavailable: string;
  retry: string;
  presentOnly: string;
  lost: string;
  upgrade: string;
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
  explain: 'Open the weather bulletin.',
  title: 'Weather bulletin',
  close: 'Close the weather bulletin',
  localHour: 'Local time',
  today: 'Today',
  tomorrow: 'Tomorrow',
  dawn: 'Dawn',
  sunset: 'Sunset',
  next: (event) => event === 'dawn' ? 'Dawn in' : 'Sunset in',
  day: 'Day',
  night: 'Night',
  sunHours: 'Hours of sun each day',
  forecast: `Next ${SKY_DAY.hours} game hours`,
  now: 'Now',
  calm: 'Calm wind',
  wind: ['Light wind', 'Moderate wind', 'Strong wind', 'Gale'],
  directions: ['to the east', 'to the southeast', 'to the south', 'to the southwest', 'to the west', 'to the northwest', 'to the north', 'to the northeast'],
  loading: 'Reading the sky…',
  unavailable: 'Forecast unavailable',
  retry: 'Try again',
  presentOnly: 'For a forecast, check this world on the star chart.',
  lost: 'The telescope can no longer read this weather bulletin.',
  upgrade: `A level ${WEATHER_TELESCOPE_LEVEL} telescope shows the weather forecast here.`,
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
  explain: 'Ouvrir le bulletin météo.',
  title: 'Bulletin météo',
  close: 'Fermer le bulletin météo',
  localHour: 'Heure locale',
  today: 'Aujourd’hui',
  tomorrow: 'Demain',
  dawn: 'Aube',
  sunset: 'Coucher du soleil',
  next: (event) => event === 'dawn' ? 'Aube dans' : 'Coucher du soleil dans',
  day: 'Jour',
  night: 'Nuit',
  sunHours: 'Durée du jour',
  forecast: `Les ${SKY_DAY.hours} prochaines heures de jeu`,
  now: 'Maintenant',
  calm: 'Vent calme',
  wind: ['Vent léger', 'Vent modéré', 'Vent fort', 'Vent violent'],
  directions: ['vers l’est', 'vers le sud-est', 'vers le sud', 'vers le sud-ouest', 'vers l’ouest', 'vers le nord-ouest', 'vers le nord', 'vers le nord-est'],
  loading: 'Lecture du ciel…',
  unavailable: 'Prévisions indisponibles',
  retry: 'Réessayer',
  presentOnly: 'Pour les prévisions, consultez ce monde sur la carte.',
  lost: 'Le télescope ne peut plus lire ce bulletin météo.',
  upgrade: `Un télescope de niveau ${WEATHER_TELESCOPE_LEVEL} donne ici les prévisions météo.`,
};
export const skyLabels = { en, fr };

const pad = (n: number) => String(n).padStart(2, '0');
/** Local hours wrap at midnight, including the far end of the strip. */
export function skyMinute(minute: number) {
  const m = Math.floor(skyLocalMinute(minute));
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** The header advances in ten-minute steps. */
export function skyHour(hour: number) {
  return skyMinute(skyReadingHour(hour) * 60);
}

/** [TUNE] Words for the speed of the air. +x points east and +z south. */
export function windWords({ speed, heading }: SkyPicture['wind'], lang: 'en' | 'fr') {
  const words = skyLabels[lang];
  if (speed < 0.1) return words.calm;
  const force = speed < 0.3 ? 0 : speed < 0.6 ? 1 : speed < 0.85 ? 2 : 3;
  const octant = Math.round(heading * 4 / Math.PI);
  return `${words.wind[force]} ${words.directions[((octant % 8) + 8) % 8]}`;
}
