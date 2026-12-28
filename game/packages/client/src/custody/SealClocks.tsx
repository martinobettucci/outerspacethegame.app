/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.175 */
import { humanTime, wallDelay } from '../hooks/devClock';
import { pauseWords } from '../i18n/devClock';
/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { memo, useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import './sealClocks.css';

export type SealClockLang = 'fr' | 'en';
export type SealClockPhase = 'packing' | 'sealed' | 'released' | 'lost';

/** Packing follows the saved calendar. The account lock follows real UTC. */
export interface SealClocksProps {
  lang: SealClockLang;
  nowMs: number;
  startMs: number;
  endMs: number;
  /** End of the 60 real-day restriction, or null until the server sets it. */
  unlockMs: number | null;
  /** Requested game speed, from 1 to 100000. */
  scale: number;
  phase: SealClockPhase;
  /** Steps the main hands tick by tick and removes the thin hands. */
  reduced?: boolean;
}

export const SECOND_MS = 1_000;
export const MINUTE_MS = 60 * SECOND_MS;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const GAME_WAIT_MS = 48 * HOUR_MS;
export const ACCOUNT_LOCK_MS = 60 * DAY_MS;
export const MIN_SCALE = 1;
export const MAX_SCALE = 100_000;

/** Below this real duration per turn, a thin hand would only flicker. */
const MIN_FINE_TURN_REAL_MS = 30 * SECOND_MS;
const MAX_DATE_MS = 8.64e15;

/**
 * - running: time is left
 * - pending: this clock reads zero, the server has not confirmed
 * - done: the server phase confirms this period is over
 * - unset: the server has not supplied a date
 * - stopped: the seal is lost
 * - unknown: the inputs cannot be used
 */
export type DialStatus = 'running' | 'pending' | 'done' | 'unset' | 'stopped' | 'unknown';

export interface DialReading {
  status: DialStatus;
  elapsedMs: number | null;
  remainingMs: number | null;
}

export interface DialSpec {
  periodMs: number;
  tickMs: number;
  /** Duration of one turn of the thin hand, in the time of this dial. */
  fineTurnMs: number;
  majorEvery: number;
  numeralEvery: number;
}

export const GAME_DIAL: DialSpec = {
  periodMs: GAME_WAIT_MS,
  tickMs: HOUR_MS,
  fineTurnMs: HOUR_MS,
  majorEvery: 6,
  numeralEvery: 12,
};

export const ACCOUNT_DIAL: DialSpec = {
  periodMs: ACCOUNT_LOCK_MS,
  tickMs: DAY_MS,
  fineTurnMs: DAY_MS,
  majorEvery: 5,
  numeralEvery: 15,
};

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** Returns null outside the contract: a clamped scale would give a wrong estimate. */
export function validScale(scale: number): number | null {
  return Number.isFinite(scale) && scale >= MIN_SCALE && scale <= MAX_SCALE ? scale : null;
}

/** Game time left: the real difference multiplied by the scale. */
export function estimateGameRemainingMs(
  input: Pick<SealClocksProps, 'nowMs' | 'startMs' | 'endMs' | 'scale'>,
): number | null {
  const { nowMs, startMs, endMs } = input;
  const scale = validScale(input.scale);
  if (scale === null || ![nowMs, startMs, endMs].every(Number.isFinite) || endMs <= startMs) {
    return null;
  }
  // Rounding absorbs the float noise of end dates such as start + 48 h / 7.
  return Math.max(0, Math.round((endMs - Math.max(nowMs, startMs)) * scale));
}

/** Real time left on the account restriction. It takes no scale, on purpose. */
export function accountRemainingMs(nowMs: number, unlockMs: number | null): number | null {
  if (unlockMs === null || !Number.isFinite(unlockMs) || !Number.isFinite(nowMs)) return null;
  return Math.max(0, unlockMs - nowMs);
}

/**
 * Elapsed time is derived from what is left, not from the start date, so it
 * stays right when the server moves the end date after a change of scale.
 */
export function elapsedFromRemaining(remainingMs: number, periodMs: number): number {
  return Math.min(periodMs, Math.max(0, periodMs - remainingMs));
}

function toReading(status: DialStatus, remainingMs: number | null, periodMs: number): DialReading {
  return {
    status,
    elapsedMs: remainingMs === null ? null : elapsedFromRemaining(remainingMs, periodMs),
    remainingMs: status === 'done' ? 0 : remainingMs,
  };
}

export function readGameDial(
  input: Pick<SealClocksProps, 'nowMs' | 'startMs' | 'endMs' | 'scale' | 'phase'>,
): DialReading {
  if (input.phase === 'lost') return toReading('stopped', null, GAME_WAIT_MS);
  const remaining = estimateGameRemainingMs(input);
  if (input.phase === 'released') return toReading('done', remaining, GAME_WAIT_MS);
  if (remaining === null) return toReading('unknown', null, GAME_WAIT_MS);
  if (remaining > 0) return toReading('running', remaining, GAME_WAIT_MS);
  // While packing, zero is only a local estimate. Once sealed, the server moved on.
  return toReading(input.phase === 'packing' ? 'pending' : 'done', 0, GAME_WAIT_MS);
}

export function readAccountDial(
  input: Pick<SealClocksProps, 'nowMs' | 'unlockMs' | 'phase'>,
): DialReading {
  if (input.phase === 'lost') return toReading('stopped', null, ACCOUNT_LOCK_MS);
  const remaining = accountRemainingMs(input.nowMs, input.unlockMs);
  if (input.phase === 'released') return toReading('done', remaining, ACCOUNT_LOCK_MS);
  if (input.unlockMs === null) return toReading('unset', null, ACCOUNT_LOCK_MS);
  if (remaining === null) return toReading('unknown', null, ACCOUNT_LOCK_MS);
  return toReading(remaining > 0 ? 'running' : 'pending', remaining, ACCOUNT_LOCK_MS);
}

export interface HandPositions {
  /** Share of the period shown by the arc, from 0 to 1. */
  fraction: number;
  mainDeg: number;
  /** Null when the thin hand is not shown. */
  fineDeg: number | null;
}

/** `rate` is how fast this dial runs compared with real time. */
export function handPositions(
  elapsedMs: number,
  spec: DialSpec,
  rate: number,
  reduced: boolean,
): HandPositions {
  const shownMs = reduced ? Math.floor(elapsedMs / spec.tickMs) * spec.tickMs : elapsedMs;
  const fraction = Math.min(1, Math.max(0, shownMs / spec.periodMs));
  const fineVisible = !reduced && spec.fineTurnMs / rate >= MIN_FINE_TURN_REAL_MS;
  return {
    fraction,
    mainDeg: fraction * 360,
    fineDeg: fineVisible ? ((elapsedMs % spec.fineTurnMs) / spec.fineTurnMs) * 360 : null,
  };
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * Minutes are the smallest unit, or seconds under one hour. Round time left
 * "up" so that it reads zero only at zero, and elapsed time "down".
 */
export function formatDuration(
  ms: number,
  lang: SealClockLang,
  largest: 'hours' | 'days',
  rounding: 'up' | 'down',
): string {
  const value = Math.max(0, ms);
  const quantum = value < HOUR_MS ? SECOND_MS : MINUTE_MS;
  const steps = rounding === 'up' ? Math.ceil(value / quantum) : Math.floor(value / quantum);
  const rounded = steps * quantum;
  const minutes = Math.floor((rounded % HOUR_MS) / MINUTE_MS);
  if (rounded < HOUR_MS) {
    return `${minutes} min ${pad2(Math.floor((rounded % MINUTE_MS) / SECOND_MS))} s`;
  }
  const hours = Math.floor(rounded / HOUR_MS);
  if (largest === 'hours' || hours < 24) return `${hours} h ${pad2(minutes)} min`;
  const dayUnit = lang === 'fr' ? 'j' : 'd';
  return `${Math.floor(hours / 24)} ${dayUnit} ${pad2(hours % 24)} h ${pad2(minutes)} min`;
}

/** "2027-01-15 08:00", in UTC, or null when the date cannot be represented. */
export function formatUtcDate(ms: number | null): string | null {
  if (ms === null || !Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) return null;
  return new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
}

export type HeadlineKey =
  | 'packing'
  | 'packingPending'
  | 'sealed'
  | 'sealedUndated'
  | 'sealedPending'
  | 'released'
  | 'lost';

export function headlineKey(phase: SealClockPhase, game: DialStatus, account: DialStatus): HeadlineKey {
  if (phase === 'released' || phase === 'lost') return phase;
  if (phase === 'packing') return game === 'pending' ? 'packingPending' : 'packing';
  if (account === 'pending') return 'sealedPending';
  return account === 'running' ? 'sealed' : 'sealedUndated';
}

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

interface Copy {
  title: string;
  gameSubtitle: string;
  accountTitle: string;
  accountSubtitle: string;
  elapsed: string;
  elapsedEstimate: string;
  toRelease: string;
  toReleaseEstimate: string;
  realWait: string;
  unlockDate: string;
  gameTick: string;
  accountTick: string;
  gameFine: string;
  accountFine: string;
  noMint: string;
  missing: { stopped: string; unset: string; other: string };
  status: Record<DialStatus, string>;
  headline: Record<HeadlineKey, { title: string; detail: string }>;
}

const COPY: Record<SealClockLang, Copy> = {
  en: {
    title: 'Seal clocks',
    gameSubtitle: '48 game hours',
    accountTitle: 'Other recipients',
    accountSubtitle: '60 real days',
    elapsed: 'Elapsed',
    elapsedEstimate: 'Elapsed (est.)',
    toRelease: 'To transfer',
    toReleaseEstimate: 'To seal (est.)',
    realWait: 'Real wait',
    unlockDate: 'Unlocks (UTC)',
    gameTick: '1 tick = 1 game hour.',
    accountTick: '1 tick = 1 real day.',
    gameFine: 'Thin hand: 1 turn = 1 game hour.',
    accountFine: 'Thin hand: 1 turn = 1 real day.',
    noMint: 'No mint recorded.',
    missing: { stopped: 'Stopped', unset: 'Not set', other: 'Unknown' },
    status: {
      running: 'Running',
      pending: 'Awaiting server',
      done: 'Complete',
      unset: 'No date yet',
      stopped: 'Stopped',
      unknown: 'Unavailable',
    },
    headline: {
      packing: { title: 'Packing', detail: 'The 48 game-hour wait must run out first.' },
      packingPending: {
        title: 'Packing: awaiting server',
        detail: 'The wait has run out on this clock. The server has not confirmed the next step.',
      },
      sealed: {
        title: 'Sealed',
        detail: 'You can recover the item now. Another recipient must wait 60 real days.',
      },
      sealedUndated: {
        title: 'Sealed',
        detail: 'The server has not given a usable release date.',
      },
      sealedPending: {
        title: 'Transfer available',
        detail: 'You may also choose a visitor docked at this port.',
      },
      released: { title: 'Released', detail: 'The server has confirmed the release.' },
      lost: { title: 'Lost', detail: 'Both clocks are stopped.' },
    },
  },
  fr: {
    title: 'Horloges du sceau',
    gameSubtitle: '48 heures de jeu',
    accountTitle: 'Autre destinataire',
    accountSubtitle: '60 jours réels',
    elapsed: 'Écoulé',
    elapsedEstimate: 'Écoulé (est.)',
    toRelease: 'Avant transfert',
    toReleaseEstimate: 'Avant scellement (est.)',
    realWait: 'Attente réelle',
    unlockDate: 'Déblocage (UTC)',
    gameTick: '1 cran = 1 heure de jeu.',
    accountTick: '1 cran = 1 jour réel.',
    gameFine: 'Aiguille fine : 1 tour = 1 heure de jeu.',
    accountFine: 'Aiguille fine : 1 tour = 1 jour réel.',
    noMint: 'Aucune émission enregistrée.',
    missing: { stopped: 'Arrêté', unset: 'Non fixé', other: 'Inconnu' },
    status: {
      running: 'En marche',
      pending: 'Attente du serveur',
      done: 'Terminé',
      unset: 'Pas encore de date',
      stopped: 'Arrêté',
      unknown: 'Indisponible',
    },
    headline: {
      packing: {
        title: 'Emballage',
        detail: 'Les 48 heures de jeu doivent d’abord s’écouler.',
      },
      packingPending: {
        title: 'Emballage : attente du serveur',
        detail: 'Le délai est écoulé sur cette horloge. Le serveur n’a pas confirmé l’étape suivante.',
      },
      sealed: {
        title: 'Scellé',
        detail:
          'Vous pouvez reprendre le bien immédiatement. Le transfert à un tiers demande 60 jours réels.',
      },
      sealedUndated: {
        title: 'Scellé',
        detail: 'Le serveur n’a pas fourni de date de libération utilisable.',
      },
      sealedPending: {
        title: 'Transfert ouvert',
        detail: 'Vous pouvez aussi choisir un visiteur à quai.',
      },
      released: { title: 'Libéré', detail: 'Le serveur a confirmé la libération.' },
      lost: { title: 'Perdu', detail: 'Les deux horloges sont arrêtées.' },
    },
  },
};

const STATUS_GLYPH: Record<DialStatus, string> = {
  running: '»',
  pending: '…',
  done: '✓',
  unset: '○',
  stopped: '×',
  unknown: '?',
};

// ---------------------------------------------------------------------------
// Drawing. Every dial is centred on the SVG origin, so rotations need no pivot.
// ---------------------------------------------------------------------------

function buildGearPath(teeth: number, rootRadius: number, tipRadius: number): string {
  const step = (2 * Math.PI) / teeth;
  const corners: ReadonlyArray<readonly [number, number]> = [
    [0, rootRadius],
    [0.2, tipRadius],
    [0.5, tipRadius],
    [0.7, rootRadius],
  ];
  const points = Array.from({ length: teeth }, (_, tooth) =>
    corners.map(([offset, radius]) => {
      const angle = (tooth + offset) * step;
      return `${(radius * Math.cos(angle)).toFixed(2)} ${(radius * Math.sin(angle)).toFixed(2)}`;
    }),
  ).flat();
  return `M${points.join('L')}Z`;
}

const GEAR_PATH = buildGearPath(18, 17, 20.5);
const NUMERAL_RADIUS = 29;

const DialPlate = memo(function DialPlate({ spec }: { spec: DialSpec }): ReactElement {
  const count = spec.periodMs / spec.tickMs;
  const ticks = Array.from({ length: count }, (_, index) => index);
  return (
    <g>
      {ticks.map((index) => {
        const major = index % spec.majorEvery === 0;
        return (
          <line
            key={index}
            className={major ? 'seal-clock-tick seal-clock-tick-major' : 'seal-clock-tick'}
            y1={-46}
            y2={major ? -38 : -42}
            transform={`rotate(${(index * 360) / count})`}
          />
        );
      })}
      {ticks
        .filter((index) => index % spec.numeralEvery === 0)
        .map((index) => {
          const angle = (index / count) * 2 * Math.PI;
          return (
            <text
              key={index}
              className="seal-clock-numeral"
              x={(NUMERAL_RADIUS * Math.sin(angle)).toFixed(2)}
              y={(-NUMERAL_RADIUS * Math.cos(angle)).toFixed(2)}
              dy="0.35em"
              textAnchor="middle"
            >
              {index}
            </text>
          );
        })}
    </g>
  );
});

interface DialProps {
  idBase: string;
  spec: DialSpec;
  status: DialStatus;
  hands: HandPositions | null;
  reduced: boolean;
}

/** Decorative for assistive technology: the text beside it says the same. */
function Dial({ idBase, spec, status, hands, reduced }: DialProps): ReactElement {
  const metalId = `${idBase}-metal`;
  const enamelId = `${idBase}-enamel`;
  const gearDeg = hands === null || reduced ? 0 : -hands.mainDeg;
  return (
    <svg className="seal-clock-dial" viewBox="-60 -60 120 120" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={metalId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6d7a83" />
          <stop offset="0.45" stopColor="#2a3239" />
          <stop offset="1" stopColor="#4c5760" />
        </linearGradient>
        <radialGradient id={enamelId}>
          <stop offset="0" stopColor="#1c262d" />
          <stop offset="1" stopColor="#080c10" />
        </radialGradient>
      </defs>
      <circle r="59" fill={`url(#${metalId})`} />
      <circle r="54" fill={`url(#${enamelId})`} />
      <path className="seal-clock-gear" d={GEAR_PATH} transform={`rotate(${gearDeg.toFixed(3)})`} />
      <circle className="seal-clock-track" r="50" />
      {hands !== null && (
        <circle
          className="seal-clock-arc"
          r="50"
          pathLength={100}
          strokeDasharray={`${(hands.fraction * 100).toFixed(3)} 100`}
          transform="rotate(-90)"
        />
      )}
      <DialPlate spec={spec} />
      {hands !== null && hands.fineDeg !== null && (
        <line
          className="seal-clock-fine-hand"
          y1="10"
          y2="-44"
          transform={`rotate(${hands.fineDeg.toFixed(3)})`}
        />
      )}
      {hands !== null && (
        <g className="seal-clock-hand" transform={`rotate(${hands.mainDeg.toFixed(3)})`}>
          <line className="seal-clock-hand-glow" y1="6" y2="-39" />
          <path className="seal-clock-hand-body" d="M-2.4 7L-1.6 -30L0 -41L1.6 -30L2.4 7Z" />
        </g>
      )}
      <circle className="seal-clock-hub" r="4" />
      {status === 'stopped' && <path className="seal-clock-cross" d="M-18 -18L18 18M18 -18L-18 18" />}
    </svg>
  );
}

interface PanelProps {
  kind: 'game' | 'account';
  idBase: string;
  title: string;
  subtitle: string;
  spec: DialSpec;
  reading: DialReading;
  rate: number;
  reduced: boolean;
  statusLabel: string;
  tickLegend: string;
  fineLegend: string;
  rows: ReadonlyArray<{ label: string; value: ReactNode }>;
}

function ClockPanel(props: PanelProps): ReactElement {
  const { kind, idBase, spec, reading, reduced } = props;
  const headingId = `${idBase}-heading`;
  const hands =
    reading.elapsedMs === null ? null : handPositions(reading.elapsedMs, spec, props.rate, reduced);
  return (
    <div className={`seal-clock-panel seal-clock-panel-${kind}`} role="group" aria-labelledby={headingId}>
      <Dial idBase={idBase} spec={spec} status={reading.status} hands={hands} reduced={reduced} />
      <div className="seal-clock-readout">
        <h4 className="seal-clock-panel-title" id={headingId}>
          {props.title} <span className="seal-clock-subtitle">{props.subtitle}</span>
        </h4>
        <p className="seal-clock-status">
          <span className="seal-clock-glyph" aria-hidden="true">
            {STATUS_GLYPH[reading.status]}
          </span>
          {props.statusLabel}
        </p>
        <dl className="seal-clock-rows">
          {props.rows.map((row) => (
            <div className="seal-clock-row" key={row.label}>
              <dt className="seal-clock-label">{row.label}</dt>
              <dd className="seal-clock-value">{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className="seal-clock-legend">
          {props.tickLegend}
          {hands !== null && hands.fineDeg !== null && (
            <span className="seal-clock-fine-legend"> {props.fineLegend}</span>
          )}
        </p>
      </div>
    </div>
  );
}

export function SealClocks({
  lang,
  nowMs,
  startMs,
  endMs,
  unlockMs,
  scale,
  phase,
  reduced = false,
}: SealClocksProps): ReactElement {
  // React ids contain colons, which are awkward inside url(#...) references.
  const idBase = `seal-clock-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const copy = COPY[lang];
  const game = readGameDial({ nowMs, startMs, endMs, scale, phase });
  const account = readAccountDial({ nowMs: humanTime(nowMs), unlockMs, phase });
  const headline = copy.headline[headlineKey(phase, game.status, account.status)];
  const usableScale = validScale(scale);

  const missing = (status: DialStatus): string =>
    status === 'stopped' || status === 'unset' ? copy.missing[status] : copy.missing.other;
  const duration = (
    ms: number | null,
    status: DialStatus,
    largest: 'hours' | 'days',
    rounding: 'up' | 'down',
  ): string => (ms === null ? missing(status) : formatDuration(ms, lang, largest, rounding));

  const realWaitMs =
    game.remainingMs === null ? null : game.remainingMs === 0 ? 0 : wallDelay(Math.max(0, endMs - nowMs));
  const unlockDate = phase === 'lost' ? null : formatUtcDate(unlockMs);
  const titleId = `${idBase}-title`;

  return (
    <section className="seal-clock-root" lang={lang} aria-labelledby={titleId}>
      <header className="seal-clock-header">
        <h3 className="seal-clock-title" id={titleId}>
          {copy.title}
        </h3>
      </header>

      {/* Only this text is live: announcing the countdowns would be noise. */}
      <p className={`seal-clock-state seal-clock-state-${phase}`} role="status">
        <strong className="seal-clock-state-title">{headline.title}</strong>{' '}
        <span>
          {headline.detail}
          {phase === 'packing' && unlockMs === null && ` ${copy.noMint}`}
        </span>
      </p>

      <div className="seal-clock-panels">
        <ClockPanel
          kind="game"
          idBase={`${idBase}-game`}
          title="U.T."
          subtitle={copy.gameSubtitle}
          spec={GAME_DIAL}
          reading={game}
          rate={usableScale ?? 1}
          reduced={reduced}
          statusLabel={copy.status[game.status]}
          tickLegend={copy.gameTick}
          fineLegend={copy.gameFine}
          rows={[
            {
              label: copy.elapsedEstimate,
              value: duration(game.elapsedMs, game.status, 'hours', 'down'),
            },
            {
              label: copy.toReleaseEstimate,
              value: duration(game.remainingMs, game.status, 'hours', 'up'),
            },
            { label: copy.realWait, value: realWaitMs == null && game.remainingMs != null
              ? pauseWords[lang] : duration(realWaitMs, game.status, 'days', 'up') },
          ]}
        />
        <ClockPanel
          kind="account"
          idBase={`${idBase}-account`}
          title={copy.accountTitle}
          subtitle={copy.accountSubtitle}
          spec={ACCOUNT_DIAL}
          reading={account}
          rate={1}
          reduced={reduced}
          statusLabel={copy.status[account.status]}
          tickLegend={copy.accountTick}
          fineLegend={copy.accountFine}
          rows={[
            {
              label: copy.elapsed,
              value: duration(account.elapsedMs, account.status, 'days', 'down'),
            },
            {
              label: copy.toRelease,
              value: duration(account.remainingMs, account.status, 'days', 'up'),
            },
            {
              label: copy.unlockDate,
              value:
                unlockDate === null ? (
                  missing(account.status)
                ) : (
                  <time dateTime={`${unlockDate.replace(' ', 'T')}Z`}>{unlockDate}</time>
                ),
            },
          ]}
        />
      </div>
    </section>
  );
}
