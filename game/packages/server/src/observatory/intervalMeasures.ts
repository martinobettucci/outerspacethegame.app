/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
/**
 * Time-weighted indicators for a space economy.
 *
 * Every timestamp is an integer number of game-clock milliseconds.
 * Every interval is half open and contains its start and excludes its end.
 * Inputs are read only and results are independent of input order and replay.
 */

export const DAY_MS = 86_400_000;

export const WORLD_COHORTS = [3, 4, 5] as const;

/** Half-open range of game-clock milliseconds. */
export interface Window {
  readonly start: number;
  readonly end: number;
}

export type Segment = Window;

export interface SegmentSplit {
  readonly inside: readonly Segment[];
  readonly outside: readonly Segment[];
}

export interface IntervalEvent {
  /** Stable identifier, unique inside one input list. */
  readonly id: string;
  /** Hull, lot, refinery or world identifier, unique across kinds. */
  readonly subject: string;
  /** Null when the origin was missed. */
  readonly start: number | null;
  /** Null when the interval is still open. */
  readonly end: number | null;
}

export interface StorageInterval extends IntervalEvent {
  readonly allied: boolean;
}

export interface EscrowInterval extends IntervalEvent {
  /** Instant of return to the owner, or null when no return was recorded. */
  readonly returnedAt: number | null;
  /** Instant of plunder, or null when no plunder was recorded. */
  readonly plunderedAt: number | null;
}

/** Activity of one refinery or one world under one empire. */
export interface EmpireInterval extends IntervalEvent {
  /** Null when the empire is not identified. */
  readonly empire: string | null;
}

export interface ProjectRecord {
  readonly id: string;
  /** Null while the project has not launched. */
  readonly launchedAt: number | null;
}

export interface ContributionEvent {
  readonly id: string;
  readonly project: string;
  readonly empire: string | null;
  readonly paid: boolean;
  /** Payment instant for a paid contribution, or null when it was missed. */
  readonly at: number | null;
}

export interface EscrowInput {
  readonly eligible: readonly IntervalEvent[];
  readonly escrow: readonly EscrowInterval[];
}

export interface AssemblyInput {
  readonly projects: readonly ProjectRecord[];
  readonly contributions: readonly ContributionEvent[];
  readonly refineries: readonly EmpireInterval[];
  readonly worlds: readonly EmpireInterval[];
}

export interface MeasureOptions {
  /** Length of one reported day in game-clock milliseconds. */
  readonly dayMs?: number;
}

export interface DurationMeasure {
  /** Exact duration supported by known intervals. */
  readonly ms: number;
  readonly days: number;
  /** Largest additional duration that excluded intervals could supply. */
  readonly uncertainMs: number;
  /** Known duration over known plus uncertain duration. */
  readonly coverage: number | null;
}

/**
 * Counters over distinct identifiers.
 * The records field equals used plus withoutOverlap plus missingStart
 * plus unidentified plus conflicting.
 */
export interface IntervalQuality {
  readonly records: number;
  readonly used: number;
  /** Subset of used whose end is still open. */
  readonly open: number;
  /** Intervals with no positive duration inside the measured range. */
  readonly withoutOverlap: number;
  /** Excluded intervals whose missed origin could affect the range. */
  readonly missingStart: number;
  /** Excluded intervals without an empire. Zero for storage and escrow. */
  readonly unidentified: number;
  /** Identifiers excluded because their versions disagree. */
  readonly conflicting: number;
  readonly conflictingIds: readonly string[];
}

export interface StorageSubjectRow {
  readonly subject: string;
  readonly stored: DurationMeasure;
  readonly allied: DurationMeasure;
  readonly share: number | null;
}

export interface AlliedStorageShareResult {
  readonly window: Window;
  readonly dayMs: number;
  readonly stored: DurationMeasure;
  readonly allied: DurationMeasure;
  readonly share: number | null;
  readonly quality: IntervalQuality;
  readonly subjects: readonly StorageSubjectRow[];
}

export interface EscrowOutcomes {
  readonly returnedBeforePlunder: number;
  readonly plunderedBeforeReturn: number;
  readonly simultaneous: number;
  /** Escrows without an outcome before the window end. */
  readonly unresolved: number;
  /** Escrows closed by the window end without a recorded outcome. */
  readonly missingOutcome: number;
  /** Returns before plunder over all dated outcomes in the window. */
  readonly returnRate: number | null;
}

export interface EscrowSubjectRow {
  readonly subject: string;
  readonly eligible: DurationMeasure;
  readonly escrow: DurationMeasure;
  readonly escrowOutsideEligibleMs: number;
  readonly share: number | null;
}

