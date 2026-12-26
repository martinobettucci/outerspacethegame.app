/** @spec docs/BACKLOG.md#O1-35 | docs/OVERHAUL.md §O1.35 | docs/GAME_BOOK.md §6/14/17 | docs/FLIGHT.md §11/12/19.2 | docs/ANIMATION.md §5.4 | docs/DESIGN_SYSTEM_APP.md §14.49 | docs/MANUAL_PLAN.md §10.27 */
import * as React from 'react';
import './ActionInset.css';

export type ActionInsetLang = 'en' | 'fr';
export type ActionInsetCategory = 'fitting' | 'shield';

export interface ActionInsetProps {
  /** Interface language. Anything unexpected at runtime falls back to English. */
  readonly lang: ActionInsetLang;
  /** Untrusted free-form name. Always rendered as text, cleaned and shortened. */
  readonly job: string;
  /** Expected end of the work, UTC epoch milliseconds. */
  readonly eta: number;
  /** Current instant, UTC epoch milliseconds. The parent owns the clock. */
  readonly now: number;
  readonly category: ActionInsetCategory;
}

type InsetState = 'running' | 'awaiting' | 'unknown';
type InsetKind = ActionInsetCategory | 'other';

interface InsetCopy {
  readonly kinds: Readonly<Record<InsetKind, string>>;
  readonly states: Readonly<Record<InsetState, string>>;
  readonly colon: string;
  readonly expectedEnd: string;
  readonly timeReached: string;
  readonly unnamed: string;
  readonly dayUnit: string;
  readonly formatInstant: (instant: Date) => string;
}

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1_440;
const MAX_DISPLAYED_DAYS = 99;
/** 9999-12-31T23:59:59.999Z: the last instant with a plain four-digit year. */
const MAX_INSTANT_MS = 253_402_300_799_999;

const MAX_RAW_NAME_UNITS = 512;
const MAX_NAME_CODE_POINTS = 80;

const MONTHS_EN: readonly string[] = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_FR: readonly string[] = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

const twoDigits = (value: number): string => String(value).padStart(2, '0');

// Dates are formatted by hand, in UTC, so that server and browser output match
// whatever their time zone or ICU data.
const COPY: Readonly<Record<ActionInsetLang, InsetCopy>> = {
  en: {
    kinds: { fitting: 'Fitting', shield: 'Shield', other: 'Ship work' },
    states: {
      running: 'In progress',
      awaiting: 'Awaiting confirmation',
      unknown: 'Schedule unavailable',
    },
    colon: ': ',
    expectedEnd: 'Expected end: ',
    timeReached: 'Planned time reached',
    unnamed: 'Unnamed job',
    dayUnit: 'd',
    formatInstant: (instant) => {
      const month = MONTHS_EN[instant.getUTCMonth()] ?? '';
      const time = `${twoDigits(instant.getUTCHours())}:${twoDigits(instant.getUTCMinutes())}`;
      return `${instant.getUTCDate()} ${month} ${instant.getUTCFullYear()} at ${time} UTC`;
    },
  },
  fr: {
    kinds: { fitting: 'Équipement', shield: 'Bouclier', other: 'Intervention' },
    states: {
      running: 'En cours',
      awaiting: 'Confirmation attendue',
      unknown: 'Horaire indisponible',
    },
    colon: ' : ',
    expectedEnd: 'Fin prévue le ',
    timeReached: 'Heure prévue atteinte',
    unnamed: 'Intervention sans nom',
    dayUnit: 'j',
    formatInstant: (instant) => {
      const date = instant.getUTCDate();
      const day = date === 1 ? '1er' : String(date);
      const month = MONTHS_FR[instant.getUTCMonth()] ?? '';
      const time = `${instant.getUTCHours()} h ${twoDigits(instant.getUTCMinutes())}`;
      return `${day} ${month} ${instant.getUTCFullYear()} à ${time} UTC`;
    },
  },
};

function isInstant(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= MAX_INSTANT_MS;
}

