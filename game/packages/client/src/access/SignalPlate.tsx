/** @spec docs/BACKLOG.md#O1-33 | docs/OVERHAUL.md §O1.33 | docs/DESIGN_SYSTEM_APP.md §8/14.47 | docs/MANUAL_PLAN.md §10.25 | CLAUDE.md §22/23 */
import { useId, type ReactElement } from 'react';

export type SignalPlateLang = 'fr' | 'en';

export interface SignalPlateProps {
  readonly lang: SignalPlateLang;
}

type SignalKey = 'pattern' | 'image' | 'webgl';
type SignalLevel = 0 | 2 | 4;

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

interface Signal {
  readonly key: SignalKey;
  readonly x: number;
  readonly width: number;
  readonly level: SignalLevel;
  readonly color: string;
  /** Outline and glyph, drawn around the origin within a 12-unit square. */
  readonly outline: string;
  readonly glyph: string;
}

interface SignalCopy {
  /** At most 9 characters, so the text never reaches the bars. */
  readonly label: string;
  readonly value: string;
  readonly spoken: string;
}

interface PlateCopy {
  readonly title: string;
  readonly description: string;
  readonly heading: string;
  readonly subheading: string;
  readonly sine: string;
  readonly footer: string;
  readonly signals: Readonly<Record<SignalKey, SignalCopy>>;
}

const VIEW_WIDTH = 360;
const VIEW_HEIGHT = 236;
const SCREEN: Box = { x: 14, y: 14, width: 332, height: 208 };
const SINE_PANEL: Box = { x: 24, y: 46, width: 200, height: 120 };
const XY_PANEL: Box = { x: 236, y: 46, width: 100, height: 120 };

const DIVISION = 20;
const MINOR_DIVISION = 4;
/** Two divisions: both traces must touch the dashed reference marks. */
const AMPLITUDE = 40;
const SINE_CYCLES = 2;
// Two cycles must sample all four quarter-turns, including both peaks.
const SINE_SEGMENTS = SINE_CYCLES * 4 * 13;
const LISSAJOUS_SEGMENTS = 180;

const SIGNAL_Y = 174;
const SIGNAL_HEIGHT = 26;
const BAR_HEIGHTS = [4, 7, 10, 13] as const;
const BAR_WIDTH = 3.5;
const BAR_STEP = 5;
const BARS_WIDTH = BAR_STEP * (BAR_HEIGHTS.length - 1) + BAR_WIDTH;

const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const COLOR = {
  phosphor: '#7DF9FF',
  mutedText: '#9CC7D8',
  unlit: '#5D7F95',
  ready: '#7CF2A4',
  caution: '#FFC65C',
  absent: '#FF8A80',
  panel: '#06101F',
  screenCenter: '#0B2038',
  screenEdge: '#040B18',
} as const;

const SIGNALS: readonly Signal[] = [
  {
    key: 'pattern',
    x: 24,
    width: 94,
    level: 4,
    color: COLOR.ready,
    outline: 'M-5.5 0a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0Z',
    glyph: 'M-2.6 0.2L-0.7 2.1L2.7 -1.9',
  },
  {
    key: 'image',
    x: 130,
    width: 94,
    level: 2,
    color: COLOR.caution,
    outline: 'M-5 -5H5V5H-5Z',
    glyph: 'M-2.6 0H2.6',
  },
  {
    key: 'webgl',
    x: 236,
    width: 100,
    level: 0,
    color: COLOR.absent,
    outline: 'M0 -6L6 0L0 6L-6 0Z',
    glyph: 'M-1.8 -1.8L1.8 1.8M1.8 -1.8L-1.8 1.8',
  },
];

const COPY: Readonly<Record<SignalPlateLang, PlateCopy>> = {
  fr: {
    title: 'Mire statique de l’écran 3D',
    description:
      'Image de test fixe, affichée parce que le contexte WebGL n’est pas disponible. ' +
      'Le tracé cyan montre une sinusoïde de deux ' +
      'cycles et une figure de Lissajous de rapport 3:2.',
    heading: 'MIRE DE RÉGLAGE',
    subheading: 'SANS RENDU 3D',
    sine: 'SINUS',
    footer: 'MIRE FIXE · CIRCUIT DE SECOURS',
    signals: {
      pattern: { label: 'MIRE', value: 'PRÊTE', spoken: 'mire prête' },
      image: { label: 'IMAGE', value: 'STATIQUE', spoken: 'image statique' },
      webgl: { label: 'WEBGL', value: 'ABSENT', spoken: 'WebGL absent' },
    },
  },
  en: {
    title: 'Static 3D screen test pattern',
    description:
      'Fixed test image, shown because the WebGL context is unavailable. ' +
      'The cyan trace shows a two-cycle sine wave ' +
      'and a 3:2 Lissajous figure.',
    heading: 'TUNING PATTERN',
    subheading: 'NO 3D RENDERING',
    sine: 'SINE',
    footer: 'STATIC TEST · BACKUP CIRCUIT',
    signals: {
      pattern: { label: 'PATTERN', value: 'READY', spoken: 'pattern ready' },
      image: { label: 'IMAGE', value: 'STATIC', spoken: 'image static' },
      webgl: { label: 'WEBGL', value: 'ABSENT', spoken: 'WebGL absent' },
    },
  },
};

