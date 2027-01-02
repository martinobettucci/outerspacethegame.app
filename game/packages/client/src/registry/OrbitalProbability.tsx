/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
} from 'react';
import {
  axisTicks,
  chartZRange,
  densityProfile,
  isChartable,
  logNormalQuantile,
  normalQuantile,
  relativeDensityAtZ,
  softAttenuation,
  zToDistance,
  type LogNormalParams,
  type ProfilePoint,
} from './placementOdds.js';
import './orbital-probability.css';

export type OrbitalProbabilityLang = 'fr' | 'en';

export interface OrbitalProbabilityShip {
  readonly name: string;
  readonly rangePc: number;
}

export interface OrbitalProbabilityProps {
  lang: OrbitalProbabilityLang;
  /** Median of the raw radial draw, in parsecs from the centroid. */
  medianPc: number;
  /** Standard deviation of the natural logarithm of that distance. */
  logSigma: number;
  /** Drawn as a ruler for scale. It never changes a probability. */
  ship?: OrbitalProbabilityShip | null;
  pricesAreSimulated: true;
}

const MIN_PERCENTILE = 1;
const MAX_PERCENTILE = 99;
const QUARTILES = [25, 50, 75] as const;
const GRADIENT_STEPS = 8;

interface Copy {
  readonly title: string;
  readonly subtitle: string;
  readonly slider: string;
  readonly quartiles: string;
  readonly nearer: string;
  readonly farther: string;
  readonly axis: string;
  readonly chartTitle: string;
  readonly percentile: (value: string) => string;
  readonly reading: (distance: string, near: string, far: string) => string;
  readonly chartEdge: (distance: string) => string;
  readonly facts: ReadonlyArray<{ readonly term: string; readonly text: string }>;
  readonly ship: (name: string, range: string) => string;
  readonly shipBeyond: string;
  readonly shipUnknown: (name: string) => string;
  readonly simulated: string;
  readonly unavailable: string;
}

const COPY: Record<OrbitalProbabilityLang, Copy> = {
  en: {
    title: 'Charter location odds',
    subtitle: 'Probability by distance from the current centroid of your worlds, not from any one ship.',
    slider: 'Percentile of the raw draw',
    quartiles: 'Jump to a quartile',
    nearer: 'Nearer',
    farther: 'Farther',
    axis: 'Distance from the current centroid of your worlds (pc)',
    chartTitle: 'Probability density of the raw draw by distance from the centroid of your worlds',
    percentile: (value) => `Percentile ${value}`,
    reading: (distance, near, far) =>
      `${near} of raw draws land within ${distance} of the centroid; ${far} land farther out.`,
    chartEdge: (distance) => `The chart stops at ${distance}; 0.5% of raw draws land beyond it.`,
    facts: [
      {
        term: 'Raw draw',
        text: 'This curve is the distance draw alone, before the spacing rule rejects any position. Final distances can follow a different curve.',
      },
      {
        term: 'Range not known yet',
        text: 'The draw happens before any ship range is known, so no ship influences it.',
      },
      {
        term: 'No promise',
        text: 'A percentile tells how often raw draws land at a distance. It guarantees neither a location nor that you can reach it.',
      },
    ],
    ship: (name, range) =>
      `${name}, range ${range}: a ruler laid from the centroid, for scale only. The ship may be elsewhere.`,
    shipBeyond: 'The ruler runs past the edge of the chart.',
    shipUnknown: (name) => `${name}: no usable range, so no ruler is drawn.`,
    simulated: 'Simulated prices. This panel neither quotes nor commits a purchase.',
    unavailable: 'The distance settings are invalid, so no probability can be shown.',
  },
  fr: {
    title: 'Emplacement de la charte : probabilités',
    subtitle: 'Probabilité selon la distance au barycentre actuel de vos mondes, et non à un vaisseau.',
    slider: 'Centile du tirage brut',
    quartiles: 'Aller à un quartile',
    nearer: 'Plus près',
    farther: 'Plus loin',
    axis: 'Distance au barycentre actuel de vos mondes (pc)',
    chartTitle: 'Densité de probabilité du tirage brut selon la distance au barycentre de vos mondes',
    percentile: (value) => `Centile ${value}`,
    reading: (distance, near, far) =>
      `${near} des tirages bruts tombent à moins de ${distance} du barycentre ; ${far} tombent plus loin.`,
    chartEdge: (distance) =>
      `Le graphique s’arrête à ${distance} ; 0,5\u00a0% des tirages bruts tombent au-delà.`,
    facts: [
      {
        term: 'Tirage brut',
        text: 'Cette courbe décrit le seul tirage de distance, avant que la règle d’espacement n’écarte des positions. Les distances finales peuvent suivre une autre courbe.',
      },
      {
        term: 'Portée encore inconnue',
        text: 'Le tirage a lieu avant que la portée d’un vaisseau soit connue : aucun vaisseau ne l’influence.',
      },
      {
        term: 'Aucune promesse',
        text: 'Un centile indique la fréquence des tirages bruts à une distance. Il ne garantit ni un emplacement, ni la possibilité de l’atteindre.',
      },
    ],
    ship: (name, range) =>
      `${name}, portée ${range} : une règle posée depuis le barycentre, pour l’échelle seulement. Le vaisseau peut être ailleurs.`,
    shipBeyond: 'La règle dépasse le bord du graphique.',
    shipUnknown: (name) => `${name} : portée inexploitable, aucune règle n’est tracée.`,
    simulated: 'Prix simulés. Ce panneau ne propose ni n’engage aucun achat.',
    unavailable: 'Les paramètres de distance sont invalides : aucune probabilité ne peut être affichée.',
  },
};

