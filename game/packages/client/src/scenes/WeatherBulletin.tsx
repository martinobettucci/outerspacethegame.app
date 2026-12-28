/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM.md §§7, 9 | docs/DESIGN_SYSTEM_APP.md §§14.95, 14.145, 14.151 | docs/DAT.md §14.146 | docs/MANUAL_PLAN.md §10.125 */
import { gameNow, useClockSetting } from '../hooks/devClock';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloudSun, Moon, Sun, Sunrise, Sunset, Wind, X } from 'lucide-react';
import { SKY_DAY, skyLocalMinute, type Daylight, type SkyPicture, type WeatherBulletin as Bulletin } from '@atg/shared';
import { api, type ApiError, type GalaxyBody, type Me } from '../api';
import { SpellOutput } from '../components/GeneratorReadings';
import { powerLabels } from '../i18n/powerLabels';
import { HelpMark } from '../codex/help';
import { useDialogFocus } from '../components/useDialogFocus';
import { durationPair } from '../hooks/durations';
import { useGameClock } from '../hooks/useGameClock';
import { formatDuration } from '../i18n/displayUnits';
import { skyLabels, skyMinute, windWords } from '../i18n/skyLabels';
import { useAppState } from '../state';
import { skyIcon, weatherIcon } from './skyIcon';
import { skyPollMs } from './three/sky/skyClock';
import '../styles/station-windows.css';
import './weatherBulletin.css';

type Lang = keyof typeof skyLabels;
const day = SKY_DAY.minutes;

/** Read the supplied crossings. An event at this very minute has already happened. */
export function nextHorizon({ dawnMinute, sunsetMinute }: Daylight, minute: number) {
  const m = skyLocalMinute(minute);
  if (m < dawnMinute) return { event: 'dawn' as const, minutes: dawnMinute - m };
  if (m < sunsetMinute) return { event: 'sunset' as const, minutes: sunsetMinute - m };
  return { event: 'dawn' as const, minutes: day - m + dawnMinute };
}

export function lightStrip(light: Daylight, minute: number) {
  // Place each horizon once. Advancing by a fractional delay and looking for
  // the next one can land just short of the same crossing a second time.
  const crossings = [light.dawnMinute, light.sunsetMinute]
    .map((at) => skyLocalMinute(at - minute)).filter((at) => at > 0).sort((a, b) => a - b);
  return [...crossings, day].map((toMinute, i) => {
    const fromMinute = crossings[i - 1] ?? 0;
    const middle = minute + (fromMinute + toMinute) / 2;
    return { fromMinute, toMinute, day: nextHorizon(light, middle).event === 'sunset' };
  });
}

function Present({ sky, lang, minute = sky.hour * 60 }: { sky: SkyPicture; lang: Lang; minute?: number }) {
  const words = skyLabels[lang], Icon = skyIcon(sky);
  return (
    <section className="hw-block sky-now" aria-label={words.now}>
      <div><small>{words.localHour}</small><strong>{skyMinute(minute)}</strong></div>
      <b><Icon aria-hidden size={24} />{words.weather[sky.weather]}</b>
      {sky.weather !== 'none' && <span><Wind aria-hidden size={20} />{windWords(sky.wind, lang)}</span>}
    </section>
  );
}

