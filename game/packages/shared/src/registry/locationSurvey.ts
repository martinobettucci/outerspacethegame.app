/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Independent spatial audit of purchased worlds.
 *
 * Target law: every new world is drawn around the centroid of the worlds the
 * bidder held BEFORE the purchase, at distance r = 50 * exp(0.6 * N(0,1)) pc and
 * at a uniform bearing. Draws are independent and never selected on quality.
 *
 * The audit is pure. It returns aggregates only: no coordinate, no survey index.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface LocationSurvey {
  readonly count: 1 | 5;
  /** Worlds held before the purchase, without the new ones. */
  readonly bidderWorlds: readonly Point[];
  readonly newWorlds: readonly Point[];
  /** Every candidate drawn, rejected ones included. */
  readonly offered: number;
  readonly rejected: number;
}

export const TARGET_MEDIAN_PC = 50;
export const TARGET_SIGMA = 0.6;
export const FAR_DISTANCE_PC = 100;

export const MAX_SURVEYS = 10_000;
export const MAX_BIDDER_WORLDS = 10_000;
export const MAX_ABS_COORDINATE = 1e9;

/** Below these sizes a section is withheld: too noisy, and too close to raw data. */
export const MIN_WORLDS = 30;
export const MIN_FULL_PACKS = 100;

/** False alarm rate of each individual check. */
export const SIGNIFICANCE = 1e-4;
/** Two-sided normal threshold matching SIGNIFICANCE. */
const Z_CRITICAL = 3.890592;

/** Rejected share from which rejection deserves a mention. A convention, not a test. */
export const HIGH_REJECTION_SHARE = 0.1;

const FULL_PACK_SIZE = 5;
const PAIRS_PER_FULL_PACK = 10;
const PAIR_QUANTILE = 0.1;
/** Sampling noise allowance, in share units, once divided by sqrt(sample size). */
const NOISE_SCALE = 2.3;

export type CheckStatus = 'consistent' | 'distorted' | 'insufficient';

export type ExclusionReason =
  | 'unsupported-count'
  | 'count-drift'
  | 'no-bidder-worlds'
  | 'too-many-bidder-worlds'
  | 'invalid-coordinate'
  | 'overlaps-existing-world'
  | 'coincident-new-worlds'
  | 'zero-offset';

export type DistributionCode =
  | 'distance-law'
  | 'distance-too-short'
  | 'distance-too-long'
  | 'far-share'
  | 'quadrant-imbalance'
  | 'bearing-one-sided'
  | 'bearing-axial'
  | 'pack-bearings-aligned'
  | 'pack-bearings-spread'
  | 'pack-too-tight'
  | 'pack-too-loose';

export type DataCode = 'count-drift' | 'bad-geometry' | 'tally-drift';

/** Whether rejecting candidates is enough to explain a distortion. */
export type DistortionOrigin = 'beyond-rejection' | 'rejection-possible' | 'unknown';

export type Finding =
  | {
      readonly kind: 'distribution';
      readonly code: DistributionCode;
      readonly origin: DistortionOrigin;
      readonly meaning: string;
    }
  | { readonly kind: 'data'; readonly code: DataCode; readonly meaning: string }
  | { readonly kind: 'context'; readonly code: 'high-rejection'; readonly meaning: string };

export interface QuantileCheck {
  readonly probability: number;
  readonly observedPc: number;
  readonly expectedPc: number;
  /** Distribution-free interval; null when the sample cannot bound this quantile. */
  readonly intervalPc: { readonly low: number; readonly high: number } | null;
  readonly status: CheckStatus;
}

export interface DistanceAudit {
  readonly p10: QuantileCheck;
  readonly median: QuantileCheck;
  readonly p90: QuantileCheck;
  readonly law: {
    /** Largest gap between the empirical CDF and the target CDF. */
    readonly cdfDistance: number;
    /** Largest error the CDF approximation can add to cdfDistance. */
    readonly approximationError: number;
    readonly pValue: number;
    readonly status: CheckStatus;
  };
  readonly far: {
    readonly percentage: number;
    readonly expectedPercentage: number;
    readonly status: CheckStatus;
  };
}

/** Named by the signs of (dx, dy), so the reading does not depend on screen axes. */
export type Quadrant = 'xPlusYPlus' | 'xMinusYPlus' | 'xMinusYMinus' | 'xPlusYMinus';

export interface HarmonicCheck {
  /** 0 for a balanced sample, 1 when every bearing agrees. */
  readonly resultant: number;
  readonly pValue: number;
  /** Favoured direction, or axis for the second harmonic. Null unless distorted. */
  readonly directionDegrees: number | null;
  readonly status: CheckStatus;
}

export interface BearingAudit {
  readonly quadrantShares: Readonly<Record<Quadrant, number>>;
  readonly quadrantPValue: number;
  readonly quadrantStatus: CheckStatus;
  readonly firstHarmonic: HarmonicCheck;
  readonly secondHarmonic: HarmonicCheck;
}