export interface EscrowShareResult {
  readonly window: Window;
  readonly dayMs: number;
  readonly eligible: DurationMeasure;
  /** Escrow duration that falls inside eligible time. */
  readonly escrow: DurationMeasure;
  /** Known escrow duration without known eligibility. */
  readonly escrowOutsideEligibleMs: number;
  readonly share: number | null;
  readonly outcomes: EscrowOutcomes;
  readonly eligibleQuality: IntervalQuality;
  readonly escrowQuality: IntervalQuality;
  readonly subjects: readonly EscrowSubjectRow[];
}

export type WorldCohort = (typeof WORLD_COHORTS)[number];

export type CohortStatus = WorldCohort | 'outside' | 'unknown';

export interface WorldCount {
  readonly known: number;
  /** Additional worlds that could be active at launch. */
  readonly uncertain: number;
}

export interface AssemblyRow {
  readonly project: string;
  readonly empire: string;
  /** First paid contribution to the project from any contributor. */
  readonly start: number;
  readonly launchedAt: number;
  readonly assemblyMs: number;
  readonly assemblyDays: number;
  /** Sum of active time over distinct refineries. */
  readonly refinery: DurationMeasure;
  /** Time with at least one active refinery. */
  readonly active: DurationMeasure;
  readonly meanActiveRefineries: number | null;
  readonly worldsAtLaunch: WorldCount;
  readonly cohort: CohortStatus;
}

export interface AssemblyCohortSummary {
  readonly activeWorlds: readonly WorldCohort[];
  /** Number of project and empire pairs. */
  readonly rows: number;
  readonly empires: number;
  readonly projects: number;
  /** Assembly duration summed over project and empire pairs. */
  readonly assemblyMs: number;
  readonly assemblyDays: number;
  readonly refinery: DurationMeasure;
  readonly active: DurationMeasure;
  readonly meanActiveRefineries: number | null;
  readonly meanRefineryDays: number | null;
  readonly medianRefineryDays: number | null;
}

/** Counters that partition distinct project identifiers. */
export interface ProjectQuality {
  readonly records: number;
  readonly measured: number;
  readonly notLaunched: number;
  readonly launchedOutsideWindow: number;
  /** The first payment instant cannot be established exactly. */
  readonly missingOrigin: number;
  readonly withoutPaidContribution: number;
  readonly withoutIdentifiedEmpire: number;
  readonly conflicting: number;
  readonly conflictingIds: readonly string[];
}

/** Counters that partition distinct contribution identifiers. */
export interface ContributionQuality {
  readonly records: number;
  /** Paid, dated, identified and earlier than any known launch. */
  readonly attributed: number;
  readonly unpaid: number;
  readonly missingTime: number;
  readonly notBeforeLaunch: number;
  readonly unidentified: number;
  /** Contributions whose project is absent from the project list. */
  readonly orphaned: number;
  readonly conflicting: number;
  readonly conflictingIds: readonly string[];
}

export interface AssemblyIntervalsResult {
  readonly window: Window;
  /** Range used to clip refinery and world intervals. */
  readonly horizon: Window;
  readonly dayMs: number;
  readonly rows: readonly AssemblyRow[];
  /** One summary for each cohort, in ascending world count. */
  readonly cohorts: readonly AssemblyCohortSummary[];
  /** Summary of the three cohorts together. */
  readonly pooled: AssemblyCohortSummary;
  readonly outsideCohorts: number;
  readonly unknownCohorts: number;
  readonly projectQuality: ProjectQuality;
  readonly contributionQuality: ContributionQuality;
  readonly refineryQuality: IntervalQuality;
  readonly worldQuality: IntervalQuality;
}

export type IntervalInputErrorCode =
  | 'INVALID_WINDOW'
  | 'INVALID_DAY_LENGTH'
  | 'INVALID_IDENTIFIER'
  | 'INVALID_TIME'
  | 'REVERSED_INTERVAL'
  | 'OUTCOME_BEFORE_START'
  | 'DURATION_OVERFLOW';

export class IntervalInputError extends RangeError {
  readonly code: IntervalInputErrorCode;

  constructor(code: IntervalInputErrorCode, message: string) {
    super(message);
    this.name = 'IntervalInputError';
    this.code = code;
  }
}

interface Identified {
  readonly id: string;
}

interface Reconciled<T> {
  readonly unique: readonly T[];
  readonly conflicts: ReadonlyMap<string, readonly T[]>;
}

interface Placement<T> {
  readonly event: T;
  readonly segment: Segment;
  readonly known: boolean;
}

interface Intake<T> {
  readonly unique: readonly T[];
  readonly placements: readonly Placement<T>[];
  readonly quality: IntervalQuality;
}

interface Timeline {
  readonly known: readonly Segment[];
  readonly uncertain: readonly Segment[];
}

