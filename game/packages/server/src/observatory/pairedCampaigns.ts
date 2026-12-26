/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
/**
 * Aggregate analysis of simulated campaigns paired by world seed.
 *
 * The module is pure. It performs no input or output and reads no clock.
 * Reports hold counts, estimates and closed enumerations only. Campaign
 * identifiers, world seeds, arm names and rule names never enter a report.
 */

export const MILESTONES = ['firstPaidIndustry', 'firstForeignExchange', 'secondColony', 'launch'] as const;

export type Milestone = (typeof MILESTONES)[number];

/** A null time means the milestone was not reached while the campaign was observed. */
export type MilestoneTimes = Readonly<Record<Milestone, number | null>>;

export type TimeUnit = 'tick' | 'second' | 'minute' | 'hour' | 'day';

export interface CampaignRecord {
  /** Unique identity of one simulated campaign. */
  readonly campaignId: string;
  /** Integer seed of the generated world. */
  readonly seed: number;
  /** Experimental arm, matched against the configured arms. */
  readonly arm: string;
  readonly clockMultiplier: number;
  /** Fingerprint of the start rules, matched exactly. */
  readonly startRules: string;
  /** Planned end of observation on the campaign clock. */
  readonly horizon: number;
  /** Time of early withdrawal, or null when observed through the horizon. */
  readonly withdrawnAt: number | null;
  readonly times: MilestoneTimes;
}

export interface AnalysisOptions {
  /** Accepted arms. Reports number them from one in this order. */
  readonly arms: readonly string[];
  /** Accepted clock multipliers, including the baseline. */
  readonly clockMultipliers: readonly number[];
  readonly baselineClockMultiplier: number;
  readonly startRules: string;
  readonly horizon: number;
  /** Defaults to tick. */
  readonly timeUnit?: TimeUnit;
  /** Largest absolute difference classified as a tie. Defaults to 1e-9. */
  readonly tieTolerance?: number;
  /** Zero disables the bootstrap. Other values must lie from 200 to 10000. */
  readonly resamples?: number;
  /** Unsigned 32-bit integer. */
  readonly bootstrapSeed?: number;
}

export type RejectionReason =
  | 'malformed'
  | 'conflictingIdentity'
  | 'incompatibleStartRules'
  | 'horizonMismatch'
  | 'unknownArm'
  | 'unknownClock'
  | 'impossibleTime'
  | 'ambiguousCell';

export interface RecordAccounting {
  readonly received: number;
  readonly accepted: number;
  /** Extra identical copies removed after the first. */
  readonly duplicates: number;
  readonly rejected: Readonly<Record<RejectionReason, number>>;
}

/** A null bound means the data place no limit on that side. */
export type QuantileEstimate =
  | { readonly status: 'identified'; readonly value: number }
  | {
      readonly status: 'bounded';
      readonly lower: number | null;
      readonly upper: number | null;
    }
  | { readonly status: 'unknown' };

export interface QuartileSummary {
  readonly lowerQuartile: QuantileEstimate;
  readonly median: QuantileEstimate;
  readonly upperQuartile: QuantileEstimate;
}

export type IntervalUnavailableReason = 'disabled' | 'noPairs' | 'tooFewPairs' | 'censoring';

export type IntervalEstimate =
  | {
      readonly status: 'estimated';
      readonly level: number;
      readonly resamples: number;
      readonly lower: number | null;
      readonly upper: number | null;
    }
  | {
      readonly status: 'unavailable';
      readonly reason: IntervalUnavailableReason;
    };

export interface MilestoneTimeSummary {
  readonly milestone: Milestone;
  readonly reached: number;
  readonly censored: number;
  readonly quartiles: QuartileSummary;
}

export interface CellSummary {
  readonly armNumber: number;
  readonly clockMultiplier: number;
  readonly isBaseline: boolean;
  readonly accepted: number;
  readonly withdrawn: number;
  /** Campaigns observed through the horizon. */
  readonly observed: number;
  readonly milestones: readonly MilestoneTimeSummary[];
}

export interface PairCounts {
  readonly worlds: number;
  readonly paired: number;
  readonly unpairedBaseline: number;
  readonly unpairedComparison: number;
  /** Worlds where at least one available campaign withdrew. */
  readonly withdrawn: number;
}

export interface DirectionCounts {
  readonly faster: number;
  readonly slower: number;
  readonly tied: number;
  readonly unresolved: number;
}

export interface SuccessChange {
  readonly both: number;
  /** Reached at the comparison speed only. */
  readonly gained: number;
  /** Reached at the baseline speed only. */
  readonly lost: number;
  readonly neither: number;
  /** Null when no discordant pair exists. */
  readonly signTestPValue: number | null;
}

export type MilestoneCaveat =
  | 'censoredPairs'
  | 'medianNotIdentified'
  | 'zeroWidthInterval'
  | 'noDiscordantPairs'
  | 'fewDiscordantPairs';