export interface PackAudit {
  readonly fullPacks: number;
  readonly separationP10Pc: number;
  /** Share of pairs the target law puts below separationP10Pc; 0.10 is ideal. */
  readonly lawShareBelowP10: number;
  readonly separationStatus: CheckStatus;
  /** Mean cosine between two bearings of a pack; 0 when they are independent. */
  readonly meanPairCosine: number;
  readonly pairBearingStatus: CheckStatus;
}

export interface LedgerAudit {
  readonly expectedWorlds: number;
  readonly deliveredWorlds: number;
  readonly netCountDrift: number;
  /** Surveys whose delivered worlds differ from the count, signs not cancelled. */
  readonly driftingPacks: number;
  /** Surveys where the tally is invalid or offered - rejected is not what was delivered. */
  readonly inconsistentTallies: number;
  readonly offered: number;
  readonly rejected: number;
  readonly rejectedShare: number | null;
}

export type Verdict = 'consistent' | 'distorted' | 'unreliable-data' | 'insufficient';

export interface LocationAudit {
  readonly verdict: Verdict;
  readonly surveys: number;
  readonly usablePacks: number;
  readonly usableWorlds: number;
  readonly exclusions: Readonly<Record<ExclusionReason, number>>;
  readonly ledger: LedgerAudit;
  readonly distance: DistanceAudit | null;
  readonly bearing: BearingAudit | null;
  readonly packs: PackAudit | null;
  /** Mean squared distance of a bidder's worlds to their centroid. Never judged. */
  readonly territory: {
    readonly medianSquaredRadius: number | null;
    readonly baseline: 'unknown';
  };
  readonly findings: readonly Finding[];
}

// ---------------------------------------------------------------------------
// Numerical helpers
// ---------------------------------------------------------------------------

/**
 * Bound on |normalCdf - exact|: half of the 1.5e-7 bound of Abramowitz & Stegun
 * 7.1.26 on erf, with a small allowance for floating-point rounding.
 */
export const NORMAL_CDF_ERROR_BOUND = 8e-8;

export function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const polynomial =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const tail = 0.5 * polynomial * Math.exp(-x * x);
  return z >= 0 ? 1 - tail : tail;
}

/** Target CDF of the distance, in parsecs. */
export function targetDistanceCdf(distancePc: number): number {
  if (distancePc <= 0) return 0;
  return normalCdf(Math.log(distancePc / TARGET_MEDIAN_PC) / TARGET_SIGMA);
}

/**
 * Centroid with Kahan-Babuska (Neumaier) summation. Plain Kahan loses the
 * correction when a term outweighs the running sum, which is common when
 * positive and negative coordinates cancel out.
 */
export function compensatedCentroid(points: readonly Point[]): Point {
  if (points.length === 0) throw new RangeError('A centroid needs at least one point.');
  return { x: compensatedMean(points, 'x'), y: compensatedMean(points, 'y') };
}

function compensatedMean(points: readonly Point[], axis: 'x' | 'y'): number {
  let sum = 0;
  let correction = 0;
  for (const point of points) {
    const value = point[axis];
    const next = sum + value;
    correction += Math.abs(sum) >= Math.abs(value) ? sum - next + value : value - next + sum;
    sum = next;
  }
  return (sum + correction) / points.length;
}

function at(values: ArrayLike<number>, index: number): number {
  const value = values[index];
  if (value === undefined) throw new RangeError('Internal index out of range.');
  return value;
}

function interpolatedQuantile(sorted: ArrayLike<number>, probability: number): number {
  const position = (sorted.length - 1) * probability;
  const lower = Math.floor(position);
  const upper = Math.min(lower + 1, sorted.length - 1);
  const low = at(sorted, lower);
  return low + (at(sorted, upper) - low) * (position - lower);
}

/** Asymptotic Kolmogorov tail with Stephens' finite-sample correction. */
function kolmogorovPValue(cdfDistance: number, sampleSize: number): number {
  const root = Math.sqrt(sampleSize);
  const lambda = (root + 0.12 + 0.11 / root) * cdfDistance;
  if (lambda < 0.2) return 1;
  let total = 0;
  for (let k = 1; k <= 100; k += 1) {
    const term = Math.exp(-2 * k * k * lambda * lambda);
    total += k % 2 === 1 ? term : -term;
    if (term < 1e-14) break;
  }
  return Math.min(1, Math.max(0, 2 * total));
}

/** Upper tail of a chi-square with three degrees of freedom (closed form). */
function chiSquare3PValue(statistic: number): number {
  const tail =
    2 * normalCdf(-Math.sqrt(statistic)) + Math.sqrt((2 * statistic) / Math.PI) * Math.exp(-statistic / 2);
  return Math.min(1, tail);
}