interface Formatters {
  readonly integer: (value: number) => string;
  readonly percent: (percentile: number) => string;
  readonly distance: (valuePc: number) => string;
  readonly tick: (valuePc: number, step: number) => string;
}

function createFormatters(lang: OrbitalProbabilityLang): Formatters {
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const integer = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const oneDecimal = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const twoDecimals = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const small = new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 });
  const compact = new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumSignificantDigits: 3,
  });

  const distanceFormat = (value: number): Intl.NumberFormat => {
    if (value >= 1000) return integer;
    if (value >= 100) return oneDecimal;
    return value >= 1 ? twoDecimals : small;
  };

  return {
    integer: (value) => integer.format(value),
    percent: (percentile) => percent.format(percentile / 100),
    distance: (value) => `${distanceFormat(value).format(value)}\u00a0pc`,
    tick: (value, step) => {
      if (value >= 10_000) return compact.format(value);
      const decimals = Math.min(20, Math.max(0, -Math.floor(Math.log10(step))));
      return new Intl.NumberFormat(locale, { maximumFractionDigits: decimals }).format(value);
    },
  };
}

function clampPercentile(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(MAX_PERCENTILE, Math.max(MIN_PERCENTILE, Math.round(value)));
}

type FractionStyle = CSSProperties & { '--op-fraction': number };

/** Position along the slider, from 0 at percentile 1 to 1 at percentile 99. */
function fractionStyle(percentile: number): FractionStyle {
  return {
    '--op-fraction': (percentile - MIN_PERCENTILE) / (MAX_PERCENTILE - MIN_PERCENTILE),
  };
}

type Project = (point: ProfilePoint) => string;

