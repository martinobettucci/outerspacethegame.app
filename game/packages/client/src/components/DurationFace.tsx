/** @spec docs/BACKLOG.md#O6-34 | docs/DESIGN_GUIDE.md §1 | docs/OVERHAUL.md §O6.34 | docs/DESIGN_SYSTEM_APP.md §14.56 | docs/MANUAL_PLAN.md §10.34 | docs/DAT.md §2.7 */
import { Fragment, type ReactElement } from 'react';
import './durationFace.css';

type Lang = 'en' | 'fr';
type Unit = 'day' | 'hour' | 'minute' | 'second' | 'millisecond';

interface DurationFaceProps {
  readonly lang: Lang;
  /** Real delays, in milliseconds, for one game hour, one game day and one game week. */
  readonly realMs: readonly [number, number, number];
}

interface UnitCopy {
  readonly mark: string;
  readonly one: string;
  readonly many: string;
}

interface GameSpanCopy {
  readonly word: string;
  readonly spoken: string;
}

interface FaceCopy {
  readonly caption: string;
  readonly gameTime: string;
  readonly realTime: string;
  readonly lessThan: string;
  readonly unavailable: string;
  /** One game hour, one game day, one game week: same order as `realMs`. */
  readonly gameSpans: readonly [GameSpanCopy, GameSpanCopy, GameSpanCopy];
  readonly units: Readonly<Record<Unit, UnitCopy>>;
}

interface DurationPart {
  readonly unit: Unit;
  readonly count: number;
}

type Reading =
  | { readonly status: 'unavailable' }
  | {
      readonly status: 'measured';
      readonly parts: readonly DurationPart[];
      /** True when the delay exists but is shorter than the smallest unit shown. */
      readonly isUpperBound: boolean;
    };

const COPY: Readonly<Record<Lang, FaceCopy>> = {
  en: {
    caption: 'Real time for each span of game time',
    gameTime: 'Game time',
    realTime: 'Real time',
    lessThan: 'less than',
    unavailable: 'Unavailable',
    gameSpans: [
      { word: 'hour', spoken: '1 game hour' },
      { word: 'day', spoken: '1 game day' },
      { word: 'week', spoken: '1 game week' },
    ],
    units: {
      day: { mark: 'd', one: 'day', many: 'days' },
      hour: { mark: 'h', one: 'hour', many: 'hours' },
      minute: { mark: 'min', one: 'minute', many: 'minutes' },
      second: { mark: 's', one: 'second', many: 'seconds' },
      millisecond: { mark: 'ms', one: 'millisecond', many: 'milliseconds' },
    },
  },
  fr: {
    caption: 'Temps réel pour chaque durée de jeu',
    gameTime: 'Temps de jeu',
    realTime: 'Temps réel',
    lessThan: 'moins de',
    unavailable: 'Indisponible',
    gameSpans: [
      { word: 'heure', spoken: '1 heure de jeu' },
      { word: 'jour', spoken: '1 jour de jeu' },
      { word: 'semaine', spoken: '1 semaine de jeu' },
    ],
    units: {
      day: { mark: 'j', one: 'jour', many: 'jours' },
      hour: { mark: 'h', one: 'heure', many: 'heures' },
      minute: { mark: 'min', one: 'minute', many: 'minutes' },
      second: { mark: 's', one: 'seconde', many: 'secondes' },
      millisecond: { mark: 'ms', one: 'milliseconde', many: 'millisecondes' },
    },
  },
};

const SECOND_MS = 1_000;
const MINUTE_MS = 60_000;

const UNIT_SIZES: readonly (readonly [Unit, number])[] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', MINUTE_MS],
  ['second', SECOND_MS],
  ['millisecond', 1],
];

/**
 * Splits a delay into its non-zero units. It is rounded as a whole before being
 * split, to the millisecond below one minute and to the second from there on,
 * so a carry can never print "60 s" or "24 h".
 */
function readDuration(ms: number | undefined): Reading {
  if (
    ms === undefined ||
    !Number.isFinite(ms) ||
    ms <= 0 ||
    ms > Number.MAX_SAFE_INTEGER
  ) {
    return { status: 'unavailable' };
  }

  const step = ms < MINUTE_MS ? 1 : SECOND_MS;
  let remaining = Math.round(ms / step) * step;
  if (remaining === 0) {
    return {
      status: 'measured',
      parts: [{ unit: 'millisecond', count: 1 }],
      isUpperBound: true,
    };
  }

  const parts: DurationPart[] = [];
  for (const [unit, size] of UNIT_SIZES) {
    const count = Math.floor(remaining / size);
    if (count > 0) {
      parts.push({ unit, count });
      remaining -= count * size;
    }
  }
  return { status: 'measured', parts, isUpperBound: false };
}

/*
 * Seven-segment numerals, on a 12 by 20 grid per digit:
 *
 *    a
 *  f   b
 *    g
 *  e   c
 *    d
 */
