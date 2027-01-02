/** @spec docs/BACKLOG.md#O2-36 | docs/FLIGHT.md §28 | docs/ANIMATION.md §15 | docs/DESIGN_SYSTEM_APP.md §14.78 | docs/MANUAL_PLAN.md §10.58 | docs/DAT.md §14.59 */
import type { ReactElement } from 'react';
import './oneWayPass.css';

export type OneWayPassLang = 'en' | 'fr';

export interface OneWayPassProps {
  lang: OneWayPassLang;
  /** Name of the departure point. Blank names fall back to a neutral wording. */
  originName: string;
  /** Name of the last known system near the lost destination, if the player knows it. */
  knownRemnant?: string;
  /** Upper bound, in parsecs, of the radius around the lost destination. Not a probability. */
  maxScatterPc: number;
}

/* -------------------------------------------------------------------------- */
/* Copy                                                                       */
/* -------------------------------------------------------------------------- */

interface OneWayPassCopy {
  heading: string;
  noReturnWarning: string;
  originTerm: string;
  originUnknown: string;
  arrivalTerm: string;
  arrivalOpenSpace: string;
  remnantUnknown: string;
  scatterTerm: string;
  scatterUpTo: (distance: string) => string;
  scatterUnknown: string;
  captionOuterRing: (distance: string) => string;
  captionZeroRadius: string;
  captionNoScale: string;
  scopeRoute: string;
  scopeArea: (radius: string, outerRing: string) => string;
  scopeZeroRadius: string;
  scopeUnknownRadius: string;
  scopeLimits: string;
  parsecShort: string;
  parsecOne: string;
  parsecOther: string;
}

const COPY: Readonly<Record<OneWayPassLang, OneWayPassCopy>> = {
  en: {
    heading: 'One-way jump',
    noReturnWarning: 'No return gate at the far end',
    originTerm: 'From',
    originUnknown: 'unnamed origin',
    arrivalTerm: 'Arrival',
    arrivalOpenSpace: 'open space near the last known system',
    remnantUnknown: 'name unknown',
    scatterTerm: 'Scatter',
    scatterUpTo: (distance) => `up to ${distance} around the lost destination`,
    scatterUnknown: 'maximum radius unknown',
    captionOuterRing: (distance) => `Outer ring: ${distance}`,
    captionZeroRadius: 'Zero radius',
    captionNoScale: 'Scale unavailable',
    scopeRoute:
      'Vector scope, schematic view. A single outbound line runs from the departure point towards the lost destination, whose gate has been destroyed.',
    scopeArea: (radius, outerRing) =>
      `The amber circle bounds the arrival zone in open space: a maximum radius of ${radius} around the lost destination. It is a limit, not a probability. The outer ring marks ${outerRing}.`,
    scopeZeroRadius:
      'The maximum radius is zero: no scatter circle is drawn around the lost destination.',
    scopeUnknownRadius:
      'The maximum radius is unknown: no scatter circle is drawn, and the arrival zone in open space has no stated limit.',
    scopeLimits:
      'No line leads back. The length and direction of the outbound line are not to scale and do not show a map position.',
    parsecShort: 'pc',
    parsecOne: 'parsec',
    parsecOther: 'parsecs',
  },
  fr: {
    heading: 'Saut sans retour',
    noReturnWarning: 'Aucune porte de retour à l’arrivée',
    originTerm: 'Départ',
    originUnknown: 'non identifié',
    arrivalTerm: 'Arrivée',
    arrivalOpenSpace: 'espace ouvert près du dernier système connu',
    remnantUnknown: 'nom inconnu',
    scatterTerm: 'Dispersion',
    scatterUpTo: (distance) => `jusqu’à ${distance} autour de la destination perdue`,
    scatterUnknown: 'rayon maximal inconnu',
    captionOuterRing: (distance) => `Cercle extérieur\u00A0: ${distance}`,
    captionZeroRadius: 'Rayon nul',
    captionNoScale: 'Échelle indisponible',
    scopeRoute:
      'Écran vectoriel, vue schématique. Une seule ligne aller part du point de départ vers la destination perdue, dont la porte a été détruite.',
    scopeArea: (radius, outerRing) =>
      `Le cercle ambre délimite la zone d’arrivée en espace ouvert\u00A0: un rayon maximal de ${radius} autour de la destination perdue. C’est une limite, pas une probabilité. Le cercle extérieur indique ${outerRing}.`,
    scopeZeroRadius:
      'Le rayon maximal est nul\u00A0: aucun cercle de dispersion n’est tracé autour de la destination perdue.',
    scopeUnknownRadius:
      'Le rayon maximal est inconnu\u00A0: aucun cercle de dispersion n’est tracé et la zone d’arrivée en espace ouvert n’a pas de limite indiquée.',
    scopeLimits:
      'Aucune ligne ne revient. La longueur et la direction de la ligne aller ne sont pas à l’échelle et n’indiquent aucune position sur la carte.',
    parsecShort: 'pc',
    parsecOne: 'parsec',
    parsecOther: 'parsecs',
  },
};

