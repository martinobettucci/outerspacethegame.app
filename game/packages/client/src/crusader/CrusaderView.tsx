/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  Anchor, ArrowLeft, ArrowUpRight, Boxes, ChevronDown, ChevronUp, Cog, Crosshair, Factory,
  Focus, Hammer, ListOrdered, Minus, Plus, Radar, Rocket, RotateCcw, RotateCw, Satellite,
  ScanSearch, Settings, Shield, Ship, Truck, Users,
} from 'lucide-react';
import { MotionHold } from '../access/MotionHold';
import type { AudioManager } from '../audio/audioManager';
import { CarrierOperations, type CarrierProps } from '../components/CarrierOperations';
import { SignalState } from '../components/SignalState';
import { useText } from '../i18n/language';
import { useDialogFocus } from '../components/useDialogFocus';
import { HelpMark } from '../codex/help';
import { bankHeadings, type Bank } from '../i18n/banks';
import { fleetLabels } from '../i18n/fleetLabels';
import { deckLabels } from '../i18n/deckLabels';
import { useLanguage } from '../i18n/session';
import { readChart, type ChartNotice } from '../scenes/chartNotice';
import { placeWord } from '../scenes/whereabouts';
import { areas, first, register, type Area, type Entry } from './layout';
import { type Deck } from './manifest';
import { condition, Reading, title } from './readings';
import type { DeckPicture } from './runtime';
import './decks.css';

const icons = {
  bridge: Radar, quarters: Users, stores: Boxes, docks: Anchor, escorts: Ship, orders: ListOrdered,
  article: Hammer, vehicles: Truck, probes: Satellite, hulls: Factory, fittings: Settings, drive: Rocket,
  armor: Shield, battery: Crosshair,
};
const routes: Record<Area, Bank> = {
  bridge: 'Flight', quarters: 'Systems', stores: 'Hold', docks: 'Systems', escorts: 'Systems',
  orders: 'Systems', article: 'Systems', vehicles: 'Hold', probes: 'Systems', hulls: 'Systems',
  fittings: 'Hold', drive: 'Flight', armor: 'Systems', battery: 'Systems',
};

export function DeckWaiting({ retry, close }: { retry?: () => void; close: () => void }) {
  const lang = useLanguage(), label = deckLabels[lang], t = useText();
  const dialog = useDialogFocus(close);
  return <div ref={dialog} role="dialog" aria-modal="true" tabIndex={-1}
    aria-label={label.title} className="upper-wait">
    <SignalState kind={retry ? 'failed' : 'wait'} area actions={<>
      <button type="button" onClick={close}>{label.close}</button>
      {retry && <button type="button" onClick={retry}>{t.status.retry}</button>}
    </>}>
      {retry ? fleetLabels[lang].telemetryInterrupted : t.status.loading}
    </SignalState>
  </div>;
}

const controls = [
  ['q', 'left', RotateCcw], ['e', 'right', RotateCw], ['PageUp', 'up', ChevronUp],
  ['PageDown', 'down', ChevronDown], ['-', 'zoomOut', Minus], ['+', 'zoomIn', Plus],
  ['inspect', 'open', ScanSearch], ['Home', 'frame', Focus],
] as const;

type Props = CarrierProps & {
  deck: Deck;
  delayed?: boolean;
  close: () => void;
  panel: (bank?: Bank) => void;
  defence: () => void;
  manager: AudioManager;
};

