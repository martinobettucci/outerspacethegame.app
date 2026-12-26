/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
import { useId } from 'react';
import './vehicleReadout.css';

export type VehicleReadoutLang = 'en' | 'fr';

export interface VehicleReadoutBerth {
  /** Already localized. */
  name: string;
  /** Places taken, reservations included, exactly as counted by the caller. */
  used: number;
  capacity: number;
}

export interface VehicleReadoutProps {
  lang: VehicleReadoutLang;
  /** Names, role, size, parts and restrictions arrive already localized. */
  name: string;
  role: string;
  size: string;
  hp: number;
  maxHp: number;
  /** `null` means that the caller has no berth to show. */
  berth: VehicleReadoutBerth | null;
  equipment: readonly string[];
  /** `null` means "not reported", which is not a faulty reading. */
  fuel: number | null;
  personnel: number;
  travellers: number;
  freight: number;
  /** Every refusal cause. The plate never adds or removes one. */
  restrictions: readonly string[];
  /** Tighter, always single-column. Hides no information. */
  compact?: boolean;
}

/* ------------------------------------------------------------------ copy */

interface Copy {
  role: string;
  size: string;
  hull: string;
  berth: string;
  fuel: string;
  personnel: string;
  travellers: string;
  freight: string;
  unnamedVehicle: string;
  unnamedBerth: string;
  unnamedPart: string;
  unnamedCause: string;
  notReported: string;
  unavailable: string;
  noBerth: string;
  noRefusal: string;
  noEquipment: string;
  received: (raw: string) => string;
  overBy: (excess: string) => string;
  taken: (ratio: string) => string;
  free: (count: string) => string;
  percent: (value: string) => string;
  causes: (count: string) => string;
  equipment: (count: string) => string;
  moreParts: (count: number, text: string) => string;
  toCheck: (names: string) => string;
}

const NBSP = '\u00a0';

const COPY: Readonly<Record<VehicleReadoutLang, Copy>> = {
  en: {
    role: 'Role',
    size: 'Size',
    hull: 'Hull',
    berth: 'Berth',
    fuel: 'Fuel',
    personnel: 'Personnel',
    travellers: 'Travellers',
    freight: 'Freight',
    unnamedVehicle: 'Unnamed vehicle',
    unnamedBerth: 'Unnamed berth',
    unnamedPart: 'Unnamed part',
    unnamedCause: 'Cause not described',
    notReported: 'Not reported',
    unavailable: 'Unavailable',
    noBerth: 'No berth indicated',
    noRefusal: 'No refusal reported',
    noEquipment: 'No equipment reported',
    received: (raw) => `received: ${raw}`,
    overBy: (excess) => `Over limit by ${excess}`,
    taken: (ratio) => `Taken: ${ratio}`,
    free: (count) => `Free: ${count}`,
    percent: (value) => `${value}%`,
    causes: (count) => `Refusal causes: ${count}`,
    equipment: (count) => `Fitted equipment: ${count}`,
    moreParts: (count, text) => `${text} more ${count === 1 ? 'part' : 'parts'}`,
    toCheck: (names) => `Readings to check: ${names}`,
  },
  fr: {
    role: 'Fonction',
    size: 'Gabarit',
    hull: 'Coque',
    berth: 'Poste d’amarrage',
    fuel: 'Carburant',
    personnel: 'Personnel',
    travellers: 'Voyageurs',
    freight: 'Fret',
    unnamedVehicle: 'Véhicule sans nom',
    unnamedBerth: 'Poste sans nom',
    unnamedPart: 'Pièce sans nom',
    unnamedCause: 'Cause non décrite',
    notReported: 'Non communiqué',
    unavailable: 'Indisponible',
    noBerth: 'Aucun poste indiqué',
    noRefusal: 'Aucun refus signalé',
    noEquipment: 'Aucun équipement signalé',
    received: (raw) => `reçu${NBSP}: ${raw}`,
    overBy: (excess) => `Limite dépassée de ${excess}`,
    taken: (ratio) => `Prises${NBSP}: ${ratio}`,
    free: (count) => `Libres${NBSP}: ${count}`,
    percent: (value) => `${value}${NBSP}%`,
    causes: (count) => `Causes de refus${NBSP}: ${count}`,
    equipment: (count) => `Équipement monté${NBSP}: ${count}`,
    moreParts: (count, text) => `${text} ${count === 1 ? 'autre pièce' : 'autres pièces'}`,
    toCheck: (names) => `Relevés à vérifier${NBSP}: ${names}`,
  },
};

/* --------------------------------------------------------------- numbers */