/* -------------------------------------------------------------------------- */
/* Names                                                                      */
/* -------------------------------------------------------------------------- */

/** Longest name kept in the DOM, in code points. CSS shortens further to fit one line. */
const NAME_LIMIT = 120;

/** Control characters (including line breaks) and unpaired surrogates. */
const UNPRINTABLE = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/gu;

/** Invisible characters able to reorder or disguise the surrounding text. */
const INVISIBLE_FORMATTING = /[\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu;

const VISIBLE_CHARACTER = /[\p{L}\p{N}\p{P}\p{S}]/u;

/** Returns a single-line, bounded name, or undefined when nothing readable is left. */
function readName(raw: string | undefined): string | undefined {
  const name = (raw ?? '')
    .replace(UNPRINTABLE, ' ')
    .replace(INVISIBLE_FORMATTING, '')
    .replace(/\s+/gu, ' ')
    .trim();
  if (!VISIBLE_CHARACTER.test(name)) {
    return undefined;
  }
  const characters = Array.from(name);
  if (characters.length <= NAME_LIMIT) {
    return name;
  }
  return `${characters.slice(0, NAME_LIMIT - 1).join('').trimEnd()}…`;
}

/* -------------------------------------------------------------------------- */
/* Distances                                                                  */
/* -------------------------------------------------------------------------- */

/** A positive number as mantissa × 10^exponent, with 1 <= mantissa < 10. */
interface Magnitude {
  mantissa: number;
  exponent: number;
}

type Scatter =
  | { kind: 'unknown' }
  | { kind: 'zero' }
  | {
      kind: 'area';
      bound: Magnitude;
      /** Value of the outer graticule ring. */
      fullScale: Magnitude;
      /** bound / fullScale, in ]0, 1]. */
      ratio: number;
    };

/** From this power of ten upwards, distances are written with an exponent. */
const SCIENTIFIC_EXPONENT = 6;

/** Full-scale settings within a decade, as on a bench oscilloscope. */
const RANGE_STEPS: readonly number[] = [1, 2, 5, 10];

function toMagnitude(value: number): Magnitude {
  // Going through the decimal text avoids logarithm rounding at powers of ten.
  const [mantissa = '0', exponent = '0'] = value.toExponential().split('e');
  return { mantissa: Number(mantissa), exponent: Number(exponent) };
}

/** Rounds up, while ignoring binary noise such as 1.1 * 100 = 110.00000000000001. */
function ceilTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const nearest = Math.round(scaled);
  const isNoise = Math.abs(scaled - nearest) <= scaled * Number.EPSILON * 4;
  return (isNoise ? nearest : Math.ceil(scaled)) / factor;
}

/**
 * Rounds a positive bound for display. It only ever rounds up: rounding an upper
 * bound down would promise a tighter zone than the one actually supplied.
 */
function toDisplayedBound(value: number): Magnitude {
  const { mantissa, exponent } = toMagnitude(value);
  if (exponent >= SCIENTIFIC_EXPONENT) {
    const rounded = ceilTo(mantissa, 2);
    return rounded >= 10 ? { mantissa: 1, exponent: exponent + 1 } : { mantissa: rounded, exponent };
  }
  const decimals = Math.min(3, Math.max(0, 2 - exponent));
  return toMagnitude(ceilTo(value, decimals));
}