/** Rayleigh test with the usual finite-sample correction. */
function rayleighPValue(resultant: number, sampleSize: number): number {
  const length = resultant * sampleSize;
  const inner = 1 + 4 * sampleSize + 4 * (sampleSize * sampleSize - length * length);
  return Math.min(1, Math.exp(Math.sqrt(Math.max(0, inner)) - (1 + 2 * sampleSize)));
}

/** Midpoint nodes over +/- 6 standard deviations of the log-distance. */
const RADIUS_NODES: readonly { readonly radius: number; readonly weight: number }[] = (() => {
  const step = 0.05;
  const raw = Array.from({ length: 240 }, (_, index) => {
    const z = -6 + (index + 0.5) * step;
    return { radius: TARGET_MEDIAN_PC * Math.exp(TARGET_SIGMA * z), weight: Math.exp((-z * z) / 2) };
  });
  const total = raw.reduce((sum, node) => sum + node.weight, 0);
  return raw.map((node) => ({ radius: node.radius, weight: node.weight / total }));
})();

/**
 * Probability that two independent draws around one centroid are closer than
 * `separationPc`. For two fixed radii the bearing part is exact (law of
 * cosines); only the radii are integrated numerically.
 */
export function targetPairSeparationCdf(separationPc: number): number {
  if (separationPc <= 0) return 0;
  const squared = separationPc * separationPc;
  let probability = 0;
  for (const a of RADIUS_NODES) {
    let inner = 0;
    for (const b of RADIUS_NODES) {
      const cosine = (a.radius * a.radius + b.radius * b.radius - squared) / (2 * a.radius * b.radius);
      inner += b.weight * Math.acos(Math.min(1, Math.max(-1, cosine)));
    }
    probability += a.weight * inner;
  }
  return probability / Math.PI;
}

// ---------------------------------------------------------------------------
// Pack geometry
// ---------------------------------------------------------------------------

interface Offset {
  readonly distance: number;
  readonly cosine: number;
  readonly sine: number;
}

type PackMeasure =
  | { readonly usable: false; readonly reason: ExclusionReason }
  | {
      readonly usable: true;
      readonly offsets: readonly Offset[];
      readonly separations: readonly number[];
      readonly squaredRadius: number;
    };

function excluded(reason: ExclusionReason): PackMeasure {
  return { usable: false, reason };
}

function isUsablePoint(point: Point): boolean {
  // NaN fails both comparisons.
  return Math.abs(point.x) <= MAX_ABS_COORDINATE && Math.abs(point.y) <= MAX_ABS_COORDINATE;
}

function isSupportedCount(count: number): boolean {
  return count === 1 || count === FULL_PACK_SIZE;
}

/**
 * Measures a pack, or excludes it whole. Dropping only the faulty world would
 * keep a selected remainder and bias the very distributions under audit.
 */
function measurePack(survey: LocationSurvey): PackMeasure {
  const { bidderWorlds, newWorlds } = survey;
  if (!isSupportedCount(survey.count)) return excluded('unsupported-count');
  if (newWorlds.length !== survey.count) return excluded('count-drift');
  if (bidderWorlds.length === 0) return excluded('no-bidder-worlds');
  if (bidderWorlds.length > MAX_BIDDER_WORLDS) return excluded('too-many-bidder-worlds');
  if (!newWorlds.every(isUsablePoint) || !bidderWorlds.every(isUsablePoint)) {
    return excluded('invalid-coordinate');
  }

  const centroid = compensatedCentroid(bidderWorlds);
  let squaredSum = 0;
  for (const held of bidderWorlds) {
    for (const added of newWorlds) {
      if (held.x === added.x && held.y === added.y) return excluded('overlaps-existing-world');
    }
    const dx = held.x - centroid.x;
    const dy = held.y - centroid.y;
    squaredSum += dx * dx + dy * dy;
  }

  const separations: number[] = [];
  for (const [index, first] of newWorlds.entries()) {
    for (const second of newWorlds.slice(index + 1)) {
      const dx = first.x - second.x;
      const dy = first.y - second.y;
      const separation = Math.sqrt(dx * dx + dy * dy);
      if (separation === 0) return excluded('coincident-new-worlds');
      separations.push(separation);
    }
  }

  const offsets: Offset[] = [];
  for (const world of newWorlds) {
    const dx = world.x - centroid.x;
    const dy = world.y - centroid.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance === 0) return excluded('zero-offset');
    offsets.push({ distance, cosine: dx / distance, sine: dy / distance });
  }

  return {
    usable: true,
    offsets,
    separations,
    squaredRadius: squaredSum / bidderWorlds.length,
  };
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

/** A distorted check, with its effect expressed as a shift in probability. */
interface Signal {
  readonly code: DistributionCode;
  readonly effect: number;
  /** Independent draws behind one observation: 1 for a world, 2 for a pair. */
  readonly draws: 1 | 2;
  readonly sampleSize: number;
}