function resolveState(eta: number, now: number): InsetState {
  if (!isInstant(eta) || !isInstant(now)) return 'unknown';
  return eta > now ? 'running' : 'awaiting';
}

/**
 * React already escapes markup. This removes what escaping leaves behind:
 * control characters, bidirectional overrides, invisible formatting, lone
 * surrogates and excessive length. Joiners stay, as scripts and emoji need them.
 */
function cleanName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const text = raw
    .slice(0, MAX_RAW_NAME_UNITS)
    .replace(/\p{Cc}/gu, ' ')
    .replace(/(?![\u200C\u200D])[\p{Cf}\p{Cs}]/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(text)) return fallback;

  const points = Array.from(text);
  if (points.length <= MAX_NAME_CODE_POINTS) return text;
  return `${points.slice(0, MAX_NAME_CODE_POINTS - 1).join('').trimEnd()}…`;
}

/** Minute precision on purpose: nothing in this small area ticks every second. */
function formatRemaining(durationMs: number, dayUnit: string): string {
  if (durationMs < MINUTE_MS) return '< 1 min';
  const minutes = Math.ceil(durationMs / MINUTE_MS);
  if (minutes < MINUTES_PER_HOUR) return `${minutes} min`;
  if (minutes < MINUTES_PER_DAY) {
    const hours = Math.floor(minutes / MINUTES_PER_HOUR);
    return `${hours} h ${twoDigits(minutes % MINUTES_PER_HOUR)}`;
  }
  const days = Math.floor(minutes / MINUTES_PER_DAY);
  if (days > MAX_DISPLAYED_DAYS) return `> ${MAX_DISPLAYED_DAYS} ${dayUnit}`;
  const hours = Math.floor((minutes % MINUTES_PER_DAY) / MINUTES_PER_HOUR);
  return `${days} ${dayUnit} ${hours} h`;
}

/** Encodes React's id punctuation, which varies by version, for use in url(#…). */
function toSvgId(reactId: string): string {
  const safe = reactId.replace(
    /[^A-Za-z0-9-]/g,
    (character) => `_${character.charCodeAt(0).toString(16)}_`,
  );
  return `action-inset-${safe}`;
}

// --- Gear geometry ---------------------------------------------------------
// Both gears share a module of 1.5 (pitch radii 9 and 6), and their centres are
// 15 units apart along (12, -9). The phases put a drive tooth in a pinion gap.
// The CSS durations keep the 12:8 tooth ratio, so the teeth stay meshed.

const round = (value: number): string => value.toFixed(2);

function polar(radius: number, degrees: number): string {
  const radians = (degrees * Math.PI) / 180;
  return `${round(radius * Math.cos(radians))} ${round(radius * Math.sin(radians))}`;
}

function holePath(orbit: number, radius: number, degrees: number): string {
  const start = polar(orbit, degrees);
  // Start at the centre, step to the left edge, then draw two half circles.
  return (
    `M${start}m${round(-radius)} 0` +
    `a${radius} ${radius} 0 1 0 ${round(2 * radius)} 0` +
    `a${radius} ${radius} 0 1 0 ${round(-2 * radius)} 0Z`
  );
}

interface GearShape {
  readonly teeth: number;
  readonly rootRadius: number;
  readonly tipRadius: number;
  readonly phase: number;
  readonly holes: number;
  readonly holeOrbit: number;
  readonly holeRadius: number;
}

function gearPath(shape: GearShape): string {
  const pitch = 360 / shape.teeth;
  const outline = Array.from({ length: shape.teeth }, (_, index) => {
    const centre = shape.phase + index * pitch;
    return [
      polar(shape.rootRadius, centre - pitch * 0.3),
      polar(shape.tipRadius, centre - pitch * 0.15),
      polar(shape.tipRadius, centre + pitch * 0.15),
      polar(shape.rootRadius, centre + pitch * 0.3),
    ].join('L');
  }).join('L');
  const holes = Array.from({ length: shape.holes }, (_, index) =>
    holePath(shape.holeOrbit, shape.holeRadius, (index * 360) / shape.holes),
  ).join('');
  return `M${outline}Z${holes}`;
}