function readScatter(maxScatterPc: number): Scatter {
  if (!Number.isFinite(maxScatterPc) || maxScatterPc < 0) {
    return { kind: 'unknown' };
  }
  if (maxScatterPc === 0) {
    return { kind: 'zero' };
  }
  // The trace is drawn from the displayed bound so that figure and text always agree.
  const bound = toDisplayedBound(maxScatterPc);
  const step = RANGE_STEPS.find((candidate) => bound.mantissa <= candidate) ?? 10;
  const fullScale =
    step === 10
      ? { mantissa: 1, exponent: bound.exponent + 1 }
      : { mantissa: step, exponent: bound.exponent };
  return { kind: 'area', bound, fullScale, ratio: bound.mantissa / step };
}

const NUMBER_FORMATS: Readonly<Record<OneWayPassLang, Intl.NumberFormat>> = {
  en: new Intl.NumberFormat('en-GB', { maximumFractionDigits: 3 }),
  fr: new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }),
};

const PLURAL_RULES: Readonly<Record<OneWayPassLang, Intl.PluralRules>> = {
  en: new Intl.PluralRules('en-GB'),
  fr: new Intl.PluralRules('fr-FR'),
};

/** Writes a distance with its abbreviated and spoken units, joined by a no-break space. */
function writeDistance(
  { mantissa, exponent }: Magnitude,
  lang: OneWayPassLang,
): { short: string; long: string } {
  const copy = COPY[lang];
  const format = NUMBER_FORMATS[lang];
  if (exponent >= SCIENTIFIC_EXPONENT) {
    const digits = `${format.format(mantissa)}E${exponent}`;
    return {
      short: `${digits}\u00A0${copy.parsecShort}`,
      long: `${digits}\u00A0${copy.parsecOther}`,
    };
  }
  const value = Number(`${mantissa}e${exponent}`);
  const digits = format.format(value);
  const unit = PLURAL_RULES[lang].select(value) === 'one' ? copy.parsecOne : copy.parsecOther;
  return {
    short: `${digits}\u00A0${copy.parsecShort}`,
    long: `${digits}\u00A0${unit}`,
  };
}

/* -------------------------------------------------------------------------- */
/* Readout                                                                    */
/* -------------------------------------------------------------------------- */

interface Readout {
  scatterText: string;
  caption: string;
  scopeLabel: string;
}