interface Section<Audit> {
  readonly audit: Audit;
  readonly signals: readonly Signal[];
}

function statusOf(distorted: boolean): CheckStatus {
  return distorted ? 'distorted' : 'consistent';
}

function checkQuantile(sorted: Float64Array, probability: number, standardScore: number): QuantileCheck {
  const size = sorted.length;
  const expectedPc = TARGET_MEDIAN_PC * Math.exp(TARGET_SIGMA * standardScore);
  const observedPc = interpolatedQuantile(sorted, probability);
  const spread = Z_CRITICAL * Math.sqrt(size * probability * (1 - probability));
  const lowRank = Math.floor(size * probability - spread);
  const highRank = Math.ceil(size * probability + spread) + 1;
  if (lowRank < 1 || highRank > size) {
    return { probability, observedPc, expectedPc, intervalPc: null, status: 'insufficient' };
  }
  const low = at(sorted, lowRank - 1);
  const high = at(sorted, highRank - 1);
  return {
    probability,
    observedPc,
    expectedPc,
    intervalPc: { low, high },
    status: statusOf(expectedPc < low || expectedPc > high),
  };
}

function auditDistances(sorted: Float64Array): Section<DistanceAudit> {
  const size = sorted.length;
  const signals: Signal[] = [];

  const p10 = checkQuantile(sorted, 0.1, -1.2815515655446004);
  const median = checkQuantile(sorted, 0.5, 0);
  const p90 = checkQuantile(sorted, 0.9, 1.2815515655446004);
  const shifted = [p10, median, p90].filter((check) => check.status === 'distorted');
  const addShift = (code: DistributionCode, checks: readonly QuantileCheck[]): void => {
    if (checks.length === 0) return;
    const effect = Math.max(
      ...checks.map((check) => Math.abs(targetDistanceCdf(check.observedPc) - check.probability)),
    );
    signals.push({ code, effect, draws: 1, sampleSize: size });
  };
  addShift(
    'distance-too-short',
    shifted.filter((check) => check.observedPc < check.expectedPc),
  );
  addShift(
    'distance-too-long',
    shifted.filter((check) => check.observedPc >= check.expectedPc),
  );

  let cdfDistance = 0;
  let farCount = 0;
  for (let index = 0; index < size; index += 1) {
    const distance = at(sorted, index);
    const expected = targetDistanceCdf(distance);
    cdfDistance = Math.max(cdfDistance, (index + 1) / size - expected, expected - index / size);
    if (distance > FAR_DISTANCE_PC) farCount += 1;
  }
  const lawPValue = kolmogorovPValue(cdfDistance, size);
  const lawStatus = statusOf(lawPValue < SIGNIFICANCE);
  if (lawStatus === 'distorted') {
    signals.push({ code: 'distance-law', effect: cdfDistance, draws: 1, sampleSize: size });
  }

  const farShare = farCount / size;
  const expectedFar = 1 - targetDistanceCdf(FAR_DISTANCE_PC);
  const farVariance = expectedFar * (1 - expectedFar);
  const farScore = (farShare - expectedFar) / Math.sqrt(farVariance / size);
  const farStatus: CheckStatus =
    size * farVariance < 5 ? 'insufficient' : statusOf(Math.abs(farScore) > Z_CRITICAL);
  if (farStatus === 'distorted') {
    signals.push({
      code: 'far-share',
      effect: Math.abs(farShare - expectedFar),
      draws: 1,
      sampleSize: size,
    });
  }

  return {
    audit: {
      p10,
      median,
      p90,
      law: {
        cdfDistance,
        approximationError: NORMAL_CDF_ERROR_BOUND,
        pValue: lawPValue,
        status: lawStatus,
      },
      far: {
        percentage: 100 * farShare,
        expectedPercentage: 100 * expectedFar,
        status: farStatus,
      },
    },
    signals,
  };
}

/** Half-open quadrants, so that a world lying on an axis is counted once. */
function quadrantOf(offset: Offset): Quadrant {
  if (offset.cosine > 0 && offset.sine >= 0) return 'xPlusYPlus';
  if (offset.cosine <= 0 && offset.sine > 0) return 'xMinusYPlus';
  if (offset.cosine < 0 && offset.sine <= 0) return 'xMinusYMinus';
  return 'xPlusYMinus';
}

function checkHarmonic(cosineSum: number, sineSum: number, size: number, order: 1 | 2): HarmonicCheck {
  const resultant = Math.min(1, Math.sqrt(cosineSum * cosineSum + sineSum * sineSum) / size);
  const pValue = rayleighPValue(resultant, size);
  const status = statusOf(pValue < SIGNIFICANCE);
  const degrees = (Math.atan2(sineSum, cosineSum) * 180) / Math.PI;
  return {
    resultant,
    pValue,
    directionDegrees: status === 'distorted' ? ((degrees + 360) % 360) / order : null,
    status,
  };
}

