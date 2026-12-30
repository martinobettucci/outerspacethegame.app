/** @spec docs/BACKLOG.md#O2-57 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.218 | docs/MANUAL_PLAN.md §10.196 */
/** @spec docs/BACKLOG.md#O1-71 | docs/GAME_BOOK.md §10 | docs/DESIGN_SYSTEM_APP.md §14.98 | docs/MANUAL_PLAN.md §10.80 */
/** @spec docs/BACKLOG.md#O1-50 | docs/DESIGN_SYSTEM_APP.md §§5, 14.81 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
import { peoplePlural } from '@atg/shared';
import { needsLabels } from '../i18n/needsLabels';
import { statsLabels } from '../i18n/statsLabels';
import { formatPeople } from '../i18n/displayUnits';
import { useId } from 'react';
import './sustainPanel.css';

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type SustainLang = 'fr' | 'en';
export type SustainGood = 'water' | 'food' | 'oxygen' | 'cells' | 'parts';

/** Total demand for one day, in tonnes, for ALL residents together. */
export interface SustainDemand {
  forgedOnly?: boolean;
  cellsT?: number;
  partsT?: number;
  waterT: number;
  foodT: number;
  oxygenT: number;
}

export interface SustainInput {
  /** True when the outside air cannot be breathed. */
  hostile: boolean;
  cellsT?: number;
  partsT?: number;
  waterT: number;
  foodT: number;
  oxygenT: number;
  /** Extra oxygen spent once per day, on hostile worlds only. */
  overheadT: number;
  day: SustainDemand;
}

export interface SustainPanelProps extends SustainInput {
  lang: SustainLang;
  /** Shown in the header only: `day` already covers the whole population. */
  residents: number;
}

/**
 * - `short`: less than one full day in reserve
 * - `covered`: at least one full day in reserve
 * - `idle`: nothing is consumed
 * - `breathable`: oxygen on a world with breathable air
 * - `unknown`: the demand is not a usable number, so nothing can be promised
 */
export type SustainLineStatus = 'short' | 'covered' | 'idle' | 'breathable' | 'unknown';

export interface SustainLine {
  good: SustainGood;
  /** Usable stock. An unreadable stock counts as zero. */
  stockT: number;
  stockReadable: boolean;
  /** Demand for one day, overhead included; null when unreadable. */
  needT: number | null;
  /** Tonnes missing to reach one full day; zero when covered or not required. */
  shortfallT: number;
  /** Stock expressed in days, fractional; null when no usable demand exists. */
  coverage: number | null;
  /** Whole days supported; null when no usable demand exists. */
  fullDays: number | null;
  status: SustainLineStatus;
}

export interface SustainSummary {
  /** The three original readings, then the cells and parts when read separately. */
  lines: readonly [SustainLine, SustainLine, SustainLine, ...SustainLine[]];
  /** Whole days supported by every required good; null when idle or unknown. */
  fullDays: number | null;
  /** Lowest coverage among goods with a usable demand; null when there are none. */
  coverage: number | null;
  /** Goods that run out first. Ties are all listed. Empty when idle or unknown. */
  limiting: readonly SustainGood[];
  status: 'short' | 'covered' | 'idle' | 'unknown';
}

/* -------------------------------------------------------------------------- */
/* Derivation                                                                 */
/* -------------------------------------------------------------------------- */

/** One milligram: anything smaller is arithmetic residue, not cargo. */
const MASS_EPSILON_T = 1e-9;
const RELATIVE_TOLERANCE = 1e-9;
const MAX_SNAP_DISTANCE = 1e-6;

/** Returns a non-negative quantity, or null when the reading is unusable. */
function readQuantity(value: number): number | null {
  if (!Number.isFinite(value) || value < -MASS_EPSILON_T) return null;
  return value <= MASS_EPSILON_T ? 0 : value;
}

/** Absorbs floating-point noise: 2.9999999999999996 becomes 3, 2.999 is kept. */
function snapToInteger(value: number): number {
  const nearest = Math.round(value);
  const tolerance = Math.min(MAX_SNAP_DISTANCE, RELATIVE_TOLERANCE * Math.max(1, Math.abs(value)));
  return Math.abs(value - nearest) <= tolerance ? nearest : value;
}

