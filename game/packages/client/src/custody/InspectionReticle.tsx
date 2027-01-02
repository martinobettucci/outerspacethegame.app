/** @spec docs/BACKLOG.md#O1-74 | docs/DAT.md §14.110 | docs/DESIGN_SYSTEM_APP.md §14.128 */
/** @spec docs/BACKLOG.md#O1-32 | docs/GAME_BOOK.md §17 | docs/DESIGN_SYSTEM_APP.md §14.44 | docs/MANUAL_PLAN.md §10.23 | docs/OPTIONAL_SERVICES.md §7.4 | docs/ASSET_PIPELINE.md §10 */
import { memo, useId } from 'react';
import type { ReactElement } from 'react';
import './inspectionReticle.css';
import { routeValue } from '../i18n/issuedNames';

export type ReticleLang = 'en' | 'fr';
export type ReticleMode = 'free' | 'packing' | 'sealed';

export interface InspectionReticleProps {
  lang: ReticleLang;
  /** Camera azimuth in degrees. Any finite value; wrapped to [0, 360). */
  azimuth: number;
  /** Camera elevation in degrees, positive upwards. Clamped to [-90, 90]. */
  elevation: number;
  /** Magnification factor, 1 being nominal. Must be positive. */
  magnification: number;
  name: string;
  serial: string;
  /** Seal progress as a fraction from 0 to 1, or null when not measured. */
  progress: number | null;
  mode: ReticleMode;
  /** True while the model is not being handled: ornaments dim, text does not. */
  rest: boolean;
}

/* -------------------------------------------------------------------------- */
/* Geometry: SVG user units equal CSS pixels, the stylesheet only crops.       */
/* -------------------------------------------------------------------------- */

const TAPE_HALF_WIDTH = 240;
const TAPE_PX_PER_DEGREE = 2.4;
const TAPE_STEP = 15;
const TAPE_MAJOR_STEP = 45;

const PITCH_HALF_HEIGHT = 120;
const PITCH_PX_PER_DEGREE = 2;
const PITCH_STEP = 10;
const PITCH_MAJOR_STEP = 30;

const ZOOM_HALF_WIDTH = 66;
const ZOOM_PX_PER_OCTAVE = 44;
const ZOOM_MIN_OCTAVE = -6;
const ZOOM_MAX_OCTAVE = 13;
const ZOOM_SUBDIVISIONS = [1, 1.25, 1.5, 1.75] as const;

const GAUGE_WIDTH = 96;

const NAME_LIMIT = 28;
const SERIAL_LIMIT = 15;
const SERIAL_TAIL = 6;

const MISSING = '\u2014';
const MINUS = '\u2212';

/** Clockwise from top left, the order in which seal progress fills them. */
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const;

const COPY: Record<
  ReticleLang,
  { elevation: string; serial: string; percent: string; modes: Record<ReticleMode, string> }
> = {
  en: {
    elevation: 'EL',
    serial: 'S/N',
    percent: '%',
    modes: { free: 'FREE', packing: 'PACKING', sealed: 'SEALED' },
  },
  fr: {
    elevation: 'SITE',
    serial: 'N/S',
    percent: '\u00A0%',
    modes: { free: 'LIBRE', packing: 'EMBALLAGE', sealed: 'SOUS SCELLÉS' },
  },
};

/* -------------------------------------------------------------------------- */
/* Pure computations                                                          */
/* -------------------------------------------------------------------------- */

export interface ScaleMark {
  /** Graduation value, unique within one scale and stable while it slides. */
  value: number;
  /** Signed distance in pixels from the centre of the instrument. */
  offset: number;
  /** Text of a major graduation, null for a minor one. */
  label: string | null;
}

/** Rounds to 1/100 px. Adding zero turns -0 into 0. */
function round2(value: number): number {
  return Math.round(value * 100) / 100 + 0;
}

/** Wraps any finite angle to [0, 360); null when the angle is unusable. */
export function normalizeDegrees(value: number): number | null {
  return Number.isFinite(value) ? ((value % 360) + 360) % 360 : null;
}

export function clampElevation(value: number): number | null {
  return Number.isFinite(value) ? Math.min(90, Math.max(-90, value)) + 0 : null;
}

export function formatHeading(heading: number | null): string {
  if (heading === null) return MISSING;
  // 359.6 rounds to 360, which must read 000.
  return `${String(Math.round(heading) % 360).padStart(3, '0')}\u00B0`;
}

function signed(value: number): string {
  if (value === 0) return '0';
  return value > 0 ? `+${value}` : `${MINUS}${-value}`;
}

export function formatElevation(elevation: number | null): string {
  return elevation === null ? MISSING : `${signed(Math.round(elevation))}\u00B0`;
}