function Forecast({ bulletin, lang }: { bulletin: Bulletin; lang: Lang }) {
  const { now, daylight, spells } = bulletin;
  const start = now.hour * 60, words = skyLabels[lang], light = lightStrip(daylight, start);
  const power = bulletin.power;
  const periods = (power?.day ?? spells).map((spell) => {
    const lit = nextHorizon(daylight, start + spell.fromMinute).event === 'sunset';
    return { ...spell, Icon: weatherIcon(spell.weather, lit) };
  });
  const width = (p: { fromMinute: number; toMinute: number }) => 100 * (p.toMinute - p.fromMinute) / day;
  return (
    <section className="hw-block sky-forecast" aria-labelledby="sky-forecast-title">
      <div className="sky-forecast__heading">
        <h3 className="hw-block__title" id="sky-forecast-title">{words.forecast}</h3>
        <span><Sun size={15} aria-hidden />{words.day}</span>
        <span><Moon size={15} aria-hidden />{words.night}</span>
      </div>
      <div className="sky-strip" aria-hidden>
        <div className="sky-strip__light">
          {light.map((p, i) => <span key={i} data-day={p.day} style={{ width: width(p) + '%' }} />)}
        </div>
        <div className="sky-strip__weather">
          {periods.map((p, i) => (
            <span key={i} style={{ width: width(p) + '%' }}>
              {width(p) >= 6 && <p.Icon size={18} />}
            </span>
          ))}
        </div>
        <div className="sky-strip__times">
          {[0, 1, 2, 3, 4].map((step) => <span key={step}>{skyMinute(start + day * step / 4)}</span>)}
        </div>
      </div>
      {power && <small>{powerLabels[lang].forecast}</small>}
      <ol className="sky-spells">
        {periods.map(({ fromMinute, weather, Icon }, i) => (
          <li key={i}>
            <Icon size={16} aria-hidden />
            <b>{i ? skyMinute(start + fromMinute) : words.now}</b>
            <span>{words.weather[weather]}</span>
            {power && <SpellOutput period={power.day[i]!} power={power} lang={lang} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** The list gives every spell in words, even if it occupies a single pixel on the strip. */
export function BulletinReading({ bulletin, scale, lang, elapsedMs }: {
  bulletin: Bulletin; scale: number; lang: Lang; elapsedMs: number;
}) {
  const words = skyLabels[lang], { now, daylight } = bulletin;
  const minute = now.hour * 60 + elapsedMs * scale / 60_000;
  const next = nextHorizon(daylight, minute);
  return (
    <>
      <Present sky={now} lang={lang} minute={minute} />
      <div className="hw-block sky-crossings">
        <table>
          <thead><tr>
            <td />
            <th scope="col"><Sunrise size={15} aria-hidden />{words.dawn}</th>
            <th scope="col"><Sunset size={15} aria-hidden />{words.sunset}</th>
          </tr></thead>
          <tbody>
            {[words.today, words.tomorrow].map((label) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{skyMinute(daylight.dawnMinute)}</td>
                <td>{skyMinute(daylight.sunsetMinute)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p><b>{words.next(next.event)}</b> {durationPair(next.minutes * 60_000, scale, lang)}</p>
      </div>
      <div className="hw-block sky-sun">
        <Sun size={18} aria-hidden /><span>{words.sunHours}</span>
        <strong>{formatDuration(lang, daylight.sunMinutes * 60, 'short')}</strong>
      </div>
      <Forecast bulletin={bulletin} lang={lang} />
    </>
  );
}

type Receipt = { bulletin: Bulletin; received: number; account: Me };
function LiveReading({ id, account, scale, lang, lost }: {
  id: string; account: Me; scale: number; lang: Lang; lost?: () => void;
}) {
  const [reading, set] = useState<Receipt | 'failed' | null>(null);
  const [attempt, retry] = useState(0);
  const speed = useClockSetting()?.speed ?? scale;
  const now = useGameClock(), words = skyLabels[lang];
  useEffect(() => {
    let closed = false, busy = false;
    const read = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const bulletin = await api.weather(account.player.id, id);
        if (!closed && !document.hidden) set(bulletin.id === id ? { bulletin, account, received: gameNow() } : 'failed');
      } catch (error) {
        if (closed) return;
        const status = (error as ApiError)?.status;
        if (lost && (status === 404 || status === 403 || status === 401)) lost();
        else set('failed');
      } finally {
        busy = false;
      }
    };
    const visible = () => {
      if (document.hidden) set(null);
      else void read();
    };
    void read();
    const timer = window.setInterval(read, skyPollMs(speed));
    document.addEventListener('visibilitychange', visible);
    return () => {
      closed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [id, account, speed, attempt, lost]);
  if (reading === 'failed') return (
    <div className="hw-block">
      <p role="status">{words.unavailable}</p>
      <button type="button" className="hw-key" onClick={() => { set(null); retry((n) => n + 1); }}>{words.retry}</button>
    </div>
  );
  // The account watch replaces its snapshot when a title changes. Hide the
  // previous forecast until the server has checked this new situation.
  if (!reading || reading.account !== account) return <p role="status">{words.loading}</p>;
  return <BulletinReading bulletin={reading.bulletin} scale={scale} lang={lang} elapsedMs={Math.max(0, now - reading.received)} />;
}

export function WeatherBulletin({ id, name, current, presentOnly, lang, scale, close, lost }: {
  lost?: () => void;
  id: string; name?: string; current?: SkyPicture; presentOnly: boolean; lang: Lang; scale: number; close: () => void;
}) {
  const dialog = useDialogFocus(close), words = skyLabels[lang];
  const { me } = useAppState();
  return createPortal(
    <div className="hw-window-layer sky-layer">
      <div className="hw-window sky-bulletin" role="dialog" aria-modal="true" tabIndex={-1}
        ref={dialog} aria-labelledby="sky-title" lang={lang}>
        <header className="hw-window__header">
          <CloudSun size={26} aria-hidden />
          <div className="hw-window__name">
            {name && <small>{name}</small>}
            <h2 id="sky-title">{words.title}</h2>
          </div>
          <HelpMark topic="sky" />
          <button type="button" className="hw-key" onClick={close} aria-label={words.close}>
            <X size={20} aria-hidden />
          </button>
        </header>
        <div className="hw-window__glass" tabIndex={0}>
          {presentOnly || !me ? (
            <>
              {current && <Present sky={current} lang={lang} />}
              <p>{words.presentOnly}</p>
            </>
          ) : <LiveReading lost={lost} key={me.player.id} account={me} id={id} lang={lang} scale={scale} />}
        </div>
      </div>
    </div>, document.body,
  );
}

/** The card is keyed by world. A refused poll can beat the next chart refresh. */
export function ChartWeather({ world, lang }: {
  world: Pick<GalaxyBody, 'id' | 'name' | 'weatherAccess'>; lang: Lang;
}) {
  const { me } = useAppState();
  const words = skyLabels[lang];
  const [state, set] = useState<'closed' | 'open' | 'lost'>('closed');
  const lost = useCallback(() => set('lost'), []);
  const available = world.weatherAccess === 'open';
  useEffect(() => {
    set(previous => {
      if (!available && previous === 'open') return 'lost';
      if (available && previous === 'lost') return 'closed';
      return previous;
    });
  }, [world, available]);
  if (!me) return null;
  return (
    <>
      {state === 'lost' && <p role="status" className="gx-note">{words.lost}</p>}
      {world.weatherAccess === 'upgrade' && <p className="gx-note">{words.upgrade}</p>}
      {available && state !== 'lost' && (
        <button type="button" className="chart-key" aria-haspopup="dialog" aria-expanded={state === 'open'}
          onClick={event => {
            event.currentTarget.focus({ preventScroll: true });
            set('open');
          }}>
          <CloudSun size={16} aria-hidden /> {words.title}
        </button>
      )}
      {available && state === 'open' && <WeatherBulletin id={world.id} name={world.name}
        presentOnly={false} lang={lang} scale={me.timeScale} close={() => set('closed')} lost={lost} />}
    </>
  );
}