function floorDays(value: number): number {
  return Math.min(Number.MAX_SAFE_INTEGER, Math.floor(snapToInteger(value)));
}

function oxygenNeed(input: SustainInput): number | null {
  const breathing = readQuantity(input.day.oxygenT);
  const overhead = readQuantity(input.overheadT);
  if (breathing === null || overhead === null) return null;
  return readQuantity(breathing + overhead);
}

function deriveLine(good: SustainGood, rawStockT: number, needT: number | null): SustainLine {
  const reading = readQuantity(rawStockT);
  const base = {
    good,
    stockT: reading ?? 0,
    stockReadable: reading !== null,
    needT,
    shortfallT: 0,
    coverage: null,
    fullDays: null,
  };
  if (needT === null) return { ...base, status: 'unknown' };
  if (needT === 0) return { ...base, status: 'idle' };

  const coverage = base.stockT / needT;
  const fullDays = floorDays(coverage);
  // Status and shortfall both follow fullDays, so they can never disagree.
  return fullDays >= 1
    ? { ...base, coverage, fullDays, status: 'covered' }
    : { ...base, coverage, fullDays, shortfallT: needT - base.stockT, status: 'short' };
}

/**
 * Derives per-good shortfalls and the number of whole days the reserves support.
 *
 * Unreadable stocks (NaN, infinite, negative) count as empty. Unreadable demands
 * make the overall result `unknown` instead of silently passing as zero demand.
 */
export function deriveSustain(input: SustainInput): SustainSummary {
  const water = deriveLine('water', input.waterT, readQuantity(input.day.waterT));
  const food = deriveLine('food', input.foodT, readQuantity(input.day.foodT));
  const oxygen: SustainLine = input.hostile
    ? deriveLine('oxygen', input.oxygenT, oxygenNeed(input))
    : { ...deriveLine('oxygen', input.oxygenT, 0), status: 'breathable' };
  const extras: SustainLine[] = [];
  if (input.day.forgedOnly) {
    if (input.cellsT != null && input.day.cellsT != null)
      extras.push(deriveLine('cells', input.cellsT, readQuantity(input.day.cellsT)));
    if (input.partsT != null && input.day.partsT != null)
      extras.push(deriveLine('parts', input.partsT, readQuantity(input.day.partsT)));
  }
  const lines = [water, food, oxygen, ...extras] as const;

  let coverage: number | null = null;
  let fullDays: number | null = null;
  for (const line of lines) {
    // Spare parts slow wear. They do not set the day the Forged stop.
    if (line.good === 'parts' || line.coverage === null || line.fullDays === null) continue;
    coverage = coverage === null ? line.coverage : Math.min(coverage, line.coverage);
    fullDays = fullDays === null ? line.fullDays : Math.min(fullDays, line.fullDays);
  }

  if (lines.some((line) => line.good !== 'parts' && line.status === 'unknown')) {
    return { lines, fullDays: null, coverage, limiting: [], status: 'unknown' };
  }
  if (coverage === null || fullDays === null) {
    return { lines, fullDays: null, coverage: null, limiting: [], status: 'idle' };
  }

  const threshold = coverage + RELATIVE_TOLERANCE * Math.max(1, coverage);
  const limiting = lines
    .filter((line) => line.good !== 'parts' && line.coverage !== null && line.coverage <= threshold)
    .map((line) => line.good);
  return { lines, fullDays, coverage, limiting, status: fullDays >= 1 ? 'covered' : 'short' };
}

/* -------------------------------------------------------------------------- */
/* Tape scale                                                                 */
/* -------------------------------------------------------------------------- */

export interface TapeScale {
  /** Days shown across the full tape. */
  span: number;
  /** Days between two printed numerals. */
  step: number;
}

const SHORTEST_SCALE: TapeScale = { span: 2, step: 1 };
const LONGEST_SCALE: TapeScale = { span: 100, step: 20 };
const TAPE_SCALES: readonly TapeScale[] = [
  SHORTEST_SCALE,
  { span: 5, step: 1 },
  { span: 10, step: 2 },
  { span: 30, step: 5 },
  LONGEST_SCALE,
];

