/** @spec docs/BACKLOG.md#O1-129 | docs/DAT.md §14.241 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.245 | docs/MANUAL_PLAN.md §10.219 */
import { Captions, Play, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useAudio } from '../audio/useAudio';
import { filmLabels } from '../i18n/filmLabels';
import type { Language } from '../i18n/terms';
import { directSignal } from '../scenes/three/pictureSignal';
import { cueAt, type FilmId, type Sheet } from './films';

interface Props {
  id: FilmId;
  sheet: Sheet;
  lang: Language;
  title: string;
  wait?: boolean;
  opener?: HTMLButtonElement;
  awaken?: () => void;
  close: () => void;
}

export function FilmPlayer({ id, sheet, lang, title, wait, opener, awaken, close }: Props) {
  const words = filmLabels[lang];
  const { manager, snapshot: { prefs } } = useAudio();
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const help = useId();
  const [phase, setPhase] = useState<'playing' | 'paused' | 'failed' | 'title'>(wait ? 'paused' : 'playing');
  const [direct] = useState(directSignal);
  const [caption, setCaption] = useState('');
  const [subtitles, setSubtitles] = useState(true);
  const [quiet, setQuiet] = useState(false);
  const [hidden, setHidden] = useState(false);
  const timer = useRef<number>();
  const attempt = useRef(0);
  const unavailable = prefs.muted || prefs.master === 0;
  const playing = phase === 'playing';
  const watching = playing || phase === 'paused';

  function reveal() {
    window.clearTimeout(timer.current);
    setHidden(false);
    timer.current = window.setTimeout(() => setHidden(true), 2800);
  }

  useLayoutEffect(() => {
    const layer = dialog.current!;
    layer.showModal();
    return () => {
      window.clearTimeout(timer.current);
      layer.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>('.ls-rail-button, .ls-auth-field input')?.focus({ preventScroll: true });
    };
  }, [opener]);

  useLayoutEffect(() => {
    const layer = dialog.current!;
    if (!playing || !layer.contains(document.activeElement) || document.activeElement === layer)
      layer.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    reveal();
  }, [phase]);

  useLayoutEffect(() => {
    const element = video.current;
    if (!element) return;
    const restore = manager.filmSound(element);
    return () => {
      ++attempt.current;
      element.pause();
      restore();
    };
  }, [manager, watching]);

  function start() {
    const element = video.current!;
    const request = ++attempt.current;
    setPhase('playing');
    void element.play().catch(error => {
      if (request !== attempt.current) return;
      setPhase(error?.name === 'NotSupportedError' || element.error ? 'failed' : 'paused');
    });
  }

  useEffect(() => {
    // The development mount may be torn down before this turn ends.
    let live = true;
    if (!wait) queueMicrotask(() => { if (live) start(); });
    return () => { live = false; };
  }, [wait]);

  function toggle() {
    if (!watching) return;
    if (!playing) return start();
    ++attempt.current;
    video.current?.pause();
    setPhase('paused');
  }

  function key(event: KeyboardEvent<HTMLDialogElement>) {
    event.stopPropagation();
    reveal();
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === ' ' && watching) {
      event.preventDefault();
      if (!event.repeat) toggle();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const keys = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
      const current = keys.findIndex(button => button === document.activeElement);
      keys[(current + (event.shiftKey ? -1 : 1) + keys.length) % keys.length]?.focus();
    }
  }

  return createPortal(
    <dialog ref={dialog} lang={lang} className="film-screen" aria-modal="true" aria-label={title}
      aria-describedby={watching ? help : undefined} onKeyDown={key}
      onCancel={event => { event.preventDefault(); close(); }}
      onPointerMove={reveal} onPointerDown={event => {
        reveal();
        // A tap on the picture must not send the next Space to the page.
        if (event.target instanceof Element && !event.target.closest('button')) event.preventDefault();
      }}>
      {watching && <>
        <span className="film-help" id={help}>{words.controls}</span>
        <div className="film-picture" data-tube={!direct}>
          <video ref={video} playsInline preload="none" disablePictureInPicture
            poster={`/film/${id}.webp`} src={`/film/${id}-${lang}.mp4`}
            muted={quiet || unavailable} aria-label={title}
            onTimeUpdate={event => setCaption(cueAt(sheet, event.currentTarget.currentTime, lang))}
            onPause={event => { if (event.currentTarget.paused && !event.currentTarget.ended) setPhase('paused'); }}
            onError={() => setPhase('failed')}
            onEnded={() => awaken ? setPhase('title') : close()} />
        </div>
        {subtitles && <div className="film-caption" aria-live="polite" aria-atomic="true">{caption}</div>}
        {!playing && <button className="film-key film-play" onClick={start}>
          <Play size={32} aria-hidden />{words.play}
        </button>}
      </>}
      {phase === 'failed' && <p role="alert">{words.failed}</p>}
      {phase === 'title' ? <div className="film-title">
        <h2>{words.title}</h2>
        <button className="film-key" onClick={() => { close(); awaken?.(); }}>
          <Play size={20} aria-hidden />{words.awaken}
        </button>
      </div> : <div className="film-keys" data-hidden={playing && hidden}>
        {watching && <>
          <button className="film-key" aria-label={words.subtitles} title={words.subtitles}
            aria-pressed={subtitles} onClick={() => setSubtitles(on => !on)}>
            <Captions aria-hidden />
          </button>
          <button className="film-key" aria-label={words.sound} title={words.sound}
            aria-pressed={!quiet && !unavailable} disabled={unavailable} onClick={() => setQuiet(on => !on)}>
            {quiet || unavailable ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          </button>
        </>}
        <button className="film-key" onClick={close}><SkipForward size={18} aria-hidden />{words.skip}</button>
      </div>}
    </dialog>, document.body,
  );
}