function linePath(points: readonly ProfilePoint[], project: Project): string {
  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${project(point)}`).join('');
}

/** Closes a profile down to the baseline. */
function areaPath(points: readonly ProfilePoint[], project: Project): string {
  const first = points.at(0);
  const last = points.at(-1);
  if (first === undefined || last === undefined) return '';
  const start = project({ distancePc: first.distancePc, relativeDensity: 0 });
  const end = project({ distancePc: last.distancePc, relativeDensity: 0 });
  return `M${start}${points.map((point) => `L${project(point)}`).join('')}L${end}Z`;
}

const GRADIENT_INDICES = Array.from({ length: GRADIENT_STEPS + 1 }, (_, index) => index);

interface ProbabilityChartProps {
  readonly params: LogNormalParams;
  readonly percentile: number;
  readonly rulerPc: number | null;
  readonly title: string;
  readonly description: string;
  readonly format: Formatters;
}

function ProbabilityChart({
  params,
  percentile,
  rulerPc,
  title,
  description,
  format,
}: ProbabilityChartProps): ReactElement {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const frameRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(480);

  // One SVG unit per CSS pixel, so that text keeps its size on narrow panels.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (frame === null) return undefined;
    const update = (measured: number): void => {
      if (measured > 0) setWidth(Math.round(measured));
    };
    update(frame.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => update(frame.clientWidth));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  const narrow = width < 380;
  const left = 12;
  const right = Math.max(left + 1, width - 12);
  const top = 32;
  const baseline = top + (narrow ? 112 : 148);
  const rulerY = baseline + 36;
  const height = baseline + (rulerPc === null ? 28 : 48);

  const range = chartZRange(params);
  const maxPc = zToDistance(range.max, params);
  const selectedZ = normalQuantile(percentile / 100);
  const selectedPc = zToDistance(selectedZ, params);

  const toX = (distancePc: number): number => left + (distancePc / maxPc) * (right - left);
  const toY = (relativeDensity: number): number => baseline - relativeDensity * (baseline - top);
  const project: Project = (point) =>
    `${toX(point.distancePc).toFixed(2)} ${toY(point.relativeDensity).toFixed(2)}`;

  const curve = densityProfile(params, range.min, range.max, 160);
  const near = densityProfile(params, range.min, selectedZ, 96);
  const remote = densityProfile(params, selectedZ, range.max, 96);
  const ticks = axisTicks(maxPc, narrow ? 4 : 7);

  const crossX = toX(selectedPc);
  const crossY = toY(relativeDensityAtZ(selectedZ, params.logSigma));
  const labelOnLeft = crossX > width / 2;
  const rulerBeyond = rulerPc !== null && rulerPc > maxPc;
  const rulerEnd = rulerPc === null ? left : toX(Math.min(rulerPc, maxPc));

  return (
    <div className="orbital-probability__frame" ref={frameRef}>
      <svg
        className="orbital-probability__chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={`${id}-title ${id}-desc`}
      >
        <title id={`${id}-title`}>{title}</title>
        <desc id={`${id}-desc`}>{description}</desc>
        <defs>
          {(['near', 'remote'] as const).map((side) => (
            <linearGradient
              key={side}
              id={`${id}-${side}`}
              gradientUnits="userSpaceOnUse"
              x1={0}
              x2={0}
              y1={baseline}
              y2={top}
            >
              {GRADIENT_INDICES.map((index) => {
                const t = index / GRADIENT_STEPS;
                return (
                  <stop
                    key={index}
                    className={`orbital-probability__stop-${side}`}
                    offset={t}
                    stopOpacity={0.24 + 0.4 * softAttenuation(t)}
                  />
                );
              })}
            </linearGradient>
          ))}
          <linearGradient id={`${id}-halo`}>
            {GRADIENT_INDICES.map((index) => {
              const t = index / GRADIENT_STEPS;
              return (
                <stop
                  key={index}
                  className="orbital-probability__stop-halo"
                  offset={t}
                  stopOpacity={0.36 * softAttenuation(2 * t - 1)}
                />
              );
            })}
          </linearGradient>
          <pattern
            id={`${id}-hatch`}
            width={7}
            height={7}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line className="orbital-probability__hatch" x1={0} x2={0} y1={0} y2={7} />
          </pattern>
        </defs>

        <path d={areaPath(near, project)} fill={`url(#${id}-near)`} />
        <path d={areaPath(remote, project)} fill={`url(#${id}-remote)`} />
        <path d={areaPath(remote, project)} fill={`url(#${id}-hatch)`} />
        <path className="orbital-probability__curve" d={linePath(curve, project)} />

        <line className="orbital-probability__baseline" x1={left} x2={right} y1={baseline} y2={baseline} />
        {ticks.values.map((value) => {
          const x = toX(value);
          const anchor = x < left + 14 ? 'start' : x > right - 14 ? 'end' : 'middle';
          return (
            <g key={value}>
              <line
                className="orbital-probability__tick-shadow"
                x1={x + 1}
                x2={x + 1}
                y1={baseline + 1}
                y2={baseline + 8}
              />
              <line
                className="orbital-probability__tick-light"
                x1={x}
                x2={x}
                y1={baseline}
                y2={baseline + 7}
              />
              <text
                className="orbital-probability__tick-label"
                x={x}
                y={baseline + 21}
                textAnchor={anchor}
              >
                {format.tick(value, ticks.step)}
              </text>
            </g>
          );
        })}

        {rulerPc !== null && (
          <g className="orbital-probability__ruler">
            <line x1={left} x2={rulerEnd} y1={rulerY} y2={rulerY} />
            <line x1={left} x2={left} y1={rulerY - 5} y2={rulerY + 5} />
            {rulerBeyond ? (
              <path
                d={`M${rulerEnd - 6} ${rulerY - 5}L${rulerEnd} ${rulerY}L${rulerEnd - 6} ${rulerY + 5}`}
              />
            ) : (
              <line x1={rulerEnd} x2={rulerEnd} y1={rulerY - 5} y2={rulerY + 5} />
            )}
          </g>
        )}

        <rect x={crossX - 18} y={8} width={36} height={baseline - 8} fill={`url(#${id}-halo)`} />
        <g className="orbital-probability__crosshair">
          <line x1={crossX} x2={crossX} y1={8} y2={baseline} />
          <line x1={crossX - 9} x2={crossX + 9} y1={crossY} y2={crossY} />
          <circle cx={crossX} cy={crossY} r={4} />
        </g>
        <text
          className="orbital-probability__cross-label"
          x={crossX + (labelOnLeft ? -9 : 9)}
          y={19}
          textAnchor={labelOnLeft ? 'end' : 'start'}
        >
          {format.distance(selectedPc)}
        </text>
      </svg>
    </div>
  );
}

/**
 * Preview of a charter's raw placement draw. The selected percentile is local
 * state: the console reads odds and triggers no game action.
 */
