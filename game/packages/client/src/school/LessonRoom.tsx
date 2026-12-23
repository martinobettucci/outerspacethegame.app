/** @spec docs/BACKLOG.md#O1-30 | docs/FIRST_HOUR.md §1–2 | docs/GAME_BOOK.md §0/4/19 | docs/DESIGN_GUIDE.md §17/19 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/MANUAL_PLAN.md §10.8 | docs/DAT.md §14.12 */
import { useEffect, useRef } from 'react';
import { sound } from '../audio/effects';
import { displayInstrument } from '../scenes/three/panelHardware.ts';
import { disposeTree } from '../scenes/three/atelier.ts';
import {
  chapters,
  describeHub,
  explain,
  type Chapter,
  type LessonAction,
  type Watch,
} from './firstWatch.ts';
import type { JournalPreferences } from './watchJournal.ts';
import type { WatchState } from './shipLog.ts';
import { TrainingReceiver } from './TrainingReceiver.tsx';
import { lessonDial } from './lessonDial.ts';
import { briefing } from './briefing.ts';
import { homeFilm } from './homeFilm.ts';
import { farmFilm } from './farmFilm.ts';

type Props = {
  watch: Watch;
  state: WatchState;
  preferences: JournalPreferences;
  localOnly: boolean;
  update: (next: Partial<JournalPreferences>) => void;
  onClose: () => void;
  onAction: (destination: LessonAction) => void;
};

function filmLoop(draw: (time: number, still: boolean) => void, period: number) {
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  let last = -Infinity,
    frame = 0,
    start = performance.now();
  function screen(now: number) {
    if (now - last >= period || quiet.matches) {
      draw((now - start) / 1000, quiet.matches);
      last = now;
    }
    if (!quiet.matches) frame = requestAnimationFrame(screen);
  }
  function resume() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    start = performance.now();
    last = -Infinity;
    screen(start);
  }
  resume();
  document.addEventListener('visibilitychange', resume);
  quiet.addEventListener('change', resume);
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', resume);
    quiet.removeEventListener('change', resume);
  };
}

function Film({ chapter }: { chapter: Chapter }) {
  const film = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = film.current;
    const brush = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !brush) return;
    return filmLoop((seconds, still) => {
      const progress = still ? 1 : Math.min(1, ((seconds % 9.4) + 0.55) / 7.6);
      if (chapter === 'home') homeFilm(brush, canvas.width, canvas.height, progress, seconds, still);
      else if (chapter === 'farm') farmFilm(brush, canvas.width, canvas.height, progress, seconds, still);
      else briefing(brush, canvas.width, canvas.height, chapter, progress, seconds, still);
    }, 1000 / 24);
  }, [chapter]);
  return (
    <canvas
      aria-hidden="true"
      ref={film}
      width={560}
      height={254}
      style={{ width: '100%', height: '100%' }}
    />
  );
}

function Knob({
  position,
  mask,
  label,
  channel,
  change,
}: {
  position: number;
  mask: number;
  label: string;
  channel: string;
  change: (n: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef({ position, mask });
  const refresh = useRef<(() => void) | null>(null);
  useEffect(() => {
    const view = canvas.current;
    if (!view) return;
    const model = lessonDial(186);
    const renderer = displayInstrument(view);
    let at = target.current.position;
    const draw = (t: number, still: boolean) => {
      const { mask, position } = target.current;
      at = still || Math.abs(at - position) < 0.015 ? position : at + 0.58 * (position - at);
      model.tick(t, at, mask, still);
      view.hidden = !renderer.draw(model.root);
    };
    refresh.current = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) draw(0, true);
    };
    const stop = filmLoop(draw, 1000 / 15);
    return () => {
      stop();
      refresh.current = null;
      renderer.unmount();
      disposeTree(model.root);
    };
  }, []);
  useEffect(() => {
    target.current = { position, mask };
    refresh.current?.();
  }, [position, mask]);
  return (
    <label className="flight-tuner">
      <i aria-hidden="true">{position + 1}</i>
      <canvas aria-hidden="true" ref={canvas} />
      <input
        type="range"
        min={0}
        max={chapters.length - 1}
        step={1}
        value={position}
        aria-label={label}
        aria-valuetext={channel}
        onChange={(event) => change(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

export default function LessonRoom({
  watch,
  state,
  preferences,
  localOnly,
  update,
  onClose,
  onAction,
}: Props) {
  const { locale, chapter } = preferences;
  const { facts } = state;
  const fr = locale === 'fr';
  const hub = describeHub(watch, facts, locale);
  const lesson = explain(watch, facts, chapter, locale);
  const mask = chapters.reduce((bits, c, i) => bits + (watch.completed.includes(c) ? 1 << i : 0), 0);
  const index = chapters.indexOf(chapter);
  const progress = String(index + 1).padStart(2, '0');
  const replay = watch.completed.includes(chapter);
  const mode = replay ? (fr ? 'Relecture' : 'Replay') : fr ? 'Cours' : 'Lesson';
  function select(id: string) {
    const value = chapters.find((c) => c === id);
    if (value && value !== chapter) {
      sound('latch');
      update({ chapter: value, replay: watch.completed.includes(value) });
    }
  }
  const station = state.visited;
  const homeChapter = ['scope', 'farm', 'mine'].includes(chapter);
  let body = lesson.body,
    action = lesson.actionLabel;
  if (!station && homeChapter) {
    body = fr
      ? 'Revenez à la surface pour relever l’état de cette installation.'
      : 'Return to the surface to check this installation on your home world.';
  }
  if (chapter === 'probe') {
    if (state.survey && facts.probe !== 'surveyed') {
      body = fr
        ? 'Une sonde survole un monde. Ouvrez sa fiche sur la carte et lisez le relevé détaillé.'
        : 'A probe is on station. Select the world on the chart and read its detailed survey.';
    } else if (facts.probe === 'absent' && state.pad) {
      body = fr
        ? 'Le pas de tir est prêt. Sur la carte, sélectionnez votre planète et ouvrez la section des sondes. Choisissez Build probe.'
        : 'Your pad is online. On the chart, select your planet, find the probe rack and choose Build probe.';
      action = fr ? 'Ouvrir la carte' : 'Open orbital chart';
    }
  }
  if (chapter === 'crew' && replay)
    body = fr
      ? 'Le sommet de la courbe indique le meilleur rendement. Ajouter du personnel au-delà du sommet réduit la production.'
      : 'The peak marks the most productive shift. Assigning more hands beyond that point reduces output.';
  return (
    <TrainingReceiver
      locale={locale}
      steps={hub.entries.map(({ chapter, title, status }) => ({
        id: chapter,
        label: title,
        done: status === 'complete',
      }))}
      initialSide={preferences.side}
      onSide={(side) => update({ side })}
      onLanguage={() => update({ locale: fr ? 'en' : 'fr' })}
      active={chapter}
      title={lesson.title}
      body={body}
      status={localOnly ? (fr ? 'Mémoire volatile' : 'Session only') : mode + ' · ' + progress}
      action={
        state.order === 'placement'
          ? fr
            ? 'Reprendre le placement'
            : 'Resume placement'
          : state.order === 'course'
            ? fr
              ? 'Reprendre le ciblage'
              : 'Resume targeting'
            : action
      }
      onAction={() => onAction(lesson.action)}
      figure={<Film chapter={chapter} />}
      dial={
        <Knob
          position={index}
          mask={mask}
          label={fr ? 'Sélecteur de cours' : 'Lesson tuner'}
          channel={lesson.title}
          change={(i) => select(chapters[i]!)}
        />
      }
      onSelect={select}
      onClose={onClose}
    />
  );
}