function auditBearings(offsets: readonly Offset[]): Section<BearingAudit> {
  const size = offsets.length;
  const shares: Record<Quadrant, number> = {
    xPlusYPlus: 0,
    xMinusYPlus: 0,
    xMinusYMinus: 0,
    xPlusYMinus: 0,
  };
  let cosine1 = 0;
  let sine1 = 0;
  let cosine2 = 0;
  let sine2 = 0;
  for (const offset of offsets) {
    shares[quadrantOf(offset)] += 1 / size;
    cosine1 += offset.cosine;
    sine1 += offset.sine;
    cosine2 += offset.cosine * offset.cosine - offset.sine * offset.sine;
    sine2 += 2 * offset.cosine * offset.sine;
  }

  let chiSquare = 0;
  let totalVariation = 0;
  for (const share of Object.values(shares)) {
    const gap = share - 0.25;
    chiSquare += (size * gap * gap) / 0.25;
    totalVariation += Math.abs(gap) / 2;
  }
  const quadrantPValue = chiSquare3PValue(chiSquare);
  const quadrantStatus = statusOf(quadrantPValue < SIGNIFICANCE);
  const firstHarmonic = checkHarmonic(cosine1, sine1, size, 1);
  const secondHarmonic = checkHarmonic(cosine2, sine2, size, 2);

  const signals: Signal[] = [];
  if (quadrantStatus === 'distorted') {
    signals.push({
      code: 'quadrant-imbalance',
      effect: totalVariation,
      draws: 1,
      sampleSize: size,
    });
  }
  // A cosine spans [-1, 1], so a shift s in probability moves its mean by up to 2s.
  if (firstHarmonic.status === 'distorted') {
    signals.push({
      code: 'bearing-one-sided',
      effect: firstHarmonic.resultant / 2,
      draws: 1,
      sampleSize: size,
    });
  }
  if (secondHarmonic.status === 'distorted') {
    signals.push({
      code: 'bearing-axial',
      effect: secondHarmonic.resultant / 2,
      draws: 1,
      sampleSize: size,
    });
  }

  return {
    audit: {
      quadrantShares: shares,
      quadrantPValue,
      quadrantStatus,
      firstHarmonic,
      secondHarmonic,
    },
    signals,
  };
}

/**
 * @param separations ten consecutive values per full pack
 * @param pairCosineSum sum of cos(bearing difference) over the same pairs
 */
function auditFullPacks(
  separations: readonly number[],
  pairCosineSum: number,
  fullPacks: number,
): Section<PackAudit> {
  const separationP10Pc = interpolatedQuantile(Float64Array.from(separations).sort(), PAIR_QUANTILE);
  const lawShareBelowP10 = targetPairSeparationCdf(separationP10Pc);

  // Pairs of one pack share worlds, so the pack is the independent unit here.
  const packShares: number[] = [];
  for (let start = 0; start < separations.length; start += PAIRS_PER_FULL_PACK) {
    let below = 0;
    for (let pair = 0; pair < PAIRS_PER_FULL_PACK; pair += 1) {
      if (at(separations, start + pair) <= separationP10Pc) below += 1;
    }
    packShares.push(below / PAIRS_PER_FULL_PACK);
  }
  const meanShare = packShares.reduce((sum, share) => sum + share, 0) / fullPacks;
  const squares = packShares.reduce((sum, share) => sum + (share - meanShare) ** 2, 0);
  const clusteredError = Math.sqrt(squares / (fullPacks - 1) / fullPacks);
  const pairs = fullPacks * PAIRS_PER_FULL_PACK;
  // The independent-pair error is a floor: identical packs would otherwise give 0.
  const independentError = Math.sqrt((PAIR_QUANTILE * (1 - PAIR_QUANTILE)) / pairs);
  const separationScore = (lawShareBelowP10 - PAIR_QUANTILE) / Math.max(clusteredError, independentError);
  const separationStatus = statusOf(Math.abs(separationScore) > Z_CRITICAL);

  // Under uniform bearings pair cosines are uncorrelated with variance 1/2.
  const meanPairCosine = pairCosineSum / pairs;
  const pairBearingStatus = statusOf(Math.abs(meanPairCosine) * Math.sqrt(2 * pairs) > Z_CRITICAL);

  const signals: Signal[] = [];
  if (separationStatus === 'distorted') {
    signals.push({
      code: separationScore < 0 ? 'pack-too-tight' : 'pack-too-loose',
      effect: Math.abs(lawShareBelowP10 - PAIR_QUANTILE),
      draws: 2,
      sampleSize: fullPacks,
    });
  }
  if (pairBearingStatus === 'distorted') {
    signals.push({
      code: meanPairCosine > 0 ? 'pack-bearings-aligned' : 'pack-bearings-spread',
      effect: Math.abs(meanPairCosine) / 2,
      draws: 2,
      sampleSize: fullPacks,
    });
  }

  return {
    audit: {
      fullPacks,
      separationP10Pc,
      lawShareBelowP10,
      separationStatus,
      meanPairCosine,
      pairBearingStatus,
    },
    signals,
  };
}