export function OrbitalProbability({
  lang,
  medianPc,
  logSigma,
  ship = null,
  pricesAreSimulated,
}: OrbitalProbabilityProps): ReactElement {
  const id = useId();
  const [percentile, setPercentile] = useState(50);
  const format = useMemo(() => createFormatters(lang), [lang]);
  const copy = COPY[lang];
  const params: LogNormalParams = { medianPc, logSigma };
  const available = isChartable(params);

  const header = (
    <header className="orbital-probability__header">
      <h3 id={`${id}-heading`} className="orbital-probability__title">
        {copy.title}
      </h3>
      <p className="orbital-probability__subtitle">{copy.subtitle}</p>
    </header>
  );
  const simulatedNote = pricesAreSimulated ? (
    <p className="orbital-probability__simulated">{copy.simulated}</p>
  ) : null;

  if (!available) {
    return (
      <section className="orbital-probability" lang={lang} aria-labelledby={`${id}-heading`}>
        <div className="orbital-probability__body">
          {header}
          <p className="orbital-probability__unavailable" role="status">
            {copy.unavailable}
          </p>
          {simulatedNote}
        </div>
      </section>
    );
  }

  const range = chartZRange(params);
  const maxPc = zToDistance(range.max, params);
  const distance = format.distance(logNormalQuantile(percentile / 100, params));
  const nearShare = format.percent(percentile);
  const farShare = format.percent(100 - percentile);
  const reading = copy.reading(distance, nearShare, farShare);
  const edge = copy.chartEdge(format.distance(maxPc));

  const rulerPc = ship !== null && Number.isFinite(ship.rangePc) && ship.rangePc > 0 ? ship.rangePc : null;
  let shipNote: string | null = null;
  if (ship !== null) {
    if (rulerPc === null) {
      shipNote = copy.shipUnknown(ship.name);
    } else {
      const note = copy.ship(ship.name, format.distance(rulerPc));
      shipNote = rulerPc > maxPc ? `${note} ${copy.shipBeyond}` : note;
    }
  }

  return (
    <section className="orbital-probability" lang={lang} aria-labelledby={`${id}-heading`}>
      <div className="orbital-probability__body">
        {header}

        <figure className="orbital-probability__figure">
          <ProbabilityChart
            params={params}
            percentile={percentile}
            rulerPc={rulerPc}
            title={copy.chartTitle}
            description={[reading, edge, shipNote].filter((part) => part !== null).join(' ')}
            format={format}
          />
          <figcaption className="orbital-probability__caption">{copy.axis}</figcaption>
        </figure>

        <dl className="orbital-probability__shares">
          <div className="orbital-probability__share orbital-probability__share--near">
            <dt>{copy.nearer}</dt>
            <dd>{nearShare}</dd>
          </div>
          <div className="orbital-probability__share orbital-probability__share--remote">
            <dt>{copy.farther}</dt>
            <dd>{farShare}</dd>
          </div>
        </dl>

        <div className="orbital-probability__control">
          <div className="orbital-probability__control-head">
            <label htmlFor={`${id}-slider`}>{copy.slider}</label>
            <span className="orbital-probability__value" aria-hidden="true">
              {format.integer(percentile)}
            </span>
          </div>
          <input
            id={`${id}-slider`}
            className="orbital-probability__slider"
            type="range"
            min={MIN_PERCENTILE}
            max={MAX_PERCENTILE}
            step={1}
            value={percentile}
            style={fractionStyle(percentile)}
            aria-valuetext={`${copy.percentile(format.integer(percentile))}, ${distance}`}
            aria-describedby={`${id}-reading`}
            onChange={(event) => setPercentile(clampPercentile(event.currentTarget.valueAsNumber))}
          />
          <div className="orbital-probability__quartiles" role="group" aria-label={copy.quartiles}>
            {QUARTILES.map((quartile) => (
              <button
                key={quartile}
                type="button"
                className="orbital-probability__quartile"
                style={fractionStyle(quartile)}
                aria-pressed={percentile === quartile}
                onClick={() => setPercentile(quartile)}
              >
                {format.percent(quartile)}
                <span className="orbital-probability__sr-only">
                  {`, ${format.distance(logNormalQuantile(quartile / 100, params))}`}
                </span>
              </button>
            ))}
          </div>
        </div>

        <p id={`${id}-reading`} className="orbital-probability__reading">
          {reading}
        </p>

        <dl className="orbital-probability__facts">
          {copy.facts.map((fact) => (
            <div key={fact.term}>
              <dt>{fact.term}</dt>
              <dd>{fact.text}</dd>
            </div>
          ))}
        </dl>

        {shipNote !== null && <p className="orbital-probability__ship">{shipNote}</p>}
        <p className="orbital-probability__edge">{edge}</p>
        {simulatedNote}
      </div>
    </section>
  );
}
