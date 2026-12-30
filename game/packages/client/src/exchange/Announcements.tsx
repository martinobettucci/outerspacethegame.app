/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 | docs/MANUAL_PLAN.md §10.192 */
/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.179 | docs/MANUAL_PLAN.md §10.156 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Antenna, ChevronLeft, ChevronRight, Megaphone, Plus, RefreshCw, Undo2, X } from 'lucide-react';
import {
  ANNOUNCEMENT_LIMIT, announcementAmount, announcementName, announcementGood,
  type Announcement, type AnnouncementFilters, type AnnouncementPage,
} from '@atg/shared';
import { HelpMark } from '../codex/help';
import { GoodPicture } from '../components/AnnouncementGoods';
import { SignalState } from '../components/SignalState';
import { HailPlace, useHail } from '../diplomacy/HailPlace';
import { requestUpdate, useFeed } from '../diplomacy/orders';
import { announcementLabels } from '../i18n/announcementLabels';
import { useText } from '../i18n/language';
import { AnnouncementDialog, announcementsPath, type Selection } from './AnnouncementDialog';
import { Terms } from './AnnouncementTerms';
import { Empty } from './controls';
import { usePortText } from './portText';
import type { Decision, PortLine } from './desk';

function address(filters: AnnouncementFilters) {
  const values = new URLSearchParams();
  for (const [field, value] of Object.entries(filters)) if (value) values.set(field, String(value));
  return values.size ? announcementsPath + '?' + values : announcementsPath;
}

/** Synchronise to the server's wall clock, including in an accelerated or
 * paused game. A slow or failed poll never keeps an expired notice visible. */
