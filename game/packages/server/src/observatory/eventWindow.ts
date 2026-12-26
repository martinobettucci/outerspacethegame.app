/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
/**
 * Development-only telemetry normalisation for balance experiments.
 *
 * Pure and synchronous: no I/O, no clock, no randomness, no dependencies.
 * The same set of records always yields the same report, whatever their order.
 *
 * - Game time alone drives windows, order and durations, so a history played on
 *   an accelerated clock produces the same report as one played at normal speed.
 * - Nothing is repaired silently: malformed, conflicting and incomplete data are
 *   each counted or flagged.
 * - Internal keys and wall-clock times never reach the report.
 */

// ---------------------------------------------------------------------------
// Input vocabulary
// ---------------------------------------------------------------------------

export type EventDomain = 'field' | 'fleet' | 'economy';

interface KindSpec {
  readonly domain: EventDomain;
  /** The fact cannot be measured without these: their absence censors the case. */
  readonly expected: readonly string[];
  /** Useful when available: their absence is only counted. */
  readonly optional: readonly string[];
}

/**
 * Single source of truth for kinds and metrics. Order matters: it settles
 * simultaneous events, so openers precede closers and terminal facts come last.
 */
const KIND_SPECS = {
  'first-colony': { domain: 'field', expected: [], optional: ['population'] },
  'build-begun': { domain: 'field', expected: [], optional: ['cost'] },
  'build-completed': { domain: 'field', expected: [], optional: ['cost'] },
  labour: { domain: 'field', expected: ['workerDays'], optional: ['output'] },
  pod: { domain: 'field', expected: [], optional: ['occupants'] },
  'official-appointed': { domain: 'field', expected: [], optional: ['salary'] },
  'voyage-launched': { domain: 'fleet', expected: [], optional: ['distance', 'cargoUnits'] },
  'voyage-arrived': { domain: 'fleet', expected: [], optional: ['fuel', 'cargoUnits'] },
  'combat-committed': { domain: 'fleet', expected: ['hulls'], optional: ['strength'] },
  'storage-opened': { domain: 'economy', expected: [], optional: ['units'] },
  'storage-closed': { domain: 'economy', expected: [], optional: ['units'] },
  trade: { domain: 'economy', expected: ['units', 'value'], optional: ['fee'] },
  'escrow-held': { domain: 'economy', expected: ['value'], optional: [] },
  'escrow-released': { domain: 'economy', expected: [], optional: ['value'] },
  foundry: { domain: 'economy', expected: ['units'], optional: ['cost'] },
  'auction-opened': { domain: 'economy', expected: [], optional: ['reserve'] },
  'auction-closed': { domain: 'economy', expected: ['value'], optional: ['bids'] },
  income: { domain: 'economy', expected: ['amount'], optional: [] },
  death: { domain: 'field', expected: [], optional: ['age'] },
  destruction: { domain: 'fleet', expected: [], optional: ['hulls', 'value'] },
} as const satisfies Readonly<Record<string, KindSpec>>;

type KindTable = typeof KIND_SPECS;

export type EventKind = keyof KindTable;

export type MetricOf<K extends EventKind> = Extract<
  KindTable[K]['expected'][number] | KindTable[K]['optional'][number],
  string
>;

/** The larger story a fact belongs to. Without one, a fact is its own case. */
export interface CaseRef {
  readonly by: 'encounter' | 'receipt';
  readonly key: string;
}

export interface EventBase {
  /**
   * Stable identifier of this one fact. Every copy delivered to another
   * recipient must repeat it; two facts from one operation need two opIds.
   */
  readonly opId: string;
  /** When the fact happened (not when it was delivered), integer epoch ms. */
  readonly eventTime: number;
  /** When the fact happened, in game days. */
  readonly gameTime: number;
  /** Internal key, never a display name. Never copied to the report. */
  readonly actor: string;
  readonly counterpart?: string | null;
  /** Internal key of the ship, building or lot, used to pair starts and ends. */
  readonly subject?: string | null;
  readonly caseRef?: CaseRef | null;
}

export interface EventOf<K extends EventKind> extends EventBase {
  readonly domain: KindTable[K]['domain'];
  readonly kind: K;
  readonly metrics?: { readonly [M in MetricOf<K>]?: number | null } | null;
}

export type MeasureEvent = { [K in EventKind]: EventOf<K> }[EventKind];
export type FieldEvent = Extract<MeasureEvent, { readonly domain: 'field' }>;
export type FleetEvent = Extract<MeasureEvent, { readonly domain: 'fleet' }>;
export type EconomicEvent = Extract<MeasureEvent, { readonly domain: 'economy' }>;

