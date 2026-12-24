/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { useId } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';

export type SeriesLang = 'fr' | 'en';

export interface SeriesSwitchProps {
  lang: SeriesLang;
  /** Durations on offer, in game days. Spot (0) is implicit and always comes first. */
  days: readonly number[];
  /** Selected duration, in game days; 0 is the current shipment. */
  value: number;
  onChange: (days: number) => void;
  /** Settlement instant of the *selected* duration (ISO 8601, UTC), or null while no order has fixed it. */
  maturityAt: string | null;
  /** Current wall clock, ideally aligned on the server, in epoch milliseconds. */
  nowMs: number;
  /** Locks the bank while keeping keyboard focus where it is. */
  busy?: boolean;
}

export type SeriesStatus =
  /** Current shipment: no maturity applies, whatever `maturityAt` says. */
  | { readonly kind: 'spot' }
  /** The selected duration is not among those on offer. */
  | { readonly kind: 'unlisted' }
  /** No resting order yet, so no settlement date. */
  | { readonly kind: 'unfixed' }
  /** `maturityAt` was supplied but is not a valid UTC instant. */
  | { readonly kind: 'invalid-date' }
  /** The maturity is known but the wall clock cannot be compared with it. */
  | { readonly kind: 'invalid-clock'; readonly maturityMs: number }
  | { readonly kind: 'open'; readonly maturityMs: number }
  /** Maturity reached; only the server may settle the series. */
  | { readonly kind: 'pending'; readonly maturityMs: number };

export interface SeriesKeyPress {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  readonly metaKey: boolean;
}

export type SeriesKeyIntent =
  /** Leave the key to the browser (native radio arrows, Space, Tab, shortcuts). */
  | { readonly kind: 'native' }
  /** Swallow the key: the bank is locked. */
  | { readonly kind: 'block' }
  | { readonly kind: 'select'; readonly index: number; readonly days: number };

const SPOT = 0;
const MAX_EPOCH_MS = 8.64e15;
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|\+00:00)$/;
const RADIO_KEYS: ReadonlySet<string> = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  ' ',
]);

const isDuration = (days: number): boolean => Number.isSafeInteger(days) && days > 0;

/** Spot followed by the valid durations, ascending and without duplicates. Never mutates its input. */
export function seriesOptions(days: readonly number[]): readonly number[] {
  const durations = [...new Set(days.filter(isDuration))].sort((a, b) => a - b);
  return [SPOT, ...durations];
}

/**
 * Strict UTC parser. Strings without a UTC designator are refused, because
 * `Date.parse` would read them in the time zone of the machine; impossible
 * dates such as 30 February are refused instead of rolling over.
 */
export function parseUtcInstant(text: string): number | null {
  if (!UTC_INSTANT.test(text)) return null;
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) return null;
  const minutePrecision = 'YYYY-MM-DDTHH:MM'.length;
  const roundTrip = new Date(ms).toISOString().slice(0, minutePrecision);
  return roundTrip === text.slice(0, minutePrecision) ? ms : null;
}

/** Locale-independent, so that server and browser always render the same text. */
export function formatUtcInstant(ms: number): string {
  return new Date(ms).toISOString().replace('T', ' ').replace('.000Z', 'Z').replace('Z', ' UTC');
}

/** An unsynchronised clock usually shows up as NaN, or as the epoch itself. */
const isUsableClock = (nowMs: number): boolean => nowMs > 0 && nowMs <= MAX_EPOCH_MS;

export function seriesStatus(
  options: readonly number[],
  value: number,
  maturityAt: string | null,
  nowMs: number,
): SeriesStatus {
  if (value === SPOT) return { kind: 'spot' };
  if (!options.includes(value)) return { kind: 'unlisted' };
  if (maturityAt === null) return { kind: 'unfixed' };

  const maturityMs = parseUtcInstant(maturityAt);
  if (maturityMs === null) return { kind: 'invalid-date' };
  if (!isUsableClock(nowMs)) return { kind: 'invalid-clock', maturityMs };
  return { kind: nowMs < maturityMs ? 'open' : 'pending', maturityMs };
}

/** Browsers already move between radios with the arrows; only Home and End are missing. */
export function seriesKeyIntent(
  press: SeriesKeyPress,
  options: readonly number[],
  busy: boolean,
): SeriesKeyIntent {
  if (press.ctrlKey || press.altKey || press.metaKey) return { kind: 'native' };
  if (!RADIO_KEYS.has(press.key)) return { kind: 'native' };
  if (busy) return { kind: 'block' };
  if (press.key !== 'Home' && press.key !== 'End') return { kind: 'native' };

  const index = press.key === 'Home' ? 0 : options.length - 1;
  const days = options[index];
  return days === undefined ? { kind: 'native' } : { kind: 'select', index, days };
}

interface SeriesCopy {
  readonly title: string;
  readonly hold: string;
  readonly maturity: string;
  readonly spotKey: string;
  readonly spotHint: string;
  readonly dayKey: (days: number) => string;
  readonly dayHint: (days: number) => string;
  readonly dayCount: (days: number) => string;
  readonly status: Readonly<
    Record<SeriesStatus['kind'], { readonly title: string; readonly detail: string }>
  >;
}

const frenchDays = (days: number): string => `${days} ${days === 1 ? 'jour' : 'jours'} de jeu`;
const englishDays = (days: number): string => `${days} game ${days === 1 ? 'day' : 'days'}`;

