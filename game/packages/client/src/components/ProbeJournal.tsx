/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 | docs/DESIGN_SYSTEM.md §1.5 | docs/DESIGN_SYSTEM_APP.md §14.160 | docs/MANUAL_PLAN.md §10.137 */
import { useEffect, useRef, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { JOURNAL_OPACITY, type ProbeEntry, type Plot } from '@atg/shared';
import { api, type ShipView } from '../api';
import { formatWatch } from '../i18n/displayUnits';
import { journalLabels, journalName, journalPosition, journalStats } from '../i18n/probeJournal';
import type { Language } from '../i18n/terms';
import { SignalState } from './SignalState';
import './probeJournal.css';

export function heldProbe(ship: ShipView | null, id: string) {
  if (ship?.hullCategory === 'probe' && ship.id === id) return ship.name;
  return ship?.cradledProbes?.find(p => p.id === id)?.name;
}

type Ask = { viewer: string; ship: string; id: string };
type Result = { query: Ask; entries?: ProbeEntry[]; failed: boolean };

/** A late answer, including a previous opening of the same book, cannot
 * repopulate the glass. The flight and the watch continue with this closed. */
export function useProbeJournal(viewer: string | undefined, ship: ShipView | null) {
  const [query, ask] = useState<Ask | null>(null);
  const [result, receive] = useState<Result>();
  const current = query && viewer === query.viewer && ship?.id === query.ship &&
    heldProbe(ship, query.id) !== undefined ? query : null;
  const previous = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!current) {
      ask(null);
      receive(undefined);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function read(request: Ask) {
      try {
        const response = await api.probeJournal(request.viewer, request.id);
        if (cancelled) return;
        if (response.probeId !== request.id) {
          receive({ query: request, failed: true });
          return;
        }
        receive({ query: request, entries: response.entries, failed: false });
        timer = setTimeout(() => void read(request), 5_000);
      } catch {
        if (!cancelled) receive({ query: request, failed: true });
      }
    }
    void read(current);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [current]);

  function open(id: string, key?: HTMLButtonElement) {
    if (!viewer || !ship || heldProbe(ship, id) === undefined) return;
    previous.current = key ?? null;
    ask({ viewer, ship: ship.id, id });
  }
  function toggle(key?: HTMLButtonElement) {
    if (!current && ship) open(ship.id, key);
    else {
      ask(null);
      const origin = previous.current;
      if (origin) requestAnimationFrame(() => { if (origin.isConnected) origin.focus({ preventScroll: true }); });
    }
  }
  const answer = result?.query === current ? result : undefined;
  const panel = viewer && ship && (ship.hullCategory === 'probe' || current) ? {
    open: !!current, toggle, entries: answer?.entries, failed: !!answer?.failed,
    name: current && current.ship !== current.id ? heldProbe(ship, current.id) : undefined,
    retry: () => { if (current) ask({ ...current }); },
  } : undefined;
  return { panel, open };
}

export type JournalPanel = NonNullable<ReturnType<typeof useProbeJournal>['panel']>;

export function JournalKey({ lang, panel }: { lang: Language; panel: JournalPanel }) {
  const text = journalLabels[lang];
  const Icon = panel.open ? X : BookOpen;
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // When reading a packed probe, its original key is behind the list.
    if (panel.name !== undefined) close.current?.focus({ preventScroll: true });
  }, [panel.name]);
  return <button className="chart-key journal-key" ref={close} type="button" aria-pressed={panel.open}
    onClick={event => panel.toggle(event.currentTarget)}
    aria-label={text.title} aria-controls={panel.open ? 'journal-reading' : undefined}>
    <Icon size={17} aria-hidden />{panel.open ? text.close : text.title}
  </button>;
}