/** Graduations every 15 degrees, labelled every 45, centred on the heading. */
export function compassMarks(heading: number | null): ScaleMark[] {
  if (heading === null) return [];
  const span = TAPE_HALF_WIDTH / TAPE_PX_PER_DEGREE;
  const first = Math.ceil((heading - span) / TAPE_STEP);
  const last = Math.floor((heading + span) / TAPE_STEP);
  const marks: ScaleMark[] = [];
  for (let step = first; step <= last; step += 1) {
    const degree = step * TAPE_STEP;
    const value = ((degree % 360) + 360) % 360;
    marks.push({
      value,
      offset: round2((degree - heading) * TAPE_PX_PER_DEGREE),
      label: value % TAPE_MAJOR_STEP === 0 ? String(value).padStart(3, '0') : null,
    });
  }
  return marks;
}

/** Graduations every 10 degrees within [-90, 90]; higher angles sit higher. */
export function pitchMarks(elevation: number | null): ScaleMark[] {
  if (elevation === null) return [];
  const span = PITCH_HALF_HEIGHT / PITCH_PX_PER_DEGREE;
  const first = Math.max(-90 / PITCH_STEP, Math.ceil((elevation - span) / PITCH_STEP));
  const last = Math.min(90 / PITCH_STEP, Math.floor((elevation + span) / PITCH_STEP));
  const marks: ScaleMark[] = [];
  for (let step = first; step <= last; step += 1) {
    const value = step * PITCH_STEP + 0;
    marks.push({
      value,
      offset: round2((elevation - value) * PITCH_PX_PER_DEGREE),
      label: value % PITCH_MAJOR_STEP === 0 ? signed(value) : null,
    });
  }
  return marks;
}

