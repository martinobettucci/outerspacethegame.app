/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { wallDelay } from '../hooks/devClock';
import { pauseWords } from '../i18n/devClock';
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import type { ReactElement } from 'react';
import './surfaceWatch.css';

export type SurfaceWatchLang = 'en' | 'fr';
export type SurfaceWatchMode = 'packing' | 'sealed';

export interface SurfaceWatchProps {
  lang: SurfaceWatchLang;
  /** State confirmed by the server. The countdown never changes it locally. */
  mode: SurfaceWatchMode;
  sealedAtMs?: number | null;
  /** Deadline, in UTC epoch milliseconds. */
  dueMs: number;
  /** Current time supplied by the host, in UTC epoch milliseconds. */
  nowMs: number;
  world: string;
  /** Opens the deed. The host also owns the R key binding. */
  open: () => void;
}

/**
 * What can honestly be displayed. `confirming` and `overdue` mean the deadline
 * has passed locally while the server has not yet reported the outcome.
 */
type Phase = 'packing' | 'confirming' | 'sealed' | 'overdue';
type Unit = 'd' | 'h' | 'm' | 's';

interface Reading {
  readonly unit: Unit;
  readonly value: number;
}

interface Dial {
  readonly unit: Unit;
  readonly text: string;
}

interface PhaseCopy {
  readonly certainty: string;
  readonly timer: string;
}

interface Copy {
  readonly group: string;
  readonly colon: string;
  readonly unnamed: string;
  readonly unknown: string;
  readonly inspect: string;
  readonly inspectDeed: string;
  readonly dayMark: string;
  readonly units: Readonly<Record<Unit, readonly [one: string, many: string]>>;
  readonly stage: Readonly<Record<SurfaceWatchMode, string>>;
  readonly notice: Readonly<Record<SurfaceWatchMode, string>>;
  readonly phase: Readonly<Record<Phase, PhaseCopy>>;
}

const COPY: Readonly<Record<SurfaceWatchLang, Copy>> = {
  en: {
    group: 'Deed watch',
    colon: ': ',
    unnamed: 'Unnamed world',
    unknown: 'Deadline unknown',
    inspect: 'Inspect',
    inspectDeed: 'Inspect deed',
    dayMark: 'd',
    units: {
      d: ['day', 'days'],
      h: ['hour', 'hours'],
      m: ['minute', 'minutes'],
      s: ['second', 'seconds'],
    },
    stage: { packing: 'Packing', sealed: 'Sealed' },
    notice: {
      packing: 'Consumption stays normal. A real hit interrupts packing.',
      sealed: 'No production. No growth. Attacks remain possible.',
    },
    phase: {
      packing: { certainty: 'Pending', timer: 'Seal expected in' },
      confirming: { certainty: 'Awaiting confirmation', timer: 'Packing time elapsed' },
      sealed: { certainty: 'Confirmed', timer: 'Deadline in' },
      overdue: { certainty: 'Deadline to be confirmed', timer: 'Deadline reached' },
    },
  },
  fr: {
    group: 'Suivi du titre',
    colon: '\u00a0: ',
    unnamed: 'Monde sans nom',
    unknown: 'Échéance inconnue',
    inspect: 'Inspecter',
    inspectDeed: 'Inspecter le titre',
    dayMark: 'j',
    units: {
      d: ['jour', 'jours'],
      h: ['heure', 'heures'],
      m: ['minute', 'minutes'],
      s: ['seconde', 'secondes'],
    },
    stage: { packing: 'Mise sous scellé', sealed: 'Sous scellé' },
    notice: {
      packing: 'Consommation normale. Un impact réel interrompt l’opération.',
      sealed: 'Aucune production. Aucune croissance. Attaques toujours possibles.',
    },
    phase: {
      packing: { certainty: 'En attente', timer: 'Scellé prévu dans' },
      confirming: { certainty: 'Confirmation attendue', timer: 'Délai de préparation écoulé' },
      sealed: { certainty: 'Confirmé', timer: 'Échéance dans' },
      overdue: { certainty: 'Échéance à confirmer', timer: 'Échéance atteinte' },
    },
  },
};

const MINUTE_S = 60;
const HOUR_S = 3_600;
const DAY_S = 86_400;
const DAY_MIN = 1_440;

const BLANK_DIALS: readonly Dial[] = [
  { unit: 'h', text: '--' },
  { unit: 'm', text: '--' },
  { unit: 's', text: '--' },
];

/** Whole seconds left, rounded up and never negative; null if unusable. */
function remainingSeconds(dueMs: number, nowMs: number): number | null {
  const delta = dueMs - nowMs;
  return Number.isFinite(delta) ? Math.max(0, Math.ceil(delta / 1_000)) : null;
}

function phaseOf(mode: SurfaceWatchMode, seconds: number | null): Phase {
  if (seconds !== 0) return mode;
  return mode === 'packing' ? 'confirming' : 'overdue';
}

/**
 * Below one day: hours, minutes, seconds. From one day up: days, hours and
 * minutes, rounded up again so that the face never understates the wait.
 */
