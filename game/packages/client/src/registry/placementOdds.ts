/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Pure maths behind the charter-location console. No DOM, no React, no state.
 *
 * Model: the radial distance D (in parsecs) of a raw placement draw, measured
 * from the centroid of the player's worlds, is log-normal:
 *
 *     ln D = ln(medianPc) + logSigma * Z,   Z ~ N(0, 1)
 *
 * This is the draw as it leaves the generator. It is conditioned neither on
 * the spacing rule nor on the range of any ship.
 *
 * Invalid input yields NaN, as with the Math.* functions. Callers that render
 * should first check `isChartable`.
 */

const SQRT_TWO_PI = Math.sqrt(2 * Math.PI);

/** Below this |z| the power series is used; above it, the continued fraction. */
const SERIES_LIMIT = 2.5;

/**
 * The truncation error of the continued fraction decays like
 * exp(-2 z sqrt(n)). At z = 2.5 and n = 160 that is about 1e-27.
 */
const FRACTION_TERMS = 160;

/** The chart stops at this quantile; the 0.5 % beyond it is not drawn. */
export const CHART_UPPER_PROBABILITY = 0.995;

export interface LogNormalParams {
  /** Median distance, in parsecs. Must be finite and > 0. */
  readonly medianPc: number;
  /** Standard deviation of ln(distance). Must be finite and > 0. */
  readonly logSigma: number;
}

export interface ProfilePoint {
  readonly distancePc: number;
  /** Density divided by its maximum, so always within [0, 1]. */
  readonly relativeDensity: number;
}

export interface AxisTicks {
  readonly step: number;
  readonly values: readonly number[];
}

/** Standard normal density. */
export function normalPdf(z: number): number {
  return Math.exp(-0.5 * z * z) / SQRT_TWO_PI;
}

/**
 * P(0 < Z < a) for 0 <= a < SERIES_LIMIT, from
 *
 *     phi(a) * (a + a^3/3 + a^5/(3*5) + a^7/(3*5*7) + ...)
 *
 * Every term is positive, so the sum itself suffers no cancellation.
 */
function centralMass(a: number): number {
  const square = a * a;
  let term = a;
  let sum = a;
  for (let k = 1; k <= 200; k += 1) {
    term *= square / (2 * k + 1);
    sum += term;
    if (term <= sum * Number.EPSILON * 0.25) break;
  }
  return sum * normalPdf(a);
}

/**
 * Mills ratio Q(a) / phi(a) for a >= SERIES_LIMIT, from Laplace's fraction
 *
 *     1 / (a + 1 / (a + 2 / (a + 3 / (a + ...))))
 *
 * evaluated from the inside out. All operands are positive.
 */
function millsRatio(a: number): number {
  let denominator = a;
  for (let k = FRACTION_TERMS; k >= 1; k -= 1) {
    denominator = a + k / denominator;
  }
  return 1 / denominator;
}

/** Q(a) = P(Z > a) for a >= 0, keeping relative precision far into the tail. */
function upperTail(a: number): number {
  return a < SERIES_LIMIT ? 0.5 - centralMass(a) : normalPdf(a) * millsRatio(a);
}

/** Standard normal distribution function, P(Z <= z). */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) return Number.NaN;
  if (z < 0) return upperTail(-z);
  return z < SERIES_LIMIT ? 0.5 + centralMass(z) : 1 - upperTail(z);
}

/**
 * Starting value for the quantile when 0 < p < 0.5: P. J. Acklam's rational
 * approximation. It is only a seed, refined by `normalQuantile`.
 */
function quantileSeed(p: number): number {
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    const numerator =
      ((((-7.784894002430293e-3 * q - 3.223964580411365e-1) * q - 2.400758277161838) * q -
        2.549732539343734) *
        q +
        4.374664141464968) *
        q +
      2.938163982698783;
    const denominator =
      (((7.784695709041462e-3 * q + 3.224671290700398e-1) * q + 2.445134137142996) * q +
        3.754408661907416) *
        q +
      1;
    return numerator / denominator;
  }
  const q = p - 0.5;
  const r = q * q;
  const numerator =
    ((((-3.969683028665376e1 * r + 2.209460984245205e2) * r - 2.759285104469687e2) * r +
      1.38357751867269e2) *
      r -
      3.066479806614716e1) *
      r +
    2.506628277459239;
  const denominator =
    ((((-5.447609879822406e1 * r + 1.615858368580409e2) * r - 1.556989798598866e2) * r +
      6.680131188771972e1) *
      r -
      1.328068155288572e1) *
      r +
    1;
  return (numerator * q) / denominator;
}

/**
 * Inverse of `normalCdf`. Returns -Infinity at 0, +Infinity at 1 and NaN
 * outside [0, 1].
 *
 * Only the lower half is solved. The upper half uses symmetry, which costs
 * nothing because 1 - p is exact in binary floating point for p in [0.5, 1].
 * The seed is refined by Halley's method, whose convergence is cubic:
 *
 *     u = (Phi(z) - p) / phi(z),   z <- z - u / (1 + z u / 2)
 */
export function normalQuantile(p: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1) return Number.NaN;
  if (p === 0) return Number.NEGATIVE_INFINITY;
  if (p === 1) return Number.POSITIVE_INFINITY;
  if (p === 0.5) return 0;
  if (p > 0.5) return -normalQuantile(1 - p);

  let z = quantileSeed(p);
  for (let i = 0; i < 3; i += 1) {
    const density = normalPdf(z);
    // Near the subnormal range the correction is mostly noise: keep the seed.
    if (density < 1e-290) break;
    const u = (normalCdf(z) - p) / density;
    z -= u / (1 + 0.5 * z * u);
  }
  return z;
}