/** Half-open interval of game days: startDay is included, endDay is not. */
export interface MeasureWindow {
  readonly startDay: number;
  readonly endDay: number;
  readonly days: number;
}

/** A period during which an actor was under observation, active or not. */
export interface ExposureSpan {
  readonly actor: string;
  readonly fromDay: number;
  /** Absent or null: still under observation at the end of the window. */
  readonly toDay?: number | null;
}

export interface CollectOptions {
  /** Declare every observed actor, including those that produced no event. */
  readonly exposure?: Iterable<ExposureSpan>;
  /** Most items held in memory. Beyond it, WindowCapacityError is thrown. */
  readonly maxRetained?: number;
}

// ---------------------------------------------------------------------------
// Report vocabulary
// ---------------------------------------------------------------------------

const REJECT_REASONS = [
  'not-an-object',
  'unreadable',
  'unknown-kind',
  'domain-mismatch',
  'invalid-op-id',
  'invalid-event-time',
  'invalid-game-time',
  'invalid-actor',
  'invalid-counterpart',
  'invalid-subject',
  'invalid-case-ref',
  'invalid-metrics',
] as const;

export type RejectReason = (typeof REJECT_REASONS)[number];

const CENSOR_REASONS = [
  'begins-before-window',
  'continues-after-window',
  'start-not-observed',
  'end-not-observed',
  'missing-metric',
  'conflicting-record',
] as const;

export type CensorReason = (typeof CENSOR_REASONS)[number];

export type CaseGrouping = CaseRef['by'] | 'operation';
export type SpanName = 'build' | 'voyage' | 'storage' | 'escrow' | 'auction';
export type SpanOutcome = 'completed' | 'destroyed' | 'start-not-observed' | 'end-not-observed';
export type ConflictField =
  | 'kind'
  | 'eventTime'
  | 'gameTime'
  | 'actor'
  | 'counterpart'
  | 'subject'
  | 'caseRef'
  | 'metrics';

/**
 * read = accepted + duplicatesSuppressed + conflictingCopies + outsideWindow
 *        + malformed
 */
export interface IntakeSummary {
  readonly read: number;
  readonly accepted: number;
  readonly duplicatesSuppressed: number;
  readonly conflictingCopies: number;
  readonly outsideWindow: number;
  readonly malformed: number;
  readonly rejected: Readonly<Record<RejectReason, number>>;
}

export interface ExposureSummary {
  readonly basis: 'declared' | 'window-only';
  readonly windowDays: number;
  /** Null when no exposure was declared; it is never guessed from events. */
  readonly actors: number | null;
  readonly actorDays: number | null;
  /** Accepted events whose actor was not under declared observation. */
  readonly unexposedEvents: number | null;
}

export interface MetricSummary {
  readonly metric: string;
  readonly observed: number;
  /** When positive, total covers only the events that carried the metric. */
  readonly missing: number;
  readonly total: number;
  readonly perWindowDay: number;
  readonly perActorDay: number | null;
}

export interface KindSummary {
  readonly kind: EventKind;
  readonly domain: EventDomain;
  readonly events: number;
  readonly perWindowDay: number;
  /** Only events under declared exposure count towards this rate. */
  readonly perActorDay: number | null;
  readonly metrics: readonly MetricSummary[];
}

export interface EventRow {
  readonly day: number;
  readonly domain: EventDomain;
  readonly kind: EventKind;
  /** Label such as "p1", meaningful only inside its own case. */
  readonly actor: string;
  readonly counterpart: string | null;
  readonly exposed: boolean | null;
  readonly metrics: Readonly<Record<string, number | null>>;
}

export interface SpanRow {
  readonly span: SpanName;
  readonly outcome: SpanOutcome;
  readonly startDay: number | null;
  readonly endDay: number | null;
  /** For "end-not-observed": days observed up to the end of the window. */
  readonly observedDays: number | null;
}

export interface CaseRow {
  readonly caseId: string;
  readonly groupedBy: CaseGrouping;
  readonly status: 'complete' | 'censored';
  readonly censoring: readonly CensorReason[];
  /** Null when every record of the case is in conflict. */
  readonly firstDay: number | null;
  readonly lastDay: number | null;
  readonly participants: number;
  readonly events: readonly EventRow[];
  readonly spans: readonly SpanRow[];
}