/** Step function of concurrent segments with its cumulative integral. */
interface StepIndex {
  readonly times: readonly number[];
  readonly counts: readonly number[];
  readonly totals: readonly number[];
}

interface EmpireIndex {
  readonly refinery: StepIndex;
  readonly refineryUncertain: StepIndex;
  readonly active: StepIndex;
  readonly activeUncertain: StepIndex;
  readonly worlds: StepIndex;
  readonly worldsUncertain: StepIndex;
}

interface OriginDraft {
  firstPaidAt: number | null;
  uncertain: boolean;
  readonly empires: Set<string>;
}

interface MeasuredProject {
  readonly id: string;
  readonly start: number;
  readonly launchedAt: number;
  readonly empires: ReadonlySet<string>;
}

const EMPTY_TIMELINE: Timeline = { known: [], uncertain: [] };

function compareText(left: string, right: string): number {
  if (left < right) return -1;
  return left > right ? 1 : 0;
}

function addExact(left: number, right: number): number {
  const total = left + right;
  if (!Number.isSafeInteger(total)) {
    throw new IntervalInputError('DURATION_OVERFLOW', 'A summed duration exceeds the safe integer range');
  }
  return total;
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}

function measure(ms: number, uncertainMs: number, dayMs: number): DurationMeasure {
  return {
    ms,
    days: ms / dayMs,
    uncertainMs,
    coverage: ratio(ms, addExact(ms, uncertainMs)),
  };
}

function sumMeasures(measures: readonly DurationMeasure[], dayMs: number): DurationMeasure {
  let ms = 0;
  let uncertainMs = 0;
  for (const item of measures) {
    ms = addExact(ms, item.ms);
    uncertainMs = addExact(uncertainMs, item.uncertainMs);
  }
  return measure(ms, uncertainMs, dayMs);
}

function resolveWindow(window: Window): Window {
  const { start, end } = window;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    end < start ||
    !Number.isSafeInteger(end - start)
  ) {
    throw new IntervalInputError('INVALID_WINDOW', 'The window requires ordered safe integer bounds');
  }
  return { start, end };
}

function resolveDayMs(options: MeasureOptions): number {
  const dayMs = options.dayMs ?? DAY_MS;
  if (!Number.isSafeInteger(dayMs) || dayMs <= 0) {
    throw new IntervalInputError('INVALID_DAY_LENGTH', 'The day length requires a positive safe integer');
  }
  return dayMs;
}

function requireIdentifier(source: string, field: string, value: string): void {
  if (typeof value !== 'string' || value.length === 0) {
    throw new IntervalInputError('INVALID_IDENTIFIER', `A ${source} record requires a non-empty ${field}`);
  }
}

function requireTime(source: string, id: string, field: string, value: number | null): void {
  if (value !== null && !Number.isSafeInteger(value)) {
    throw new IntervalInputError(
      'INVALID_TIME',
      `The ${source} record ${id} requires an integer or null ${field}`,
    );
  }
}

function validateInterval(source: string, event: IntervalEvent): void {
  requireIdentifier(source, 'id', event.id);
  requireIdentifier(source, 'subject', event.subject);
  requireTime(source, event.id, 'start', event.start);
  requireTime(source, event.id, 'end', event.end);
  if (event.start !== null && event.end !== null && event.end < event.start) {
    throw new IntervalInputError(
      'REVERSED_INTERVAL',
      `The ${source} record ${event.id} ends before its start`,
    );
  }
}

function validateEscrow(event: EscrowInterval): void {
  for (const [field, value] of [
    ['returnedAt', event.returnedAt],
    ['plunderedAt', event.plunderedAt],
  ] as const) {
    requireTime('escrow', event.id, field, value);
    if (value !== null && event.start !== null && value < event.start) {
      throw new IntervalInputError(
        'OUTCOME_BEFORE_START',
        `The escrow record ${event.id} has ${field} before its start`,
      );
    }
  }
}

function validateEmpire(source: string, empire: string | null): void {
  if (empire !== null) requireIdentifier(source, 'empire', empire);
}

function sameInterval(left: IntervalEvent, right: IntervalEvent): boolean {
  return left.subject === right.subject && left.start === right.start && left.end === right.end;
}

function sameStorage(left: StorageInterval, right: StorageInterval): boolean {
  return sameInterval(left, right) && left.allied === right.allied;
}

function sameEscrow(left: EscrowInterval, right: EscrowInterval): boolean {
  return (
    sameInterval(left, right) &&
    left.returnedAt === right.returnedAt &&
    left.plunderedAt === right.plunderedAt
  );
}

function sameEmpireInterval(left: EmpireInterval, right: EmpireInterval): boolean {
  return sameInterval(left, right) && left.empire === right.empire;
}

function sameProject(left: ProjectRecord, right: ProjectRecord): boolean {
  return left.launchedAt === right.launchedAt;
}