const DRIVE_PATH = gearPath({
  teeth: 12,
  rootRadius: 7.4,
  tipRadius: 10.3,
  phase: 23.13,
  holes: 5,
  holeOrbit: 4.9,
  holeRadius: 1.3,
});

const PINION_PATH = gearPath({
  teeth: 8,
  rootRadius: 4.4,
  tipRadius: 7.3,
  phase: 30.63,
  holes: 4,
  holeOrbit: 2.9,
  holeRadius: 0.75,
});

// --- Artwork ---------------------------------------------------------------

function KindBadge({ kind }: { readonly kind: InsetKind }): React.ReactElement {
  switch (kind) {
    case 'shield':
      return (
        <g strokeLinejoin="round">
          <path
            d="M30.5 24.8l4.4 1.6v3c0 2.7-1.8 4.5-4.4 5.6-2.6-1.1-4.4-2.9-4.4-5.6v-3z"
            fill="#0a2730"
            stroke="#e6eff1"
            strokeWidth="0.9"
          />
          <path d="M30.5 26.4v6.9c1.8-.9 2.9-2.2 2.9-4v-1.9z" fill="#a9c3ca" />
        </g>
      );
    case 'fitting':
      return (
        <g strokeLinejoin="round">
          <path
            d="M30.5 25.4l4 2.3v4.6l-4 2.3-4-2.3v-4.6z"
            fill="#a9c3ca"
            stroke="#e6eff1"
            strokeWidth="0.9"
          />
          <circle cx="30.5" cy="30" r="1.9" fill="#06151b" stroke="#48616a" strokeWidth="0.5" />
        </g>
      );
    case 'other':
      return <circle cx="30.5" cy="30" r="3" fill="none" stroke="#a9c3ca" strokeWidth="1.4" />;
  }
}

/** The lamp changes shape as well as colour: disc, diamond or hollow ring. */
function StateLamp({ state }: { readonly state: InsetState }): React.ReactElement {
  switch (state) {
    case 'running':
      return (
        <g>
          <circle cx="8.5" cy="8.5" r="3.6" fill="currentColor" opacity="0.2" />
          <circle cx="8.5" cy="8.5" r="2.2" fill="currentColor" />
          <circle cx="7.9" cy="7.8" r="0.7" fill="#ffffff" opacity="0.8" />
        </g>
      );
    case 'awaiting':
      return (
        <g>
          <path d="M8.5 4.2l4.3 4.3-4.3 4.3-4.3-4.3z" fill="currentColor" opacity="0.25" />
          <path d="M8.5 5.4l3.1 3.1-3.1 3.1-3.1-3.1z" fill="currentColor" />
        </g>
      );
    case 'unknown':
      return <circle cx="8.5" cy="8.5" r="2.2" fill="none" stroke="currentColor" />;
  }
}

interface MotorProps {
  readonly svgId: string;
  readonly kind: InsetKind;
  readonly state: InsetState;
}