function auditLedger(surveys: readonly LocationSurvey[]): LedgerAudit {
  let expectedWorlds = 0;
  let deliveredWorlds = 0;
  let driftingPacks = 0;
  let inconsistentTallies = 0;
  let offered = 0;
  let rejected = 0;
  for (const survey of surveys) {
    const delivered = survey.newWorlds.length;
    if (isSupportedCount(survey.count)) {
      expectedWorlds += survey.count;
      deliveredWorlds += delivered;
      if (delivered !== survey.count) driftingPacks += 1;
    }
    const validTally =
      Number.isSafeInteger(survey.offered) &&
      Number.isSafeInteger(survey.rejected) &&
      survey.rejected >= 0 &&
      survey.rejected <= survey.offered;
    if (!validTally || survey.offered - survey.rejected !== delivered) inconsistentTallies += 1;
    if (validTally) {
      offered += survey.offered;
      rejected += survey.rejected;
    }
  }
  return {
    expectedWorlds,
    deliveredWorlds,
    netCountDrift: deliveredWorlds - expectedWorlds,
    driftingPacks,
    inconsistentTallies,
    offered,
    rejected,
    rejectedShare: offered > 0 ? rejected / offered : null,
  };
}

// ---------------------------------------------------------------------------
// Explanations
// ---------------------------------------------------------------------------

const DISTRIBUTION_MEANINGS: Readonly<Record<DistributionCode, string>> = {
  'distance-law':
    'The distances as a whole do not follow the target lognormal law. The quantiles and the far share show where the gap lies.',
  'distance-too-short':
    'Worlds land closer to the bidder than the law allows. Typical causes: the centroid was recomputed after adding a new world (with n worlds held, its distance is then multiplied by n/(n+1)), later worlds of a pack were centred on earlier ones, or far candidates were refused.',
  'distance-too-long':
    'Worlds land farther from the bidder than the law allows. Typical causes: a constant added to the distance, a centroid that is stale or belongs to other worlds, or near candidates refused for lack of room.',
  'far-share':
    'The percentage of worlds beyond 100 pc is off. The upper tail was cut, stretched or refilled, even if the median looks right.',
  'quadrant-imbalance':
    'Some quadrants around the bidder receive more worlds than others. Typical causes: a lost sign, a bearing range shorter than a full turn, or a map edge refusing candidates.',
  'bearing-one-sided':
    'Bearings favour one direction, so successive purchases pull the territory that way. Typical causes: a truncated bearing range, a repeated bearing or a shifted centroid.',
  'bearing-axial':
    'Bearings favour both ends of one axis, which quadrant averages or the first harmonic can miss. Typical causes: x and y scaled differently, or sine and cosine sharing a sign.',
  'pack-bearings-aligned':
    'Worlds of one pack leave in similar directions. Typical cause: a bearing or a random seed reused inside the pack, which global averages can hide.',
  'pack-bearings-spread':
    'Worlds of one pack avoid each other in direction. Typical cause: bearings spaced evenly on purpose, or a strong minimum separation, instead of independent draws.',
  'pack-too-tight':
    'The closest pairs of a pack are closer than independent draws would give: the pack is clustered.',
  'pack-too-loose':
    'The closest pairs of a pack are farther apart than independent draws would give. A minimum separation rule has this effect.',
};

const DATA_MEANINGS: Readonly<Record<DataCode, string>> = {
  'count-drift':
    'Some packs did not deliver the number of worlds purchased. They are excluded whole, so the distributions say nothing about them.',
  'bad-geometry':
    'Some packs have no measurable geometry (see the exclusion counts) and are excluded whole. A new world overlapping a held one usually means the snapshot was taken after placement.',
  'tally-drift':
    'For some packs, offered minus rejected does not match the worlds delivered. The rejected share, and any explanation based on it, is not reliable.',
};

const HIGH_REJECTION_MEANING =
  'Many candidates were rejected. Accepted worlds follow the target law given acceptance, not the target law itself, so a distortion can appear even with a correct draw.';

const ORIGIN_MEANINGS: Readonly<Record<DistortionOrigin, string>> = {
  'beyond-rejection':
    'The recorded rejections are too few to explain this. Check the placement arithmetic or the survey snapshot first.',
  'rejection-possible':
    'The recorded rejections are numerous enough to explain this alone. Check which candidates are refused before suspecting the draw.',
  unknown: 'The records are incomplete, so the role of rejections cannot be determined.',
};