function sameContribution(left: ContributionEvent, right: ContributionEvent): boolean {
  return (
    left.project === right.project &&
    left.empire === right.empire &&
    left.paid === right.paid &&
    left.at === right.at
  );
}

/** Collapses exact replays and isolates identifiers with several versions. */
function reconcile<T extends Identified>(
  events: readonly T[],
  same: (left: T, right: T) => boolean,
): Reconciled<T> {
  const versions = new Map<string, T[]>();
  for (const event of events) {
    const seen = versions.get(event.id);
    if (seen === undefined) {
      versions.set(event.id, [event]);
    } else if (!seen.some((item) => same(item, event))) {
      seen.push(event);
    }
  }

  const unique: T[] = [];
  const conflicts = new Map<string, readonly T[]>();
  for (const [id, items] of versions) {
    const first = items[0];
    if (first !== undefined && items.length === 1) {
      unique.push(first);
    } else {
      conflicts.set(id, items);
    }
  }
  return { unique, conflicts };
}

/** Returns the largest possible extent inside the range, or null if empty. */
function clip(event: IntervalEvent, range: Window): Segment | null {
  const start = Math.max(event.start ?? range.start, range.start);
  const end = Math.min(event.end ?? range.end, range.end);
  return end > start ? { start, end } : null;
}

function intake<T extends IntervalEvent>(
  events: readonly T[],
  range: Window,
  same: (left: T, right: T) => boolean,
  identified: (event: T) => boolean = () => true,
): Intake<T> {
  const { unique, conflicts } = reconcile(events, same);
  const placements: Placement<T>[] = [];
  let used = 0;
  let open = 0;
  let withoutOverlap = 0;
  let missingStart = 0;
  let unidentified = 0;

  for (const event of unique) {
    const segment = clip(event, range);
    if (segment === null) {
      withoutOverlap += 1;
      continue;
    }
    if (!identified(event)) {
      unidentified += 1;
      continue;
    }
    const known = event.start !== null;
    if (known) {
      used += 1;
      if (event.end === null) open += 1;
    } else {
      missingStart += 1;
    }
    placements.push({ event, segment, known });
  }

  for (const items of conflicts.values()) {
    for (const event of items) {
      const segment = clip(event, range);
      if (segment !== null && identified(event)) {
        placements.push({ event, segment, known: false });
      }
    }
  }

  return {
    unique,
    placements,
    quality: {
      records: unique.length + conflicts.size,
      used,
      open,
      withoutOverlap,
      missingStart,
      unidentified,
      conflicting: conflicts.size,
      conflictingIds: [...conflicts.keys()].sort(compareText),
    },
  };
}

/**
 * Returns the sorted disjoint union of the segments.
 * Touching segments are joined and empty segments are ignored.
 */
export function unionSegments(segments: readonly Segment[]): Segment[] {
  const ordered = segments
    .filter((segment) => segment.end > segment.start)
    .sort((left, right) => left.start - right.start || left.end - right.end);
  const result: Segment[] = [];
  let start = 0;
  let end = 0;
  let pending = false;

  for (const segment of ordered) {
    if (pending && segment.start <= end) {
      end = Math.max(end, segment.end);
      continue;
    }
    if (pending) result.push({ start, end });
    start = segment.start;
    end = segment.end;
    pending = true;
  }
  if (pending) result.push({ start, end });
  return result;
}

/** Splits the union of source by the union of mask in one linear sweep. */
export function splitSegments(source: readonly Segment[], mask: readonly Segment[]): SegmentSplit {
  const covers = unionSegments(mask);
  const inside: Segment[] = [];
  const outside: Segment[] = [];
  let index = 0;

  for (const segment of unionSegments(source)) {
    let cursor = segment.start;
    while (cursor < segment.end) {
      const cover = covers[index];
      if (cover === undefined || cover.start >= segment.end) break;
      if (cover.end <= cursor) {
        index += 1;
        continue;
      }
      if (cover.start > cursor) {
        outside.push({ start: cursor, end: cover.start });
        cursor = cover.start;
      }
      const end = Math.min(cover.end, segment.end);
      inside.push({ start: cursor, end });
      cursor = end;
    }
    if (cursor < segment.end) {
      outside.push({ start: cursor, end: segment.end });
    }
  }
  return { inside, outside };
}

function durationOf(segments: readonly Segment[]): number {
  let total = 0;
  for (const segment of segments) {
    total = addExact(total, segment.end - segment.start);
  }
  return total;
}

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === null) continue;
    const group = groups.get(key);
    if (group === undefined) {
      groups.set(key, [item]);
    } else {
      group.push(item);
    }
  }
  return groups;
}