const SEGMENT_PATHS: readonly (readonly [string, string])[] = [
  ['a', 'M2.3 2L3.5 0.8H8.5L9.7 2L8.5 3.2H3.5Z'],
  ['b', 'M10 2.3L11.2 3.5V8.5L10 9.7L8.8 8.5V3.5Z'],
  ['c', 'M10 10.3L11.2 11.5V16.5L10 17.7L8.8 16.5V11.5Z'],
  ['d', 'M2.3 18L3.5 16.8H8.5L9.7 18L8.5 19.2H3.5Z'],
  ['e', 'M2 10.3L3.2 11.5V16.5L2 17.7L0.8 16.5V11.5Z'],
  ['f', 'M2 2.3L3.2 3.5V8.5L2 9.7L0.8 8.5V3.5Z'],
  ['g', 'M2.3 10L3.5 8.8H8.5L9.7 10L8.5 11.2H3.5Z'],
];

/** Lit segments, indexed by digit. */
const LIT_SEGMENTS: readonly string[] = [
  'abcdef',
  'bc',
  'abdeg',
  'abcdg',
  'bcfg',
  'acdfg',
  'acdefg',
  'abc',
  'abcdefg',
  'abcdfg',
];

const DIGIT_ADVANCE = 13;
const DIGIT_HEIGHT = 20;
/** Height of a numeral relative to the surrounding type. */
const NUMERAL_EM = 1.15;

function segmentsPath(digit: string, lit: boolean): string {
  const litSegments = LIT_SEGMENTS[Number(digit)] ?? '';
  return SEGMENT_PATHS.filter(([name]) => litSegments.includes(name) === lit)
    .map(([, path]) => path)
    .join('');
}

/**
 * The digits stay in the document as text behind the drawing: the stylesheet
 * brings them back when the system imposes its own colours.
 */
function Numeral({ value }: { readonly value: number }): ReactElement {
  const text = String(value);
  const width = text.length * DIGIT_ADVANCE + 1;

  return (
    <span className="duration-face__numeral">
      <span className="duration-face__numeral-text">{text}</span>
      <svg
        className="duration-face__segments"
        viewBox={`0 0 ${width} ${DIGIT_HEIGHT}`}
        width={`${((width / DIGIT_HEIGHT) * NUMERAL_EM).toFixed(3)}em`}
        height={`${NUMERAL_EM}em`}
      >
        <g transform="translate(2 0) skewX(-6)">
          {Array.from(text, (digit, index) => {
            const unlit = segmentsPath(digit, false);
            return (
              <g
                key={index}
                className="duration-face__digit"
                transform={`translate(${index * DIGIT_ADVANCE} 0)`}
              >
                {unlit === '' ? null : (
                  <path className="duration-face__unlit" d={unlit} />
                )}
                <path
                  className="duration-face__lit"
                  d={segmentsPath(digit, true)}
                />
              </g>
            );
          })}
        </g>
      </svg>
    </span>
  );
}

function Quantity({
  count,
  label,
}: {
  readonly count: number;
  readonly label: string;
}): ReactElement {
  return (
    <span className="duration-face__quantity">
      <Numeral value={count} />{' '}
      <span className="duration-face__unit">{label}</span>
    </span>
  );
}

function RealDelay({
  ms,
  copy,
}: {
  readonly ms: number | undefined;
  readonly copy: FaceCopy;
}): ReactElement {
  const reading = readDuration(ms);
  if (reading.status === 'unavailable') {
    return (
      <span className="duration-face__unavailable">{copy.unavailable}</span>
    );
  }

  const { parts, isUpperBound } = reading;
  const amount = parts
    .map(({ unit, count }) => {
      const { one, many } = copy.units[unit];
      return `${count} ${count === 1 ? one : many}`;
    })
    .join(' ');

  return (
    <>
      <span className="duration-face__spoken">
        {isUpperBound ? `${copy.lessThan} ${amount}` : amount}
      </span>
      <span className="duration-face__value" aria-hidden="true">
        {isUpperBound ? (
          <>
            <span className="duration-face__bound">{'<'}</span>{' '}
          </>
        ) : null}
        {parts.map(({ unit, count }, index) => (
          <Fragment key={unit}>
            {index > 0 ? ' ' : null}
            <Quantity count={count} label={copy.units[unit].mark} />
          </Fragment>
        ))}
      </span>
    </>
  );
}

/**
 * Reference instrument: the real delay of one game hour, day and week.
 * It renders the contents of a modal only; the heading, the introduction, the
 * focus trap and the close control belong to the host.
 */
export function DurationFace({ lang, realMs }: DurationFaceProps): ReactElement {
  const copy = COPY[lang];

  return (
    <div className="duration-face" lang={lang}>
      <div className="duration-face__rail" aria-hidden="true">
        <span className="duration-face__screw" />
        <span className="duration-face__ticks" />
        <span className="duration-face__lamp" />
        <span className="duration-face__screw" />
      </div>
      <div className="duration-face__glass">
        <table className="duration-face__table">
          <caption className="duration-face__caption">
            <span className="duration-face__spoken">{copy.caption}</span>
          </caption>
          <thead>
            <tr>
              <th scope="col">{copy.gameTime}</th>
              <th scope="col">{copy.realTime}</th>
            </tr>
          </thead>
          <tbody>
            {copy.gameSpans.map(({ word, spoken }, index) => (
              <tr key={word}>
                <th scope="row">
                  <span className="duration-face__spoken">{spoken}</span>
                  <span className="duration-face__value" aria-hidden="true">
                    <Quantity count={1} label={word} />
                  </span>
                </th>
                <td>
                  <RealDelay ms={realMs[index]} copy={copy} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