export type ComparisonCaveat =
  | 'noPairs'
  | 'singlePair'
  | 'tooFewPairsForInterval'
  | 'smallSample'
  | 'withdrawals'
  | 'unpairedWorlds';

export interface MilestoneComparison {
  readonly milestone: Milestone;
  /** Comparison time minus baseline time. */
  readonly difference: QuartileSummary;
  readonly interval: IntervalEstimate;
  readonly direction: DirectionCounts;
  readonly success: SuccessChange;
  readonly caveats: readonly MilestoneCaveat[];
}

export interface SpeedComparison {
  readonly armNumber: number;
  readonly baselineClockMultiplier: number;
  readonly comparisonClockMultiplier: number;
  readonly counts: PairCounts;
  readonly milestones: readonly MilestoneComparison[];
  readonly caveats: readonly ComparisonCaveat[];
}

export interface PairedReport {
  readonly horizon: number;
  readonly timeUnit: TimeUnit;
  readonly tieTolerance: number;
  readonly resamples: number;
  readonly bootstrapSeed: number;
  readonly accounting: RecordAccounting;
  readonly cells: readonly CellSummary[];
  readonly comparisons: readonly SpeedComparison[];
}

export const DEFAULT_RESAMPLES = 2_000;
export const MIN_RESAMPLES = 200;
export const MAX_RESAMPLES = 10_000;
export const DEFAULT_BOOTSTRAP_SEED = 1_729;
export const DEFAULT_TIE_TOLERANCE = 1e-9;
export const MIN_PAIRS_FOR_INTERVAL = 10;
export const SMALL_SAMPLE_PAIRS = 30;
export const MAX_RECORDS = 100_000;

const INTERVAL_LEVEL = 0.95;
const MAX_TEXT_LENGTH = 256;
const MAX_FACTOR_LEVELS = 16;
const UINT32_RANGE = 0x1_0000_0000;
/** Six one-sided discordant pairs are the first count able to give p below 0.05. */
const MIN_INFORMATIVE_DISCORDANT = 6;

const TIME_UNIT_LABELS: Readonly<Record<TimeUnit, string>> = {
  tick: 'ticks',
  second: 'seconds',
  minute: 'minutes',
  hour: 'hours',
  day: 'days',
};

/** Raised for invalid configuration. Messages never repeat supplied values. */
export class AnalysisConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalysisConfigError';
  }
}

interface Settings {
  readonly arms: readonly string[];
  readonly clocks: readonly number[];
  readonly baselineClock: number;
  readonly startRules: string;
  readonly horizon: number;
  readonly timeUnit: TimeUnit;
  readonly tieTolerance: number;
  readonly resamples: number;
  readonly bootstrapSeed: number;
}

/** The set of values compatible with one observation. */
interface Span {
  readonly low: number;
  readonly high: number;
}

/** Endpoints sorted separately, which preserves bounds on every order statistic. */
interface SortedSpans {
  readonly lows: Float64Array;
  readonly highs: Float64Array;
}

interface IdentityGroup {
  readonly record: CampaignRecord;
  copies: number;
  conflicting: boolean;
}

type Cell = ReadonlyMap<number, CampaignRecord>;

interface PreparedData {
  readonly accounting: RecordAccounting;
  readonly cells: readonly Cell[];
}

interface CampaignPair {
  readonly baseline: CampaignRecord;
  readonly comparison: CampaignRecord;
}

// Configuration

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_TEXT_LENGTH;
}

function isTextList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every(isText);
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isPositiveList(value: unknown): value is readonly number[] {
  return Array.isArray(value) && value.every(isPositiveFinite);
}

function resolveSettings(options: AnalysisOptions): Settings {
  const timeUnit = options.timeUnit ?? 'tick';
  const tieTolerance = options.tieTolerance ?? DEFAULT_TIE_TOLERANCE;
  const resamples = options.resamples ?? DEFAULT_RESAMPLES;
  const bootstrapSeed = options.bootstrapSeed ?? DEFAULT_BOOTSTRAP_SEED;

  if (
    !isTextList(options.arms) ||
    options.arms.length === 0 ||
    options.arms.length > MAX_FACTOR_LEVELS ||
    new Set(options.arms).size !== options.arms.length
  ) {
    throw new AnalysisConfigError('Arms must be a list of 1 to 16 unique non-empty strings.');
  }
  if (
    !isPositiveList(options.clockMultipliers) ||
    options.clockMultipliers.length < 2 ||
    options.clockMultipliers.length > MAX_FACTOR_LEVELS ||
    new Set(options.clockMultipliers).size !== options.clockMultipliers.length
  ) {
    throw new AnalysisConfigError('Clock multipliers must be a list of 2 to 16 unique positive numbers.');
  }
  if (!options.clockMultipliers.includes(options.baselineClockMultiplier)) {
    throw new AnalysisConfigError('The baseline must be one of the configured clock multipliers.');
  }
  if (!isText(options.startRules)) {
    throw new AnalysisConfigError('Start rules must be a non-empty string.');
  }
  if (!isPositiveFinite(options.horizon) || options.horizon > Number.MAX_SAFE_INTEGER) {
    throw new AnalysisConfigError('The horizon must be positive and within the safe integer range.');
  }
  if (!Object.hasOwn(TIME_UNIT_LABELS, timeUnit)) {
    throw new AnalysisConfigError('The time unit is not supported.');
  }
  if (!Number.isFinite(tieTolerance) || tieTolerance < 0) {
    throw new AnalysisConfigError('The tie tolerance must be a finite non-negative number.');
  }
  if (
    !Number.isInteger(resamples) ||
    (resamples !== 0 && (resamples < MIN_RESAMPLES || resamples > MAX_RESAMPLES))
  ) {
    throw new AnalysisConfigError('Resamples must be zero or an integer from 200 to 10000.');
  }
  if (!Number.isInteger(bootstrapSeed) || bootstrapSeed < 0 || bootstrapSeed >= UINT32_RANGE) {
    throw new AnalysisConfigError('The bootstrap seed must be an unsigned 32-bit integer.');
  }

  return {
    arms: [...options.arms],
    clocks: [...options.clockMultipliers].sort((a, b) => a - b),
    baselineClock: options.baselineClockMultiplier,
    startRules: options.startRules,
    horizon: options.horizon,
    timeUnit,
    tieTolerance,
    resamples,
    bootstrapSeed,
  };
}