function buildTimelines<T extends IntervalEvent>(
  placements: readonly Placement<T>[],
): Map<string, Timeline> {
  const result = new Map<string, Timeline>();
  const groups = groupBy(placements, (item) => item.event.subject);
  for (const [subject, group] of groups) {
    const known: Segment[] = [];
    const possible: Segment[] = [];
    for (const item of group) {
      (item.known ? known : possible).push(item.segment);
    }
    const union = unionSegments(known);
    result.set(subject, {
      known: union,
      uncertain: splitSegments(possible, union).outside,
    });
  }
  return result;
}

function measureTimeline(timeline: Timeline, dayMs: number): DurationMeasure {
  return measure(durationOf(timeline.known), durationOf(timeline.uncertain), dayMs);
}

/**
 * Computes unique subject-days in any warehouse and in allied warehouses.
 * Overlapping storage of one subject counts once in each total.
 */
export function alliedStorageShare(
  intervals: readonly StorageInterval[],
  window: Window,
  options: MeasureOptions = {},
): AlliedStorageShareResult {
  const range = resolveWindow(window);
  const dayMs = resolveDayMs(options);
  for (const event of intervals) validateInterval('storage', event);

  const { placements, quality } = intake(intervals, range, sameStorage);
  const storedTimelines = buildTimelines(placements);
  const alliedTimelines = buildTimelines(placements.filter((item) => item.event.allied));

  const subjects: StorageSubjectRow[] = [];
  for (const [subject, timeline] of storedTimelines) {
    const stored = measureTimeline(timeline, dayMs);
    const allied = measureTimeline(alliedTimelines.get(subject) ?? EMPTY_TIMELINE, dayMs);
    subjects.push({
      subject,
      stored,
      allied,
      share: ratio(allied.ms, stored.ms),
    });
  }
  subjects.sort(
    (left, right) =>
      right.stored.ms - left.stored.ms ||
      right.allied.ms - left.allied.ms ||
      compareText(left.subject, right.subject),
  );

  const stored = sumMeasures(
    subjects.map((row) => row.stored),
    dayMs,
  );
  const allied = sumMeasures(
    subjects.map((row) => row.allied),
    dayMs,
  );
  return {
    window: range,
    dayMs,
    stored,
    allied,
    share: ratio(allied.ms, stored.ms),
    quality,
    subjects,
  };
}

function firstOutcome(event: EscrowInterval): number | null {
  if (event.returnedAt === null) return event.plunderedAt;
  if (event.plunderedAt === null) return event.returnedAt;
  return Math.min(event.returnedAt, event.plunderedAt);
}

function countOutcomes(events: readonly EscrowInterval[], window: Window): EscrowOutcomes {
  let returnedBeforePlunder = 0;
  let plunderedBeforeReturn = 0;
  let simultaneous = 0;
  let unresolved = 0;
  let missingOutcome = 0;

  for (const event of events) {
    const first = firstOutcome(event);
    if (first === null || first >= window.end) {
      if (clip(event, window) === null) continue;
      if (first === null && event.end !== null && event.end <= window.end) {
        missingOutcome += 1;
      } else {
        unresolved += 1;
      }
      continue;
    }
    if (first < window.start) continue;
    if (event.returnedAt === event.plunderedAt) {
      simultaneous += 1;
    } else if (first === event.returnedAt) {
      returnedBeforePlunder += 1;
    } else {
      plunderedBeforeReturn += 1;
    }
  }

  return {
    returnedBeforePlunder,
    plunderedBeforeReturn,
    simultaneous,
    unresolved,
    missingOutcome,
    returnRate: ratio(returnedBeforePlunder, returnedBeforePlunder + plunderedBeforeReturn + simultaneous),
  };
}

/**
 * Computes escrow-days inside eligible time over eligible-days.
 * Outcome counts use the first return or plunder instant in the window.
 */