function Picture({ deck, entry, entries, choose, manager }: {
  deck: Deck; entry: Entry; entries: Entry[]; choose: (entry: Entry) => void; manager: AudioManager;
}) {
  const lang = useLanguage(), t = deckLabels[lang];
  const [loading, state] = useState<'loading' | 'open' | 'failed'>('loading');
  const [retry, again] = useState(0);
  const [hover, point] = useState<string>();
  const home = useRef<HTMLButtonElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const picture = useRef<DeckPicture>();
  const live = useRef({ deck, entry, choose });
  live.current = { deck, entry, choose };
  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let active = true;
    const failed = () => { if (active) state('failed'); };
    if (!window.WebGL2RenderingContext) failed();
    else void import('./runtime').then(({ openPicture }) => {
      if (!active) return;
      const snapshot = live.current;
      picture.current = openPicture(host, snapshot.deck, snapshot.entry, manager, {
        choose: (p) => live.current.choose(p), hover: point, opened: () => state('open'), failed,
      });
    }).catch(failed);
    return () => {
      active = false;
      picture.current?.dispose();
      picture.current = undefined;
    };
  }, [manager, retry]);
  useEffect(() => picture.current?.update(deck, entry), [deck, entry]);
  useEffect(() => {
    mount.current?.querySelector('canvas')?.setAttribute('aria-label', t.canvas);
  }, [t, loading]);
  const sight = entries.find((p) => p.id === hover) ?? entry;
  return <div className="upper-picture" data-state={loading}>
    {loading === 'open' && <MotionHold className="upper-held" lang={lang} focusTo={home} />}
    <div className="upper-aperture" ref={mount} />
    {loading === 'failed' ? <div className="upper-message">
      <p role="status">{t.failed}</p>
      <button type="button" className="chart-key upper-retry"
        onClick={() => { state('loading'); again((n) => n + 1); }}>{t.retry}</button>
    </div> : loading === 'loading' ? <div className="upper-message" role="status">{t.warming}</div> : <>
      <div className="upper-sight" aria-hidden="true">{title(lang, deck, sight)}</div>
      <div className="upper-camera" role="group" aria-label={t.camera}>
        {controls.map(([key, label, Icon]) => <button key={key} type="button" data-camera={key}
          ref={key === 'Home' ? home : undefined} aria-label={t[label]} title={t[label]} onClick={() => picture.current?.key(key)}>
          <Icon size={18} aria-hidden />
        </button>)}
      </div>
    </>}
  </div>;
}

/** Arrow keys move between adjacent keys. Tab, Enter and Space keep their
 * native meaning even if the picture never opens. */
function move(event: KeyboardEvent<HTMLElement>) {
  const delta = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 } as Record<string, number>)[event.key];
  if (!delta && event.key !== 'Home' && event.key !== 'End') return;
  const keys = [...event.currentTarget.querySelectorAll('button')];
  const here = keys.indexOf(event.target as HTMLButtonElement);
  if (here < 0) return;
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? keys.length - 1
    : (here + delta! + keys.length) % keys.length;
  event.preventDefault();
  keys[next]?.focus();
}