export interface ConflictRow {
  readonly conflictId: string;
  readonly caseIds: readonly string[];
  readonly kinds: readonly EventKind[];
  /** Names of the fields that disagree; values are deliberately left out. */
  readonly fields: readonly ConflictField[];
  /** Copies and distinct versions found inside the window. */
  readonly copies: number;
  readonly versions: number;
  /** True when another copy places the same fact outside the window. */
  readonly crossesWindow: boolean;
}

export interface WindowReport {
  readonly schema: 1;
  readonly window: MeasureWindow;
  readonly input: IntakeSummary;
  readonly exposure: ExposureSummary;
  /** Consecutive accepted events whose wall clock runs against game time. */
  readonly clockInversions: number;
  /** One row per known kind, zeros included, always in the same order. */
  readonly kinds: readonly KindSummary[];
  readonly cases: readonly CaseRow[];
  readonly conflicts: readonly ConflictRow[];
}

/** Thrown rather than returning a partial report that depends on input order. */
export class WindowCapacityError extends Error {
  readonly limit: number;

  constructor(limit: number) {
    super(`More than ${limit} items to retain; narrow the input or raise maxRetained.`);
    this.name = 'WindowCapacityError';
    this.limit = limit;
  }
}

// ---------------------------------------------------------------------------
// Constants and small helpers
// ---------------------------------------------------------------------------

/** Game time is held as integer millionths of a day, so subtraction is exact. */
const TICKS_PER_DAY = 1_000_000;
const MAX_DAY = 1_000_000_000;
const MAX_EPOCH_MS = 8_640_000_000_000_000;
const MAX_KEY_LENGTH = 256;
const DEFAULT_MAX_RETAINED = 100_000;
/** Keeps six-digit case identifiers uniform. */
const HARD_MAX_RETAINED = 999_999;

const EVENT_KINDS = Object.keys(KIND_SPECS) as readonly EventKind[];
const KIND_RANK: ReadonlyMap<EventKind, number> = new Map(
  EVENT_KINDS.map((kind, index) => [kind, index] as const),
);
const METRIC_NAMES: ReadonlyMap<EventKind, readonly string[]> = new Map(
  EVENT_KINDS.map((kind) => [kind, joinMetricNames(KIND_SPECS[kind])] as const),
);

/** Net income may be a loss; every other metric is a magnitude. */
const SIGNED_METRIC = 'amount';

interface SpanSpec {
  readonly span: SpanName;
  readonly opens: EventKind;
  readonly closes: EventKind;
  readonly destructible: boolean;
}

const SPAN_SPECS: readonly SpanSpec[] = [
  { span: 'build', opens: 'build-begun', closes: 'build-completed', destructible: true },
  { span: 'voyage', opens: 'voyage-launched', closes: 'voyage-arrived', destructible: true },
  { span: 'storage', opens: 'storage-opened', closes: 'storage-closed', destructible: true },
  { span: 'escrow', opens: 'escrow-held', closes: 'escrow-released', destructible: false },
  { span: 'auction', opens: 'auction-opened', closes: 'auction-closed', destructible: false },
];

/** Expected metrics first: the missing-metric check relies on this order. */
function joinMetricNames(spec: KindSpec): readonly string[] {
  return [...spec.expected, ...spec.optional];
}

function metricNames(kind: EventKind): readonly string[] {
  return METRIC_NAMES.get(kind) ?? [];
}

function kindRank(kind: EventKind): number {
  return KIND_RANK.get(kind) ?? EVENT_KINDS.length;
}

function isEventKind(value: unknown): value is EventKind {
  return typeof value === 'string' && Object.hasOwn(KIND_SPECS, value);
}