export function escrowShare(
  input: EscrowInput,
  window: Window,
  options: MeasureOptions = {},
): EscrowShareResult {
  const range = resolveWindow(window);
  const dayMs = resolveDayMs(options);
  for (const event of input.eligible) validateInterval('eligible', event);
  for (const event of input.escrow) {
    validateInterval('escrow', event);
    validateEscrow(event);
  }

  const eligibleIntake = intake(input.eligible, range, sameInterval);
  const escrowIntake = intake(input.escrow, range, sameEscrow);
  const eligibleTimelines = buildTimelines(eligibleIntake.placements);
  const escrowTimelines = buildTimelines(escrowIntake.placements);
  const names = new Set([...eligibleTimelines.keys(), ...escrowTimelines.keys()]);

  const subjects: EscrowSubjectRow[] = [];
  let escrowOutsideEligibleMs = 0;
  for (const subject of names) {
    const eligibleLine = eligibleTimelines.get(subject) ?? EMPTY_TIMELINE;
    const escrowLine = escrowTimelines.get(subject) ?? EMPTY_TIMELINE;
    const split = splitSegments(escrowLine.known, eligibleLine.known);
    const possible = splitSegments(
      [...escrowLine.known, ...escrowLine.uncertain],
      [...eligibleLine.known, ...eligibleLine.uncertain],
    );
    const escrowMs = durationOf(split.inside);
    const outsideMs = durationOf(split.outside);
    const eligible = measureTimeline(eligibleLine, dayMs);
    const escrow = measure(escrowMs, durationOf(possible.inside) - escrowMs, dayMs);
    escrowOutsideEligibleMs = addExact(escrowOutsideEligibleMs, outsideMs);
    subjects.push({
      subject,
      eligible,
      escrow,
      escrowOutsideEligibleMs: outsideMs,
      share: ratio(escrow.ms, eligible.ms),
    });
  }
  subjects.sort(
    (left, right) =>
      right.escrow.ms - left.escrow.ms ||
      right.eligible.ms - left.eligible.ms ||
      compareText(left.subject, right.subject),
  );

  const eligible = sumMeasures(
    subjects.map((row) => row.eligible),
    dayMs,
  );
  const escrow = sumMeasures(
    subjects.map((row) => row.escrow),
    dayMs,
  );
  return {
    window: range,
    dayMs,
    eligible,
    escrow,
    escrowOutsideEligibleMs,
    share: ratio(escrow.ms, eligible.ms),
    outcomes: countOutcomes(escrowIntake.unique, range),
    eligibleQuality: eligibleIntake.quality,
    escrowQuality: escrowIntake.quality,
    subjects,
  };
}

function buildStepIndex(segments: readonly Segment[]): StepIndex {
  const changes = new Map<number, number>();
  for (const { start, end } of segments) {
    changes.set(start, (changes.get(start) ?? 0) + 1);
    changes.set(end, (changes.get(end) ?? 0) - 1);
  }

  const times = [...changes.keys()].sort((left, right) => left - right);
  const counts: number[] = [];
  const totals: number[] = [];
  let count = 0;
  let total = 0;
  let previous: number | null = null;
  for (const time of times) {
    if (previous !== null) {
      total = addExact(total, count * (time - previous));
    }
    count += changes.get(time) ?? 0;
    counts.push(count);
    totals.push(total);
    previous = time;
  }
  return { times, counts, totals };
}

/** Finds the last breakpoint at or before the instant, or minus one. */
function locate(index: StepIndex, instant: number): number {
  let low = 0;
  let high = index.times.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const time = index.times[middle];
    if (time !== undefined && time <= instant) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low - 1;
}

function countAt(index: StepIndex, instant: number): number {
  return index.counts[locate(index, instant)] ?? 0;
}

function integralTo(index: StepIndex, instant: number): number {
  const position = locate(index, instant);
  const time = index.times[position];
  if (time === undefined) return 0;
  const total = index.totals[position] ?? 0;
  const count = index.counts[position] ?? 0;
  return total + count * (instant - time);
}

function integrate(index: StepIndex, segment: Segment): number {
  return integralTo(index, segment.end) - integralTo(index, segment.start);
}

function flattenTimelines(timelines: ReadonlyMap<string, Timeline>): {
  known: Segment[];
  uncertain: Segment[];
} {
  const known: Segment[] = [];
  const uncertain: Segment[] = [];
  for (const timeline of timelines.values()) {
    for (const segment of timeline.known) known.push(segment);
    for (const segment of timeline.uncertain) uncertain.push(segment);
  }
  return { known, uncertain };
}

function buildEmpireIndex(
  refineries: readonly Placement<EmpireInterval>[],
  worlds: readonly Placement<EmpireInterval>[],
): EmpireIndex {
  const refinery = flattenTimelines(buildTimelines(refineries));
  const world = flattenTimelines(buildTimelines(worlds));
  const active = unionSegments(refinery.known);
  return {
    refinery: buildStepIndex(refinery.known),
    refineryUncertain: buildStepIndex(refinery.uncertain),
    active: buildStepIndex(active),
    activeUncertain: buildStepIndex(splitSegments(refinery.uncertain, active).outside),
    worlds: buildStepIndex(world.known),
    worldsUncertain: buildStepIndex(world.uncertain),
  };
}

function classifyCohort(worlds: WorldCount): CohortStatus {
  const lowest = WORLD_COHORTS[0];
  const highest = WORLD_COHORTS[WORLD_COHORTS.length - 1] ?? lowest;
  if (worlds.uncertain > 0 && worlds.known <= highest && worlds.known + worlds.uncertain >= lowest) {
    return 'unknown';
  }
  return WORLD_COHORTS.find((size) => size === worlds.known) ?? 'outside';
}