// Record validation

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Returns undefined for a value of the wrong type and turns negative zero into zero. */
function parseTime(value: unknown): number | null | undefined {
  if (value === null) return null;
  return typeof value === 'number' ? value + 0 : undefined;
}

function parseTimes(input: unknown): MilestoneTimes | null {
  if (!isObject(input)) return null;
  const firstPaidIndustry = parseTime(input['firstPaidIndustry']);
  const firstForeignExchange = parseTime(input['firstForeignExchange']);
  const secondColony = parseTime(input['secondColony']);
  const launch = parseTime(input['launch']);
  if (
    firstPaidIndustry === undefined ||
    firstForeignExchange === undefined ||
    secondColony === undefined ||
    launch === undefined
  ) {
    return null;
  }
  return { firstPaidIndustry, firstForeignExchange, secondColony, launch };
}

function parseRecord(input: unknown): CampaignRecord | null {
  if (!isObject(input)) return null;
  const campaignId = input['campaignId'];
  const seed = input['seed'];
  const arm = input['arm'];
  const clockMultiplier = input['clockMultiplier'];
  const startRules = input['startRules'];
  const horizon = input['horizon'];
  const withdrawnAt = parseTime(input['withdrawnAt']);
  const times = parseTimes(input['times']);
  if (
    !isText(campaignId) ||
    typeof seed !== 'number' ||
    !Number.isSafeInteger(seed) ||
    !isText(arm) ||
    typeof clockMultiplier !== 'number' ||
    !isText(startRules) ||
    typeof horizon !== 'number' ||
    withdrawnAt === undefined ||
    times === null
  ) {
    return null;
  }
  return {
    campaignId,
    seed: seed + 0,
    arm,
    clockMultiplier,
    startRules,
    horizon,
    withdrawnAt,
    times,
  };
}

function sameRecord(a: CampaignRecord, b: CampaignRecord): boolean {
  return (
    a.campaignId === b.campaignId &&
    a.seed === b.seed &&
    a.arm === b.arm &&
    Object.is(a.clockMultiplier, b.clockMultiplier) &&
    a.startRules === b.startRules &&
    Object.is(a.horizon, b.horizon) &&
    Object.is(a.withdrawnAt, b.withdrawnAt) &&
    MILESTONES.every((name) => Object.is(a.times[name], b.times[name]))
  );
}

function hasPossibleTimes(record: CampaignRecord, horizon: number): boolean {
  const { withdrawnAt, times } = record;
  if (withdrawnAt !== null && !(withdrawnAt >= 0 && withdrawnAt < horizon)) {
    return false;
  }
  const lastObserved = withdrawnAt ?? horizon;
  return MILESTONES.every((name) => {
    const time = times[name];
    return time === null || (time >= 0 && time <= lastObserved);
  });
}

function findRejection(record: CampaignRecord, settings: Settings): RejectionReason | null {
  if (record.startRules !== settings.startRules) return 'incompatibleStartRules';
  if (record.horizon !== settings.horizon) return 'horizonMismatch';
  if (!settings.arms.includes(record.arm)) return 'unknownArm';
  if (!settings.clocks.includes(record.clockMultiplier)) return 'unknownClock';
  if (!hasPossibleTimes(record, settings.horizon)) return 'impossibleTime';
  return null;
}

function cellIndex(settings: Settings, armIndex: number, clockIndex: number): number {
  return armIndex * settings.clocks.length + clockIndex;
}

