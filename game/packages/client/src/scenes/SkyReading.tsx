/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.145, 14.151 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O1-95 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
import { useContext, useState, useSyncExternalStore } from 'react';
import { Clock3 } from 'lucide-react';
import { HelpContext } from '../codex/help';
import { skyHour, skyLabels } from '../i18n/skyLabels';
import { latestSky, watchSky, type skyWorld } from './three/sky/skyClock';
import { skyIcon } from './skyIcon';
import { WeatherBulletin } from './WeatherBulletin';
import './skyReading.css';

/** The key stays mounted under the window, including through a new reading. */
export function SkyReading({ planet, scale, lang }: { planet: Parameters<typeof skyWorld>[0]; scale: number; lang: 'en' | 'fr' }) {
  const [open, show] = useState(false);
  const read = () => latestSky(planet.id);
  const sky = useSyncExternalStore(watchSky, read, read);
  const desk = useContext(HelpContext), words = skyLabels[lang];
  const hour = sky ? skyHour(sky.hour) : '––:––';
  const word = sky ? words.weather[sky.weather] : words.loading;
  const Icon = sky ? skyIcon(sky) : Clock3;
  const body = (
    <>
      <Icon size={18} aria-hidden />
      <span>
        <b>{hour}</b>
        <small>{word}</small>
      </span>
    </>
  );
  const name = sky ? words.reading(hour, word) : words.loading;
  if (!desk) return <span className="sky-reading" role="img" aria-label={name}>{body}</span>;
  return (
    <>
      <button
        type="button"
        className="sky-reading"
        data-weather={sky?.weather}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${name}. ${words.explain}`}
        title={words.explain}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          show(true);
        }}
      >
        {body}
      </button>
      {open && <WeatherBulletin key={planet.id} id={planet.id} name={planet.name} presentOnly={!!planet.ruins}
        current={sky} scale={scale} lang={lang} close={() => show(false)} />}
    </>
  );
}