function Motor({ svgId, kind, state }: MotorProps): React.ReactElement {
  const plate = `${svgId}-motor-plate`;
  const recess = `${svgId}-motor-recess`;
  const steel = `${svgId}-motor-steel`;
  const sheen = `${svgId}-motor-sheen`;

  return (
    <svg
      className="action-inset__motor"
      viewBox="0 0 40 40"
      width="38"
      height="38"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={plate} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dfe8ea" />
          <stop offset="0.3" stopColor="#7d9199" />
          <stop offset="0.65" stopColor="#384a52" />
          <stop offset="1" stopColor="#8ea1a8" />
        </linearGradient>
        <radialGradient id={recess} cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#12333d" />
          <stop offset="1" stopColor="#040d12" />
        </radialGradient>
        <radialGradient id={steel} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="10.3">
          <stop offset="0" stopColor="#5d727a" />
          <stop offset="0.55" stopColor="#a5b6bc" />
          <stop offset="0.75" stopColor="#82969e" />
          <stop offset="1" stopColor="#d7e1e4" />
        </radialGradient>
        <linearGradient id={sheen} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#001016" stopOpacity="0.6" />
        </linearGradient>
      </defs>

      <rect x="0.5" y="0.5" width="39" height="39" rx="4" fill={`url(#${plate})`} />
      <rect
        x="2.6"
        y="2.6"
        width="34.8"
        height="34.8"
        rx="2.8"
        fill={`url(#${recess})`}
        stroke="#02090c"
        strokeWidth="0.8"
      />

      {/* Cast shadows stay put while the gears turn above them. */}
      <g fill="#000000" opacity="0.4">
        <circle cx="16.8" cy="24.2" r="9.6" />
        <circle cx="28.8" cy="15.2" r="6.6" />
      </g>

      <g transform="translate(28 14)">
        <g className="action-inset__gear action-inset__gear--pinion">
          <path
            d={PINION_PATH}
            fill={`url(#${steel})`}
            fillRule="evenodd"
            stroke="#1c2c33"
            strokeWidth="0.4"
          />
        </g>
        {/* Light is fixed in the room, so the sheen must not rotate. */}
        <circle r="4.4" fill={`url(#${sheen})`} />
        <circle r="1.4" fill="#22343b" stroke="#c9d6da" strokeWidth="0.5" />
      </g>

      <g transform="translate(16 23)">
        <g className="action-inset__gear action-inset__gear--drive">
          <path
            d={DRIVE_PATH}
            fill={`url(#${steel})`}
            fillRule="evenodd"
            stroke="#1c2c33"
            strokeWidth="0.4"
          />
        </g>
        <circle r="7.4" fill={`url(#${sheen})`} />
        <circle r="2.6" fill="#22343b" stroke="#c9d6da" strokeWidth="0.6" />
        {/* Crosshair centred on the drive shaft. */}
        <path
          d="M0-12.4v4.2M0 8.2v4.2M-12.4 0h4.2M8.2 0h4.2M-1.6 0h3.2M0-1.6v3.2"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </g>

      <KindBadge kind={kind} />
      <StateLamp state={state} />
    </svg>
  );
}

/** Symbolic traces, not measurements: settled, held, or no signal. */
function PressureTrace({ state }: { readonly state: InsetState }): React.ReactElement {
  switch (state) {
    case 'running': {
      const trace = 'M6 23h3l2.5-12 2.5 6 2-3.5 2 2 2.5-1.5 3 1.2 3-1 3 .8 3-.6h9';
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <path d={trace} strokeWidth="3.4" opacity="0.2" />
          <path d={trace} strokeWidth="1.2" />
        </g>
      );
    }
    case 'awaiting':
      return (
        <g>
          <path
            d="M6 15h11M31 15h11"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path d="M20 9.5h3v11h-3zM25 9.5h3v11h-3z" fill="currentColor" />
        </g>
      );
    case 'unknown':
      return (
        <path
          d="M6 15h36"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="2 3"
        />
      );
  }
}

interface PressurePanelProps {
  readonly svgId: string;
  readonly state: InsetState;
}