const PLAIN_NUMBER: Readonly<Record<VehicleReadoutLang, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }),
};

const HUGE_NUMBER: Readonly<Record<VehicleReadoutLang, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en-GB', { notation: 'scientific', maximumFractionDigits: 3 }),
  fr: new Intl.NumberFormat('fr-FR', { notation: 'scientific', maximumFractionDigits: 3 }),
};

const HUGE_FROM = 1e15;

/**
 * Rounding is announced with "≈" so that a displayed figure never passes for
 * the exact reading. Group separators are normalized because ICU versions
 * disagree on the French space, which would break hydration.
 */
function formatNumber(value: number, lang: VehicleReadoutLang): string {
  if (!Number.isFinite(value)) return String(value);
  const exact = value === 0 ? 0 : value;
  const huge = Math.abs(exact) >= HUGE_FROM;
  const rounded = Number(huge ? exact.toExponential(3) : exact.toFixed(3));
  const format = huge ? HUGE_NUMBER[lang] : PLAIN_NUMBER[lang];
  const text = format.format(rounded).replace(/\s/g, NBSP);
  return rounded === exact ? text : `≈${text}`;
}

function formatRatio(value: number, limit: number, lang: VehicleReadoutLang): string {
  return `${formatNumber(value, lang)}${NBSP}/${NBSP}${formatNumber(limit, lang)}`;
}

/** Rounds down: only a truly full reading may say 100, only a true zero 0. */
function formatPercent(value: number, limit: number, lang: VehicleReadoutLang): string {
  const { percent } = COPY[lang];
  if (value === limit) return percent('100');
  // toFixed first removes binary noise (29 / 100 * 100 is 28.999…).
  const whole = Math.min(99, Math.floor(Number(((value / limit) * 100).toFixed(6))));
  return whole < 1 && value > 0 ? percent('<1') : percent(String(whole));
}

function textOr(text: string, fallback: string): string {
  return text.trim() === '' ? fallback : text;
}

/* -------------------------------------------------------------- readings */

type Reading =
  | { state: 'ok'; value: number }
  | { state: 'absent' }
  | { state: 'unavailable'; raw: number };

interface Span {
  state: 'ok' | 'over' | 'unavailable';
  value: number;
  limit: number;
}

