/** @spec docs/BACKLOG.md#O1-121 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §§14.199, 14.217 | docs/MANUAL_PLAN.md §10.195 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
import { deadlineIso, gameNow, useClockSetting, wallDelay } from '../hooks/devClock';
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import { AlertTriangle, CircleAlert, Radio, RefreshCw } from 'lucide-react';
import { ALL_RESOURCE_IDS, type BourseDesk, type BourseOrder, type BoursePlaceRow,
  type BoursePosition, type BourseTrip } from '@atg/shared';
import { pauseWords } from '../i18n/devClock';
import { remainingPair, span } from '../hooks/durations';
import { ResourceIcon } from '../components/InventoryVisuals';
import { Refusal, type BourseApi, type Ticket } from './api';
import { copy, type Copy } from './copy';
import { formats, placeLabel, shipLabel, type Depot, type Language, type Ship } from './market';
import { describeError } from './refusals';

export type Review =
  | { kind: 'order'; place: BoursePlaceRow; ticket: Ticket }
  | { kind: 'place'; place: BoursePlaceRow }
  | { kind: 'share'; depot: Depot; resource: string }
  | { kind: 'cancel'; order: BourseOrder }
  | { kind: 'withdraw' | 'seal'; position: BoursePosition }
  | { kind: 'load' | 'offer' | 'unoffer' | 'accept' | 'deliver'; trip: BourseTrip };

export interface Context {
  lang: Language;
  t: Copy;
  f: ReturnType<typeof formats>;
  desk: BourseDesk;
  api: BourseApi;
  revision: number;
  refresh: () => void;
  review: (item: Review) => void;
}
export const DeskContext = createContext<Context | null>(null);
export function useMarket() {
  const market = useContext(DeskContext);
  if (!market) throw Error('Missing exchange desk');
  return market;
}

const Clock = createContext(0);
export const useServerTime = () => useContext(Clock);
export function StationClock({ received, children }: { received: number; children: ReactNode }) {
  const { desk } = useMarket();
  const [stamp, setStamp] = useState(() => performance.now());
  useEffect(() => {
    const timer = window.setInterval(() => setStamp(performance.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <Clock.Provider value={useClockSetting() ? gameNow() : Date.parse(desk.serverNow) + Math.max(0, stamp - received)}>
    {children}
  </Clock.Provider>;
}

export function gameDuration(seconds: number, t: Copy) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours >= 24) return Math.floor(hours / 24) + ' ' + t.day + ' ' + hours % 24 + ' h';
  if (hours > 0) return hours + ' h ' + minutes % 60 + ' min';
  if (minutes > 0) return minutes + ' min';
  return Math.max(1, Math.floor(seconds)) + ' s';
}

export function validity(hours: number, { t, desk, lang }: Context) {
  if (!hours) return t.immediate;
  const wait = wallDelay(hours * 3_600_000 / desk.timeScale);
  const wall = ' · ' + (wait == null ? pauseWords[lang] : span(wait, lang) + ' ' + t.real);
  return hours + ' ' + t.hours + wall;
}

export function Time({ value, past = false }: { value: string | null; past?: boolean }) {
  const now = useServerTime();
  const { t, f, lang, desk } = useMarket();
  if (!value) return <span>{t.noDeadline}</span>;
  const interval = (Date.parse(value) - now) * (past ? -1 : 1);
  const seconds = interval * desk.timeScale / 1000;
  const text = remainingPair(interval, desk.timeScale, lang);
  const reading = past ? seconds < 1 ? t.now : lang === 'fr' ? t.ago + ' ' + text : text + ' ' + t.ago
    : seconds <= 0 ? t.elapsed : text;
  const stamp = past ? value : deadlineIso(value);
  return <time dateTime={stamp} title={stamp && f.date(stamp)} className="b4-time">
    {!past && stamp && <span>{f.date(stamp)}</span>}
    <small>{reading}</small>
  </time>;
}

export function Signal({ text, error, retry, lang, write, resource }: {
  text?: string; error?: unknown; retry?: () => void; lang: Language; write?: boolean; resource?: string;
}) {
  const t = copy[lang];
  const failed = error !== undefined;
  const Icon = failed ? CircleAlert : Radio;
  const f = formats(lang);
  return <div className="b4-signal" role={failed ? 'alert' : 'status'} data-ls-tone={failed ? 'danger' : 'info'}>
    <Icon size={20} aria-hidden />
    <div>{failed ? describeError(error, lang, write) : text}
      {error instanceof Refusal && error.code !== 'not_found' && <>
        {error.missingMt !== null && <strong>{t.missing} · {f.quantity(error.missingMt)} {resource && f.resource(resource)}</strong>}
        {error.conflict && <strong>{t.conflict} · {error.conflict}</strong>}
      </>}
    </div>
    {retry && <button type="button" onClick={retry}><RefreshCw aria-hidden />{t.retry}</button>}
  </div>;
}

export function Risk() {
  const { t } = useMarket();
  return <p className="b4-risk" data-ls-tone="caution"><AlertTriangle size={18} aria-hidden />
    <span><strong>{t.risk}</strong> · {t.convoy}</span></p>;
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="b4-facts">{rows.map(([name, value], i) =>
    <div key={i}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>;
}

export function Material({ id, mt }: { id: string; mt?: number }) {
  const { f } = useMarket();
  return <span className="b4-material">
    <span aria-hidden><ResourceIcon resource={id} size={24} /></span>
    {mt !== undefined && <b>{f.quantity(mt)}</b>} {f.resource(id)}
  </span>;
}

export function ResourceField({ label, value, change, stockKey }: {
  label: string; value: string; change: (id: string) => void; stockKey?: boolean;
}) {
  const { f } = useMarket();
  return <label className="b4-field">
    <span>{label}</span>
    <span className="b4-choice" data-wide={f.resource(value).length > 15}>
      <span aria-hidden><ResourceIcon resource={value} size={32} /></span>
      <select data-use-key={stockKey || undefined} data-ls-focus="inset" value={value} title={f.resource(value)} onChange={event => change(event.target.value)}>
        {ALL_RESOURCE_IDS.map(id => <option key={id} value={id}>{f.resource(id)}</option>)}
      </select>
    </span>
  </label>;
}

export function NumberField({ label, value, change, error, hint, externalError, children }: {
  label: string; value: string; change: (text: string) => void; error?: string; hint?: string; externalError?: string; children?: ReactNode;
}) {
  const id = useId();
  return <div className="b4-field">
    <label htmlFor={id}>{label}</label>
    <div className="b4-input">
      <input id={id} type="text" data-ls-focus="inset" inputMode="decimal" autoComplete="off" spellCheck={false}
        required value={value} onChange={e => change(e.target.value)}
        aria-invalid={!!error || !!externalError} aria-describedby={externalError ?? (error || hint ? id + '-help' : undefined)} />
      {children}
    </div>
    {(error || hint) && <small id={id + '-help'} role={error ? 'alert' : undefined}>{error || hint}</small>}
  </div>;
}

export function ShipField({ value, ships, change, label, compact }: {
  value: string; ships: Ship[]; change: (id: string) => void; label: string; compact?: boolean;
}) {
  const { t, desk, f } = useMarket();
  return <label className="b4-field">
    <span>{label}</span>
    <select data-ls-focus="inset" value={value} onChange={e => change(e.target.value)} disabled={!ships.length}>
      <option value="">{ships.length ? t.selectShip : t.noShip}</option>
      {ships.map(s => <option key={s.id} value={s.id}>
        {shipLabel(s, desk.ships)}{!compact && ' · ' + t.freeBoxes + ' ' + f.number(s.freeContainers)}
      </option>)}
    </select>
  </label>;
}

export function worldName(desk: BourseDesk, id: string, t: Copy, fallback?: string) {
  const place = desk.places.find(p => p.bodyId === id);
  if (place) return placeLabel(place, desk.places);
  const depot = desk.depots.find(d => d.bodyId === id);
  if (!depot) return fallback || t.notFound;
  return desk.depots.some(d => d.bodyId !== id && d.name === depot.name) ? depot.name + ' · ' + id : depot.name;
}

export function Blank({ children }: { children: ReactNode }) {
  return <p role="status" className="b4-blank"><Radio size={24} aria-hidden />{children}</p>;
}