function prepareRecords(inputs: readonly unknown[], settings: Settings): PreparedData {
  const rejected: Record<RejectionReason, number> = {
    malformed: 0,
    conflictingIdentity: 0,
    incompatibleStartRules: 0,
    horizonMismatch: 0,
    unknownArm: 0,
    unknownClock: 0,
    impossibleTime: 0,
    ambiguousCell: 0,
  };

  const groups = new Map<string, IdentityGroup>();
  for (const input of inputs) {
    const record = parseRecord(input);
    if (record === null) {
      rejected.malformed += 1;
      continue;
    }
    const group = groups.get(record.campaignId);
    if (group === undefined) {
      groups.set(record.campaignId, { record, copies: 1, conflicting: false });
    } else {
      group.copies += 1;
      if (!sameRecord(group.record, record)) group.conflicting = true;
    }
  }

  let duplicates = 0;
  const candidates = Array.from(
    { length: settings.arms.length * settings.clocks.length },
    () => new Map<number, CampaignRecord[]>(),
  );
  for (const { record, copies, conflicting } of groups.values()) {
    if (conflicting) {
      rejected.conflictingIdentity += copies;
      continue;
    }
    duplicates += copies - 1;
    const reason = findRejection(record, settings);
    if (reason !== null) {
      rejected[reason] += 1;
      continue;
    }
    const index = cellIndex(
      settings,
      settings.arms.indexOf(record.arm),
      settings.clocks.indexOf(record.clockMultiplier),
    );
    const cell = requireItem(candidates, index);
    const sameWorld = cell.get(record.seed);
    if (sameWorld === undefined) cell.set(record.seed, [record]);
    else sameWorld.push(record);
  }

  let accepted = 0;
  const cells = candidates.map((candidate): Cell => {
    const cell = new Map<number, CampaignRecord>();
    for (const [seed, records] of candidate) {
      const [only] = records;
      if (records.length === 1 && only !== undefined) {
        cell.set(seed, only);
        accepted += 1;
      } else {
        rejected.ambiguousCell += records.length;
      }
    }
    return cell;
  });

  return {
    accounting: { received: inputs.length, accepted, duplicates, rejected },
    cells,
  };
}

// Statistics

function requireItem<T>(items: ArrayLike<T>, index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new RangeError('An internal index is outside its collection.');
  }
  return item;
}

function timeSpan(time: number | null, horizon: number): Span {
  return time === null ? { low: horizon, high: Number.POSITIVE_INFINITY } : { low: time, high: time };
}

/**
 * Bounds comparison minus baseline. A low endpoint is always finite before
 * subtraction, so infinity is never subtracted from infinity.
 */
function differenceSpan(baseline: number | null, comparison: number | null, horizon: number): Span {
  const from = timeSpan(baseline, horizon);
  const to = timeSpan(comparison, horizon);
  return { low: to.low - from.high, high: to.high - from.low };
}

function sortSpans(spans: readonly Span[]): SortedSpans {
  return {
    lows: Float64Array.from(spans, (span) => span.low).sort(),
    highs: Float64Array.from(spans, (span) => span.high).sort(),
  };
}

/** Requires a not above b. An infinite endpoint carries through unchanged. */
function interpolate(a: number, b: number, weight: number): number {
  if (weight === 0 || a === b) return a;
  if (!Number.isFinite(a)) return a;
  if (!Number.isFinite(b)) return b;
  return a + (b - a) * weight;
}

function sortedQuantile(sorted: Float64Array, probability: number): number {
  const position = (sorted.length - 1) * probability;
  const below = Math.floor(position);
  return interpolate(
    requireItem(sorted, below),
    requireItem(sorted, Math.ceil(position)),
    position - below,
  );
}

function finiteOrNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

function estimateQuantile(spans: SortedSpans, probability: number): QuantileEstimate {
  if (spans.lows.length === 0) return { status: 'unknown' };
  const lower = finiteOrNull(sortedQuantile(spans.lows, probability));
  const upper = finiteOrNull(sortedQuantile(spans.highs, probability));
  if (lower === null && upper === null) return { status: 'unknown' };
  if (lower !== null && lower === upper) {
    return { status: 'identified', value: lower };
  }
  return { status: 'bounded', lower, upper };
}

function summarizeQuartiles(spans: SortedSpans): QuartileSummary {
  return {
    lowerQuartile: estimateQuantile(spans, 0.25),
    median: estimateQuantile(spans, 0.5),
    upperQuartile: estimateQuantile(spans, 0.75),
  };
}

function deriveSeed(base: number, parts: readonly number[]): number {
  let state = base >>> 0;
  for (const part of parts) {
    state = Math.imul(state ^ (part + 1), 0x9e3779b1);
    state ^= state >>> 15;
    state = Math.imul(state, 0x85ebca77);
    state ^= state >>> 13;
  }
  return state >>> 0;
}

/** Deterministic xorshift generator returning values from zero up to one. */
function createUniformSource(seed: number): () => number {
  let state = seed === 0 ? 0x1f123bb5 : seed;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (Math.imul(state, 0x9e3779b1) >>> 0) / UINT32_RANGE;
  };
}

