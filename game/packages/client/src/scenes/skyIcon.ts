/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
import {
  Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Cloudy, Droplets,
  Moon, Orbit, Snowflake, Sprout, Sun, ThermometerSun, Tornado, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import type { SkyPicture, SkyWeather } from '@atg/shared';

const ICONS: Record<Exclude<SkyWeather, 'clear' | 'cloudy'> | 'none', LucideIcon> = {
  none: Orbit, overcast: Cloudy, fog: CloudFog, wind: Wind, rain: CloudRain, thunderstorm: CloudLightning,
  ice_fog: CloudFog, snowfall: CloudSnow, blizzard: Snowflake, heat_haze: ThermometerSun, high_cloud: Cloud,
  dust: Wind, sandstorm: Tornado, dry_thunder: CloudLightning, low_mist: CloudFog, spores: Sprout,
  acid_rain: Droplets, electric_storm: Zap,
};
export function weatherIcon(weather: SkyPicture['weather'], day: boolean): LucideIcon {
  if (weather === 'clear') return day ? Sun : Moon;
  if (weather === 'cloudy') return day ? CloudSun : CloudMoon;
  return ICONS[weather];
}
export function skyIcon({ weather, sun }: Pick<SkyPicture, 'weather' | 'sun'>): LucideIcon {
  return weatherIcon(weather, sun.height > 0 || (sun.height === 0 && sun.x > 0));
}