function PressurePanel({ svgId, state }: PressurePanelProps): React.ReactElement {
  // Separate definitions from the motor: this SVG is hidden at narrow widths,
  // and paint servers inside a hidden SVG are not dependable for other drawings.
  const plate = `${svgId}-panel-plate`;
  const screen = `${svgId}-panel-screen`;
  const glass = `${svgId}-panel-glass`;

  return (
    <svg
      className="action-inset__panel"
      viewBox="0 0 48 40"
      width="46"
      height="38"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={plate} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d5d8" />
          <stop offset="0.12" stopColor="#6d8189" />
          <stop offset="0.8" stopColor="#33454c" />
          <stop offset="1" stopColor="#1b292f" />
        </linearGradient>
        <radialGradient id={screen} cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor="#0f3b45" />
          <stop offset="1" stopColor="#031015" />
        </radialGradient>
        <linearGradient id={glass} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="0.5" y="0.5" width="47" height="39" rx="4" fill={`url(#${plate})`} />
      {/* Slightly bowed edges suggest a cathode-ray tube. */}
      <path
        d="M5 4Q24 2.4 43 4 45 4.2 45.2 6 46 15.5 45.2 25 45 26.8 43 27 24 28.6 5 27 3 26.8 2.8 25 2 15.5 2.8 6 3 4.2 5 4Z"
        fill={`url(#${screen})`}
        stroke="#04090b"
        strokeWidth="1"
      />
      <path
        d="M12 4.5v22M18 4.5v22M24 4.5v22M30 4.5v22M36 4.5v22M4 9.5h40M4 15.5h40M4 21.5h40"
        fill="none"
        stroke="#7fd3da"
        strokeWidth="0.35"
        opacity="0.3"
      />
      <PressureTrace state={state} />
      <path d="M5 4.6Q24 3 43 4.6L40 10Q22 9 4 16L3.6 6Z" fill={`url(#${glass})`} />

      {/* Switchboard row: two jacks and a lever, thrown only for running work. */}
      <g stroke="#c9d6da" strokeWidth="0.7" fill="#050d10">
        <circle cx="9" cy="33.5" r="2.2" />
        <circle cx="17" cy="33.5" r="2.2" />
        <rect x="28" y="31.2" width="13" height="4.6" rx="2.3" />
      </g>
      <circle
        cx={state === 'running' ? 38.4 : 30.6}
        cy="33.5"
        r="2.6"
        fill="#dfe8ea"
        stroke="#26373e"
        strokeWidth="0.6"
      />
    </svg>
  );
}

// --- Component -------------------------------------------------------------

export function ActionInset({
  lang,
  job,
  eta,
  now,
  category,
}: ActionInsetProps): React.ReactElement {
  const svgId = toSvgId(React.useId());

  // Props may come from unvalidated data, so types are not trusted at runtime.
  const locale: ActionInsetLang = lang === 'fr' ? 'fr' : 'en';
  const kind: InsetKind = category === 'fitting' || category === 'shield' ? category : 'other';
  const copy = COPY[locale];
  const name = cleanName(job, copy.unnamed);
  const state = resolveState(eta, now);
  const stateLabel = copy.states[state];
  const end = state === 'running' ? new Date(eta) : null;

  return (
    <div className="action-inset" data-state={state} data-category={kind} lang={locale}>
      {/*
        The live region depends on `now` only through `state`. It therefore
        changes when the work does, never because the clock has moved on.
      */}
      <span className="action-inset__status" role="status">
        {`${copy.kinds[kind]}${copy.colon}`}
        <bdi>{name}</bdi>
        {end !== null ? (
          <>
            {`. ${stateLabel}. ${copy.expectedEnd}`}
            <time dateTime={`${end.toISOString().slice(0, 16)}Z`}>{copy.formatInstant(end)}</time>.
          </>
        ) : state === 'awaiting' ? (
          `. ${copy.timeReached}. ${stateLabel}.`
        ) : (
          `. ${stateLabel}.`
        )}
      </span>

      <span className="action-inset__frame" aria-hidden="true">
        <Motor svgId={svgId} kind={kind} state={state} />
        <span className="action-inset__copy">
          <span className="action-inset__name" title={name}>
            <bdi>{name}</bdi>
          </span>
          <span className="action-inset__line">
            <span className="action-inset__state">{stateLabel}</span>
            {end !== null && (
              <span className="action-inset__remaining">
                {formatRemaining(eta - now, copy.dayUnit)}
              </span>
            )}
          </span>
        </span>
        <PressurePanel svgId={svgId} state={state} />
      </span>
    </div>
  );
}