/** Finds the two sorted positions whose values average to the resampled median. */
function middlePositions(counts: Uint32Array, size: number): readonly [number, number] {
  const firstRank = Math.floor((size - 1) / 2);
  const secondRank = Math.floor(size / 2);
  let seen = 0;
  let first = -1;
  for (let position = 0; position < counts.length; position += 1) {
    seen += counts[position] ?? 0;
    if (first < 0 && seen > firstRank) first = position;
    if (seen > secondRank) return [first, position];
  }
  throw new RangeError('A bootstrap sample has an unexpected size.');
}

/**
 * Percentile bootstrap of the paired median. Each draw selects one world.
 * Sorted positions stand in for worlds, which keeps each endpoint distribution
 * unchanged and makes the result independent of input order.
 */
function bootstrapMedian(spans: SortedSpans, resamples: number, seed: number): IntervalEstimate {
  const size = spans.lows.length;
  if (size === 0) return { status: 'unavailable', reason: 'noPairs' };
  if (resamples === 0) return { status: 'unavailable', reason: 'disabled' };
  if (size < MIN_PAIRS_FOR_INTERVAL) {
    return { status: 'unavailable', reason: 'tooFewPairs' };
  }

  const nextUniform = createUniformSource(seed);
  const counts = new Uint32Array(size);
  const lowMedians = new Float64Array(resamples);
  const highMedians = new Float64Array(resamples);
  for (let sample = 0; sample < resamples; sample += 1) {
    counts.fill(0);
    for (let draw = 0; draw < size; draw += 1) {
      const position = Math.floor(nextUniform() * size);
      counts[position] = (counts[position] ?? 0) + 1;
    }
    const [first, second] = middlePositions(counts, size);
    lowMedians[sample] = interpolate(requireItem(spans.lows, first), requireItem(spans.lows, second), 0.5);
    highMedians[sample] = interpolate(
      requireItem(spans.highs, first),
      requireItem(spans.highs, second),
      0.5,
    );
  }

  const tail = (1 - INTERVAL_LEVEL) / 2;
  const lower = finiteOrNull(sortedQuantile(lowMedians.sort(), tail));
  const upper = finiteOrNull(sortedQuantile(highMedians.sort(), 1 - tail));
  if (lower === null && upper === null) {
    return { status: 'unavailable', reason: 'censoring' };
  }
  return {
    status: 'estimated',
    level: INTERVAL_LEVEL,
    resamples,
    lower,
    upper,
  };
}

/**
 * Two-sided sign test from the exact binomial distribution with probability
 * one half. Logarithms prevent underflow for large counts. Returns null when
 * both counts are zero.
 */
export function exactSignTest(gained: number, lost: number): number | null {
  if (!Number.isSafeInteger(gained) || !Number.isSafeInteger(lost) || gained < 0 || lost < 0) {
    throw new RangeError('Sign test counts must be non-negative integers.');
  }
  const trials = gained + lost;
  if (trials === 0) return null;
  if (gained === lost) return 1;

  const tail = Math.min(gained, lost);
  let logLargestTerm = -trials * Math.LN2;
  for (let i = 1; i <= tail; i += 1) {
    logLargestTerm += Math.log((trials - tail + i) / i);
  }
  let relativeTerm = 1;
  let relativeSum = 1;
  for (let k = tail; k > 0; k -= 1) {
    relativeTerm *= k / (trials - k + 1);
    relativeSum += relativeTerm;
  }
  const pValue = 2 * Math.exp(logLargestTerm + Math.log(relativeSum));
  return Math.min(1, Math.max(Number.MIN_VALUE, pValue));
}

// Aggregation

function summarizeCell(
  cell: Cell,
  armNumber: number,
  clockMultiplier: number,
  settings: Settings,
): CellSummary {
  const observed = [...cell.values()].filter((record) => record.withdrawnAt === null);
  return {
    armNumber,
    clockMultiplier,
    isBaseline: clockMultiplier === settings.baselineClock,
    accepted: cell.size,
    withdrawn: cell.size - observed.length,
    observed: observed.length,
    milestones: MILESTONES.map((milestone) => {
      const times = observed.map((record) => record.times[milestone]);
      const reached = times.filter((time) => time !== null).length;
      const spans = times.map((time) => timeSpan(time, settings.horizon));
      return {
        milestone,
        reached,
        censored: times.length - reached,
        quartiles: summarizeQuartiles(sortSpans(spans)),
      };
    }),
  };
}

function matchWorlds(
  baselineCell: Cell,
  comparisonCell: Cell,
): { readonly pairs: readonly CampaignPair[]; readonly counts: PairCounts } {
  const worlds = new Set([...baselineCell.keys(), ...comparisonCell.keys()]);
  const pairs: CampaignPair[] = [];
  let unpairedBaseline = 0;
  let unpairedComparison = 0;
  let withdrawn = 0;
  for (const seed of worlds) {
    const baseline = baselineCell.get(seed);
    const comparison = comparisonCell.get(seed);
    const anyWithdrawn =
      (baseline !== undefined && baseline.withdrawnAt !== null) ||
      (comparison !== undefined && comparison.withdrawnAt !== null);
    if (anyWithdrawn) withdrawn += 1;
    else if (comparison === undefined) unpairedBaseline += 1;
    else if (baseline === undefined) unpairedComparison += 1;
    else pairs.push({ baseline, comparison });
  }
  return {
    pairs,
    counts: {
      worlds: worlds.size,
      paired: pairs.length,
      unpairedBaseline,
      unpairedComparison,
      withdrawn,
    },
  };
}