function medianOf(values: readonly number[]): number | null {
  const ordered = [...values].sort((left, right) => left - right);
  const middle = Math.floor(ordered.length / 2);
  const upper = ordered[middle];
  if (upper === undefined) return null;
  if (ordered.length % 2 === 1) return upper;
  const lower = ordered[middle - 1] ?? upper;
  return lower + (upper - lower) / 2;
}

function summarizeCohort(
  activeWorlds: readonly WorldCohort[],
  allRows: readonly AssemblyRow[],
  dayMs: number,
): AssemblyCohortSummary {
  const rows = allRows.filter((row) => activeWorlds.some((size) => size === row.cohort));
  let assemblyMs = 0;
  for (const row of rows) assemblyMs = addExact(assemblyMs, row.assemblyMs);
  const refinery = sumMeasures(
    rows.map((row) => row.refinery),
    dayMs,
  );
  const medianMs = medianOf(rows.map((row) => row.refinery.ms));
  return {
    activeWorlds: [...activeWorlds],
    rows: rows.length,
    empires: new Set(rows.map((row) => row.empire)).size,
    projects: new Set(rows.map((row) => row.project)).size,
    assemblyMs,
    assemblyDays: assemblyMs / dayMs,
    refinery,
    active: sumMeasures(
      rows.map((row) => row.active),
      dayMs,
    ),
    meanActiveRefineries: ratio(refinery.ms, assemblyMs),
    meanRefineryDays: ratio(refinery.days, rows.length),
    medianRefineryDays: medianMs === null ? null : medianMs / dayMs,
  };
}

function selectProjects(
  input: AssemblyInput,
  window: Window,
): {
  selected: readonly MeasuredProject[];
  projectQuality: ProjectQuality;
  contributionQuality: ContributionQuality;
} {
  const projects = reconcile(input.projects, sameProject);
  const contributions = reconcile(input.contributions, sameContribution);
  const launches = new Map<string, number | null>();
  for (const project of projects.unique) {
    launches.set(project.id, project.launchedAt);
  }
  const isListed = (id: string): boolean => launches.has(id) || projects.conflicts.has(id);

  const drafts = new Map<string, OriginDraft>();
  const draftFor = (project: string): OriginDraft => {
    const existing = drafts.get(project);
    if (existing !== undefined) return existing;
    const created: OriginDraft = {
      firstPaidAt: null,
      uncertain: false,
      empires: new Set(),
    };
    drafts.set(project, created);
    return created;
  };

  let attributed = 0;
  let unpaid = 0;
  let missingTime = 0;
  let notBeforeLaunch = 0;
  let unidentifiedContributions = 0;
  let orphaned = 0;
  for (const event of contributions.unique) {
    if (!isListed(event.project)) {
      orphaned += 1;
      continue;
    }
    if (!event.paid) {
      unpaid += 1;
      continue;
    }
    const draft = draftFor(event.project);
    if (event.at === null) {
      missingTime += 1;
      draft.uncertain = true;
      continue;
    }
    const launch = launches.get(event.project) ?? null;
    if (launch !== null && event.at >= launch) {
      notBeforeLaunch += 1;
      continue;
    }
    draft.firstPaidAt = draft.firstPaidAt === null ? event.at : Math.min(draft.firstPaidAt, event.at);
    if (event.empire === null) {
      unidentifiedContributions += 1;
    } else {
      attributed += 1;
      draft.empires.add(event.empire);
    }
  }

  for (const versions of contributions.conflicts.values()) {
    for (const event of versions) {
      if (!event.paid || !isListed(event.project)) continue;
      const launch = launches.get(event.project) ?? null;
      if (event.at === null || launch === null || event.at < launch) {
        draftFor(event.project).uncertain = true;
      }
    }
  }

  const selected: MeasuredProject[] = [];
  let notLaunched = 0;
  let launchedOutsideWindow = 0;
  let missingOrigin = 0;
  let withoutPaidContribution = 0;
  let withoutIdentifiedEmpire = 0;
  for (const { id, launchedAt } of projects.unique) {
    const draft = drafts.get(id);
    if (launchedAt === null) {
      notLaunched += 1;
    } else if (launchedAt < window.start || launchedAt >= window.end) {
      launchedOutsideWindow += 1;
    } else if (draft?.uncertain === true) {
      missingOrigin += 1;
    } else if (draft === undefined || draft.firstPaidAt === null) {
      withoutPaidContribution += 1;
    } else if (draft.empires.size === 0) {
      withoutIdentifiedEmpire += 1;
    } else {
      selected.push({
        id,
        start: draft.firstPaidAt,
        launchedAt,
        empires: draft.empires,
      });
    }
  }

  return {
    selected,
    projectQuality: {
      records: projects.unique.length + projects.conflicts.size,
      measured: selected.length,
      notLaunched,
      launchedOutsideWindow,
      missingOrigin,
      withoutPaidContribution,
      withoutIdentifiedEmpire,
      conflicting: projects.conflicts.size,
      conflictingIds: [...projects.conflicts.keys()].sort(compareText),
    },
    contributionQuality: {
      records: contributions.unique.length + contributions.conflicts.size,
      attributed,
      unpaid,
      missingTime,
      notBeforeLaunch,
      unidentified: unidentifiedContributions,
      orphaned,
      conflicting: contributions.conflicts.size,
      conflictingIds: [...contributions.conflicts.keys()].sort(compareText),
    },
  };
}

