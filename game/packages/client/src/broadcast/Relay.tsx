/** @spec docs/BACKLOG.md#O1-40 | docs/DESIGN_SYSTEM_APP.md §§14.47/14.54 | docs/BROADCAST.md §7.4 | docs/OVERHAUL.md §O1.40 | docs/MANUAL_PLAN.md §10.32 */
/** @spec docs/BACKLOG.md#O3-2 | O3.2d | docs/BOURSE.md §§1–6, 9 | docs/BACKLOG.md#O1-37 | docs/AUDIO_PLAN.md §11 | docs/BROADCAST.md §7 | docs/DESIGN_SYSTEM_APP.md §§8, 14.21 | docs/MANUAL_PLAN.md §§2, 5 */
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3-2 | docs/AUDIO_PLAN.md §3/8–10 | docs/BROADCAST.md §5/7 | docs/BOURSE.md §5/9 | docs/ASSET_PIPELINE.md §10.4/10.7 | docs/MANUAL_PLAN.md §10/10.1 */
/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import {useReducedMotion} from '../access/useReducedMotion';
/** @spec docs/BACKLOG.md#O1 | docs/BACKLOG.md#O3 | docs/BROADCAST.md §1–§7 | docs/SCHEMA.md §074 | docs/DAT.md §14.5 | docs/DESIGN_SYSTEM_APP.md §14.15/§14.21 | docs/MANUAL_PLAN.md §5/§10.1 | docs/OVERHAUL.md §O6.9 */
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  CassetteTape,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Captions,
  VolumeX,
  Volume2,
  X,
  Tv,
} from 'lucide-react';
import { useAudio } from '../audio/useAudio';
import { HOSTS, eta } from './copy';
import { peopleNames } from '../i18n/terms';
import { television } from './television';
import { useProgramme } from './useProgramme';
import { tuningDrum } from './tuningDrum';
import { lampBridge } from './lampBridge';
import { tapeDrive } from './tapeDrive';
import { locator } from './locator';
import { keycap } from './keycap';
import { drawPresets, PRESET_WIDTH } from './drawPresets';
import { StationGate } from '../stations/StationGate';
import { createStation } from '../stations/station';
import { relayCopy as exchangeCopy } from '../bourse/relayCopy';
import type { Language } from '../bourse/market';
import { receiverNoise } from './receiverNoise';
import { stationID } from './stationID';
import { protectiveGlass } from './protectiveGlass';
import { testCard } from './testCard';
import { readNews } from './readNews';
import type { Command } from './airQueue';

type Context = CanvasRenderingContext2D;
type Draw<T extends unknown[]> = (ctx: Context) => { tick: (...args: T) => void };
/** One allocation per physical indicator. Layers with their own coordinate
 * system (noise and meter) set their own transform. */