/** Whether both parameters are finite and strictly positive. */
export function isValidLogNormal({ medianPc, logSigma }: LogNormalParams): boolean {
  return Number.isFinite(medianPc) && medianPc > 0 && Number.isFinite(logSigma) && logSigma > 0;
}

/** Standard score of a distance: (ln x - ln median) / sigma. Requires x > 0. */
export function distanceToZ(distancePc: number, params: LogNormalParams): number {
  if (!isValidLogNormal(params) || !(distancePc > 0)) return Number.NaN;
  return (Math.log(distancePc) - Math.log(params.medianPc)) / params.logSigma;
}

/** Inverse of `distanceToZ`: median * exp(sigma * z). */
export function zToDistance(z: number, params: LogNormalParams): number {
  if (!isValidLogNormal(params)) return Number.NaN;
  return params.medianPc * Math.exp(params.logSigma * z);
}

/** P(D <= distancePc): probability that a raw draw lands nearer. */
export function logNormalCdf(distancePc: number, params: LogNormalParams): number {
  if (Number.isNaN(distancePc) || !isValidLogNormal(params)) return Number.NaN;
  if (distancePc <= 0) return 0;
  return normalCdf(distanceToZ(distancePc, params));
}

/** P(D > distancePc), without the cancellation of 1 - CDF in the far tail. */
export function logNormalSurvival(distancePc: number, params: LogNormalParams): number {
  if (Number.isNaN(distancePc) || !isValidLogNormal(params)) return Number.NaN;
  if (distancePc <= 0) return 1;
  return normalCdf(-distanceToZ(distancePc, params));
}

/** Distance below which a fraction p of raw draws lands. */
export function logNormalQuantile(p: number, params: LogNormalParams): number {
  return zToDistance(normalQuantile(p), params);
}

/**
 * Probability density per parsec of radial distance. It is not a density per
 * unit of area or volume. Computed in log space so that 1/x cannot overflow
 * before the exponential brings it back down.
 */
export function logNormalPdf(distancePc: number, params: LogNormalParams): number {
  if (Number.isNaN(distancePc) || !isValidLogNormal(params)) return Number.NaN;
  if (distancePc <= 0 || distancePc === Number.POSITIVE_INFINITY) return 0;
  const z = distanceToZ(distancePc, params);
  return Math.exp(-0.5 * z * z - Math.log(distancePc)) / (params.logSigma * SQRT_TWO_PI);
}

/** Most likely distance, where the density peaks: median * exp(-sigma^2). */
export function logNormalMode(params: LogNormalParams): number {
  return zToDistance(-params.logSigma, params);
}

/**
 * Density at standard score z, divided by the density at the mode.
 *
 * Substituting x = m exp(s z) in the density gives a factor
 * exp(-z^2/2 - s z), which is maximal at z = -s. Completing the square leaves
 * exp(-(z + s)^2 / 2), which can neither overflow nor exceed 1.
 */
export function relativeDensityAtZ(z: number, logSigma: number): number {
  const shifted = z + logSigma;
  return Math.exp(-0.5 * shifted * shifted);
}

/** Range of z covered by the chart. At its lower end the curve is at 0.03 % of its peak. */
export function chartZRange(params: LogNormalParams): { readonly min: number; readonly max: number } {
  return { min: -(params.logSigma + 4), max: normalQuantile(CHART_UPPER_PROBABILITY) };
}

/** Whether the parameters are valid and give a finite, non-zero chart width. */
export function isChartable(params: LogNormalParams): boolean {
  if (!isValidLogNormal(params)) return false;
  const maxPc = logNormalQuantile(CHART_UPPER_PROBABILITY, params);
  return Number.isFinite(maxPc) && logNormalQuantile(0.01, params) > 0;
}

/**
 * Samples the density between two standard scores, both included. Even steps
 * in z put the points where the probability is, whatever the value of sigma.
 */
export function densityProfile(
  params: LogNormalParams,
  zFrom: number,
  zTo: number,
  segments: number,
): readonly ProfilePoint[] {
  const count = Math.max(1, Math.floor(segments));
  return Array.from({ length: count + 1 }, (_, index) => {
    const z = index === count ? zTo : zFrom + ((zTo - zFrom) * index) / count;
    return {
      distancePc: zToDistance(z, params),
      relativeDensity: relativeDensityAtZ(z, params.logSigma),
    };
  });
}

/**
 * Soft falloff with compact support: (1 - t^2)^2 for |t| < 1, and 0 beyond.
 * Value and slope both reach 0 at the edge, so gradients built from it end
 * without a visible seam and without any blur filter.
 */
export function softAttenuation(t: number): number {
  const remaining = 1 - t * t;
  return remaining > 0 ? remaining * remaining : 0;
}

/**
 * Round ticks from 0 to at most `max`, with a step of 1, 2 or 5 times a power
 * of ten and no more than `targetIntervals` intervals.
 */
export function axisTicks(max: number, targetIntervals: number): AxisTicks {
  if (!Number.isFinite(max) || max <= 0 || !(targetIntervals >= 1)) {
    return { step: Number.NaN, values: [] };
  }
  const rawStep = max / targetIntervals;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const ratio = rawStep / magnitude;
  const factor = ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10;
  const step = Number((factor * magnitude).toPrecision(12));
  const intervals = Math.floor(max / step + 1e-9);
  const values = Array.from({ length: intervals + 1 }, (_, index) =>
    Number((index * step).toPrecision(12)),
  );
  return { step, values };
}