function writeReadout(scatter: Scatter, lang: OneWayPassLang): Readout {
  const copy = COPY[lang];
  const label = (detail: string): string => [copy.scopeRoute, detail, copy.scopeLimits].join(' ');

  switch (scatter.kind) {
    case 'unknown':
      return {
        scatterText: copy.scatterUnknown,
        caption: copy.captionNoScale,
        scopeLabel: label(copy.scopeUnknownRadius),
      };
    case 'zero':
      return {
        scatterText: copy.scatterUpTo(`0\u00A0${copy.parsecShort}`),
        caption: copy.captionZeroRadius,
        scopeLabel: label(copy.scopeZeroRadius),
      };
    case 'area': {
      const bound = writeDistance(scatter.bound, lang);
      const fullScale = writeDistance(scatter.fullScale, lang);
      return {
        scatterText: copy.scatterUpTo(bound.short),
        caption: copy.captionOuterRing(fullScale.short),
        scopeLabel: label(copy.scopeArea(bound.long, fullScale.long)),
      };
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Scope drawing                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Screen layout in viewBox units. The two ends sit at constant places whatever the
 * jump: only the scatter radius carries data, so the drawing cannot leak a position.
 */
const SCREEN = { width: 120, height: 72 } as const;
const ORIGIN = { x: 10, y: 36, radius: 5 } as const;
const LOST_END = { x: 84, y: 36, clearance: 8 } as const;
const OUTER_RING = 30;

function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Purely decorative: everything it shows is also stated in the surrounding text. */
function ScopeTrace({ scatter }: { scatter: Scatter }): ReactElement {
  const radius = scatter.kind === 'area' ? roundCoordinate(scatter.ratio * OUTER_RING) : 0;
  // The line stops at the edge of the zone: where the arrival falls inside is not known.
  const standOff =
    scatter.kind === 'unknown' ? OUTER_RING : Math.max(radius, LOST_END.clearance);
  const pathEnd = roundCoordinate(LOST_END.x - standOff);
  const outbound = `M${ORIGIN.x + ORIGIN.radius} ${ORIGIN.y}H${pathEnd}`;
  const { x, y } = LOST_END;

  return (
    <svg
      className="one-way-pass__trace"
      viewBox={`0 0 ${SCREEN.width} ${SCREEN.height}`}
      aria-hidden="true"
      focusable="false"
    >
      <path
        className="one-way-pass__graticule"
        d={`M${x} 3v4M${x} 65v4M${x - 33} ${y}h4M${x + 29} ${y}h4`}
      />
      {scatter.kind === 'area' && (
        <>
          <circle className="one-way-pass__graticule" cx={x} cy={y} r={OUTER_RING} />
          <circle className="one-way-pass__graticule" cx={x} cy={y} r={OUTER_RING / 2} />
          <circle className="one-way-pass__scatter" cx={x} cy={y} r={radius} />
        </>
      )}
      {scatter.kind === 'unknown' && (
        <path
          className="one-way-pass__unbounded"
          d={`M${x + 13} ${y - 13}l7-7M${x + 13} ${y + 13}l7 7M${x - 13} ${y + 13}l-7 7M${x - 13} ${y - 13}l-7-7`}
        />
      )}

      <circle
        className="one-way-pass__origin"
        cx={ORIGIN.x}
        cy={ORIGIN.y}
        r={ORIGIN.radius}
      />
      <path className="one-way-pass__outbound" d={outbound} />
      <path className="one-way-pass__impulse" d={outbound} pathLength={100} />
      <path
        className="one-way-pass__arrow"
        d={`M${roundCoordinate(pathEnd - 5)} ${y - 3.5}L${pathEnd} ${y}L${roundCoordinate(pathEnd - 5)} ${y + 3.5}`}
      />

      {/* Lost end: a crossed-out mark held between two clamp jaws. */}
      <path
        className="one-way-pass__lost-end"
        d={`M${x - 2.5} ${y - 2.5}l5 5M${x + 2.5} ${y - 2.5}l-5 5M${x - 3} ${y - 6}h-3v3M${x + 3} ${y - 6}h3v3M${x - 3} ${y + 6}h-3v-3M${x + 3} ${y + 6}h3v-3`}
      />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

function NameValue({ name, fallback }: { name: string | undefined; fallback: string }): ReactElement {
  if (name === undefined) {
    return <dd className="one-way-pass__name one-way-pass__name--unknown">{fallback}</dd>;
  }
  return (
    <dd className="one-way-pass__name" title={name}>
      <bdi>{name}</bdi>
    </dd>
  );
}

/**
 * Read-only review of a jump whose far gate has been destroyed. It holds no control:
 * the caller renders the confirm action next to it.
 */
export function OneWayPass(props: OneWayPassProps): ReactElement {
  const { lang, originName, knownRemnant, maxScatterPc } = props;
  const copy = COPY[lang];
  const scatter = readScatter(maxScatterPc);
  const readout = writeReadout(scatter, lang);

  return (
    <section className="one-way-pass" lang={lang} aria-label={copy.heading}>
      <div className="one-way-pass__header">
        <h3 className="one-way-pass__heading">{copy.heading}</h3>
        <p className="one-way-pass__clamp">
          <strong>{copy.noReturnWarning}</strong>
        </p>
      </div>

      <div className="one-way-pass__body">
        <figure className="one-way-pass__figure">
          <div className="one-way-pass__screen" role="img" aria-label={readout.scopeLabel}>
            <ScopeTrace scatter={scatter} />
          </div>
          <figcaption className="one-way-pass__caption">{readout.caption}</figcaption>
        </figure>

        <dl className="one-way-pass__facts">
          <div className="one-way-pass__fact one-way-pass__fact--inline">
            <dt>{copy.originTerm}</dt>
            <NameValue name={readName(originName)} fallback={copy.originUnknown} />
          </div>
          {/* The explicit spaces let the inline term and value wrap between words. */}
          <div className="one-way-pass__fact">
            <dt>{copy.arrivalTerm}</dt> <dd>{copy.arrivalOpenSpace}</dd>
            <NameValue name={readName(knownRemnant)} fallback={copy.remnantUnknown} />
          </div>
          <div className="one-way-pass__fact">
            <dt>{copy.scatterTerm}</dt> <dd>{readout.scatterText}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