function centerOf(box: Box): Point {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Fixed precision keeps server and browser markup identical. */
function polyline(points: readonly Point[]): string {
  return points
    .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join('');
}

function sinePath(panel: Box): string {
  const center = centerOf(panel);
  const points = Array.from({ length: SINE_SEGMENTS + 1 }, (_, index) => {
    const progress = index / SINE_SEGMENTS;
    return {
      x: panel.x + panel.width * progress,
      y: center.y - AMPLITUDE * Math.sin(2 * Math.PI * SINE_CYCLES * progress),
    };
  });
  return polyline(points);
}

/** x = cos(3t), y = sin(2t): closed and symmetric about both axes. */
function lissajousPath(panel: Box): string {
  const center = centerOf(panel);
  const points = Array.from({ length: LISSAJOUS_SEGMENTS }, (_, index) => {
    const angle = (2 * Math.PI * index) / LISSAJOUS_SEGMENTS;
    return {
      x: center.x + AMPLITUDE * Math.cos(3 * angle),
      y: center.y - AMPLITUDE * Math.sin(2 * angle),
    };
  });
  return `${polyline(points)}Z`;
}

/** Positions strictly inside the panel, counted outwards from its center. */
function positionsFromCenter(center: number, halfSize: number, step: number): number[] {
  const count = Math.ceil(halfSize / step) - 1;
  return Array.from({ length: 2 * count + 1 }, (_, index) => center + (index - count) * step);
}

function graticulePath(panel: Box): string {
  const center = centerOf(panel);
  const columns = positionsFromCenter(center.x, panel.width / 2, DIVISION);
  const rows = positionsFromCenter(center.y, panel.height / 2, DIVISION);
  return [
    ...columns.map((x) => `M${x} ${panel.y}v${panel.height}`),
    ...rows.map((y) => `M${panel.x} ${y}h${panel.width}`),
  ].join('');
}

function axisPath(panel: Box): string {
  const center = centerOf(panel);
  const columns = positionsFromCenter(center.x, panel.width / 2, MINOR_DIVISION);
  const rows = positionsFromCenter(center.y, panel.height / 2, MINOR_DIVISION);
  return [
    `M${panel.x} ${center.y}h${panel.width}`,
    `M${center.x} ${panel.y}v${panel.height}`,
    ...columns.map((x) => `M${x} ${center.y - 1.5}v3`),
    ...rows.map((y) => `M${center.x - 1.5} ${y}h3`),
  ].join('');
}

function cornerMarksPath({ x, y, width, height }: Box): string {
  const right = x + width;
  const bottom = y + height;
  return (
    `M${x} ${y + 7}V${y}H${x + 7}` +
    `M${right - 7} ${y}H${right}V${y + 7}` +
    `M${right} ${bottom - 7}V${bottom}H${right - 7}` +
    `M${x + 7} ${bottom}H${x}V${bottom - 7}`
  );
}

function hatchedCornersPath({ x, y, width, height }: Box): string {
  const leg = 18;
  const right = x + width;
  const bottom = y + height;
  return (
    `M${x} ${y}h${leg}L${x} ${y + leg}Z` +
    `M${right} ${y}h${-leg}L${right} ${y + leg}Z` +
    `M${x} ${bottom}h${leg}L${x} ${bottom - leg}Z` +
    `M${right} ${bottom}h${-leg}L${right} ${bottom - leg}Z`
  );
}

const SINE_PATH = sinePath(SINE_PANEL);
const LISSAJOUS_PATH = lissajousPath(XY_PANEL);
const HATCHED_CORNERS_PATH = hatchedCornersPath(SCREEN);
const SINE_CENTER = centerOf(SINE_PANEL);
const XY_CENTER = centerOf(XY_PANEL);

const SCREWS: readonly Point[] = [
  { x: 8.5, y: 8.5 },
  { x: VIEW_WIDTH - 8.5, y: 8.5 },
  { x: 8.5, y: VIEW_HEIGHT - 8.5 },
  { x: VIEW_WIDTH - 8.5, y: VIEW_HEIGHT - 8.5 },
];

function ScopePanel({ box, rasterId }: { readonly box: Box; readonly rasterId: string }): ReactElement {
  return (
    <>
      <rect {...box} fill={COLOR.panel} />
      <rect {...box} fill={`url(#${rasterId})`} />
      <path d={graticulePath(box)} fill="none" stroke={COLOR.phosphor} strokeWidth={0.5} opacity={0.22} />
      <path d={axisPath(box)} fill="none" stroke={COLOR.phosphor} strokeWidth={0.6} opacity={0.5} />
      <path d={cornerMarksPath(box)} fill="none" stroke={COLOR.phosphor} strokeWidth={1.25} />
    </>
  );
}

/** Layered strokes imitate phosphor bloom without an SVG filter. */
function PhosphorTrace({ pathId }: { readonly pathId: string }): ReactElement {
  const href = `#${pathId}`;
  return (
    <g fill="none" stroke={COLOR.phosphor} strokeLinejoin="round">
      <use href={href} strokeWidth={6} opacity={0.12} />
      <use href={href} strokeWidth={3.5} opacity={0.24} />
      <use href={href} strokeWidth={1.5} />
    </g>
  );
}

function SignalIndicator({
  signal,
  copy,
}: {
  readonly signal: Signal;
  readonly copy: SignalCopy;
}): ReactElement {
  const { x, width, level, color } = signal;
  const iconTransform = `translate(${x + 12} ${SIGNAL_Y + SIGNAL_HEIGHT / 2})`;
  const barsX = x + width - 6 - BARS_WIDTH;
  const barsBottom = SIGNAL_Y + 20;

  return (
    <g data-signal={signal.key} data-level={level}>
      <rect
        x={x}
        y={SIGNAL_Y}
        width={width}
        height={SIGNAL_HEIGHT}
        rx={3}
        fill={COLOR.panel}
        stroke={color}
        strokeOpacity={0.55}
        strokeWidth={0.75}
      />
      <path d={signal.outline} transform={iconTransform} fill="none" stroke={color} strokeWidth={1.1} />
      <path
        d={signal.glyph}
        transform={iconTransform}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text x={x + 22} y={SIGNAL_Y + 11} fontSize={7} fill={COLOR.mutedText}>
        {copy.label}
      </text>
      <text x={x + 22} y={SIGNAL_Y + 20.5} fontSize={8} fontWeight={700} fill={color}>
        {copy.value}
      </text>
      {BAR_HEIGHTS.map((height, index) => {
        const lit = index < level;
        return (
          <rect
            key={height}
            data-bar={lit ? 'lit' : 'unlit'}
            x={barsX + index * BAR_STEP}
            y={barsBottom - height}
            width={BAR_WIDTH}
            height={height}
            fill={lit ? color : 'none'}
            stroke={lit ? color : COLOR.unlit}
            strokeWidth={0.75}
          />
        );
      })}
    </g>
  );
}

/** Static stand-in for a 3D CRT test when no WebGL context is available. */
export function SignalPlate({ lang }: SignalPlateProps): ReactElement {
  // React's id punctuation varies by version; keep it safe inside url(#...).
  const uid = `signal-plate-${useId().replace(/[^A-Za-z0-9_-]/g, '_')}`;
  const ids = {
    title: `${uid}-title`,
    description: `${uid}-description`,
    metal: `${uid}-metal`,
    inset: `${uid}-inset`,
    screen: `${uid}-screen`,
    screenClip: `${uid}-screen-clip`,
    raster: `${uid}-raster`,
    scanlines: `${uid}-scanlines`,
    hatch: `${uid}-hatch`,
    sine: `${uid}-sine`,
    lissajous: `${uid}-lissajous`,
  };
  const copy = COPY[lang];
  const signalSummary = SIGNALS.map(
    ({ key, level }) => `${copy.signals[key].spoken} (${level}/${BAR_HEIGHTS.length})`,
  ).join(', ');

  return (
    <svg
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      role="img"
      lang={lang}
      aria-labelledby={ids.title}
      aria-describedby={ids.description}
      fontFamily={FONT_FAMILY}
      style={{ display: 'block', width: '100%', height: 'auto' }}
    >
      <title id={ids.title}>{copy.title}</title>
      <desc id={ids.description}>{`${copy.description} ${signalSummary}.`}</desc>

      <defs>
        <linearGradient id={ids.metal} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E3EAF0" />
          <stop offset="0.22" stopColor="#8C9AA8" />
          <stop offset="0.5" stopColor="#4A5664" />
          <stop offset="0.72" stopColor="#A9B6C2" />
          <stop offset="1" stopColor="#39434F" />
        </linearGradient>
        <linearGradient id={ids.inset} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10161D" />
          <stop offset="1" stopColor="#73818F" />
        </linearGradient>
        <radialGradient id={ids.screen} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0" stopColor={COLOR.screenCenter} />
          <stop offset="1" stopColor={COLOR.screenEdge} />
        </radialGradient>
        <clipPath id={ids.screenClip}>
          <rect {...SCREEN} rx={8} />
        </clipPath>
        <pattern
          id={ids.raster}
          x={0}
          y={2}
          width={MINOR_DIVISION}
          height={MINOR_DIVISION}
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 0.25H4M0.25 0V4" stroke={COLOR.phosphor} strokeWidth={0.5} opacity={0.12} />
        </pattern>
        <pattern id={ids.scanlines} width={4} height={3} patternUnits="userSpaceOnUse">
          <path d="M0 0.5H4" stroke="#000000" strokeWidth={1} opacity={0.25} />
        </pattern>
        <pattern
          id={ids.hatch}
          width={5}
          height={5}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M1.25 0V5" stroke={COLOR.caution} strokeWidth={2.5} opacity={0.75} />
        </pattern>
        <path id={ids.sine} d={SINE_PATH} />
        <path id={ids.lissajous} d={LISSAJOUS_PATH} />
      </defs>

      <rect
        x={1}
        y={1}
        width={VIEW_WIDTH - 2}
        height={VIEW_HEIGHT - 2}
        rx={12}
        fill={`url(#${ids.metal})`}
        stroke="#1B222A"
        strokeWidth={1}
      />
      <rect
        x={2.5}
        y={2.5}
        width={VIEW_WIDTH - 5}
        height={VIEW_HEIGHT - 5}
        rx={10.5}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={0.75}
        opacity={0.4}
      />
      <rect x={11.5} y={11.5} width={337} height={213} rx={10} fill={`url(#${ids.inset})`} />
      {SCREWS.map(({ x, y }) => (
        <g key={`${x}-${y}`} stroke="#1B222A">
          <circle cx={x} cy={y} r={2.75} fill="#B7C2CC" strokeWidth={0.6} />
          <path d={`M${x - 1.6} ${y - 1.6}l3.2 3.2`} strokeWidth={0.9} />
        </g>
      ))}

      <g clipPath={`url(#${ids.screenClip})`}>
        <rect {...SCREEN} fill={`url(#${ids.screen})`} />
        <rect {...SCREEN} fill={`url(#${ids.scanlines})`} />
        <path d={HATCHED_CORNERS_PATH} fill={`url(#${ids.hatch})`} />
      </g>

      <text x={24} y={36} fontSize={10} fontWeight={700} letterSpacing={1} fill={COLOR.phosphor}>
        {copy.heading}
      </text>
      <text x={336} y={36} fontSize={8} textAnchor="end" fill={COLOR.mutedText}>
        {copy.subheading}
      </text>

      <ScopePanel box={SINE_PANEL} rasterId={ids.raster} />
      <ScopePanel box={XY_PANEL} rasterId={ids.raster} />
      <g fill="none" stroke={COLOR.caution} strokeWidth={0.75} strokeDasharray="3 3" opacity={0.75}>
        <path
          d={
            `M${SINE_PANEL.x} ${SINE_CENTER.y - AMPLITUDE}h${SINE_PANEL.width}` +
            `M${SINE_PANEL.x} ${SINE_CENTER.y + AMPLITUDE}h${SINE_PANEL.width}`
          }
        />
        <rect
          x={XY_CENTER.x - AMPLITUDE}
          y={XY_CENTER.y - AMPLITUDE}
          width={2 * AMPLITUDE}
          height={2 * AMPLITUDE}
        />
      </g>
      <PhosphorTrace pathId={ids.sine} />
      <PhosphorTrace pathId={ids.lissajous} />

      <text x={27} y={63} fontSize={7} fill={COLOR.caution}>
        +1
      </text>
      <text x={27} y={115} fontSize={7} fill={COLOR.mutedText}>
        0
      </text>
      <text x={27} y={155} fontSize={7} fill={COLOR.caution}>
        −1
      </text>
      <text x={220} y={57} fontSize={7} textAnchor="end" fill={COLOR.mutedText}>
        {copy.sine}
      </text>
      <text x={220} y={162} fontSize={7} textAnchor="end" fill={COLOR.mutedText}>
        1 CYCLE = 5 DIV
      </text>
      <text x={240} y={57} fontSize={7} fill={COLOR.mutedText}>
        XY 3:2
      </text>
      <text x={240} y={162} fontSize={7} fill={COLOR.mutedText}>
        LISSAJOUS
      </text>

      {SIGNALS.map((signal) => (
        <SignalIndicator key={signal.key} signal={signal} copy={copy.signals[signal.key]} />
      ))}
      <text x={180} y={213.5} fontSize={8} textAnchor="middle" fill={COLOR.phosphor}>
        {copy.footer}
      </text>
    </svg>
  );
}