function Layer<T extends unknown[]>({
  factory,
  args,
  w,
  h,
  scale = 1,
  className,
}: {
  factory: Draw<T>;
  args: T;
  w: number;
  h: number;
  scale?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const app = useRef<ReturnType<Draw<T>> | null>(null);
  useLayoutEffect(() => {
    const c = ref.current?.getContext('2d');
    if (c) {
      c.setTransform(scale, 0, 0, scale, 0, 0);
      app.current = factory(c);
      c.canvas.toggleAttribute('data-painted', true);
    }
    return () => {
      app.current = null;
    };
  }, [factory, scale, w, h]);
  useLayoutEffect(() => {
    app.current?.tick(...args);
    // Each factory owns a fixed-size tuple of scalar inputs.
  }, [factory, scale, w, h, ...args]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      className={className}
      width={w * scale}
      height={h * scale}
      style={{ width: w, height: h }}
    />
  );
}
const shield = (c: Context) => protectiveGlass(c, 879);
const lock = (c: Context) => receiverNoise(c, 306);
const globe = (c: Context) => locator(c, 57);
const press = (c: Context) => ({ tick: (on: boolean, down: boolean) => keycap(c, 34, on, down, 'green') });
const caps = (c: Context) => ({
  tick: (selected: number, down: number, hover: number) => drawPresets(c, selected, down, hover),
});
const rest = readNews('', 63);
const exchangeChannel = createStation('bourse', () =>
  import('../bourse/Channel').then((module) => module.BourseChannel),
);
type Dial = { channel: number; quiet: boolean };
const localKey = (viewer: string) => 'atg.relay.' + viewer;
function restore(viewer: string): Dial {
  try {
    const v = JSON.parse(localStorage.getItem(localKey(viewer)) ?? '{}');
    return { channel: [1, 2, 3, 4].includes(v.channel) ? v.channel : 1, quiet: v.quiet === true };
  } catch {
    return { channel: 1, quiet: false };
  }
}

function Presets({ dial, lang, tune }: { dial: Dial; lang: Language; tune: (n: number) => void }) {
  const [held, setHeld] = useState(0);
  const [hover, point] = useState(0);
  const t = television[lang];
  const labels = HOSTS.map((host,i) => t.channel+' '+(i+1)+' · '+t.news+' · '+host.name+' · '+peopleNames[lang][host.people]);
  labels.push(exchangeCopy[lang].preset);
  return (
    <div className="relay-buttons" role="group" aria-label={exchangeCopy[lang].presets} style={{ width: PRESET_WIDTH }}>
      <Layer factory={caps} args={[dial.channel, held, hover]} w={PRESET_WIDTH} h={42} scale={2} />
      {labels.map((label, index) => {
        const number = index + 1;
        return <button type="button" key={number} aria-label={label} title={label}
          aria-keyshortcuts={String(number)} aria-pressed={number === dial.channel}
          onClick={() => tune(number)}
          onPointerDown={() => setHeld(number)} onPointerUp={() => setHeld(0)}
          onPointerCancel={() => setHeld(0)} onPointerEnter={() => point(number)}
          onPointerLeave={() => { point(0); setHeld(0); }}>
          <span aria-hidden>{number}</span>
          <b aria-hidden>{HOSTS[index]?.name.split(' ')[0] ?? t.trade}</b>
        </button>;
      })}
    </div>
  );
}

export function Relay({ viewer, shortcuts = true, lang, guide }: {
  viewer: string; shortcuts?: boolean; lang: Language; guide: () => void;
}) {
  const t = television[lang];
  const [dial, setDial] = useState(() => restore(viewer));
  const [open, setOpen] = useState(false);
  const [down, hold] = useState(false);
  const { manager } = useAudio();
  const button = useRef<HTMLButtonElement>(null);
  const update = (v: Dial) => {
    setDial(v);
    try {
      localStorage.setItem(localKey(viewer), JSON.stringify(v));
    } catch {
      /* optional per-viewer preference */
    }
  };
  // The original drum still wraps around the three newsreaders. The fourth
  // preset switches programmes, unmounting the other feed and all its timers.
  function tune(n: number) {
    if (n === dial.channel) return;
    if (!dial.quiet) manager.tune('detent', n);
    update({ ...dial, channel: n });
  }
  function close() {
    setOpen(false);
    manager.tune(null);
    button.current?.focus();
  }
  function toggle() {
    if (open) close();
    else {
      setOpen(true);
      if (!dial.quiet) manager.tune('power', dial.channel);
    }
  }
  useLayoutEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat ||
        e.isComposing ||
        document.querySelector('[aria-modal=true],dialog[open]')
      )
        return;
      if (
        e.target instanceof Element &&
        e.target.closest('input,textarea,select,[contenteditable=true],[role=dialog]')
      )
        return;
      const key = e.key.toLowerCase();
      const target = e.target instanceof Element ? e.target : null;
      const receiver = open && !e.shiftKey && target?.closest('#relay-receiver');
      if (receiver && key === '4') tune(4);
      else if (receiver && dial.channel === 4 && /^[123]$/.test(key)) tune(Number(key));
      else if (receiver && dial.channel === 4 && target?.closest('.relay-buttons') &&
               (key === 'arrowleft' || key === 'arrowright')) tune(key === 'arrowleft' ? 3 : 1);
      else if (key === 'n' && shortcuts) toggle();
      else if (open && key === 'escape' && !document.querySelector('.ls-audio__panel')) close();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  });
  useLayoutEffect(
    () => () => {
      manager.tune(null);
    },
    [manager],
  );
  return (
    <div className="relay-unit" data-relay="">
      <button
        className="relay-toggle"
        type="button"
        ref={button}
        aria-label={t.tv}
        aria-keyshortcuts={shortcuts?'N':undefined}
        aria-expanded={open}
        aria-controls={open ? 'relay-receiver' : undefined}
        title={shortcuts?t.tv+' · N':t.tv}
        onClick={toggle}
        onPointerDown={() => hold(true)}
        onPointerUp={() => hold(false)}
        onPointerLeave={() => hold(false)}
        onPointerCancel={() => hold(false)}
      >
        <Layer factory={press} args={[open, down]} w={34} h={34} scale={2} />
        <span>TV</span>
      </button>
      {open && (dial.channel === 4 ? (
        <StationGate station={exchangeChannel} lang={lang} close={close} fallback={
          <aside id="relay-receiver" className="relay-set" lang={lang} aria-label={exchangeCopy[lang].title}>
            <p role="status">{exchangeCopy[lang].loading}</p>
            <button type="button" onClick={close}>{exchangeCopy[lang].close}</button>
          </aside>
        }>
          {(BourseChannel) => <BourseChannel key={viewer} viewer={viewer} lang={lang} close={close} guide={guide}
            presets={<Presets dial={dial} lang={lang} tune={tune} />}
            sound={<button type="button" className="b4-icon" aria-label={exchangeCopy[lang].sound}
              title={exchangeCopy[lang].sound} aria-pressed={!dial.quiet} onClick={() => {
                update({ ...dial, quiet: !dial.quiet });
                manager.tune(dial.quiet ? 'power' : null, dial.channel);
              }}>{dial.quiet ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>} />}
        </StationGate>
      ) : <Receiver key={lang} viewer={viewer} dial={dial} update={update} close={close} lang={lang} exchange={() => tune(4)} />)}
    </div>
  );
}
type Programme = ReturnType<typeof useProgramme>;
function Glass({ program: p, dial,lang }: { program: Programme; dial: Dial; lang: Language }) {
  const t=television[lang];
  const host = HOSTS[dial.channel - 1]!;
  const { current, still, signal, view } = p;
  const paused = view.paused && !!current;
  const [failed, setFailed] = useState(false);
  const deviceTime = still ? 0 : paused ? view.elapsed : p.since;
  const reading = current?.reading ?? rest;
  const movieTime = current
    ? (view.elapsed / current.duration) * reading.duration
    : p.since % reading.duration;
  const pose = reading.at(movieTime, still || p.ident);
  const frame = pose.frame;
  const channel = host.channel;
  const onAir = signal === 'connected' && !failed;
  const show = p.ident ? 'ident' : onAir ? 'studio' : 'card';
  return (
    <div className="relay-tube" data-picture={p.crt ? 'crt' : 'direct'} data-reception={show}>
      <div
        className="relay-optics"
        data-frame={frame}
        data-host={host.people}
        aria-hidden="true"
        style={{
          visibility: show === 'studio' ? 'visible' : 'hidden',
          transform: 'translateY(' + pose.lift + 'px) rotate(' + pose.tilt + 'deg)',
        }}
      >
        <img
          src={'/generated/relay-' + host.people + '.webp'}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          style={{ left: -(frame % 3) * 100 + '%', top: -Math.floor(frame / 3) * 100 + '%' }}
        />
      </div>
      {show === 'studio' && (
        <>
          <div className="relay-side">
            <div className="relay-live">
              <span /> {paused ? t.hold.toLocaleUpperCase() : current ? t.live.toLocaleUpperCase() : t.standby.toLocaleUpperCase()}
            </div>
            <Layer factory={globe} args={[deviceTime, still]} w={168} h={126} />
            <strong>
              RLY <b>{channel}</b>
            </strong>
            <span>{peopleNames[lang][host.people]}</span>
          </div>
          <div className="relay-strap">
            <i aria-hidden="true" style={{ opacity: 0.35 + pose.level * 0.55 }} />
            {host.name}
          </div>
        </>
      )}
      {show === 'card' && (
        <>
          <Layer
            className="relay-lens"
            factory={testCard}
            args={[still ? 0 : p.since, still]}
            w={384}
            h={256}
          />
          <div className="relay-test">
            {failed ? t.failed : signal === 'lost' ? t.lost : t.tuning}
          </div>
        </>
      )}
      {show === 'ident' && (
        <Layer className="relay-lens" factory={stationID} args={[p.since * 1.25, still]} w={384} h={256} />
      )}
      {p.crt && (
        <Layer
          className="relay-lens relay-static"
          factory={lock}
          args={[deviceTime, still]}
          w={384}
          h={256}
        />
      )}
      <Layer
        className="relay-lens"
        factory={shield}
        args={[deviceTime, true, still || paused, p.crt]}
        w={384}
        h={256}
      />
    </div>
  );
}
function Script({ program: p,lang }: { program: Programme;lang: Language }) {
  const t=television[lang];
  const { current: lead, view, signal } = p;
  const e = lead?.event;
  const [stamp, year] = useMemo(
    () =>
      e
        ? [
            new Date(e.at).toLocaleString(lang==='fr'?'fr-FR':'en-GB', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            }),
            new Date(e.at).toLocaleString(lang==='fr'?'fr-FR':'en-GB'),
          ]
        : ['', ''],
    [e?.at,lang],
  );
  const prompt =
    signal === 'lost'
      ? t.missing
      : signal === 'tuning'
        ? t.connecting
        : t.empty;
  const lines = lead?.caption(view.elapsed);
  const entire = p.copy || (p.still && !!lead);
  return (
    <div className="relay-lines" data-copy={entire ? 'full' : 'line'} data-event={e?.kind}>
      <header>
        <strong>{lead?.title ?? t.desk}</strong>
        <time title={year}>{stamp}</time>
      </header>
      <div
        className="relay-transcript"
        tabIndex={entire ? 0 : undefined}
        key={view.serial}
        aria-label={t.caption}
      >
        {entire || !lines ? (lead?.story ?? prompt) : lines.map((l, i) => <span key={i}>{l}</span>)}
      </div>
      {lead && !entire && <span className="relay-a11y">{lead.story}</span>}
      <footer>
        <span>
          {e?.kind === 'gate_planned'
            ? eta(e.due, p.asOf, p.scale, lang)
            : view.paused && lead
              ? t.paused
              : lead
                ? t.latest
                : t.listening}
        </span>
        <span>
          {view.index + 1} / {view.count}
        </span>
      </footer>
    </div>
  );
}
function Receiver({
  lang,
  exchange,
  viewer,
  dial,
  update,
  close,
}: {
  lang: Language;
  exchange: () => void;
  viewer: string;
  dial: Dial;
  update: (v: Dial) => void;
  close: () => void;
}) {
  const t = television[lang];
  const p = useProgramme(viewer, dial.channel,lang);
  const { manager, snapshot } = useAudio();
  const { view, current, still } = p;
  const paused = view.paused && !!current;
  const quiet=useReducedMotion();
  const preset = useMemo(() => tuningDrum(dial.channel,quiet), [dial.channel,quiet]);
  const [side, setSide] = useState<'left' | 'right'>('right');
  const focus = useRef<HTMLButtonElement>(null);
  const received = useRef('');
  const lastTune = useRef(-Infinity);
  useLayoutEffect(() => {
    focus.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (!current) {
      received.current = '';
      return;
    }
    if (received.current !== current.id) {
      if (!dial.quiet && !view.paused && performance.now() - lastTune.current > 3500) manager.tune('hail');
      received.current = current.id;
    }
  }, [current, view.paused, manager, dial.quiet]);
  function click() {
    if (!dial.quiet) manager.tune('latch');
  }
  function channel(n: number) {
    const next = ((n + 2) % 3) + 1;
    lastTune.current = performance.now();
    if (!dial.quiet) manager.tune('detent', next);
    if (next === dial.channel) p.page('replay');
    else update({ ...dial, channel: next });
  }
  function move(cmd: Command) {
    lastTune.current = performance.now();
    click();
    p.page(cmd);
  }
  const [l, r] = manager.stereoPeak();
  const muted = snapshot.prefs.muted || !snapshot.prefs.master;
  const duration = current?.duration ?? 0;
  const position = duration ? view.elapsed / duration : 0;
  const activity = p.signal === 'connected' && !paused && !!current;
  const toggleSound = () => {
    update({ ...dial, quiet: !dial.quiet });
    manager.tune(dial.quiet ? 'power' : null, dial.channel);
  };
  return (
    <aside
      id="relay-receiver"
      role="region" lang={lang}
      aria-label={t.receiver}
      className="relay-set"
      data-edge={side}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.nativeEvent.isComposing) return;
        const key = e.key;
        if (
          e.target instanceof HTMLElement &&
          e.target.matches('.relay-transcript') &&
          (key === 'ArrowDown' || key === 'ArrowUp')
        )
          return;
        if (/^[123]$/.test(key)) channel(Number(key));
        else if (key === 'ArrowLeft' || key === 'ArrowRight')
          channel(dial.channel + (key === 'ArrowLeft' ? -1 : 1));
        else if (key === 'ArrowDown' && current) move('next');
        else if (key === 'ArrowUp' && current) move('previous');
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <header className="relay-heading">
        <Tv size={18} />
        <strong>{t.network}</strong>
        <span>{t.news.toLocaleUpperCase()}</span>
        <button
          type="button"
          onClick={() => {
            click();
            setSide(side === 'right' ? 'left' : 'right');
          }}
          title={t.move}
          aria-label={t.move}
        >
          {side === 'right' ? <ChevronLeft /> : <ChevronRight />}
        </button>
        <button type="button" title={t.close} aria-label={exchangeCopy[lang].close} onClick={close}>
          <X />
        </button>
      </header>
      <div className="relay-glass">
        <Glass lang={lang} program={p} dial={dial} key={dial.channel} />
      </div>
      <Script lang={lang} program={p} />
      <div className="relay-preset">
        <button
          type="button"
          title={t.tuneNext}
          ref={focus}
          aria-label={t.tune}
          className="relay-drum"
          onClick={() => channel(dial.channel + 1)}
        >
          <img alt="" src={preset} width="146" height="55" />
        </button>
        <Presets dial={dial} lang={lang} tune={n => n === 4 ? exchange() : channel(n)} />
        <button
          type="button"
          title={dial.quiet ? t.unmute : t.mute}
          aria-label={exchangeCopy[lang].sound}
          aria-pressed={!dial.quiet}
          className="relay-sound"
          onClick={toggleSound}
        >
          {dial.quiet ? <VolumeX /> : <Volume2 />}
          <span>{dial.quiet ? t.powerOff : t.powerOn}</span>
        </button>
      </div>
      <div className="relay-transport">
        <div className="relay-deck">
          <Layer
            factory={tapeDrive}
            args={[still ? 0 : p.time, position, activity, still]}
            w={172}
            h={66}
            scale={2}
          />
          <span className="relay-track">
            <i style={{ width: position * 100 + '%' }} />
          </span>
        </div>
        <div className="relay-meters">
          <span>{t.monitor}</span>
          <Layer
            factory={lampBridge}
            args={[p.time, 10 ** (l / 20), 10 ** (r / 20), muted, still]}
            w={184}
            h={36}
            scale={2}
          />
        </div>
      </div>
      <div className="relay-actions">
        <button
          type="button"
          disabled={view.count < 2}
          onClick={() => move('previous')}
          aria-label={t.previous}
          title={t.previous+' · '+t.up}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          disabled={!current}
          onClick={() => move(paused ? 'resume' : 'pause')}
          aria-label={paused ? t.resume : t.pause}
        >
          {paused ? <Play /> : <Pause />}
          <span>{paused ? t.play : t.hold}</span>
        </button>
        <button
          type="button"
          disabled={view.count < 2}
          onClick={() => move('next')}
          aria-label={t.next}
          title={t.next+' · '+t.down}
        >
          <ChevronRight />
        </button>
        <button
          type="button"
          disabled={!current}
          onClick={() => move('replay')}
          aria-label={t.replay}
          title={t.rewind}
        >
          <RotateCcw />
        </button>
        <button
          type="button"
          disabled={!current}
          aria-label={t.full}
          title={t.read}
          aria-pressed={p.copy}
          onClick={() => {
            click();
            p.showCopy();
          }}
        >
          <Captions />
          <span>{t.text}</span>
        </button>
      </div>
      <span className="relay-mark">
        <CassetteTape size={11} /> RLY • {HOSTS[dial.channel - 1]!.channel}<span>1–3 {exchangeCopy[lang].news} · {exchangeCopy[lang].tune}</span>
        <span>{exchangeCopy[lang].fold}</span>
      </span>
    </aside>
  );
}