const COPY: Readonly<Record<SeriesLang, SeriesCopy>> = {
  fr: {
    title: 'Livraison à terme',
    hold: 'Patientez',
    maturity: 'Échéance',
    spotKey: 'Comptant',
    spotHint: ', cargaison courante',
    dayKey: (days) => `J+${days}`,
    dayHint: (days) => `, échange dans ${frenchDays(days)}`,
    dayCount: frenchDays,
    status: {
      spot: { title: 'Cargaison courante', detail: 'Échange au comptant, sans échéance.' },
      unlisted: { title: 'Durée non proposée', detail: 'Choisissez une touche du clavier de bord.' },
      unfixed: {
        title: 'Date non fixée',
        detail: 'Le premier ordre posé fixera la date de toutes les paires de ce monde.',
      },
      'invalid-date': {
        title: 'Échéance illisible',
        detail: 'La date reçue n’est pas un instant UTC valide.',
      },
      'invalid-clock': {
        title: 'Horloge invalide',
        detail: 'Impossible de savoir si la série est encore ouverte.',
      },
      open: { title: 'Série ouverte', detail: 'Date commune à toutes les paires de ce monde.' },
      pending: {
        title: 'Échéance atteinte',
        detail: 'En attente du règlement par le serveur.',
      },
    },
  },
  en: {
    title: 'Forward delivery',
    hold: 'Stand by',
    maturity: 'Maturity',
    spotKey: 'Spot',
    spotHint: ', current shipment',
    dayKey: (days) => `D+${days}`,
    dayHint: (days) => `, exchange in ${englishDays(days)}`,
    dayCount: englishDays,
    status: {
      spot: { title: 'Current shipment', detail: 'Spot exchange, no maturity.' },
      unlisted: { title: 'Duration not offered', detail: 'Pick a key on the bank.' },
      unfixed: {
        title: 'Date not fixed',
        detail: 'The first resting order will set the date for every pair on this world.',
      },
      'invalid-date': {
        title: 'Unreadable maturity',
        detail: 'The date received is not a valid UTC instant.',
      },
      'invalid-clock': {
        title: 'Invalid clock',
        detail: 'Cannot tell whether the series is still open.',
      },
      open: { title: 'Series open', detail: 'Same date for every pair on this world.' },
      pending: { title: 'Maturity reached', detail: 'Waiting for the server to settle.' },
    },
  },
};

export function SeriesSwitch({
  lang,
  days,
  value,
  onChange,
  maturityAt,
  nowMs,
  busy = false,
}: SeriesSwitchProps): ReactElement {
  const id = useId();
  const titleId = `${id}-title`;
  const readoutId = `${id}-readout`;

  const copy = COPY[lang];
  const options = seriesOptions(days);
  const status = seriesStatus(options, value, maturityAt, nowMs);
  const statusCopy = copy.status[status.kind];

  const select = (next: number): void => {
    if (!busy && next !== value) onChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const intent = seriesKeyIntent(event, options, busy);
    if (intent.kind === 'native') return;
    event.preventDefault();
    if (intent.kind === 'block') return;
    event.currentTarget
      .querySelectorAll<HTMLInputElement>('input[type="radio"]')
      [intent.index]?.focus();
    select(intent.days);
  };

  return (
    <div className="series-switch" lang={lang} data-busy={busy}>
      <div className="series-switch__header">
        <span id={titleId} className="series-switch__title">
          {copy.title}
        </span>
        {busy && <span className="series-switch__hold">{copy.hold}</span>}
      </div>

      <div
        className="series-switch__bank"
        role="radiogroup"
        aria-labelledby={titleId}
        aria-describedby={readoutId}
        aria-disabled={busy || undefined}
        onKeyDown={handleKeyDown}
      >
        {options.map((option) => (
          <label key={option} className="series-switch__key">
            {/* aria-disabled rather than disabled: a disabled input would drop
                keyboard focus each time a selection makes the parent busy. */}
            <input
              className="series-switch__input"
              type="radio"
              name={id}
              value={String(option)}
              checked={option === value}
              aria-disabled={busy || undefined}
              onChange={() => select(option)}
            />
            <span className="series-switch__face">
              <span className="series-switch__led" aria-hidden="true" />
              <span className="series-switch__code">
                {option === SPOT ? copy.spotKey : copy.dayKey(option)}
              </span>
              <span className="series-switch__hint">
                {option === SPOT ? copy.spotHint : copy.dayHint(option)}
              </span>
            </span>
          </label>
        ))}
      </div>

      {/* Holds no ticking value, so a moving nowMs is announced only when the state changes. */}
      <div
        id={readoutId}
        className="series-switch__readout"
        role="status"
        data-status={status.kind}
      >
        <p className="series-switch__line">
          <span className="series-switch__lamp" aria-hidden="true" />
          <strong className="series-switch__state">{statusCopy.title}</strong>
          {isDuration(value) && (
            <span className="series-switch__duration">{copy.dayCount(value)}</span>
          )}
        </p>
        {'maturityMs' in status && (
          <p className="series-switch__line">
            <span>{copy.maturity}</span>
            <time
              className="series-switch__instant"
              dateTime={new Date(status.maturityMs).toISOString()}
            >
              {formatUtcInstant(status.maturityMs)}
            </time>
          </p>
        )}
        <p className="series-switch__detail">{statusCopy.detail}</p>
      </div>
    </div>
  );
}