function readingsOf(seconds: number): readonly Reading[] {
  if (seconds >= DAY_S) {
    const minutes = Math.ceil(seconds / MINUTE_S);
    return [
      { unit: 'd', value: Math.floor(minutes / DAY_MIN) },
      { unit: 'h', value: Math.floor((minutes % DAY_MIN) / 60) },
      { unit: 'm', value: minutes % 60 },
    ];
  }
  return [
    { unit: 'h', value: Math.floor(seconds / HOUR_S) },
    { unit: 'm', value: Math.floor((seconds % HOUR_S) / MINUTE_S) },
    { unit: 's', value: seconds % MINUTE_S },
  ];
}

function dialOf({ unit, value }: Reading): Dial {
  return { unit, text: unit === 'd' ? String(value) : String(value).padStart(2, '0') };
}

function spokenDuration(readings: readonly Reading[], copy: Copy): string {
  return readings
    .filter(({ value }) => value > 0)
    .map(({ unit, value }) => {
      const [one, many] = copy.units[unit];
      return `${value} ${value === 1 ? one : many}`;
    })
    .join(' ');
}

function FlipDeck({ dials, dayMark }: { dials: readonly Dial[]; dayMark: string }): ReactElement {
  return (
    <span className="world-hold-indicator__deck" aria-hidden="true">
      {dials.map(({ unit, text }, dialIndex) => {
        const mark = unit === 'd' ? dayMark : dialIndex < dials.length - 1 ? ':' : '';
        return (
          <span
            key={unit}
            className={
              unit === 's'
                ? 'world-hold-indicator__dial world-hold-indicator__dial--still'
                : 'world-hold-indicator__dial'
            }
          >
            {Array.from(text, (digit, index) => (
              <span key={text.length - index} className="world-hold-indicator__cell">
                {/* Keyed by digit: only a flap whose digit changed is remounted. */}
                <span key={digit} className="world-hold-indicator__glyph">
                  {digit}
                </span>
              </span>
            ))}
            {mark !== '' && <span className="world-hold-indicator__mark">{mark}</span>}
          </span>
        );
      })}
    </span>
  );
}

export function SurfaceWatch({
  lang,
  mode,
  sealedAtMs,
  dueMs,
  nowMs,
  world,
  open,
}: SurfaceWatchProps): ReactElement {
  const copy = COPY[lang];
  const name = world.trim() || copy.unnamed;
  const held = mode === 'sealed' && sealedAtMs != null;
  const seconds = held
    ? Math.max(0, Math.floor((nowMs - sealedAtMs) / 1000))
    : remainingSeconds(wallDelay(dueMs - nowMs) ?? NaN, 0);
  const phase = held ? 'sealed' : phaseOf(mode, seconds);
  const { certainty, timer } = copy.phase[phase];

  const readings = seconds === null ? [] : readingsOf(seconds);
  const dials = seconds === null ? BLANK_DIALS : readings.map(dialOf);
  const timerLabel = held
    ? lang === 'fr'
      ? 'Veille depuis'
      : 'Time on hold'
    : seconds === null
      ? wallDelay(dueMs - nowMs) === null ? pauseWords[lang] : copy.unknown
      : timer;
  const timerText = seconds ? `${timerLabel} ${spokenDuration(readings, copy)}` : timerLabel;

  return (
    <div
      className="world-hold-indicator"
      role="group"
      aria-label={`${copy.group}${copy.colon}${name}`}
      lang={lang}
      data-mode={mode}
      data-phase={phase}
    >
      <div className="world-hold-indicator__line">
        <span className="world-hold-indicator__lamp" aria-hidden="true" />
        <span className="world-hold-indicator__world" dir="auto" title={name}>
          {name}
        </span>
        <div className="world-hold-indicator__timer" role="timer" aria-live="off">
          <span className="world-hold-indicator__sr">{timerText}</span>
          <span className="world-hold-indicator__caption" aria-hidden="true">
            {timerLabel}
          </span>
          <FlipDeck dials={dials} dayMark={copy.dayMark} />
        </div>
      </div>

      <div className="world-hold-indicator__line">
        {/*
          The live region contains no time, so ticks never mutate it. The key
          replaces it when the world or language changes, which is not a status
          change, instead of editing the text of an existing region.
        */}
        <p
          key={`${lang}:${name}`}
          className="world-hold-indicator__status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="world-hold-indicator__sr">{`${name}${copy.colon}`}</span>
          <strong className="world-hold-indicator__stage">{copy.stage[mode]}</strong>{' '}
          <span className="world-hold-indicator__certainty">{certainty}</span>{' '}
          <span className="world-hold-indicator__notice">{copy.notice[mode]}</span>
        </p>
        <button
          type="button"
          className="world-hold-indicator__open"
          aria-label={copy.inspectDeed}
          aria-keyshortcuts="R"
          onClick={() => open()}
        >
          <svg
            className="world-hold-indicator__icon"
            viewBox="0 0 12 12"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M2.5 1.5h7v9h-7zM4.5 4h3M4.5 6h3" />
            <circle cx="7.5" cy="8.5" r="0.75" />
          </svg>
          <span className="world-hold-indicator__open-label">{copy.inspect}</span>
          <kbd className="world-hold-indicator__key" aria-hidden="true">
            R
          </kbd>
        </button>
      </div>
    </div>
  );
}