function useNoticeClock(page: AnnouncementPage | undefined, reviewing?: string) {
  const offset = useMemo(() => page ? Date.parse(page.serverTime) - Date.now() : 0, [page]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const deadlines = page?.entries.map(e => Date.parse(e.expiresAt)) ?? [];
    if (reviewing) deadlines.push(Date.parse(reviewing));
    let timer: number | undefined;
    function tick() {
      window.clearTimeout(timer);
      const local = Date.now();
      setNow(local);
      const wall = local + offset;
      const next = Math.min(...deadlines.filter(end => end > wall));
      if (Number.isFinite(next)) timer = window.setTimeout(tick, Math.min(1000, next - wall));
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [page, offset, reviewing]);
  return page ? Math.max(Date.parse(page.serverTime), now + offset) : now;
}

function Row({ entry, page, hailed, taken, now, select, fallback }: {
  entry: Announcement; page: AnnouncementPage | undefined;
  /** This row's hail has just left from its review: its line takes the focus. */
  hailed: string | undefined; taken: () => void;
  now: number; select: () => void; fallback: () => void;
}) {
  const { lang, timeLeft, date } = usePortText();
  const t = announcementLabels[lang];
  const { author, faction, expiresAt, own, kind, amount } = entry;
  const good = announcementGood(entry.good)!;
  const row = useRef<HTMLElement>(null);
  const hail = useHail(!!entry.hailAwaits, page);
  const { sent } = hail;
  useEffect(() => {
    if (hailed !== entry.id) return;
    sent();
    taken();
  }, [hailed, entry.id, sent, taken]);
  useLayoutEffect(() => {
    const element = row.current;
    return () => { if (element?.contains(document.activeElement)) fallback(); };
  }, [fallback]);
  return <article ref={row} className="ex-row ex-announcement" aria-label={author}>
    <GoodPicture good={good} size={52} />
    <div>
      <span className="ex-kicker" data-kind={kind}>{t[kind]}</span>
      <h3>{announcementName(lang, good)}</h3>
      <strong className="ex-announcement-quantity">{announcementAmount(lang, good, amount)}</strong>
    </div>
    <div>
      <strong dir="auto">{author}</strong>{own && <span className="ex-chip">{t.own}</span>}
      <small>{faction ? <><bdi>[{faction.tag}]</bdi> <bdi>{faction.name}</bdi></> : t.alone}</small>
    </div>
    <time className="ex-time" dateTime={expiresAt} title={date(expiresAt)}>
      {timeLeft(expiresAt, now, null)}
    </time>
    {own ? <button className="ex-action" type="button" onClick={select}>
      <Undo2 size={16} aria-hidden />{t.withdraw}
    </button> : <HailPlace state={hail}>{key => <button ref={key} className="ex-action" type="button" onClick={select}>
      <Antenna size={16} aria-hidden />{t.hail}
    </button>}</HailPlace>}
  </article>;
}

export function Announcements() {
  const { lang, exchangeText } = usePortText();
  const t = announcementLabels[lang];
  const words = useText();
  const heading = useRef<HTMLHeadingElement>(null);
  const [filters, setFilters] = useState<AnnouncementFilters>({});
  const [history, setHistory] = useState<string[]>([]);
  const [selection, select] = useState<Selection | null>(null);
  const [status, setStatus] = useState<{ line: PortLine; posted?: string }>();
  const [withdrawn, setWithdrawn] = useState<string>();
  const [hailed, setHailed] = useState<string>();
  const taken = useCallback(() => setHailed(undefined), []);
  const before = history.at(-1);
  const path = address({ ...filters, before });
  const { data: page, error, retry } = useFeed<AnnouncementPage>(path, 15_000);
  const now = useNoticeClock(page, selection && selection !== 'new' ? selection.expiresAt : undefined);
  const entries = (page?.entries ?? []).filter(e => e.id !== withdrawn && Date.parse(e.expiresAt) > now);
  const open = page && page.open - page.entries.filter(e =>
    e.own && (e.id === withdrawn || Date.parse(e.expiresAt) <= now)).length;
  const full = open !== undefined && open >= ANNOUNCEMENT_LIMIT;
  const filtered = address(filters) !== announcementsPath;
  const more = page?.before;
  const focusHeading = useMemo(() => () => heading.current?.focus(), []);
  const expired = selection && selection !== 'new' && Date.parse(selection.expiresAt) <= now;
  useEffect(() => {
    if (expired) {
      select(null);
      setStatus({ line: 'noticeGone' });
      focusHeading();
    }
  }, [expired, focusHeading]);
  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(undefined), 12_000);
    return () => window.clearTimeout(timer);
  }, [status]);

  function filter(next: AnnouncementFilters) {
    setFilters(next);
    setHistory([]);
    setStatus(undefined);
  }
  function changePage(next: string[]) {
    setHistory(next);
    setStatus(undefined);
    focusHeading();
    heading.current?.closest('.market-screen')?.scrollTo({ top: 0 });
  }
  function complete(action: Decision, answer: unknown) {
    select(null);
    if (!action.done) {
      // A hail: its sentence stands on the row, and no strip says it again.
      setStatus(undefined);
      if (selection && selection !== 'new') setHailed(selection.id);
      requestUpdate();
    } else if (action.done === 'announced') {
      filter({ mine: true });
      setStatus({ line: action.done, posted: (answer as { id: string }).id });
      if (path === address({ mine: true })) retry();
    } else {
      setStatus({ line: action.done });
      if (action.done === 'noticeWithdrawn' && selection && selection !== 'new') {
        setWithdrawn(selection.id);
        retry();
      }
    }
  }
  const visible = status && (!status.posted || entries.some(e => e.id === status.posted));
  const blank = !filtered && !before && !more;
  return <section className="ex-deck ex-stack ex-announcements" aria-label={t.title}>
    <header className="ex-heading">
      <div>
        <Megaphone size={19} aria-hidden /><h2 ref={heading} tabIndex={-1}>{t.title}</h2>
        <HelpMark topic="announcements" />
      </div>
      <div className="ex-actions">
        {open !== undefined && <span className="ex-chip">{t.open(open, ANNOUNCEMENT_LIMIT)}</span>}
        <button type="button" className="ex-action ex-primary" disabled={full}
          aria-describedby={full ? 'announcement-limit' : undefined}
          onClick={() => select('new')}><Plus size={17} aria-hidden />{t.new}</button>
      </div>
      <p>{t.public}</p>
      {full && <p id="announcement-limit" className="ex-caution">{t.limit}</p>}
    </header>
    <div className="ex-card ex-announcement-filters" role="group" aria-label={t.filters}>
      <Terms value={filters} change={filter} filtering />
      <div className="ex-between">
        <div className="ex-choice">
          {(['known', 'reachable', 'mine'] as const).map(key =>
            <button type="button" key={key} aria-pressed={!!filters[key]}
              onClick={() => filter({ ...filters, [key]: !filters[key] })}>{t[key]}</button>)}
        </div>
        <div className="ex-actions">
          <button type="button" className="ex-action" disabled={!filtered} onClick={() => filter({})}>{t.clear}</button>
          <button type="button" className="ex-action" onClick={retry}><RefreshCw size={15} aria-hidden />{t.refresh}</button>
        </div>
      </div>
      {(filters.known || filters.reachable) &&
        <p>{filters.known && t.seen} {filters.reachable && t.range}</p>}
    </div>
    {error && <div role="alert" className="ex-status ex-error">
      <span>{page ? t.stale : t.failed} {error}</span>
      <button type="button" className="ex-action" onClick={retry}>{exchangeText.retry}</button>
    </div>}
    {visible && <div className="ex-status" role="status">
      <span>{exchangeText[status.line]}</span>
      <button type="button" className="ex-icon" aria-label={exchangeText.close}
        onClick={() => { setStatus(undefined); focusHeading(); }}><X size={16} aria-hidden /></button>
    </div>}
    {!page && !error && <SignalState>{words.status.loading}</SignalState>}
    {page && (entries.length ? <div className="ex-shelf">
      {entries.map(entry => <Row key={entry.id} entry={entry} page={page} hailed={hailed} taken={taken} now={now}
        select={() => select(entry)} fallback={focusHeading} />)}
    </div> : <Empty icon={Megaphone} title={blank ? t.empty : t.none}
      message={blank ? t.invite : more ? t.more : before ? t.end : t.relax} />)}
    {(before || more) && <div className="ex-between">
      <button type="button" className="ex-action" disabled={!before} onClick={() => changePage(history.slice(0, -1))}>
        <ChevronLeft size={17} aria-hidden />{t.previous}
      </button>
      <span role="status">{t.page(history.length + 1)}</span>
      <button type="button" className="ex-action" disabled={!more} onClick={() => more && changePage([...history, more])}>
        {t.next}<ChevronRight size={17} aria-hidden />
      </button>
    </div>}
    {selection && !expired && <AnnouncementDialog selection={selection} reading={page}
      waiting={selection !== 'new' && !!page?.entries.find(e => e.id === selection.id)?.hailAwaits}
      close={waited => {
        select(null);
        if (waited && selection !== 'new') setHailed(selection.id);
      }} complete={complete} />}
  </section>;
}