function countDirections(spans: readonly Span[], tolerance: number): DirectionCounts {
  let faster = 0;
  let slower = 0;
  let tied = 0;
  let unresolved = 0;
  for (const { low, high } of spans) {
    if (high < -tolerance) faster += 1;
    else if (low > tolerance) slower += 1;
    else if (low >= -tolerance && high <= tolerance) tied += 1;
    else unresolved += 1;
  }
  return { faster, slower, tied, unresolved };
}

function countSuccess(pairs: readonly CampaignPair[], milestone: Milestone): SuccessChange {
  let both = 0;
  let gained = 0;
  let lost = 0;
  let neither = 0;
  for (const { baseline, comparison } of pairs) {
    const before = baseline.times[milestone] !== null;
    const after = comparison.times[milestone] !== null;
    if (before && after) both += 1;
    else if (after) gained += 1;
    else if (before) lost += 1;
    else neither += 1;
  }
  return {
    both,
    gained,
    lost,
    neither,
    signTestPValue: exactSignTest(gained, lost),
  };
}

function findMilestoneCaveats(
  pairCount: number,
  median: QuantileEstimate,
  interval: IntervalEstimate,
  success: SuccessChange,
): readonly MilestoneCaveat[] {
  if (pairCount === 0) return [];
  const caveats: MilestoneCaveat[] = [];
  const discordant = success.gained + success.lost;
  if (success.both < pairCount) caveats.push('censoredPairs');
  if (median.status !== 'identified') caveats.push('medianNotIdentified');
  if (interval.status === 'estimated' && interval.lower !== null && interval.lower === interval.upper) {
    caveats.push('zeroWidthInterval');
  }
  if (discordant === 0) caveats.push('noDiscordantPairs');
  else if (discordant < MIN_INFORMATIVE_DISCORDANT) {
    caveats.push('fewDiscordantPairs');
  }
  return caveats;
}

function findComparisonCaveats(counts: PairCounts): readonly ComparisonCaveat[] {
  const caveats: ComparisonCaveat[] = [];
  if (counts.paired === 0) {
    caveats.push('noPairs');
  } else {
    if (counts.paired === 1) caveats.push('singlePair');
    if (counts.paired < MIN_PAIRS_FOR_INTERVAL) {
      caveats.push('tooFewPairsForInterval');
    }
    if (counts.paired < SMALL_SAMPLE_PAIRS) caveats.push('smallSample');
  }
  if (counts.withdrawn > 0) caveats.push('withdrawals');
  if (counts.unpairedBaseline + counts.unpairedComparison > 0) {
    caveats.push('unpairedWorlds');
  }
  return caveats;
}

function compareSpeeds(
  baselineCell: Cell,
  comparisonCell: Cell,
  armNumber: number,
  clockIndex: number,
  settings: Settings,
): SpeedComparison {
  const { pairs, counts } = matchWorlds(baselineCell, comparisonCell);
  const milestones = MILESTONES.map((milestone, milestoneIndex): MilestoneComparison => {
    const spans = pairs.map(({ baseline, comparison }) =>
      differenceSpan(baseline.times[milestone], comparison.times[milestone], settings.horizon),
    );
    const sorted = sortSpans(spans);
    const difference = summarizeQuartiles(sorted);
    const interval = bootstrapMedian(
      sorted,
      settings.resamples,
      deriveSeed(settings.bootstrapSeed, [armNumber, clockIndex, milestoneIndex]),
    );
    const success = countSuccess(pairs, milestone);
    return {
      milestone,
      difference,
      interval,
      direction: countDirections(spans, settings.tieTolerance),
      success,
      caveats: findMilestoneCaveats(pairs.length, difference.median, interval, success),
    };
  });
  return {
    armNumber,
    baselineClockMultiplier: settings.baselineClock,
    comparisonClockMultiplier: requireItem(settings.clocks, clockIndex),
    counts,
    milestones,
    caveats: findComparisonCaveats(counts),
  };
}

/**
 * Validates records, pairs worlds across clock multipliers and returns
 * aggregates. Invalid records are counted. Invalid options raise
 * AnalysisConfigError.
 */
