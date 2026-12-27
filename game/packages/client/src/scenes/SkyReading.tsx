/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { useContext, useEffect, useMemo, useState } from 'react';
import {
  Cloud, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Cloudy, Droplets,
  Moon, Orbit, Snowflake, Sprout, Sun, ThermometerSun, Tornado, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import type { SkyWeather, WorldSky } from '@atg/shared';
import { HelpContext, targetFor } from '../codex/help';
import { skyHour, skyLabels } from '../i18n/skyLabels';
import { skyNow, skyWorld } from './three/sky/skyClock';
import './skyReading.css';

const ICONS: Record<Exclude<SkyWeather, 'clear' | 'cloudy'> | 'none', LucideIcon> = {
  none: Orbit, overcast: Cloudy, fog: CloudFog, wind: Wind, rain: CloudRain, thunderstorm: CloudLightning,
  ice_fog: CloudFog, snowfall: CloudSnow, blizzard: Snowflake, heat_haze: ThermometerSun, high_cloud: Cloud,
  dust: Wind, sandstorm: Tornado, dry_thunder: CloudLightning, low_mist: CloudFog, spores: Sprout,
  acid_rain: Droplets, electric_storm: Zap,
};
export function skyIcon({ weather, sun }: Pick<WorldSky, 'weather' | 'sun'>): LucideIcon {
  if (weather === 'clear') return sun.height > 0 ? Sun : Moon;
  if (weather === 'cloudy') return sun.height > 0 ? CloudSun : CloudMoon;
  return ICONS[weather];
}

/** Ten minutes of the world, in real milliseconds, within what a reader can follow. */
export const readingEvery = (speed: number) => Math.min(30_000, Math.max(1000, 600_000 / Math.max(1, speed) / 4));

/** Hour and weather of a world in its header, from the same reading as its
 * picture. It opens the page of the Codex that says what they are. */
export function SkyReading({ planet, scale, lang }: { planet: Parameters<typeof skyWorld>[0]; scale: number; lang: 'en' | 'fr' }) {
  const { id, climate } = planet, artificial = !!planet.civil?.artificial;
  const world = useMemo(() => skyWorld({ id, climate, civil: { artificial } }), [id, climate, artificial]);
  const [, refresh] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => refresh((n) => n + 1), readingEvery(scale));
    return () => clearInterval(timer);
  }, [scale]);
  const desk = useContext(HelpContext), words = skyLabels[lang];
  const sky = skyNow(world, scale), hour = skyHour(sky.hour), word = words.weather[sky.weather];
  const Icon = skyIcon(sky);
  const body = (
    <>
      <Icon size={18} aria-hidden />
      <span>
        <b>{hour}</b>
        <small>{word}</small>
      </span>
    </>
  );
  const name = words.reading(hour, word);
  if (!desk) return <span className="sky-reading" role="img" aria-label={name}>{body}</span>;
  return (
    <button
      type="button"
      className="sky-reading"
      data-help="sky"
      data-weather={sky.weather}
      aria-haspopup="dialog"
      aria-label={`${name}. ${words.explain}`}
      title={words.explain}
      onClick={() => desk.open(targetFor('sky'))}
    >
      {body}
    </button>
  );
}