/**
 * Picks the scale shared by the three tapes from the lowest coverage. Below one
 * day the tape spans two days, which keeps the missing part large and readable.
 */
export function pickTapeScale(coverage: number | null): TapeScale {
  if (coverage === null) return SHORTEST_SCALE;
  return TAPE_SCALES.find((scale) => coverage < scale.span) ?? LONGEST_SCALE;
}

/** Numerals printed on the tape. Day one is excluded: it has its own marker. */
export function tapeTicks(scale: TapeScale): number[] {
  const ticks: number[] = [];
  for (let day = scale.step; day < scale.span; day += scale.step) {
    if (day !== 1) ticks.push(day);
  }
  return ticks;
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 10_000) / 100}%`;
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                       */
/* -------------------------------------------------------------------------- */

interface SustainCopy {
  title: string;
  hostile: string;
  breathable: string;
  goods: Record<SustainGood, string>;
  available: string;
  need: string;
  perDay: string;
  dayShort: string;
  dayOne: string;
  dayMany: string;
  residentOne: string;
  residentMany: string;
  unload: string;
  forOneDay: string;
  orders: Record<Exclude<SustainLineStatus, 'short'>, string>;
  limiting: string;
  fullDays: string;
  noLimiting: string;
  noLimit: string;
  badReading: string;
}

const COPY: Record<SustainLang, SustainCopy> = {
  en: {
    title: 'Vital reserves',
    hostile: 'Hostile',
    breathable: 'Breathable',
    goods: { water: 'Water', food: 'Rations', oxygen: 'O₂', cells: statsLabels.en.supply.cells, parts: statsLabels.en.supply.parts },
    available: 'Available',
    need: 'Need',
    perDay: 'per day',
    dayShort: 'd',
    dayOne: 'day',
    dayMany: 'days',
    residentOne: 'resident',
    residentMany: 'residents',
    unload: 'To unload',
    forOneDay: 'for one day',
    orders: {
      covered: 'Covered',
      idle: 'No demand',
      breathable: 'Open air',
      unknown: 'Bad reading',
    },
    limiting: 'Limiting',
    fullDays: 'Full days',
    noLimiting: 'None',
    noLimit: 'No limit',
    badReading: 'Demand unreadable',
  },
  fr: {
    title: 'Réserves vitales',
    hostile: 'Hostile',
    breathable: 'Respirable',
    goods: { water: 'Eau', food: 'Rations', oxygen: 'O₂', cells: statsLabels.fr.supply.cells, parts: statsLabels.fr.supply.parts },
    available: 'Disponible',
    need: 'Besoin',
    perDay: 'par jour',
    dayShort: 'j',
    dayOne: 'jour',
    dayMany: 'jours',
    residentOne: 'résident',
    residentMany: 'résidents',
    unload: 'À décharger',
    forOneDay: 'pour un jour',
    orders: {
      covered: 'Couvert',
      idle: 'Sans besoin',
      breathable: 'Air ambiant',
      unknown: 'Illisible',
    },
    limiting: 'Limitant',
    fullDays: 'Jours pleins',
    noLimiting: 'Aucun',
    noLimit: 'Sans limite',
    badReading: 'Besoin illisible',
  },
};

/* -------------------------------------------------------------------------- */
/* Formatting                                                                 */
/* -------------------------------------------------------------------------- */

const NBSP = '\u00a0';
const NO_READING = '\u2014';
const MAX_DISPLAYED_DAYS = 9_999;

const NUMBERS: Record<SustainLang, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }),
};

interface MassUnit {
  symbol: string;
  perTonne: number;
  /** A rounded amount at or above this limit moves on to the next unit. */
  limit: number;
}

const MASS_UNITS: readonly MassUnit[] = [
  { symbol: 'g', perTonne: 1e6, limit: 1_000 },
  { symbol: 'kg', perTonne: 1e3, limit: 1_000 },
  { symbol: 'T', perTonne: 1, limit: 10_000 },
  { symbol: 'kT', perTonne: 1e-3, limit: 10_000 },
  { symbol: 'MT', perTonne: 1e-6, limit: 1_000_000 },
];

function decimalsFor(amount: number, symbol: string): number {
  if (symbol === 'g' || amount >= 100) return 0;
  return amount >= 10 ? 1 : 2;
}

/**
 * Formats tonnes with a suitable unit, keeping about three significant digits.
 * Use `up` for amounts to deliver, so the printed figure is always sufficient.
 */
export function formatMass(
  tonnes: number,
  lang: SustainLang,
  rounding: 'nearest' | 'up' = 'nearest',
): string {
  const value = readQuantity(tonnes);
  if (value === null) return NO_READING;
  if (value === 0) return `0${NBSP}kg`;

  for (const { symbol, perTonne, limit } of MASS_UNITS) {
    const raw = value * perTonne;
    const factor = 10 ** decimalsFor(raw, symbol);
    const scaled = snapToInteger(raw * factor);
    const amount = (rounding === 'up' ? Math.ceil(scaled) : Math.round(scaled)) / factor;
    if (amount >= limit) continue;
    if (amount === 0) return `<${NBSP}1${NBSP}g`;
    return `${NUMBERS[lang].format(amount)}${NBSP}${symbol}`;
  }
  return `>${NBSP}${NUMBERS[lang].format(999_999)}${NBSP}MT`;
}

function isSingular(count: number, lang: SustainLang): boolean {
  return lang === 'fr' ? count < 2 : count === 1;
}

/** Formats whole days, rounding down: "3 days" / "3 jours", or "3 d" / "3 j". */
export function formatDays(
  days: number | null,
  lang: SustainLang,
  style: 'long' | 'short' = 'long',
): string {
  if (days === null || !Number.isFinite(days) || days < 0) return NO_READING;
  const whole = floorDays(days);
  const count =
    whole > MAX_DISPLAYED_DAYS
      ? `${NUMBERS[lang].format(MAX_DISPLAYED_DAYS)}+`
      : NUMBERS[lang].format(whole);
  const { dayShort, dayOne, dayMany } = COPY[lang];
  const unit = style === 'short' ? dayShort : isSingular(whole, lang) ? dayOne : dayMany;
  return `${count}${NBSP}${unit}`;
}

export function formatResidents(residents: number, lang: SustainLang): string {
  const { residentOne, residentMany } = COPY[lang];
  if (!Number.isFinite(residents) || residents < 0) return `${NO_READING}${NBSP}${residentMany}`;
  const noun = peoplePlural(residents, lang) ? residentMany : residentOne;
  return `${formatPeople(lang, residents)}${NBSP}${noun}`;
}

/* -------------------------------------------------------------------------- */
/* Rendering                                                                  */
/* -------------------------------------------------------------------------- */

/** Decorative: every value it shows is also available as text in the row. */
function Tape({ line, scale }: { line: SustainLine; scale: TapeScale }) {
  const { coverage } = line;
  if (coverage === null) return <div className="sust-tape sust-tape--off" aria-hidden="true" />;

  const oneDay = 1 / scale.span;
  const fill = Math.min(coverage, scale.span) / scale.span;
  return (
    <div className="sust-tape" aria-hidden="true">
      <span className="sust-band sust-band--day" style={{ width: percent(Math.min(fill, oneDay)) }} />
      {fill > oneDay && (
        <span
          className="sust-band sust-band--beyond"
          style={{ left: percent(oneDay), width: percent(fill - oneDay) }}
        />
      )}
      {line.status === 'short' && (
        <span className="sust-gap" style={{ left: percent(fill), width: percent(oneDay - fill) }} />
      )}
      {tapeTicks(scale).map((day) => (
        <span key={day} className="sust-tick" style={{ left: percent(day / scale.span) }}>
          {day}
        </span>
      ))}
      <span className="sust-daymark" style={{ left: percent(oneDay) }} />
      {coverage > scale.span && <span className="sust-more">»</span>}
    </div>
  );
}

function Order({ line, lang }: { line: SustainLine; lang: SustainLang }) {
  const copy = COPY[lang];
  if (line.status === 'short') {
    return (
      <div className="sust-order sust-order--short">
        <span className="sust-caption">
          {copy.unload}
          <span className="sust-sr"> {copy.forOneDay}</span>
        </span>{' '}
        <strong className="sust-order-value">
          <span aria-hidden="true">▼</span> {formatMass(line.shortfallT, lang, 'up')}
        </strong>
      </div>
    );
  }
  return (
    <div className={`sust-order sust-order--${line.status}`}>
      <span className="sust-caption">{copy.orders[line.status]}</span>{' '}
      <span className="sust-order-value">{formatDays(line.fullDays, lang, 'short')}</span>
    </div>
  );
}

function Row({ line, scale, lang, name }: { line: SustainLine; scale: TapeScale; lang: SustainLang; name: string }) {
  const copy = COPY[lang];
  const needT = line.status === 'breathable' ? null : line.needT;
  return (
    <li className={`sust-row sust-row--${line.status}`}>
      <span className="sust-name">{name}</span>{' '}
      <div className="sust-main">
        <div className="sust-figures">
          <span className="sust-figure">
            <span className="sust-tag">{copy.available}</span>{' '}
            <span className="sust-value">
              {line.stockReadable ? formatMass(line.stockT, lang) : NO_READING}
            </span>
          </span>{' '}
          <span className="sust-figure sust-figure--need">
            <span className="sust-tag">{copy.need}</span>{' '}
            <span className="sust-value">
              {needT === null ? (
                NO_READING
              ) : (
                <>
                  {formatMass(needT, lang)}
                  <span aria-hidden="true">/{copy.dayShort}</span>
                  <span className="sust-sr"> {copy.perDay}</span>
                </>
              )}
            </span>
          </span>
        </div>
        <Tape line={line} scale={scale} />
      </div>{' '}
      <Order line={line} lang={lang} />
    </li>
  );
}

function limitingLabel(summary: SustainSummary, copy: SustainCopy): string {
  if (summary.status === 'unknown') return copy.badReading;
  if (summary.status === 'idle') return copy.noLimiting;
  return summary.limiting.map((good) => copy.goods[good]).join(' + ');
}

export function SustainPanel({ lang, residents, ...reserves }: SustainPanelProps) {
  const titleId = useId();
  const { forgedOnly } = reserves.day;
  const base = COPY[lang];
  const copy = forgedOnly ? { ...base, title: needsLabels[lang].chassis, goods: { ...base.goods, water: needsLabels[lang].coolant } } : base;
  const summary = deriveSustain(reserves);
  const lines = summary.lines.filter(line => !forgedOnly || (line.status !== 'idle' && line.status !== 'breathable'));
  const scale = pickTapeScale(summary.coverage);

  return (
    <section className={`sust-panel sust-panel--${summary.status}`} aria-labelledby={titleId} lang={lang}
      data-supplies={forgedOnly ? 'forged' : undefined}>
      <div className="sust-head">
        <span className="sust-title" id={titleId}>
          {copy.title}
        </span>{' '}
        <span className="sust-crew">{formatResidents(residents, lang)}</span>{' '}
        {!forgedOnly && <span className={`sust-env sust-env--${reserves.hostile ? 'hostile' : 'breathable'}`}>
          {reserves.hostile ? copy.hostile : copy.breathable}
        </span>}
      </div>
      {/* The explicit role keeps list semantics in Safari once bullets are removed. */}
      <ul className="sust-rows" role="list">
        {lines.map((line) => (
          <Row key={line.good} name={copy.goods[line.good]} line={line} scale={scale} lang={lang} />
        ))}
      </ul>
      {forgedOnly && lines.some(line => (line.good === 'water' || line.good === 'cells') && line.status === 'short') &&
        <p>{needsLabels[lang].standby}</p>}
      {forgedOnly && lines.some(line => line.good === 'parts' && line.status === 'short') &&
        <p>{needsLabels[lang].parts}</p>}
      <div className="sust-foot">
        <span className="sust-lamp" aria-hidden="true" />
        <div className="sust-limit">
          <span className="sust-caption">{copy.limiting}</span>{' '}
          <span className="sust-limit-value">{limitingLabel(summary, copy)}</span>
        </div>{' '}
        <div className="sust-days">
          <span className="sust-caption">{copy.fullDays}</span>{' '}
          <strong className="sust-days-value">
            {summary.status === 'idle' ? copy.noLimit : formatDays(summary.fullDays, lang)}
          </strong>
        </div>
      </div>
    </section>
  );
}