export function CrusaderView({ deck, delayed, manager, close, panel, defence, ...commands }: Props) {
  const lang = useLanguage(), t = deckLabels[lang], { ship } = deck;
  const dialog = useDialogFocus(close);
  const paper = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const directory = useRef<HTMLDivElement>(null);
  const entries = useMemo(() => register(deck), [deck]);
  const [mark, setMark] = useState({ id: 'bridge', area: 'bridge' as Area });
  const [notice, setNotice] = useState<ChartNotice>();
  const entry = entries.find((p) => p.id === mark.id) ?? first(entries, mark.area);
  const { area } = entry, Icon = icons[area];
  const slots = entries.filter((p) => p.area === area && p.kind !== area);
  const route = routes[area];
  function showDeck() {
    const strip = directory.current;
    const active = strip?.querySelector('button[aria-pressed="true"]');
    if (!strip || !active) return;
    const row = strip.getBoundingClientRect(), key = active.getBoundingClientRect();
    if (key.left < row.left) strip.scrollLeft += key.left - row.left;
    else if (key.right > row.right) strip.scrollLeft += key.right - row.right;
  }
  useEffect(() => {
    // A pick can be beyond the visible end of either directory on a phone.
    // Move only the strips, leaving the page and keyboard focus untouched.
    showDeck();
    const group = list.current;
    if (!group) return;
    const selected = group.querySelector('button[aria-pressed="true"]');
    if (!selected) {
      group.scrollTop = 0;
      return;
    }
    const box = group.getBoundingClientRect(), key = selected.getBoundingClientRect();
    if (key.top < box.top) group.scrollTop += key.top - box.top;
    else if (key.bottom > box.bottom) group.scrollTop += key.bottom - box.bottom;
  }, [entry.id, lang]);
  function follow(id: string) {
    const target = entries.find((p) => p.id === id);
    if (!target) return;
    choose(target);
    paper.current?.focus({ preventScroll: true });
  }
  function choose(p: Entry) {
    setMark({ id: p.id, area: p.area });
    if (paper.current) paper.current.scrollTop = 0;
    setNotice(undefined);
    manager.playEffect('detent');
  }
  return <div role="dialog" ref={dialog} aria-modal="true" tabIndex={-1}
    aria-label={t.title + ' · ' + ship.name} className="upper-decks" data-status={ship.status}>
    <header className="upper-head">
      <button type="button" className="upper-back" onClick={close}><ArrowLeft size={18} aria-hidden />{t.close}</button>
      <div className="upper-plate"><small>{t.title}</small><h2>{ship.name}</h2></div>
      <span className="upper-state">{placeWord(ship, lang)}</span>
      <span className="upper-hull" data-warning={deck.damage > 0 || undefined}>
        <Shield size={16} aria-hidden />{t.hull} · {condition(ship, lang)}
      </span>
      <HelpMark topic="decks" />
      <button className="upper-panel" type="button" onClick={() => panel()}><Cog size={17} aria-hidden />{t.panel}</button>
    </header>
    <div className="upper-picture-bay">
      <Picture deck={deck} entry={entry} entries={entries} choose={choose} manager={manager} />
      <div ref={directory} className="upper-bank" role="group" aria-label={t.directory} onKeyDown={move}
        onBlur={(event) => {
          // Tabbing through the strip scrolls it. Leaving it shows the open deck again.
          if (!event.currentTarget.contains(event.relatedTarget)) showDeck();
        }}>
        {areas.map((a) => {
          const KeyIcon = icons[a];
          return <button key={a} type="button" data-deck-area={a} aria-pressed={a === area}
            onClick={() => choose(first(entries, a))}><KeyIcon size={17} aria-hidden />{t.areas[a]}</button>;
        })}
      </div>
    </div>
    <section className="upper-reading" aria-label={t.areas[area]} data-area={area}>
      <h3 aria-live="polite"><Icon aria-hidden size={19} />{title(lang, deck, entry)}</h3>
      {delayed && <p role="alert">{t.delayed}</p>}
      {deck.boarding && <p role="alert">{t.danger}</p>}
      {notice && <p role="status">{readChart(lang, notice)}</p>}
      {!!slots.length && <div className="upper-slots" ref={list} role="group" aria-label={t.station} onKeyDown={move}>
        {slots.map((p) => <button type="button" key={p.id} data-thing={p.id}
          aria-pressed={entry.id === p.id} onClick={() => choose(p)}>{title(lang, deck, p)}</button>)}
      </div>}
      <div ref={paper} className="upper-scroll" tabIndex={0} role="region" aria-label={title(lang, deck, entry)}>
        <Reading deck={deck} entry={entry} choose={commands.choose} defence={defence} follow={follow} />
        {area === 'bridge' && <p className="upper-guide">{t.directoryHint} {t.keys}</p>}
        <CarrierOperations {...commands} page={area} orderId={entry.kind === 'ticket' ? ship.crusader.orders[entry.i]!.id : undefined}
          feedback={(note) => { setNotice(note); commands.feedback(note); }} />
        <button type="button" className="chart-key upper-route" onClick={() => panel(route)}>
          {bankHeadings[lang][route]}<ArrowUpRight size={17} aria-hidden />
        </button>
      </div>
    </section>
  </div>;
}
