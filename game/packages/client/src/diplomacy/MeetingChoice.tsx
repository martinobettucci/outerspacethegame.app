/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.182 | docs/MANUAL_PLAN.md §10.159 */
import { useState } from 'react';
import {
  GAME_DAY_SECONDS, MEETING_SHIPS, MIN_FLIGHT_PC, UNIVERSE_SIZE_PC, formatWatch, meetingPoint,
  type MeetingCard, type MeetingDraft, type MeetingRoster, type Plot,
} from '@atg/shared';
import type { GalaxyBody } from '../api';
import { PlaceChart } from '../engineering/PlaceChart';
import { gameNow } from '../hooks/devClock';
import { useCalendarClock } from '../hooks/useGameClock';
import { localHull, routeValue } from '../i18n/issuedNames';
import { meetingWords } from '../i18n/meetings';
import { useLanguage } from '../i18n/session';
import { aircraft } from '../watch/expeditionReadings';
import { DateReading, Terms } from './MeetingReadings';
import '../styles/navigation.css';

function decimal(text: string) {
  const clean = text.trim().replace(',', '.');
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean) ? Number(clean) : NaN;
}

export function readPoint(first: string, second: string): Plot | null {
  const x = decimal(first), y = decimal(second);
  return x >= 0 && x < UNIVERSE_SIZE_PC && y >= 0 && y < UNIVERSE_SIZE_PC ? { x, y } : null;
}

const hour = GAME_DAY_SECONDS * 1000 / 24;
export function readDate(start: number, hours: string, scale: number) {
  const date = start + Math.round(decimal(hours) * hour / scale);
  return date > start && date <= 253402214399999 ? date : null;
}

/** Keep the order on the signed list. Never silently replace a hull that
 * has left since the last reading. The form warns on a missing entry. */
export function selectedIds(roster: MeetingRoster, escorts: string[]) {
  const commander = roster.ships.find(s => s.commander);
  return commander ? [...new Set([commander.id, ...escorts])] : [];
}

interface Props {
  roster: MeetingRoster;
  bodies?: GalaxyBody[];
  scale: number;
  busy: boolean;
  mode: 'propose' | 'counter' | 'accept';
  card?: MeetingCard;
  review: (draft: MeetingDraft) => void;
}

export function MeetingChoice({ roster, bodies, scale, busy, mode, card, review }: Props) {
  const lang = useLanguage(), t = meetingWords[lang];
  const initial = mode === 'propose' ? undefined : card?.terms;
  const [start] = useState(gameNow);
  const now = useCalendarClock();
  const [edited, setHours] = useState<string>();
  const proposed = initial && initial.date > start ? initial.date : undefined;
  const hours = edited ?? (proposed ? routeValue((proposed - start) * scale / hour, lang, 6) : '48');
  const [limitText, setLimit] = useState(String(initial?.limit ?? 2));
  const [x, setX] = useState(initial ? routeValue(initial.x, lang) : '');
  const [y, setY] = useState(initial ? routeValue(initial.y, lang) : '');
  const [escorts, set] = useState<string[]>([]);
  const ships = selectedIds(roster, escorts);
  const point = readPoint(x, y);
  const covered = point && bodies && meetingPoint(point, roster.circles, bodies);
  // A change of point, berths or language must leave the instant exact.
  const date = proposed && edited === undefined ? proposed : readDate(start, hours, scale);
  const limit = /^\d+$/.test(limitText) ? Number(limitText) : 0;
  const validLimit = limit >= 1 && limit <= MEETING_SHIPS;
  const terms = mode === 'accept' ? initial : covered && date && validLimit ? { ...point, date, limit } : null;
  const { home } = roster;
  if (!home || !ships.length) return <p className="meet-warning">{t.noHome}</p>;
  const missing = ships.some(id => !roster.ships.some(s => s.id === id));
  const choose = (p: Plot) => { setX(routeValue(p.x, lang)); setY(routeValue(p.y, lang)); };
  return <form className="meet-stack" onSubmit={e => {
    e.preventDefault();
    if (terms && !busy && !missing && terms.date > gameNow()) review({ terms, ships });
  }}>
    {mode === 'accept' && card ? <Terms terms={card.terms} scale={scale} window={card} /> : <>
      <h3>{t.point}</h3>
      <p>{t.rule}</p>
      <p>{t.pick}</p>
      <PlaceChart label={t.chart} yard={home} place={point} bodies={bodies ?? []} sight={roster.circles}
        clearancePc={MIN_FLIGHT_PC} choose={choose} locked={busy} refused={!covered} why="" />
      <div className="meet-fields">
        <label>X (pc)<input autoComplete="off" inputMode="decimal" value={x} disabled={busy}
          onChange={e => setX(e.target.value)} /></label>
        <label>Y (pc)<input autoComplete="off" inputMode="decimal" value={y} disabled={busy}
          onChange={e => setY(e.target.value)} /></label>
      </div>
      <div role="status">{x && y && !covered && <p className="meet-warning">{t.invalid}</p>}</div>
      <div className="meet-fields">
        <label>{t.hours} {formatWatch(lang, start, true)}
          <input autoComplete="off" inputMode="decimal" value={hours} disabled={busy}
            onChange={e => setHours(e.target.value)} /></label>
        <label>{t.limit} · {t.range}
          <input autoComplete="off" inputMode="numeric" value={limitText} disabled={busy} aria-invalid={!validLimit}
            onChange={e => setLimit(e.target.value)} /></label>
      </div>
      {date && date > now ? <DateReading at={date} scale={scale} /> : <p className="meet-warning">{t.later}</p>}
    </>}
    <h3>{t.ships} · {home.name}</h3>
    <p>{t.choose}</p>
    <div className="meet-list">
      {roster.ships.map(s => {
        const pos = ships.indexOf(s.id);
        const title = s.commander ? t.commander : aircraft({ hullCategory: s.category, hullSize: s.size }, lang);
        return <label className="meet-ship" key={s.id}>
          <input type="checkbox" checked={pos >= 0}
            disabled={busy || s.commander || (pos < 0 && ships.length >= MEETING_SHIPS)}
            onChange={e => set(e.target.checked ? [...escorts, s.id] : escorts.filter(id => id !== s.id))} />
          <span>{pos >= 0 && <strong>{pos + 1} · </strong>}{localHull(s, lang).name} · {title}</span>
        </label>;
      })}
    </div>
    {missing && <p role="alert">{t.newTerms}</p>}
    {terms && ships.length > terms.limit && <p className="meet-warning">{t.extra}</p>}
    {mode === 'accept' && terms && terms.date <= now && <p className="meet-warning">{t.late}</p>}
    <button className="hw-key meet-main" disabled={busy || missing || !terms || terms.date <= now}>{t.review}</button>
  </form>;
}