/**
 * Rejecting a share q of the candidates cannot move the probability of any event
 * by more than q (2q for a pair of draws). A larger shift, beyond sampling noise,
 * must come from somewhere else.
 */
function originOf(signal: Signal, ledger: LedgerAudit, recordsComplete: boolean): DistortionOrigin {
  if (!recordsComplete || ledger.rejectedShare === null) return 'unknown';
  if (ledger.rejected === 0) return 'beyond-rejection';
  const noise = NOISE_SCALE / Math.sqrt(signal.sampleSize);
  const limit = signal.draws * (ledger.rejectedShare + noise);
  return signal.effect > limit ? 'beyond-rejection' : 'rejection-possible';
}

function verdictOf(findings: readonly Finding[], measured: boolean): Verdict {
  if (findings.some((finding) => finding.kind === 'distribution')) return 'distorted';
  if (findings.some((finding) => finding.kind === 'data')) return 'unreliable-data';
  return measured ? 'consistent' : 'insufficient';
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

/** @throws RangeError when the batch exceeds MAX_SURVEYS. */
export function auditLocationSurveys(surveys: readonly LocationSurvey[]): LocationAudit {
  if (surveys.length > MAX_SURVEYS) {
    throw new RangeError(`A batch is limited to ${MAX_SURVEYS} surveys.`);
  }

  const exclusions: Record<ExclusionReason, number> = {
    'unsupported-count': 0,
    'count-drift': 0,
    'no-bidder-worlds': 0,
    'too-many-bidder-worlds': 0,
    'invalid-coordinate': 0,
    'overlaps-existing-world': 0,
    'coincident-new-worlds': 0,
    'zero-offset': 0,
  };
  const offsets: Offset[] = [];
  const separations: number[] = [];
  const squaredRadii: number[] = [];
  let pairCosineSum = 0;
  let fullPacks = 0;

  for (const survey of surveys) {
    const measure = measurePack(survey);
    if (!measure.usable) {
      exclusions[measure.reason] += 1;
      continue;
    }
    squaredRadii.push(measure.squaredRadius);
    let cosineSum = 0;
    let sineSum = 0;
    for (const offset of measure.offsets) {
      offsets.push(offset);
      cosineSum += offset.cosine;
      sineSum += offset.sine;
    }
    if (measure.offsets.length === FULL_PACK_SIZE) {
      fullPacks += 1;
      for (const separation of measure.separations) separations.push(separation);
      // |sum of unit vectors|^2 = n + 2 * (sum of pair cosines)
      pairCosineSum += (cosineSum * cosineSum + sineSum * sineSum - FULL_PACK_SIZE) / 2;
    }
  }

  const usablePacks = squaredRadii.length;
  const measured = offsets.length >= MIN_WORLDS;
  const distance = measured
    ? auditDistances(Float64Array.from(offsets, (offset) => offset.distance).sort())
    : null;
  const bearing = measured ? auditBearings(offsets) : null;
  const packs = fullPacks >= MIN_FULL_PACKS ? auditFullPacks(separations, pairCosineSum, fullPacks) : null;

  const ledger = auditLedger(surveys);
  const recordsComplete = usablePacks === surveys.length && ledger.inconsistentTallies === 0;
  const signals = [...(distance?.signals ?? []), ...(bearing?.signals ?? []), ...(packs?.signals ?? [])];
  const findings: Finding[] = signals.map((signal) => {
    const origin = originOf(signal, ledger, recordsComplete);
    return {
      kind: 'distribution',
      code: signal.code,
      origin,
      meaning: `${DISTRIBUTION_MEANINGS[signal.code]} ${ORIGIN_MEANINGS[origin]}`,
    };
  });

  const miscounted = exclusions['count-drift'] + exclusions['unsupported-count'];
  const badGeometry = surveys.length - usablePacks - miscounted;
  const addData = (code: DataCode, occurrences: number): void => {
    if (occurrences > 0) findings.push({ kind: 'data', code, meaning: DATA_MEANINGS[code] });
  };
  addData('count-drift', miscounted);
  addData('bad-geometry', badGeometry);
  addData('tally-drift', ledger.inconsistentTallies);
  if (ledger.rejectedShare !== null && ledger.rejectedShare >= HIGH_REJECTION_SHARE) {
    findings.push({ kind: 'context', code: 'high-rejection', meaning: HIGH_REJECTION_MEANING });
  }

  return {
    verdict: verdictOf(findings, measured),
    surveys: surveys.length,
    usablePacks,
    usableWorlds: offsets.length,
    exclusions,
    ledger,
    distance: distance?.audit ?? null,
    bearing: bearing?.audit ?? null,
    packs: packs?.audit ?? null,
    territory: {
      medianSquaredRadius:
        usablePacks >= MIN_WORLDS
          ? interpolatedQuantile(Float64Array.from(squaredRadii).sort(), 0.5)
          : null,
      baseline: 'unknown',
    },
    findings,
  };
}

function formatPercent(share: number): string {
  return `${(100 * share).toFixed(1)}%`;
}

function describeQuantile(label: string, check: QuantileCheck): string {
  const interval =
    check.intervalPc === null
      ? 'no interval, sample too small'
      : `interval ${check.intervalPc.low.toFixed(1)} to ${check.intervalPc.high.toFixed(1)} pc`;
  return `${label}: ${check.observedPc.toFixed(1)} pc, expected ${check.expectedPc.toFixed(1)} pc, ${interval} (${check.status})`;
}

function describeHarmonic(label: string, check: HarmonicCheck): string {
  const direction =
    check.directionDegrees === null ? '' : `, towards ${check.directionDegrees.toFixed(0)} degrees`;
  return `${label}: strength ${check.resultant.toFixed(3)}${direction} (${check.status})`;
}

/**
 * Plain-text report. Every status is a word on its own labelled line, so it
 * reads the same in a log, a terminal or a screen reader.
 */
export function renderLocationAudit(audit: LocationAudit): string {
  const { ledger, distance, bearing, packs, territory } = audit;
  const lines: string[] = [
    `Verdict: ${audit.verdict}`,
    `Packs measured: ${audit.usablePacks} of ${audit.surveys} (${audit.usableWorlds} worlds)`,
  ];
  for (const [reason, occurrences] of Object.entries(audit.exclusions)) {
    if (occurrences > 0) lines.push(`Packs excluded, ${reason}: ${occurrences}`);
  }

  lines.push(
    '',
    'Deliveries',
    `Worlds delivered: ${ledger.deliveredWorlds}, purchased: ${ledger.expectedWorlds}, net drift: ${ledger.netCountDrift}`,
    `Packs with a wrong count: ${ledger.driftingPacks}`,
    `Packs with an inconsistent tally: ${ledger.inconsistentTallies}`,
    ledger.rejectedShare === null
      ? 'Rejected share: not available'
      : `Rejected share: ${formatPercent(ledger.rejectedShare)} of ${ledger.offered} candidates`,
  );

  lines.push('', 'Distances');
  if (distance === null) {
    lines.push(`Not assessed: fewer than ${MIN_WORLDS} measurable worlds`);
  } else {
    lines.push(
      describeQuantile('10th percentile', distance.p10),
      describeQuantile('Median', distance.median),
      describeQuantile('90th percentile', distance.p90),
      `Largest gap to the target law: ${distance.law.cdfDistance.toFixed(4)} (${distance.law.status})`,
      `Beyond ${FAR_DISTANCE_PC} pc: ${distance.far.percentage.toFixed(1)}%, expected ${distance.far.expectedPercentage.toFixed(1)}% (${distance.far.status})`,
    );
  }

  lines.push('', 'Bearings');
  if (bearing === null) {
    lines.push(`Not assessed: fewer than ${MIN_WORLDS} measurable worlds`);
  } else {
    const shares = bearing.quadrantShares;
    lines.push(
      `Quadrant x+ y+: ${formatPercent(shares.xPlusYPlus)}`,
      `Quadrant x- y+: ${formatPercent(shares.xMinusYPlus)}`,
      `Quadrant x- y-: ${formatPercent(shares.xMinusYMinus)}`,
      `Quadrant x+ y-: ${formatPercent(shares.xPlusYMinus)}`,
      `Quadrant balance: ${bearing.quadrantStatus}`,
      describeHarmonic('First harmonic, one-sided pull', bearing.firstHarmonic),
      describeHarmonic('Second harmonic, axial pull', bearing.secondHarmonic),
    );
  }

  lines.push('', 'Packs of five');
  if (packs === null) {
    lines.push(`Not assessed: fewer than ${MIN_FULL_PACKS} measurable packs of five`);
  } else {
    lines.push(
      `Pair separation, 10th percentile: ${packs.separationP10Pc.toFixed(1)} pc; the target law puts ${formatPercent(packs.lawShareBelowP10)} of pairs below it, expected 10.0% (${packs.separationStatus})`,
      `Mean cosine between bearings: ${packs.meanPairCosine.toFixed(3)}, expected 0 (${packs.pairBearingStatus})`,
    );
  }

  lines.push(
    '',
    'Bidder territory',
    territory.medianSquaredRadius === null
      ? 'Median squared radius: not available'
      : `Median squared radius: ${territory.medianSquaredRadius.toFixed(0)} pc squared, baseline unknown, not judged`,
    '',
    'Findings',
  );
  if (audit.findings.length === 0) lines.push('None');
  for (const finding of audit.findings) lines.push(`${finding.code}: ${finding.meaning}`);
  return lines.join('\n');
}