export function analyzePairedCampaigns(
  records: readonly unknown[],
  options: AnalysisOptions,
): PairedReport {
  const settings = resolveSettings(options);
  if (!Array.isArray(records) || records.length > MAX_RECORDS) {
    throw new AnalysisConfigError('Records must be a list with at most 100000 entries.');
  }
  const { accounting, cells } = prepareRecords(records, settings);
  const baselineIndex = settings.clocks.indexOf(settings.baselineClock);
  const cellSummaries: CellSummary[] = [];
  const comparisons: SpeedComparison[] = [];

  for (let armIndex = 0; armIndex < settings.arms.length; armIndex += 1) {
    const armNumber = armIndex + 1;
    const baselineCell = requireItem(cells, cellIndex(settings, armIndex, baselineIndex));
    settings.clocks.forEach((clockMultiplier, clockIndex) => {
      const cell = requireItem(cells, cellIndex(settings, armIndex, clockIndex));
      cellSummaries.push(summarizeCell(cell, armNumber, clockMultiplier, settings));
      if (clockIndex !== baselineIndex) {
        comparisons.push(compareSpeeds(baselineCell, cell, armNumber, clockIndex, settings));
      }
    });
  }

  return {
    horizon: settings.horizon,
    timeUnit: settings.timeUnit,
    tieTolerance: settings.tieTolerance,
    resamples: settings.resamples,
    bootstrapSeed: settings.bootstrapSeed,
    accounting,
    cells: cellSummaries,
    comparisons,
  };
}

// Markdown

const MILESTONE_LABELS: Readonly<Record<Milestone, string>> = {
  firstPaidIndustry: 'First paid industry',
  firstForeignExchange: 'First foreign exchange',
  secondColony: 'Second colony',
  launch: 'Launch',
};

const REJECTION_LABELS: readonly (readonly [RejectionReason, string])[] = [
  ['malformed', 'Rejected as malformed'],
  ['conflictingIdentity', 'Rejected for conflicting identity'],
  ['incompatibleStartRules', 'Excluded for incompatible start rules'],
  ['horizonMismatch', 'Rejected for a different horizon'],
  ['unknownArm', 'Rejected for an unconfigured arm'],
  ['unknownClock', 'Rejected for an unconfigured clock multiplier'],
  ['impossibleTime', 'Rejected for impossible times'],
  ['ambiguousCell', 'Rejected for several campaigns in one world cell'],
];

const INTERVAL_REASON_LABELS: Readonly<Record<IntervalUnavailableReason, string>> = {
  disabled: 'unavailable, resampling disabled',
  noPairs: 'unavailable, no pairs',
  tooFewPairs: 'unavailable, too few pairs',
  censoring: 'unavailable, censoring',
};

const COMPARISON_CAVEAT_TEXT: Readonly<Record<ComparisonCaveat, string>> = {
  noPairs: 'No complete pair is available. Every paired effect is unknown.',
  singlePair: 'One pair describes one world. Variation between worlds is unknown.',
  tooFewPairsForInterval: 'The interval is withheld because it requires at least 10 pairs.',
  smallSample: 'Fewer than 30 pairs are available. Estimates may change substantially with more worlds.',
  withdrawals: 'Worlds with a withdrawal are left out of paired estimates. Selection bias is possible.',
  unpairedWorlds: 'Unpaired worlds are left out of paired estimates. Their effect is unknown.',
};

const MILESTONE_CAVEAT_TEXT: Readonly<Record<MilestoneCaveat, string>> = {
  censoredPairs:
    'Some campaigns did not reach the milestone by the horizon. Their exact differences are unknown.',
  medianNotIdentified: 'Censoring prevents a single median value. The table shows the available bounds.',
  zeroWidthInterval:
    'The interval has zero width because the resampled medians did not vary. Uncertainty about unseen worlds remains.',
  noDiscordantPairs: 'No pair changed success status. The sign test is unavailable.',
  fewDiscordantPairs:
    'Fewer than six pairs changed success status. The sign test cannot give a p-value below 0.05.',
};

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return 'unknown';
  const rounded = Number(value.toFixed(3));
  if (rounded === 0) return value === 0 ? '0' : '0 (rounded)';
  return String(rounded);
}

function formatQuantile(estimate: QuantileEstimate): string {
  if (estimate.status === 'unknown') return 'unknown';
  if (estimate.status === 'identified') return formatNumber(estimate.value);
  const { lower, upper } = estimate;
  if (lower !== null && upper !== null) {
    return `between ${formatNumber(lower)} and ${formatNumber(upper)}`;
  }
  if (lower !== null) return `at least ${formatNumber(lower)}`;
  if (upper !== null) return `at most ${formatNumber(upper)}`;
  return 'unknown';
}

function formatInterval(interval: IntervalEstimate): string {
  if (interval.status === 'unavailable') {
    return INTERVAL_REASON_LABELS[interval.reason];
  }
  const lower = interval.lower === null ? 'no lower bound' : formatNumber(interval.lower);
  const upper = interval.upper === null ? 'no upper bound' : formatNumber(interval.upper);
  return `${lower} to ${upper}`;
}

function formatPValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'unavailable';
  return value < 0.0001 ? 'below 0.0001' : value.toFixed(4);
}

function formatRow(values: readonly string[]): string {
  return `| ${values.join(' | ')} |`;
}

function formatTable(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  return [formatRow(headers), formatRow(headers.map(() => '---')), ...rows.map(formatRow)].join('\n');
}