function isAmount(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function isCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function readValue(value: number, isValid: (value: number) => boolean): Reading {
  return isValid(value) ? { state: 'ok', value } : { state: 'unavailable', raw: value };
}

function readHull(hp: number, maxHp: number): Span {
  const valid = isAmount(hp) && isAmount(maxHp) && maxHp > 0;
  return { state: valid ? (hp > maxHp ? 'over' : 'ok') : 'unavailable', value: hp, limit: maxHp };
}

function readBerth({ used, capacity }: VehicleReadoutBerth): Span {
  const valid = isCount(used) && isCount(capacity);
  return {
    state: valid ? (used > capacity ? 'over' : 'ok') : 'unavailable',
    value: used,
    limit: capacity,
  };
}

/* -------------------------------------------------------------- drawings */

/** Fixed precision keeps server and browser markup identical. */
function coord(value: number): number {
  return Number(value.toFixed(3));
}

const GAUGE_WIDTH = 200;
const GAUGE_HEIGHT = 14;
const HATCH_STEP = 4;
/** Beyond this, individual marks would be too thin in a 232px column. */
const MAX_MARKS = 24;
const DECILES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/**
 * Linear gauge. Over the limit, the axis stretches to the received value and
 * the limit becomes a visible line, so proportions stay true.
 * Decorative for assistive technology: the exact text sits next to it.
 */
function Gauge({ span }: { span: Span }) {
  const { state, value, limit } = span;
  const axis = Math.max(value, limit);
  const known = state !== 'unavailable';
  const fill = known && axis > 0 ? coord((Math.min(value, limit) / axis) * GAUGE_WIDTH) : 0;
  const excess = coord(GAUGE_WIDTH - fill);

  return (
    <svg
      className="vr-vehicle__gauge"
      data-state={state}
      viewBox={`0 0 ${GAUGE_WIDTH} ${GAUGE_HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="vr-vehicle__track" width={GAUGE_WIDTH} height={GAUGE_HEIGHT} />
      {known && <rect className="vr-vehicle__fill" x={0} y={2} width={fill} height={7} />}
      {state === 'over' && (
        <>
          <rect className="vr-vehicle__excess" x={fill} y={2} width={excess} height={7} />
          {Array.from({ length: Math.floor(excess / HATCH_STEP) }, (_, index) => {
            const x = coord(fill + HATCH_STEP / 2 + index * HATCH_STEP);
            return <line key={index} className="vr-vehicle__hatch" x1={x} x2={x} y1={2} y2={9} />;
          })}
          <line className="vr-vehicle__limit" x1={fill} x2={fill} y1={0} y2={GAUGE_HEIGHT} />
        </>
      )}
      {state === 'ok' &&
        DECILES.map((decile) => {
          const x = (decile * GAUGE_WIDTH) / 10;
          return (
            <line
              key={decile}
              className="vr-vehicle__tick"
              x1={x}
              x2={x}
              y1={decile === 5 ? 9 : 11}
              y2={GAUGE_HEIGHT}
            />
          );
        })}
      {!known && (
        <line
          className="vr-vehicle__void"
          x1={4}
          x2={GAUGE_WIDTH - 4}
          y1={GAUGE_HEIGHT / 2}
          y2={GAUGE_HEIGHT / 2}
        />
      )}
    </svg>
  );
}

/** One mark per place, or a linear gauge when the places are too many. */
function BerthMarks({ span }: { span: Span }) {
  const { state, value, limit } = span;
  const count = Math.max(value, limit);
  if (state === 'unavailable' || count === 0 || count > MAX_MARKS) return <Gauge span={span} />;

  const pitch = GAUGE_WIDTH / count;
  const gap = Math.min(3, pitch * 0.25);

  return (
    <svg
      className="vr-vehicle__gauge"
      data-state={state}
      viewBox={`0 0 ${GAUGE_WIDTH} ${GAUGE_HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="vr-vehicle__track" width={GAUGE_WIDTH} height={GAUGE_HEIGHT} />
      {Array.from({ length: count }, (_, index) => {
        const mark = index >= limit ? 'over' : index < value ? 'taken' : 'free';
        return (
          <rect
            key={index}
            className="vr-vehicle__mark"
            data-mark={mark}
            x={coord(index * pitch + gap / 2)}
            // A free place is a low slot, so the difference is not only colour.
            y={mark === 'free' ? 9 : 2}
            width={coord(pitch - gap)}
            height={mark === 'free' ? 3 : 10}
          />
        );
      })}
      {state === 'over' && (
        <line
          className="vr-vehicle__limit"
          x1={coord(limit * pitch)}
          x2={coord(limit * pitch)}
          y1={0}
          y2={GAUGE_HEIGHT}
        />
      )}
    </svg>
  );
}

const LOCK_CENTRE = 32;
const LOCK_COLLAR = 30;
const LOCK_FRAME = 25;
const LOCK_DOOR = 17;
const LOCK_SIDES = 8;

function lockPoint(radius: number, turn: number): string {
  const angle = turn * 2 * Math.PI;
  const x = coord(LOCK_CENTRE + radius * Math.sin(angle));
  const y = coord(LOCK_CENTRE - radius * Math.cos(angle));
  return `${x} ${y}`;
}

function lockPolygon(radius: number): string {
  const corners = Array.from({ length: LOCK_SIDES }, (_, index) =>
    lockPoint(radius, (index + 0.5) / LOCK_SIDES),
  );
  return `M${corners.join('L')}Z`;
}

/** One clamp in the middle of each side, between the door and the frame. */
const LOCK_CLAMPS = Array.from({ length: LOCK_SIDES }, (_, index) => {
  const turn = index / LOCK_SIDES;
  return `M${lockPoint(LOCK_DOOR + 1.5, turn)}L${lockPoint(LOCK_FRAME - 3, turn)}`;
}).join('');

/** Two interlocking leaves: the seam steps sideways through the centre. */
const LOCK_STEP = LOCK_DOOR / 4;
const LOCK_SEAM = [
  `M${LOCK_CENTRE} ${LOCK_CENTRE - LOCK_DOOR}`,
  `V${LOCK_CENTRE - LOCK_STEP}`,
  `H${LOCK_CENTRE + LOCK_STEP}`,
  `V${LOCK_CENTRE + LOCK_STEP}`,
  `H${LOCK_CENTRE}`,
  `V${LOCK_CENTRE + LOCK_DOOR}`,
].join('');

const LOCK_SHELL = `${lockPolygon(LOCK_COLLAR)}${lockPolygon(LOCK_FRAME)}`;

function Airlock() {
  return (
    <svg className="vr-vehicle__airlock" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path className="vr-vehicle__airlock-shell" fillRule="evenodd" d={LOCK_SHELL} />
      <path className="vr-vehicle__airlock-clamps" d={LOCK_CLAMPS} />
      <circle
        className="vr-vehicle__airlock-door"
        cx={LOCK_CENTRE}
        cy={LOCK_CENTRE}
        r={LOCK_DOOR}
      />
      <path className="vr-vehicle__airlock-seam" d={LOCK_SEAM} />
    </svg>
  );
}

type LoadKey = 'fuel' | 'personnel' | 'travellers' | 'freight';

const PICTOGRAPHS: Readonly<Record<LoadKey, string>> = {
  // Drop with an inner level arc.
  fuel: 'M10 2.5C7 7 5 9.5 5 12.5a5 5 0 0 0 10 0C15 9.5 13 7 10 2.5ZM7.5 12.5A2.5 2.5 0 0 0 10 15',
  // Helmet with visor, shoulders.
  personnel: 'M10 2.5a4 4 0 1 0 0 8a4 4 0 0 0 0-8ZM7.5 6.5h5M3.5 17.5v-1a6.5 4.5 0 0 1 13 0v1',
  // Travel case.
  travellers: 'M3 7h14v9.5H3ZM7.5 7V4h5v3M6 7v9.5M14 7v9.5',
  // Crate in isometric view.
  freight: 'M10 2.5l6.5 3.75v7.5L10 17.5l-6.5-3.75v-7.5ZM3.5 6.25L10 10l6.5-3.75M10 10v7.5',
};

function Pictograph({ name }: { name: LoadKey }) {
  return (
    <svg className="vr-vehicle__pictograph" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d={PICTOGRAPHS[name]} />
    </svg>
  );
}

/* ----------------------------------------------------------------- parts */

function Fault({ raw, lang }: { raw: string; lang: VehicleReadoutLang }) {
  const copy = COPY[lang];
  return (
    <>
      <span className="vr-vehicle__flag">{copy.unavailable}</span>{' '}
      <span className="vr-vehicle__note">{copy.received(raw)}</span>
    </>
  );
}

function ReadingText({ reading, lang }: { reading: Reading; lang: VehicleReadoutLang }) {
  if (reading.state === 'unavailable') {
    return <Fault raw={formatNumber(reading.raw, lang)} lang={lang} />;
  }
  if (reading.state === 'absent') {
    return <span className="vr-vehicle__note">{COPY[lang].notReported}</span>;
  }
  return <span className="vr-vehicle__value">{formatNumber(reading.value, lang)}</span>;
}

function HullRow({ span, lang }: { span: Span; lang: VehicleReadoutLang }) {
  const copy = COPY[lang];
  const ratio = formatRatio(span.value, span.limit, lang);
  return (
    <div className="vr-vehicle__instrument">
      <dt>{copy.hull}</dt>
      <dd>
        <Gauge span={span} />
        <p className="vr-vehicle__figures">
          {span.state === 'unavailable' ? (
            <Fault raw={ratio} lang={lang} />
          ) : (
            <>
              <span className="vr-vehicle__value">{ratio}</span>{' '}
              {span.state === 'over' ? (
                <span className="vr-vehicle__flag">
                  {copy.overBy(formatNumber(span.value - span.limit, lang))}
                </span>
              ) : (
                <span className="vr-vehicle__value">
                  {formatPercent(span.value, span.limit, lang)}
                </span>
              )}
            </>
          )}
        </p>
      </dd>
    </div>
  );
}

function BerthRow({
  name,
  span,
  lang,
}: {
  name: string;
  span: Span | null;
  lang: VehicleReadoutLang;
}) {
  const copy = COPY[lang];
  if (span === null) {
    return (
      <div className="vr-vehicle__instrument">
        <dt>{copy.berth}</dt>
        <dd className="vr-vehicle__note">{copy.noBerth}</dd>
      </div>
    );
  }
  const ratio = formatRatio(span.value, span.limit, lang);
  return (
    <div className="vr-vehicle__instrument">
      <dt>{copy.berth}</dt>
      <dd>
        <p className="vr-vehicle__berth-name">{textOr(name, copy.unnamedBerth)}</p>
        <BerthMarks span={span} />
        <p className="vr-vehicle__figures">
          {span.state === 'unavailable' ? (
            <Fault raw={ratio} lang={lang} />
          ) : (
            <>
              <span className="vr-vehicle__value">{copy.taken(ratio)}</span>{' '}
              {span.state === 'over' ? (
                <span className="vr-vehicle__flag">
                  {copy.overBy(formatNumber(span.value - span.limit, lang))}
                </span>
              ) : (
                <span className="vr-vehicle__value">
                  {copy.free(formatNumber(span.limit - span.value, lang))}
                </span>
              )}
            </>
          )}
        </p>
      </dd>
    </div>
  );
}

const VISIBLE_PARTS = 3;

function PartList({ parts, fallback }: { parts: readonly string[]; fallback: string }) {
  return (
    <ul className="vr-vehicle__parts">
      {/* Names may repeat (two identical turrets), so position is the key. */}
      {parts.map((part, index) => (
        <li key={index}>{textOr(part, fallback)}</li>
      ))}
    </ul>
  );
}

function Equipment({ parts, lang }: { parts: readonly string[]; lang: VehicleReadoutLang }) {
  const copy = COPY[lang];
  const hidden = parts.slice(VISIBLE_PARTS);
  return (
    <div className="vr-vehicle__equipment">
      <h4 className="vr-vehicle__heading">{copy.equipment(formatNumber(parts.length, lang))}</h4>
      {parts.length === 0 ? (
        <p className="vr-vehicle__empty">{copy.noEquipment}</p>
      ) : (
        <PartList parts={parts.slice(0, VISIBLE_PARTS)} fallback={copy.unnamedPart} />
      )}
      {hidden.length > 0 && (
        <details className="vr-vehicle__more">
          <summary>{copy.moreParts(hidden.length, formatNumber(hidden.length, lang))}</summary>
          <PartList parts={hidden} fallback={copy.unnamedPart} />
        </details>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- plate */

/**
 * Service plate for reviewing one vehicle. It reports what the caller decided
 * and measured: it never grants eligibility, adds a restriction or infers a
 * cost, and it shows faulty readings as such, with the received value.
 */
export function VehicleReadout({
  lang,
  name,
  role,
  size,
  hp,
  maxHp,
  berth,
  equipment,
  fuel,
  personnel,
  travellers,
  freight,
  restrictions,
  compact = false,
}: VehicleReadoutProps) {
  const nameId = useId();
  const copy = COPY[lang];

  const hull = readHull(hp, maxHp);
  const berthSpan = berth === null ? null : readBerth(berth);
  const loads: readonly { key: LoadKey; reading: Reading }[] = [
    { key: 'fuel', reading: fuel === null ? { state: 'absent' } : readValue(fuel, isAmount) },
    { key: 'personnel', reading: readValue(personnel, isCount) },
    { key: 'travellers', reading: readValue(travellers, isCount) },
    { key: 'freight', reading: readValue(freight, isAmount) },
  ];

  const toCheck: string[] = [];
  if (hull.state !== 'ok') toCheck.push(copy.hull);
  if (berthSpan !== null && berthSpan.state !== 'ok') toCheck.push(copy.berth);
  for (const { key, reading } of loads) {
    if (reading.state === 'unavailable') toCheck.push(copy[key]);
  }

  return (
    <article className="vr-vehicle" lang={lang} aria-labelledby={nameId}>
      <div className="vr-vehicle__plate" data-compact={compact ? '' : undefined}>
        <header className="vr-vehicle__header">
          <Airlock />
          <h3 className="vr-vehicle__name" id={nameId}>
            {textOr(name, copy.unnamedVehicle)}
          </h3>
          <dl className="vr-vehicle__identity">
            <div>
              <dt>{copy.role}</dt>
              <dd>{textOr(role, copy.notReported)}</dd>
            </div>
            <div>
              <dt>{copy.size}</dt>
              <dd>{textOr(size, copy.notReported)}</dd>
            </div>
          </dl>
        </header>

        {restrictions.length > 0 ? (
          <div className="vr-vehicle__review" data-review="refused">
            <h4 className="vr-vehicle__heading">
              {copy.causes(formatNumber(restrictions.length, lang))}
            </h4>
            <ol className="vr-vehicle__causes">
              {restrictions.map((cause, index) => (
                <li key={index}>{textOr(cause, copy.unnamedCause)}</li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="vr-vehicle__review" data-review="none">
            {copy.noRefusal}
          </p>
        )}

        {toCheck.length > 0 && (
          <p className="vr-vehicle__check">{copy.toCheck(toCheck.join(', '))}</p>
        )}

        <dl className="vr-vehicle__glass vr-vehicle__instruments">
          <HullRow span={hull} lang={lang} />
          <BerthRow name={berth === null ? '' : berth.name} span={berthSpan} lang={lang} />
        </dl>

        <dl className="vr-vehicle__glass vr-vehicle__loads">
          {loads.map(({ key, reading }) => (
            <div className="vr-vehicle__load" key={key}>
              <dt>
                <Pictograph name={key} />
                {copy[key]}
              </dt>
              <dd>
                <ReadingText reading={reading} lang={lang} />
              </dd>
            </div>
          ))}
        </dl>

        <Equipment parts={equipment} lang={lang} />
      </div>
    </article>
  );
}