function isMagnification(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

/** At most four significant characters; out-of-range values say so. */
export function formatMagnification(value: number, lang: ReticleLang): string {
  if (!isMagnification(value)) return `\u00D7${MISSING}`;
  let text: string;
  if (value < 0.01) text = '<0.01';
  else if (value < 9.995) text = routeValue(value, lang, 2);
  else if (value < 99.95) text = routeValue(value, lang, 1);
  else if (value < 9999.5) text = routeValue(value, lang, 0);
  else text = '>9999';
  return `\u00D7${lang === 'fr' ? text.replace('.', ',') : text}`;
}

/** Logarithmic rule: labelled powers of two, quarter subdivisions between. */
export function magnificationMarks(value: number): ScaleMark[] {
  if (!isMagnification(value)) return [];
  const centre = Math.log2(value);
  const reach = Math.ceil(ZOOM_HALF_WIDTH / ZOOM_PX_PER_OCTAVE);
  const first = Math.max(ZOOM_MIN_OCTAVE, Math.floor(centre) - reach);
  const last = Math.min(ZOOM_MAX_OCTAVE, Math.floor(centre) + reach);
  const marks: ScaleMark[] = [];
  for (let octave = first; octave <= last; octave += 1) {
    for (const subdivision of ZOOM_SUBDIVISIONS) {
      const offset = round2((octave + Math.log2(subdivision) - centre) * ZOOM_PX_PER_OCTAVE);
      if (Math.abs(offset) > ZOOM_HALF_WIDTH) continue;
      let label: string | null = null;
      if (subdivision === 1) label = octave < 0 ? `1/${2 ** -octave}` : String(2 ** octave);
      marks.push({ value: 2 ** octave * subdivision, offset, label });
    }
  }
  return marks;
}

export interface SealReading {
  /** Fraction to draw, null when there is nothing to draw. */
  fraction: number | null;
  /** Whole percentage actually measured, null when there is no measurement. */
  percent: number | null;
}

/**
 * A free item has no seal, whatever progress says. A sealed item without a
 * measurement is drawn closed, but no percentage is invented for it.
 */
export function resolveSeal(mode: ReticleMode, progress: number | null): SealReading {
  if (mode === 'free') return { fraction: null, percent: null };
  if (progress === null || Number.isNaN(progress)) {
    return { fraction: mode === 'sealed' ? 1 : null, percent: null };
  }
  const fraction = Math.min(1, Math.max(0, progress)) + 0;
  // Rounded down so that an unfinished seal never reads 100. The epsilon
  // absorbs binary error: 0.29 * 100 is 28.999999999999996.
  const percent = fraction === 1 ? 100 : Math.min(99, Math.floor(fraction * 100 + 1e-9));
  return { fraction, percent };
}

/** Share of one corner marker lit by the overall fraction, corners in order. */
export function cornerFill(fraction: number | null, index: number): number {
  if (fraction === null) return 0;
  return round2(Math.min(1, Math.max(0, fraction * CORNERS.length - index)));
}

const UNSAFE_TEXT = /[\p{Cs}\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu;
const JOINING = /^[\p{M}\p{Emoji_Modifier}\u200D]$/u;

function joins(point: string | undefined): boolean {
  return point !== undefined && JOINING.test(point);
}

/**
 * One-line text of at most `limit` code points. Removes controls, bidi
 * overrides and lone surrogates. When shortened, keeps the last `tail` code
 * points, and avoids separating a base character from its marks.
 */
export function compactText(value: string, limit: number, tail = 0): string {
  const clean = value
    .replace(UNSAFE_TEXT, '')
    .replace(/\p{Cc}/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
    .normalize('NFC');
  if (clean === '') return MISSING;
  const points = Array.from(clean);
  if (points.length <= limit) return clean;

  const head = Math.max(0, limit - tail - 1);
  let cut = head;
  while (cut > 0 && (joins(points[cut]) || points[cut - 1] === '\u200D')) cut -= 1;
  if (cut === 0) cut = head;

  let resume = points.length - tail;
  while (resume < points.length && (joins(points[resume]) || points[resume - 1] === '\u200D')) {
    resume += 1;
  }
  return `${points.slice(0, cut).join('').trimEnd()}\u2026${points.slice(resume).join('').trimStart()}`;
}

/**
 * React ids may contain colons or guillemets depending on the version. Encode
 * them so that the result is valid both as an XML name and inside url(#...).
 */
export function safeSvgId(reactId: string): string {
  const encoded = reactId.replace(
    /[^A-Za-z0-9_-]/gu,
    (character) => `-${(character.codePointAt(0) ?? 0).toString(16)}-`,
  );
  return `inspection-reticle-${encoded}`;
}

/* -------------------------------------------------------------------------- */
/* Instruments: memoised so that turning the model only redraws the tape.      */
/* -------------------------------------------------------------------------- */

const CompassTape = memo(function CompassTape({ heading }: { heading: number | null }) {
  return (
    <div className="inspection-reticle__instrument inspection-reticle__tape">
      <svg viewBox="-240 0 480 38" preserveAspectRatio="xMidYMin slice">
        <g className="inspection-reticle__ornament">
          <path className="inspection-reticle__line" d="M-240 1H240" />
          {compassMarks(heading).map((mark) => (
            <path
              key={mark.value}
              className="inspection-reticle__line"
              d={`M${mark.offset} 1V${mark.label === null ? 6 : 10}`}
            />
          ))}
        </g>
        {compassMarks(heading).map((mark) =>
          mark.label === null ? null : (
            <text
              key={mark.value}
              className="inspection-reticle__graduation"
              x={mark.offset}
              y={20}
              textAnchor="middle"
            >
              {mark.label}
            </text>
          ),
        )}
        <path className="inspection-reticle__index" d="M-4 0H4L0 5ZM0 5V10" />
        <text className="inspection-reticle__readout" x={0} y={34} textAnchor="middle">
          {`AZ ${formatHeading(heading)}`}
        </text>
      </svg>
    </div>
  );
});

const PitchScale = memo(function PitchScale({
  elevation,
  label,
}: {
  elevation: number | null;
  label: string;
}) {
  const marks = pitchMarks(elevation);
  return (
    <div className="inspection-reticle__instrument inspection-reticle__pitch">
      <svg viewBox="0 -120 66 240" preserveAspectRatio="xMinYMid slice">
        <g className="inspection-reticle__ornament">
          <path className="inspection-reticle__line" d="M1 -120V120" />
          {marks.map((mark) => (
            <path
              key={mark.value}
              className="inspection-reticle__line"
              d={`M1 ${mark.offset}H${mark.label === null ? 5 : 9}`}
            />
          ))}
        </g>
        {marks.map((mark) =>
          mark.label === null ? null : (
            <text
              key={mark.value}
              className="inspection-reticle__graduation"
              x={11}
              y={round2(mark.offset + 3.5)}
            >
              {mark.label}
            </text>
          ),
        )}
        <path className="inspection-reticle__index" d="M31 0L35 -4V4Z" />
        <text className="inspection-reticle__caption" x={37} y={-9}>
          {label}
        </text>
        <text className="inspection-reticle__readout" x={37} y={4}>
          {formatElevation(elevation)}
        </text>
      </svg>
    </div>
  );
});

const MagnificationRule = memo(function MagnificationRule({
  magnification,
  lang,
}: {
  magnification: number;
  lang: ReticleLang;
}) {
  const marks = magnificationMarks(magnification);
  return (
    <div className="inspection-reticle__instrument inspection-reticle__zoom">
      <svg viewBox="-66 0 132 32" preserveAspectRatio="xMidYMin slice">
        <text className="inspection-reticle__readout" x={0} y={11} textAnchor="middle">
          {formatMagnification(magnification, lang)}
        </text>
        <g className="inspection-reticle__ornament">
          <path className="inspection-reticle__line" d="M-66 15H66" />
          {marks.map((mark) => (
            <path
              key={mark.value}
              className="inspection-reticle__line"
              d={`M${mark.offset} 15V${mark.label === null ? 18 : 21}`}
            />
          ))}
        </g>
        {marks.map((mark) =>
          mark.label === null ? null : (
            <text
              key={mark.value}
              className="inspection-reticle__graduation"
              x={mark.offset}
              y={31}
              textAnchor="middle"
            >
              {mark.label}
            </text>
          ),
        )}
        <path className="inspection-reticle__index" d="M0 14V22" />
      </svg>
    </div>
  );
});

const CornerMarkers = memo(function CornerMarkers({
  fraction,
  sealed,
}: {
  fraction: number | null;
  sealed: boolean;
}) {
  return (
    <>
      {CORNERS.map((corner, index) => {
        const fill = cornerFill(fraction, index);
        return (
          <svg
            key={corner}
            className="inspection-reticle__corner"
            data-corner={corner}
            viewBox="0 0 18 18"
          >
            <path className="inspection-reticle__bracket" d="M1 17V1H17" />
            {fill > 0 ? (
              <path
                className="inspection-reticle__bracket-fill"
                d="M1 17V1H17"
                pathLength={1}
                strokeDasharray={`${fill} 2`}
              />
            ) : null}
            {sealed ? <path className="inspection-reticle__stud" d="M5 5H9V9H5Z" /> : null}
          </svg>
        );
      })}
    </>
  );
});

const SealGauge = memo(function SealGauge({
  fraction,
  scope,
}: {
  fraction: number | null;
  scope: string;
}) {
  const hatch = `${scope}-hatch`;
  const charge = `${scope}-charge`;
  const width = round2((fraction ?? 0) * GAUGE_WIDTH);
  return (
    <svg className="inspection-reticle__gauge" viewBox="0 0 96 8">
      <defs>
        <pattern
          id={hatch}
          width={4}
          height={4}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path className="inspection-reticle__hatch" d="M0 0V4" />
        </pattern>
        <linearGradient id={charge} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={96} y2={0}>
          <stop className="inspection-reticle__charge-start" offset="0" />
          <stop className="inspection-reticle__charge-end" offset="1" />
        </linearGradient>
      </defs>
      <rect x={0} y={1} width={GAUGE_WIDTH} height={6} fill={`url(#${hatch})`} />
      {width > 0 ? (
        <rect x={0} y={1} width={width} height={6} fill={`url(#${charge})`} />
      ) : null}
      <path className="inspection-reticle__line" d="M0.5 0V8M24 5V8M48 4V8M72 5V8M95.5 0V8" />
    </svg>
  );
});

/* -------------------------------------------------------------------------- */

/**
 * Decorative instrument overlay for a model viewer. It is hidden from
 * assistive technology: the parent must expose the same facts as text.
 */
export function InspectionReticle({
  lang,
  azimuth,
  elevation,
  magnification,
  name,
  serial,
  progress,
  mode,
  rest,
}: InspectionReticleProps): ReactElement {
  const scope = safeSvgId(useId());
  const copy = COPY[lang];
  const seal = resolveSeal(mode, progress);
  const status =
    seal.percent === null
      ? copy.modes[mode]
      : `${copy.modes[mode]} ${seal.percent}${copy.percent}`;

  return (
    <div
      className="inspection-reticle"
      aria-hidden="true"
      lang={lang}
      data-mode={mode}
      data-rest={rest ? 'true' : 'false'}
    >
      <div className="inspection-reticle__sheet inspection-reticle__ornament" />
      <CornerMarkers fraction={seal.fraction} sealed={mode === 'sealed'} />
      <CompassTape heading={normalizeDegrees(azimuth)} />
      <PitchScale elevation={clampElevation(elevation)} label={copy.elevation} />
      <div className="inspection-reticle__foot">
        <div className="inspection-reticle__plate inspection-reticle__identity">
          <span className="inspection-reticle__name">{compactText(name, NAME_LIMIT)}</span>
          <span className="inspection-reticle__serial">
            {`${copy.serial} ${compactText(serial, SERIAL_LIMIT, SERIAL_TAIL)}`}
          </span>
        </div>
        <MagnificationRule magnification={magnification} lang={lang} />
        <div className="inspection-reticle__plate inspection-reticle__seal">
          <span className="inspection-reticle__status">{status}</span>
          {mode === 'free' ? null : <SealGauge fraction={seal.fraction} scope={scope} />}
        </div>
      </div>
    </div>
  );
}
