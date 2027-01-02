/** @spec docs/BACKLOG.md#O1-116 | docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.178 | docs/MANUAL_PLAN.md §10.155 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellOff, SlidersHorizontal } from 'lucide-react';
import {
  RADAR_KINDS, radarGroupState, type Language, type RadarInstrument, type RadarKind, type RadarOrder,
} from '@atg/shared';
import { HelpMark, useStationTopic } from '../codex/help';
import { call, type ApiError } from '../api';
import { localHull, routeValue } from '../i18n/issuedNames';
import { radarLabels } from '../i18n/radarLabels';
import { useLanguage } from '../i18n/session';
import './radar.css';

type Controls = { lang: Language; save: (order: RadarOrder) => void; busy: boolean };
type State = 'reading' | 'saving' | 'saved' | 'failed' | 'refused' | 'ready';
const path = '/galaxy/radar';

/** A single change returns only its instrument. A group change returns the
 * entire watch. A read started before the change cannot overwrite either. */
export function acceptedRadar(current: RadarInstrument[], order: RadarOrder, receipt: RadarInstrument[]) {
  if ('all' in order) return receipt;
  return current.map(row => receipt.find(r => row.id === r.id && row.kind === r.kind) ?? row);
}

function useRadar(viewer: string, key?: { kind: RadarKind; id: string }, denied?: () => void, revision = 0) {
  const [rows, setRows] = useState<RadarInstrument[]>([]);
  const [state, setState] = useState<State>('reading');
  const url = path + (key ? '?kind=' + key.kind + '&id=' + encodeURIComponent(key.id) : '');
  const version = useRef(0);
  const saving = useRef(false);
  const read = useCallback(async (silent = false) => {
    if (saving.current) return;
    const token = ++version.current;
    if (!silent) setState('reading');
    try {
      const result = await call<RadarInstrument[]>('GET', url, undefined, viewer);
      if (token !== version.current) return;
      setRows(result);
      setState('ready');
    } catch (e) {
      if (token !== version.current) return;
      setRows([]);
      setState('failed');
      if ([401, 403].includes((e as ApiError).status)) denied?.();
    }
  }, [url, viewer, denied]);
  useEffect(() => {
    void read();
    return () => { version.current++; };
  }, [read]);
  useEffect(() => {
    if (revision) void read(true);
  }, [revision, read]);
  useEffect(() => {
    if (state !== 'ready' && state !== 'saved') return;
    const timer = setInterval(() => { if (!document.hidden) void read(true); }, 15_000);
    return () => clearInterval(timer);
  }, [read, state]);
  async function save(order: RadarOrder) {
    if (saving.current || (state !== 'ready' && state !== 'saved')) return;
    saving.current = true;
    const token = ++version.current;
    setState('saving');
    try {
      const result = await call<RadarInstrument[]>('POST', path, order, viewer);
      if (token !== version.current) return;
      setRows(current => acceptedRadar(current, order, result));
      setState('saved');
    } catch (e) {
      if (token !== version.current) return;
      setRows([]);
      setState('refused');
      if ([401, 403].includes((e as ApiError).status)) denied?.();
    } finally {
      saving.current = false;
    }
  }
  return { rows, state, read, save, busy: state === 'saving' || state === 'reading' };
}

function Receipt({ state, read, lang }: Pick<ReturnType<typeof useRadar>, 'state' | 'read'> & { lang: Language }) {
  const t = radarLabels[lang];
  return state === 'failed' || state === 'refused'
    ? <div className="watch-failure" role="alert">{t[state]}
        <button type="button" className="watch-key" onClick={() => void read()}>{t.retry}</button>
      </div>
    : <span className="watch-receipt" role="status">{state !== 'ready' && t[state]}</span>;
}

function Instrument({ row, lang, busy, save, inline }: Controls & { row: RadarInstrument; inline?: boolean }) {
  const t = radarLabels[lang];
  const name = localHull(row, lang).name;
  const Icon = row.on ? Bell : BellOff;
  return <div className="watch-instrument">
    {(!inline || !row.running) && <div>
      {!inline && <><strong>{name}</strong><small>{t.range} · {routeValue(row.radiusPc, lang, 2)} pc</small></>}
      {!row.running && <small>{t.paused}</small>}
    </div>}
    <button type="button" className="watch-key" role="switch" aria-checked={row.on}
      aria-label={t.warn + ' · ' + name} aria-disabled={busy} onClick={() => {
        if (!busy) save({ kind: row.kind, id: row.id, on: !row.on });
      }}>
      <Icon size={16} aria-hidden />{t.warn}<b>{row.on ? t.on : t.off}</b>
    </button>
  </div>;
}

export function RadarSwitch({ viewer, kind, id, settings }: {
  viewer: string; kind: RadarKind; id: string; settings: () => void;
}) {
  const lang = useLanguage(), t = radarLabels[lang];
  const feed = useRadar(viewer, { kind, id });
  const row = feed.rows[0];
  return <section className="watch-local" aria-label={t.title}>
    <strong className="gx-title">{t.title}<HelpMark topic="radar" /></strong>
    {row && <Instrument row={row} lang={lang} busy={feed.busy} save={feed.save} inline />}
    <Receipt {...feed} lang={lang}/>
    <button type="button" className="watch-key" onClick={settings}>
      <SlidersHorizontal size={15} aria-hidden />{t.settings}
    </button>
  </section>;
}

export function RadarGroups({ rows, lang, busy, save }: Controls & { rows: RadarInstrument[] }) {
  const t = radarLabels[lang];
  return <div className="watch-groups">
    {RADAR_KINDS.map(kind => {
      const group = rows.filter(r => r.kind === kind);
      const state = radarGroupState(group);
      return <section key={kind} aria-label={t.all[kind]}>
        <button type="button" className="watch-key watch-all" disabled={!group.length}
          aria-pressed={state === 'mixed' ? 'mixed' : state === 'on'} aria-disabled={busy || !group.length}
          onClick={() => { if (!busy) save({ all: kind, on: state !== 'on' }); }}>
          <strong>{t.all[kind]} · {group.length}</strong><b>{t[state]}</b>
        </button>
        {group.map(row => <Instrument key={row.id} row={row} lang={lang} save={save} busy={busy} />)}
      </section>;
    })}
  </div>;
}

export function RadarDesk({ viewer, revision, denied }: { viewer: string; revision: number; denied: () => void }) {
  const lang = useLanguage(), t = radarLabels[lang];
  useStationTopic('watch');
  const feed = useRadar(viewer, undefined, denied, revision);
  return <section className="def-lane watch-desk" aria-label={t.title}>
    <h2>{t.title} <HelpMark topic="watch" /></h2>
    <p>{t.explain}</p>
    <p>{t.defaults}</p>
    <Receipt {...feed} lang={lang} />
    {!!feed.rows.length && <RadarGroups {...feed} lang={lang} />}
  </section>;
}