function validateAssembly(input: AssemblyInput): void {
  for (const project of input.projects) {
    requireIdentifier('project', 'id', project.id);
    requireTime('project', project.id, 'launchedAt', project.launchedAt);
  }
  for (const event of input.contributions) {
    requireIdentifier('contribution', 'id', event.id);
    requireIdentifier('contribution', 'project', event.project);
    validateEmpire('contribution', event.empire);
    requireTime('contribution', event.id, 'at', event.at);
  }
  for (const event of input.refineries) {
    validateInterval('refinery', event);
    validateEmpire('refinery', event.empire);
  }
  for (const event of input.worlds) {
    validateInterval('world', event);
    validateEmpire('world', event.empire);
  }
}

/**
 * Computes active refinery-days for each project and contributing empire.
 * Projects are selected by a launch inside the window.
 * The full assembly interval is measured even when it begins earlier.
 */
export function assemblyIntervals(
  input: AssemblyInput,
  window: Window,
  options: MeasureOptions = {},
): AssemblyIntervalsResult {
  const range = resolveWindow(window);
  const dayMs = resolveDayMs(options);
  validateAssembly(input);

  const { selected, projectQuality, contributionQuality } = selectProjects(input, range);
  let horizonStart = selected[0]?.start ?? range.start;
  for (const project of selected) {
    horizonStart = Math.min(horizonStart, project.start);
  }
  const horizon: Window = { start: horizonStart, end: range.end };

  const identified = (event: EmpireInterval): boolean => event.empire !== null;
  const refineries = intake(input.refineries, horizon, sameEmpireInterval, identified);
  const worlds = intake(input.worlds, horizon, sameEmpireInterval, identified);
  const refineriesByEmpire = groupBy(refineries.placements, (item) => item.event.empire);
  const worldsByEmpire = groupBy(worlds.placements, (item) => item.event.empire);

  const indexes = new Map<string, EmpireIndex>();
  const indexFor = (empire: string): EmpireIndex => {
    const existing = indexes.get(empire);
    if (existing !== undefined) return existing;
    const created = buildEmpireIndex(
      refineriesByEmpire.get(empire) ?? [],
      worldsByEmpire.get(empire) ?? [],
    );
    indexes.set(empire, created);
    return created;
  };

  const rows: AssemblyRow[] = [];
  for (const project of selected) {
    const { start, launchedAt } = project;
    const segment: Segment = { start, end: launchedAt };
    const assemblyMs = addExact(launchedAt, -start);
    for (const empire of project.empires) {
      const index = indexFor(empire);
      const refinery = measure(
        integrate(index.refinery, segment),
        integrate(index.refineryUncertain, segment),
        dayMs,
      );
      const worldsAtLaunch: WorldCount = {
        known: countAt(index.worlds, launchedAt),
        uncertain: countAt(index.worldsUncertain, launchedAt),
      };
      rows.push({
        project: project.id,
        empire,
        start,
        launchedAt,
        assemblyMs,
        assemblyDays: assemblyMs / dayMs,
        refinery,
        active: measure(
          integrate(index.active, segment),
          integrate(index.activeUncertain, segment),
          dayMs,
        ),
        meanActiveRefineries: ratio(refinery.ms, assemblyMs),
        worldsAtLaunch,
        cohort: classifyCohort(worldsAtLaunch),
      });
    }
  }
  rows.sort(
    (left, right) =>
      left.launchedAt - right.launchedAt ||
      compareText(left.project, right.project) ||
      compareText(left.empire, right.empire),
  );

  return {
    window: range,
    horizon,
    dayMs,
    rows,
    cohorts: WORLD_COHORTS.map((size) => summarizeCohort([size], rows, dayMs)),
    pooled: summarizeCohort(WORLD_COHORTS, rows, dayMs),
    outsideCohorts: rows.filter((row) => row.cohort === 'outside').length,
    unknownCohorts: rows.filter((row) => row.cohort === 'unknown').length,
    projectQuality,
    contributionQuality,
    refineryQuality: refineries.quality,
    worldQuality: worlds.quality,
  };
}