function renderAccounting(accounting: RecordAccounting): string {
  return formatTable(
    ['Category', 'Records'],
    [
      ['Received', String(accounting.received)],
      ['Accepted', String(accounting.accepted)],
      ['Identical duplicates removed', String(accounting.duplicates)],
      ...REJECTION_LABELS.map(([reason, label]) => [label, String(accounting.rejected[reason])]),
    ],
  );
}

function renderCell(cell: CellSummary): readonly string[] {
  const suffix = cell.isBaseline ? ' (baseline)' : '';
  return [
    `### Arm ${cell.armNumber}, clock multiplier ${cell.clockMultiplier}${suffix}`,
    formatTable(
      ['Accepted campaigns', 'Observed to horizon', 'Withdrawn'],
      [[String(cell.accepted), String(cell.observed), String(cell.withdrawn)]],
    ),
    formatTable(
      ['Milestone', 'Reached', 'Censored', 'Lower quartile', 'Median', 'Upper quartile'],
      cell.milestones.map((item) => [
        MILESTONE_LABELS[item.milestone],
        String(item.reached),
        String(item.censored),
        formatQuantile(item.quartiles.lowerQuartile),
        formatQuantile(item.quartiles.median),
        formatQuantile(item.quartiles.upperQuartile),
      ]),
    ),
  ];
}

function renderComparison(comparison: SpeedComparison): readonly string[] {
  const { counts, milestones } = comparison;
  const caveats = [
    ...comparison.caveats.map((caveat) => COMPARISON_CAVEAT_TEXT[caveat]),
    ...milestones.flatMap((item) =>
      item.caveats.map(
        (caveat) => `${MILESTONE_LABELS[item.milestone]}. ${MILESTONE_CAVEAT_TEXT[caveat]}`,
      ),
    ),
  ];
  const sections = [
    `### Arm ${comparison.armNumber}, clock multiplier ${comparison.comparisonClockMultiplier} compared with ${comparison.baselineClockMultiplier}`,
    formatTable(
      ['Worlds', 'Paired', 'Unpaired, baseline only', 'Unpaired, comparison only', 'Withdrawn'],
      [
        [
          String(counts.worlds),
          String(counts.paired),
          String(counts.unpairedBaseline),
          String(counts.unpairedComparison),
          String(counts.withdrawn),
        ],
      ],
    ),
    '#### Time differences',
    formatTable(
      [
        'Milestone',
        'Lower quartile',
        'Median',
        'Upper quartile',
        '95% interval for the median',
        'Faster',
        'Slower',
        'Tied',
        'Unresolved',
      ],
      milestones.map((item) => [
        MILESTONE_LABELS[item.milestone],
        formatQuantile(item.difference.lowerQuartile),
        formatQuantile(item.difference.median),
        formatQuantile(item.difference.upperQuartile),
        formatInterval(item.interval),
        String(item.direction.faster),
        String(item.direction.slower),
        String(item.direction.tied),
        String(item.direction.unresolved),
      ]),
    ),
    '#### Success by the horizon',
    formatTable(
      ['Milestone', 'Both speeds', 'Gained', 'Lost', 'Neither speed', 'Sign test p-value'],
      milestones.map((item) => [
        MILESTONE_LABELS[item.milestone],
        String(item.success.both),
        String(item.success.gained),
        String(item.success.lost),
        String(item.success.neither),
        formatPValue(item.success.signTestPValue),
      ]),
    ),
  ];
  if (caveats.length > 0) {
    sections.push('#### Caveats', caveats.map((caveat) => `- ${caveat}`).join('\n'));
  }
  return sections;
}

/** Renders fixed labels and validated numbers from an aggregate report. */
export function renderPairedReport(report: PairedReport): string {
  const unit = TIME_UNIT_LABELS[report.timeUnit];
  const bootstrapNote =
    report.resamples === 0
      ? 'Bootstrap resampling was disabled.'
      : `Bootstrap intervals use ${report.resamples} resamples of worlds and fixed seed ${report.bootstrapSeed}.`;
  const sections = [
    '# Paired campaign report',
    `Times use ${unit} on the campaign clock. Observation ends at ${report.horizon} ${unit}. Arm numbers follow the configured order.`,
    '## Record accounting',
    renderAccounting(report.accounting),
    '## Milestone times',
    ...report.cells.flatMap(renderCell),
    '## Paired comparisons',
    'Differences subtract the baseline time from the comparison time. Negative values mean the comparison reached the milestone earlier.',
    ...report.comparisons.flatMap(renderComparison),
    '## Interpretation limits',
    [
      `- ${bootstrapNote}`,
      '- Intervals are approximate and apply to worlds sampled in the same way.',
      '- P-values and intervals have no adjustment for multiple comparisons.',
      '- A large p-value leaves the presence and size of an effect uncertain.',
      '- Results apply to the configured start rules and horizon.',
    ].join('\n'),
  ];
  return `${sections.join('\n\n')}\n`;
}