function isAbsent(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

function isKey(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_KEY_LENGTH;
}

function isDay(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= MAX_DAY;
}

function toTick(day: number): number {
  return Math.round(day * TICKS_PER_DAY) + 0; // "+ 0" turns -0 into 0
}

function toDays(ticks: number): number {
  return ticks / TICKS_PER_DAY;
}

function rate(quantity: number, days: number | null): number | null {
  return days === null || days <= 0 ? null : quantity / days;
}

function label(prefix: string, index: number): string {
  return `${prefix}-${String(index).padStart(6, '0')}`;
}

/** Code-unit order: unlike localeCompare, identical on every machine. */
function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function makeBudget(limit: number): () => void {
  let used = 0;
  return () => {
    if (used >= limit) throw new WindowCapacityError(limit);
    used += 1;
  };
}

// ---------------------------------------------------------------------------
// Normalising one record
// ---------------------------------------------------------------------------

interface Fact {
  readonly opId: string;
  readonly kind: EventKind;
  readonly eventTime: number;
  readonly tick: number;
  readonly actor: string;
  readonly counterpart: string | null;
  readonly subject: string | null;
  readonly groupedBy: CaseGrouping;
  readonly caseKey: string;
  /** Aligned with metricNames(kind); null means not supplied. */
  readonly metrics: readonly (number | null)[];
}

function normaliseMetrics(kind: EventKind, value: unknown): readonly (number | null)[] | null {
  const names = metricNames(kind);
  if (isAbsent(value)) return names.map(() => null);
  if (typeof value !== 'object' || Array.isArray(value)) return null;

  const supplied = value as Readonly<Record<string, unknown>>;
  if (Object.keys(supplied).some((name) => !names.includes(name))) return null;

  const metrics: (number | null)[] = [];
  for (const name of names) {
    const amount = supplied[name];
    if (isAbsent(amount)) {
      metrics.push(null);
      continue;
    }
    if (typeof amount !== 'number' || !(Math.abs(amount) <= Number.MAX_SAFE_INTEGER)) return null;
    if (amount < 0 && name !== SIGNED_METRIC) return null;
    metrics.push(amount + 0);
  }
  return metrics;
}

function normaliseCase(value: unknown, opId: string): Pick<Fact, 'groupedBy' | 'caseKey'> | null {
  if (isAbsent(value)) return { groupedBy: 'operation', caseKey: `operation:${opId}` };
  if (typeof value !== 'object') return null;
  const { by, key } = value as Readonly<Record<string, unknown>>;
  if ((by !== 'encounter' && by !== 'receipt') || !isKey(key)) return null;
  return { groupedBy: by, caseKey: `${by}:${key}` };
}

/** Reads each property once, so a changing getter cannot bypass validation. */
function normalise(input: unknown): Fact | RejectReason {
  if (typeof input !== 'object' || input === null) return 'not-an-object';
  const {
    kind,
    domain,
    opId,
    eventTime,
    gameTime,
    actor,
    counterpart,
    subject,
    caseRef,
    metrics: suppliedMetrics,
  } = input as Readonly<Record<string, unknown>>;

  if (!isEventKind(kind)) return 'unknown-kind';
  if (domain !== KIND_SPECS[kind].domain) return 'domain-mismatch';
  if (!isKey(opId)) return 'invalid-op-id';
  if (
    typeof eventTime !== 'number' ||
    !Number.isInteger(eventTime) ||
    eventTime < 0 ||
    eventTime > MAX_EPOCH_MS
  ) {
    return 'invalid-event-time';
  }
  if (!isDay(gameTime)) return 'invalid-game-time';
  if (!isKey(actor)) return 'invalid-actor';
  if (!isAbsent(counterpart) && !isKey(counterpart)) return 'invalid-counterpart';
  if (!isAbsent(subject) && !isKey(subject)) return 'invalid-subject';
  const group = normaliseCase(caseRef, opId);
  if (group === null) return 'invalid-case-ref';
  const metrics = normaliseMetrics(kind, suppliedMetrics);
  if (metrics === null) return 'invalid-metrics';

  return {
    opId,
    kind,
    eventTime: eventTime + 0,
    tick: toTick(gameTime),
    actor,
    counterpart: counterpart ?? null,
    subject: subject ?? null,
    groupedBy: group.groupedBy,
    caseKey: group.caseKey,
    metrics,
  };
}

function normaliseSafely(input: unknown): Fact | RejectReason {
  try {
    return normalise(input);
  } catch {
    // A throwing getter or revoked proxy. Its message could hold private data.
    return 'unreadable';
  }
}

// ---------------------------------------------------------------------------
// Comparing records
// ---------------------------------------------------------------------------

type FieldReader = readonly [ConflictField, (fact: Fact) => string | number | null];

/** Everything that must agree between two copies of the same fact. */
const FIELD_READERS: readonly FieldReader[] = [
  ['kind', (fact) => fact.kind],
  ['eventTime', (fact) => fact.eventTime],
  ['gameTime', (fact) => fact.tick],
  ['actor', (fact) => fact.actor],
  ['counterpart', (fact) => fact.counterpart],
  ['subject', (fact) => fact.subject],
  ['caseRef', (fact) => fact.caseKey],
  ['metrics', (fact) => JSON.stringify(fact.metrics)],
];

function fingerprint(fact: Fact): string {
  return JSON.stringify(FIELD_READERS.map(([, read]) => read(fact)));
}

function compareFacts(a: Fact, b: Fact): number {
  return (
    a.tick - b.tick ||
    a.eventTime - b.eventTime ||
    kindRank(a.kind) - kindRank(b.kind) ||
    compareText(a.opId, b.opId) ||
    compareText(fingerprint(a), fingerprint(b))
  );
}

// ---------------------------------------------------------------------------
// Intake: validation, windowing, deduplication
// ---------------------------------------------------------------------------

interface Operation {
  copies: number;
  first: Fact | null;
  variants: Map<string, Fact> | null;
  outside: boolean;
}

interface Dispute {
  readonly earliest: Fact;
  readonly versions: readonly Fact[];
  readonly copies: number;
  readonly crossesWindow: boolean;
}

interface Overflow {
  before: boolean;
  after: boolean;
}

interface Intake {
  readonly accepted: readonly Fact[];
  readonly disputes: readonly Dispute[];
  /** Encounters and receipts that also have records outside the window. */
  readonly overflows: ReadonlyMap<string, Overflow>;
  readonly summary: IntakeSummary;
}

function addVersion(operation: Operation, fact: Fact, retain: () => void): void {
  operation.copies += 1;
  if (operation.first === null) {
    operation.first = fact;
    return;
  }
  const print = fingerprint(fact);
  if (print === fingerprint(operation.first) || operation.variants?.has(print) === true) return;
  retain();
  operation.variants ??= new Map();
  operation.variants.set(print, fact);
}

function takeIn(
  events: Iterable<unknown>,
  startTick: number,
  endTick: number,
  retain: () => void,
): Intake {
  const operations = new Map<string, Operation>();
  const overflows = new Map<string, Overflow>();
  const rejected = Object.fromEntries(REJECT_REASONS.map((reason) => [reason, 0])) as Record<
    RejectReason,
    number
  >;
  let read = 0;
  let malformed = 0;
  let outsideWindow = 0;

  for (const input of events) {
    read += 1;
    const fact = normaliseSafely(input);
    if (typeof fact === 'string') {
      malformed += 1;
      rejected[fact] += 1;
      continue;
    }

    // Identifiers outside the window are remembered too: otherwise a fact dated
    // both inside and outside would pass for valid.
    let operation = operations.get(fact.opId);
    if (operation === undefined) {
      retain();
      operation = { copies: 0, first: null, variants: null, outside: false };
      operations.set(fact.opId, operation);
    }

    const before = fact.tick < startTick;
    if (!before && fact.tick < endTick) {
      addVersion(operation, fact, retain);
      continue;
    }

    outsideWindow += 1;
    operation.outside = true;
    if (fact.groupedBy === 'operation') continue;
    let overflow = overflows.get(fact.caseKey);
    if (overflow === undefined) {
      retain();
      overflow = { before: false, after: false };
      overflows.set(fact.caseKey, overflow);
    }
    if (before) overflow.before = true;
    else overflow.after = true;
  }

  const accepted: Fact[] = [];
  const disputes: Dispute[] = [];
  let duplicatesSuppressed = 0;
  let conflictingCopies = 0;
  for (const { copies, first, variants, outside } of operations.values()) {
    if (first === null) continue;
    if (variants === null && !outside) {
      accepted.push(first);
      duplicatesSuppressed += copies - 1;
      continue;
    }
    const versions = [first, ...(variants?.values() ?? [])].sort(compareFacts);
    conflictingCopies += copies;
    disputes.push({ earliest: versions[0] ?? first, versions, copies, crossesWindow: outside });
  }

  return {
    accepted: accepted.sort(compareFacts),
    disputes: disputes.sort((a, b) => compareFacts(a.earliest, b.earliest)),
    overflows,
    summary: {
      read,
      accepted: accepted.length,
      duplicatesSuppressed,
      conflictingCopies,
      outsideWindow,
      malformed,
      rejected,
    },
  };
}

// ---------------------------------------------------------------------------
// Exposure
// ---------------------------------------------------------------------------

interface Interval {
  readonly from: number;
  readonly to: number;
}

interface Exposure {
  readonly actors: number;
  readonly actorDays: number;
  readonly covers: (fact: Fact) => boolean;
}

function mergeIntervals(intervals: readonly Interval[]): readonly Interval[] {
  const merged: Interval[] = [];
  for (const next of [...intervals].sort((a, b) => a.from - b.from)) {
    const last = merged.at(-1);
    if (last !== undefined && next.from <= last.to) {
      merged[merged.length - 1] = { from: last.from, to: Math.max(last.to, next.to) };
    } else {
      merged.push(next);
    }
  }
  return merged;
}

/** A bad span would falsify every rate, so it throws instead of being skipped. */
function readExposure(
  spans: Iterable<ExposureSpan>,
  startTick: number,
  endTick: number,
  retain: () => void,
): Exposure {
  const byActor = new Map<string, Interval[]>();
  let position = 0;
  for (const { actor, fromDay, toDay } of spans) {
    position += 1;
    const open = isAbsent(toDay);
    if (!isKey(actor) || !isDay(fromDay) || !(open || (isDay(toDay) && toDay >= fromDay))) {
      throw new RangeError(`Exposure span number ${position} is invalid.`);
    }
    const from = Math.max(startTick, toTick(fromDay));
    const to = open ? endTick : Math.min(endTick, toTick(toDay));
    if (from >= to) continue;
    retain();
    const intervals = byActor.get(actor);
    if (intervals === undefined) byActor.set(actor, [{ from, to }]);
    else intervals.push({ from, to });
  }

  const merged = new Map<string, readonly Interval[]>();
  let ticks = 0;
  for (const [actor, intervals] of byActor) {
    const spansOfActor = mergeIntervals(intervals);
    merged.set(actor, spansOfActor);
    for (const { from, to } of spansOfActor) ticks += to - from;
  }

  return {
    actors: merged.size,
    actorDays: toDays(ticks),
    // The closing instant is included: the event that ends an observation, such
    // as a death, belongs to that observation.
    covers: (fact) =>
      merged.get(fact.actor)?.some(({ from, to }) => fact.tick >= from && fact.tick <= to) ?? false,
  };
}

// ---------------------------------------------------------------------------
// Totals by kind
// ---------------------------------------------------------------------------

interface MetricTally {
  observed: number;
  missing: number;
  total: number;
  exposedTotal: number;
}

interface KindTally {
  events: number;
  exposedEvents: number;
  readonly metrics: ReadonlyMap<string, MetricTally>;
}

function emptyTally(kind: EventKind): KindTally {
  const metrics = new Map<string, MetricTally>();
  for (const name of metricNames(kind)) {
    metrics.set(name, { observed: 0, missing: 0, total: 0, exposedTotal: 0 });
  }
  return { events: 0, exposedEvents: 0, metrics };
}

function summariseKinds(
  facts: readonly Fact[],
  windowDays: number,
  exposure: Exposure | null,
): readonly KindSummary[] {
  const tallies = new Map<EventKind, KindTally>();
  for (const kind of EVENT_KINDS) tallies.set(kind, emptyTally(kind));

  for (const fact of facts) {
    const tally = tallies.get(fact.kind);
    if (tally === undefined) continue;
    const exposed = exposure?.covers(fact) ?? false;
    tally.events += 1;
    if (exposed) tally.exposedEvents += 1;
    let index = 0;
    for (const metric of tally.metrics.values()) {
      const amount = fact.metrics[index] ?? null;
      index += 1;
      if (amount === null) {
        metric.missing += 1;
        continue;
      }
      metric.observed += 1;
      metric.total += amount;
      if (exposed) metric.exposedTotal += amount;
    }
  }

  const actorDays = exposure?.actorDays ?? null;
  return [...tallies].map(([kind, tally]) => ({
    kind,
    domain: KIND_SPECS[kind].domain,
    events: tally.events,
    perWindowDay: tally.events / windowDays,
    perActorDay: rate(tally.exposedEvents, actorDays),
    metrics: [...tally.metrics].map(([metric, { observed, missing, total, exposedTotal }]) => ({
      metric,
      observed,
      missing,
      total,
      perWindowDay: total / windowDays,
      perActorDay: rate(exposedTotal, actorDays),
    })),
  }));
}

// ---------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------

interface CaseDraft {
  readonly caseId: string;
  readonly caseKey: string;
  readonly groupedBy: CaseGrouping;
  readonly facts: Fact[];
  disputed: boolean;
}

interface SpanDraft {
  readonly span: SpanName;
  outcome: SpanOutcome;
  readonly startTick: number | null;
  endTick: number | null;
}

function spanKey(span: SpanName, subject: string | null): string {
  return `${span}:${subject ?? ''}`; // a real subject is never empty
}

/**
 * Pairs starts with ends inside one case, oldest first, by subject. Expects
 * facts in canonical order.
 */
function pairSpans(facts: readonly Fact[], endTick: number): readonly SpanRow[] {
  const drafts: SpanDraft[] = [];
  const open = new Map<string, SpanDraft[]>();

  for (const { kind, subject, tick } of facts) {
    if (kind === 'destruction') {
      // Without a subject there is no telling what was lost: close nothing.
      if (subject === null) continue;
      for (const { span, destructible } of SPAN_SPECS) {
        if (!destructible) continue;
        const key = spanKey(span, subject);
        for (const draft of open.get(key) ?? []) {
          draft.outcome = 'destroyed';
          draft.endTick = tick;
        }
        open.delete(key);
      }
      continue;
    }

    const spec = SPAN_SPECS.find(({ opens, closes }) => opens === kind || closes === kind);
    if (spec === undefined) continue;
    const key = spanKey(spec.span, subject);
    if (spec.opens === kind) {
      const draft: SpanDraft = {
        span: spec.span,
        outcome: 'end-not-observed',
        startTick: tick,
        endTick: null,
      };
      drafts.push(draft);
      const queue = open.get(key);
      if (queue === undefined) open.set(key, [draft]);
      else queue.push(draft);
      continue;
    }

    const started = open.get(key)?.shift();
    if (started === undefined) {
      drafts.push({
        span: spec.span,
        outcome: 'start-not-observed',
        startTick: null,
        endTick: tick,
      });
    } else {
      started.outcome = 'completed';
      started.endTick = tick;
    }
  }

  return drafts.map((draft) => ({
    span: draft.span,
    outcome: draft.outcome,
    startDay: draft.startTick === null ? null : toDays(draft.startTick),
    endDay: draft.endTick === null ? null : toDays(draft.endTick),
    observedDays: draft.startTick === null ? null : toDays((draft.endTick ?? endTick) - draft.startTick),
  }));
}

function lacksExpectedMetric(fact: Fact): boolean {
  const expected = KIND_SPECS[fact.kind].expected.length;
  return fact.metrics.slice(0, expected).includes(null);
}

function toCaseRow(
  draft: CaseDraft,
  overflow: Overflow | undefined,
  endTick: number,
  exposure: Exposure | null,
): CaseRow {
  const { facts } = draft;
  const participants = new Map<string, string>();
  const participant = (key: string): string => {
    const known = participants.get(key);
    if (known !== undefined) return known;
    const created = `p${participants.size + 1}`;
    participants.set(key, created);
    return created;
  };

  const events = facts.map((fact): EventRow => {
    const names = metricNames(fact.kind);
    return {
      day: toDays(fact.tick),
      domain: KIND_SPECS[fact.kind].domain,
      kind: fact.kind,
      actor: participant(fact.actor),
      counterpart: fact.counterpart === null ? null : participant(fact.counterpart),
      exposed: exposure === null ? null : exposure.covers(fact),
      metrics: Object.fromEntries(names.map((name, index) => [name, fact.metrics[index] ?? null])),
    };
  });

  const spans = pairSpans(facts, endTick);
  const found: Readonly<Record<CensorReason, boolean>> = {
    'begins-before-window': overflow?.before ?? false,
    'continues-after-window': overflow?.after ?? false,
    'start-not-observed': spans.some(({ outcome }) => outcome === 'start-not-observed'),
    'end-not-observed': spans.some(({ outcome }) => outcome === 'end-not-observed'),
    'missing-metric': facts.some(lacksExpectedMetric),
    'conflicting-record': draft.disputed,
  };
  const censoring = CENSOR_REASONS.filter((reason) => found[reason]);

  return {
    caseId: draft.caseId,
    groupedBy: draft.groupedBy,
    status: censoring.length === 0 ? 'complete' : 'censored',
    censoring,
    firstDay: events[0]?.day ?? null,
    lastDay: events.at(-1)?.day ?? null,
    participants: participants.size,
    events,
    spans,
  };
}

/**
 * Numbers cases by their first record. Disputed records count for numbering, so
 * a case known only through a conflict stays visible, with no event of its own.
 */
function groupCases(intake: Intake): ReadonlyMap<string, CaseDraft> {
  const disputedFacts = intake.disputes.flatMap(({ versions }) => versions);
  const drafts = new Map<string, CaseDraft>();
  for (const { caseKey, groupedBy } of [...intake.accepted, ...disputedFacts].sort(compareFacts)) {
    if (drafts.has(caseKey)) continue;
    const caseId = label('case', drafts.size + 1);
    drafts.set(caseKey, { caseId, caseKey, groupedBy, facts: [], disputed: false });
  }
  for (const fact of intake.accepted) drafts.get(fact.caseKey)?.facts.push(fact);
  for (const { caseKey } of disputedFacts) {
    const draft = drafts.get(caseKey);
    if (draft !== undefined) draft.disputed = true;
  }
  return drafts;
}

function toConflictRow(
  { earliest, versions, copies, crossesWindow }: Dispute,
  index: number,
  cases: ReadonlyMap<string, CaseDraft>,
): ConflictRow {
  const caseIds = new Set<string>();
  const kinds = new Set<EventKind>();
  for (const { caseKey, kind } of versions) {
    const caseId = cases.get(caseKey)?.caseId;
    if (caseId !== undefined) caseIds.add(caseId);
    kinds.add(kind);
  }
  const fields = FIELD_READERS.filter(
    ([field, read]) =>
      (field === 'gameTime' && crossesWindow) ||
      versions.some((version) => read(version) !== read(earliest)),
  ).map(([field]) => field);

  return {
    conflictId: label('conflict', index + 1),
    caseIds: [...caseIds].sort(compareText),
    kinds: [...kinds].sort((a, b) => kindRank(a) - kindRank(b)),
    fields,
    copies,
    versions: versions.length,
    crossesWindow,
  };
}

function countClockInversions(facts: readonly Fact[]): number {
  let inversions = 0;
  let previous = Number.NEGATIVE_INFINITY;
  for (const { eventTime } of facts) {
    if (eventTime < previous) inversions += 1;
    previous = eventTime;
  }
  return inversions;
}

// ---------------------------------------------------------------------------
// Public functions
// ---------------------------------------------------------------------------

/**
 * Builds the half-open window [startDay, endDay) in game days, rounded to the
 * millionth of a day. End it no later than the last day actually recorded:
 * silence after the data stops would otherwise be read as inactivity.
 *
 * @throws RangeError when a bound is invalid or the window is empty.
 */
export function makeWindow(startDay: number, endDay: number): MeasureWindow {
  if (!isDay(startDay) || !isDay(endDay)) {
    throw new RangeError(`Window bounds must be game days between 0 and ${MAX_DAY}.`);
  }
  const start = toTick(startDay);
  const end = toTick(endDay);
  if (end <= start) throw new RangeError('A window must end after it starts.');
  return Object.freeze({
    startDay: toDays(start),
    endDay: toDays(end),
    days: toDays(end - start),
  });
}

/**
 * Normalises records into a reproducible report that can be saved as JSON.
 *
 * `events` accepts unknown values because exported data cannot be trusted; use
 * MeasureEvent where records are produced. Pass records from outside the window
 * too when possible: they reveal cases cut by its edges and misdated copies.
 *
 * @throws WindowCapacityError when more than maxRetained items must be held.
 * @throws RangeError when the window, an exposure span or the limit is invalid.
 * Errors raised by the iterables themselves are not caught.
 */
export function collectWindow(
  events: Iterable<unknown>,
  window: MeasureWindow,
  options: CollectOptions = {},
): WindowReport {
  const bounds = makeWindow(window.startDay, window.endDay);
  const startTick = toTick(bounds.startDay);
  const endTick = toTick(bounds.endDay);

  const limit = options.maxRetained ?? DEFAULT_MAX_RETAINED;
  if (!Number.isInteger(limit) || limit < 1 || limit > HARD_MAX_RETAINED) {
    throw new RangeError(`maxRetained must be an integer from 1 to ${HARD_MAX_RETAINED}.`);
  }

  const exposure =
    options.exposure === undefined
      ? null
      : readExposure(options.exposure, startTick, endTick, makeBudget(limit));
  const intake = takeIn(events, startTick, endTick, makeBudget(limit));
  const cases = groupCases(intake);

  return {
    schema: 1,
    window: bounds,
    input: intake.summary,
    exposure: {
      basis: exposure === null ? 'window-only' : 'declared',
      windowDays: bounds.days,
      actors: exposure?.actors ?? null,
      actorDays: exposure?.actorDays ?? null,
      unexposedEvents:
        exposure === null ? null : intake.accepted.filter((fact) => !exposure.covers(fact)).length,
    },
    clockInversions: countClockInversions(intake.accepted),
    kinds: summariseKinds(intake.accepted, bounds.days, exposure),
    cases: [...cases.values()].map((draft) =>
      toCaseRow(draft, intake.overflows.get(draft.caseKey), endTick, exposure),
    ),
    conflicts: intake.disputes.map((dispute, index) => toConflictRow(dispute, index, cases)),
  };
}