type Book = Pick<JournalPanel, 'failed' | 'retry'> & {
  lang: Language; name?: string; entries?: readonly ProbeEntry[];
};
export function JournalList({ lang, entries, failed, name, retry }: Book) {
  const text = journalLabels[lang];
  return <section className="journal-reading" id="journal-reading" lang={lang}
    aria-label={text.title} tabIndex={0}>
    {name && <h3>{name}</h3>}
    <p>{text.hint}</p>
    {failed ? <SignalState lang={lang} kind="failed"
      actions={<button type="button" className="chart-key" onClick={retry}>{text.retry}</button>}>
      {text.failed}
    </SignalState> : !entries ? <SignalState lang={lang}>{text.loading}</SignalState>
      : !entries.length ? <SignalState lang={lang} kind="empty">{text.empty}</SignalState>
      : <ol>{entries.map(e => <li key={e.kind + e.id}>
        <h3>{journalName(e, lang)}</h3>
        <div className="journal-position">{journalPosition(e, lang)}{e.inSight && <span>{text.live}</span>}</div>
        <div className="journal-time">{text.last}
          <time dateTime={new Date(e.lastSeenMs).toISOString()}>{formatWatch(lang, e.lastSeenMs, true)}</time>
        </div>
        <div className="journal-time">{text.first}
          <time dateTime={new Date(e.firstSeenMs).toISOString()}>{formatWatch(lang, e.firstSeenMs, true)}</time>
        </div>
        {journalStats(e, lang).map((stat, i) => <p key={i}>{stat}</p>)}
      </li>)}</ol>}
  </section>;
}

/** Engraved symbols on the instrument glass only. Neither rendering path
 * receives geometry, accessible labels or pick targets for a memory. */
function Mark({ kind }: { kind: ProbeEntry['kind'] }) {
  switch (kind) {
    case 'planet': return <><circle r="9" /><path d="M-5-7Q5-3 3 8M-8 3Q0-3 8-2"/></>;
    case 'star': return <><circle r="6" /><path d="M0-12v4M0 8v4M-12 0h4M8 0h4M-8-8l2 2M8-8L6-6M-8 8l2-2M8 8L6 6"/></>;
    case 'black_hole': return <><circle r="6" /><ellipse rx="13" ry="3" transform="rotate(-24)"/></>;
    case 'hull': return <path d="M-8 8L0-10 8 8 0 4Z M0-4V4"/>;
    case 'gate': return <><ellipse rx="6" ry="11" /><path d="M-12 0H12M8-4l4 4-4 4"/></>;
    case 'wreck': return <path d="M-9 5L-6-4-1-8-2-2 2 0-5 5Z M6-5L10 6 3 8 5 2 2-1Z"/>;
    case 'debris': return <path d="M-9-3l4-4 3 4-4 3Z M4-6l4 1 1 4-4-1Z M0 3l5 4-6 2Z M-9 4l2 1"/>;
  }
}

interface Marks {
  entries: readonly ProbeEntry[];
  lang: Language;
  project: (x: number, y: number) => Plot | null;
  width: number;
  height: number;
}

export function ProbeMarks({ entries, lang, project, width, height }: Marks) {
  if (!entries.length) return null;
  const occupied = new Map<string, number>();
  return <svg className="journal-marks" aria-hidden="true" focusable="false" pointerEvents="none">
    {entries.map(e => {
      const p = project(e.x, e.y);
      if (!p || p.x < 0 || p.y < 0 || p.x > width || p.y > height) return null;
      const cell = Math.round(p.x / 110) + '/' + Math.round(p.y / 22);
      const rank = occupied.get(cell) ?? 0;
      occupied.set(cell, rank + 1);
      const left = p.x > width * 0.72;
      const x = left ? -17 : 17;
      const y = rank * (p.y < height / 2 ? 18 : -18);
      return <g key={e.kind + e.id} transform={`translate(${p.x} ${p.y})`} opacity={JOURNAL_OPACITY}
        data-memory={e.kind}>
        <Mark kind={e.kind} />
        {rank > 0 && <line x2={x} y2={y} />}
        <text x={x} y={y + 4} textAnchor={left ? 'end' : 'start'}>{journalName(e, lang)}</text>
      </g>;
    })}
  </svg>;
}
