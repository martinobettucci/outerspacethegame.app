/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/**
 * Structured operational log events, built from an allow-list.
 *
 * Every function here returns a new flat object whose keys are fixed per event
 * type and whose values are one of:
 *   - a constant declared in this file,
 *   - a route template registered at startup,
 *   - a bounded non-negative integer or a boolean,
 *   - a lowercase UUID (v4 or v7),
 *   - null, when the input was missing or rejected.
 *
 * Nothing else can reach the output, so there is no redaction step to maintain.
 * The functions perform no I/O, read no clock and never throw on bad input; only
 * the `RouteAllowlist` constructor throws, because a bad template is a
 * programming error to be found at startup.
 */

// ---------------------------------------------------------------------------
// Closed vocabularies
// ---------------------------------------------------------------------------

export const EVENT_TYPES = Object.freeze([
  'health',
  'request_complete',
  'worker_drain',
  'worker_failure',
  'stop',
] as const);
export type EventType = (typeof EVENT_TYPES)[number];

/** Named after the matching logger methods: `log[event.severity](event)`. */
export type Severity = 'info' | 'warn' | 'error';

/** Fallback for any vocabulary field that was missing or not recognised. */
export const UNKNOWN = 'unknown';
export type Unknown = typeof UNKNOWN;

export const HEALTH_STATUSES = Object.freeze(['healthy', 'degraded', 'unhealthy'] as const);
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

export const HTTP_METHODS = Object.freeze([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
] as const);
export type HttpMethod = (typeof HTTP_METHODS)[number];

/** HTTP methods are caller-controlled text; unlisted ones collapse to this. */
export const OTHER_METHOD = 'OTHER';

export type ResultClass =
  | 'informational'
  | 'success'
  | 'redirect'
  | 'client_error'
  | 'server_error'
  | Unknown;

export const DRAIN_OUTCOMES = Object.freeze(['started', 'completed', 'timed_out'] as const);
export type DrainOutcome = (typeof DRAIN_OUTCOMES)[number];

export const STOP_REASONS = Object.freeze(['signal', 'deploy', 'operator', 'fatal_error'] as const);
export type StopReason = (typeof STOP_REASONS)[number];

/**
 * The only description of an error that may be logged. The caller chooses the
 * category; this module never inspects an error to guess one.
 */
export const ERROR_CATEGORIES = Object.freeze([
  'timeout',
  'dependency_unavailable',
  'database',
  'conflict',
  'validation',
  'resource_exhausted',
  'cancelled',
  'internal',
] as const);
export type ErrorCategory = (typeof ERROR_CATEGORIES)[number];

/** Counts saturate here: a logged value equal to the cap means "at least". */
export const MAX_COUNT = 10_000;

/** Inclusive upper bounds in milliseconds, ascending. */
const DURATION_BUCKETS = [
  [1, 'le_1ms'],
  [5, 'le_5ms'],
  [10, 'le_10ms'],
  [25, 'le_25ms'],
  [50, 'le_50ms'],
  [100, 'le_100ms'],
  [250, 'le_250ms'],
  [500, 'le_500ms'],
  [1_000, 'le_1000ms'],
  [2_500, 'le_2500ms'],
  [5_000, 'le_5000ms'],
  [10_000, 'le_10000ms'],
  [30_000, 'le_30000ms'],
  [60_000, 'le_60000ms'],
  [300_000, 'le_300000ms'],
] as const;
export type DurationBucket = (typeof DURATION_BUCKETS)[number][1] | 'gt_300000ms' | Unknown;

// ---------------------------------------------------------------------------
// Route allow-list
// ---------------------------------------------------------------------------

/** Logged in place of any route that is not a registered template. */
export const UNMATCHED_ROUTE = 'unmatched';

export const MAX_ROUTE_TEMPLATES = 1_024;
export const MAX_ROUTE_TEMPLATE_LENGTH = 160;

/**
 * Static segments and plain `:param` placeholders, with an optional trailing
 * slash. Wildcards, regular-expression params, optional params, query strings,
 * percent-encoding, empty segments and dot segments are all refused.
 */
const TEMPLATE_PATTERN =
  /^\/(?:(?::[A-Za-z_][A-Za-z0-9_]*|\.?[A-Za-z0-9_][A-Za-z0-9_~.-]*)(?:\/(?::[A-Za-z_][A-Za-z0-9_]*|\.?[A-Za-z0-9_][A-Za-z0-9_~.-]*))*\/?)?$/;

/** A segment that is a number, a long hex string or a UUID is an id, not a template. */
const IDENTIFIER_SEGMENT_PATTERN =
  /\/(?:[0-9]+|[0-9a-f]{16,}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?=\/|$)/i;

function isRouteTemplate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= MAX_ROUTE_TEMPLATE_LENGTH &&
    TEMPLATE_PATTERN.test(value) &&
    !IDENTIFIER_SEGMENT_PATTERN.test(value)
  );
}

/**
 * Immutable set of route templates that may appear in logs. Build it once at
 * startup from literals in the source, never from request data.
 */
export class RouteAllowlist {
  readonly #templates: ReadonlySet<string>;

  /**
   * @throws RangeError if there are more than `MAX_ROUTE_TEMPLATES` entries.
   * @throws TypeError if an entry is not a conventional template. The message
   * gives the index only, so that a mistaken value is not echoed into logs.
   */
  constructor(templates: readonly string[]) {
    if (templates.length > MAX_ROUTE_TEMPLATES) {
      throw new RangeError(`At most ${MAX_ROUTE_TEMPLATES} route templates are allowed`);
    }
    const accepted = new Set<string>();
    for (let index = 0; index < templates.length; index += 1) {
      const template: unknown = templates[index];
      if (!isRouteTemplate(template)) {
        throw new TypeError(`Route template at index ${index} is not a conventional static template`);
      }
      accepted.add(template);
    }
    this.#templates = accepted;
  }

  /**
   * Exact match only: no normalisation, prefix matching or pattern matching.
   * Static, with a private-field check, so that a look-alike object or a proxy
   * cannot stand in for a real allow-list.
   */
  static match(routes: unknown, candidate: unknown): string {
    if (typeof candidate !== 'string') return UNMATCHED_ROUTE;
    if (typeof routes !== 'object' || routes === null) return UNMATCHED_ROUTE;
    if (!(#templates in routes)) return UNMATCHED_ROUTE;
    return routes.#templates.has(candidate) ? candidate : UNMATCHED_ROUTE;
  }
}

// ---------------------------------------------------------------------------
// Inputs: compile-time guidance for callers. Nothing here is trusted at runtime.
// ---------------------------------------------------------------------------

interface CommonInput {
  /** Server-minted lowercase UUID v4 or v7. Never a client-supplied value. */
  readonly correlationId?: string | null | undefined;
  /** Elapsed milliseconds, measured by the caller. */
  readonly durationMs?: number | null | undefined;
}

export interface HealthInput extends CommonInput {
  readonly status: HealthStatus;
  readonly workerCount?: number | null | undefined;
  readonly connectionCount?: number | null | undefined;
  readonly queueDepth?: number | null | undefined;
}

export interface RequestCompleteInput extends CommonInput {
  readonly method: string;
  /** The matched route template, never the requested URL. */
  readonly route: string | null | undefined;
  readonly statusCode: number;
  /** Kept only when the status is 5xx. */
  readonly errorCategory?: ErrorCategory | null | undefined;
}

export interface WorkerDrainInput extends CommonInput {
  readonly outcome: DrainOutcome;
  readonly completedCount?: number | null | undefined;
  readonly remainingCount?: number | null | undefined;
}

export interface WorkerFailureInput extends CommonInput {
  readonly errorCategory: ErrorCategory;
  readonly attemptCount?: number | null | undefined;
  readonly willRetry?: boolean | null | undefined;
}

export interface StopInput extends CommonInput {
  readonly reason: StopReason;
  readonly graceful?: boolean | null | undefined;
  readonly inFlightCount?: number | null | undefined;
  /** Kept only when the reason is `fatal_error`. */
  readonly errorCategory?: ErrorCategory | null | undefined;
}

// ---------------------------------------------------------------------------
// Outputs: every key is always present, in this order.
// ---------------------------------------------------------------------------

interface SafeEventBase<T extends EventType> {
  readonly event: T;
  readonly severity: Severity;
  readonly correlationId: string | null;
}

export interface HealthEvent extends SafeEventBase<'health'> {
  readonly status: HealthStatus | Unknown;
  readonly durationBucket: DurationBucket;
  readonly workerCount: number | null;
  readonly connectionCount: number | null;
  readonly queueDepth: number | null;
}

export interface RequestCompleteEvent extends SafeEventBase<'request_complete'> {
  readonly method: HttpMethod | typeof OTHER_METHOD;
  /** A registered template, or `UNMATCHED_ROUTE`. */
  readonly route: string;
  readonly resultClass: ResultClass;
  readonly durationBucket: DurationBucket;
  readonly errorCategory: ErrorCategory | Unknown | null;
}

export interface WorkerDrainEvent extends SafeEventBase<'worker_drain'> {
  readonly outcome: DrainOutcome | Unknown;
  readonly durationBucket: DurationBucket;
  readonly completedCount: number | null;
  readonly remainingCount: number | null;
}

export interface WorkerFailureEvent extends SafeEventBase<'worker_failure'> {
  readonly errorCategory: ErrorCategory | Unknown;
  readonly durationBucket: DurationBucket;
  readonly attemptCount: number | null;
  readonly willRetry: boolean | null;
}

export interface StopEvent extends SafeEventBase<'stop'> {
  readonly reason: StopReason | Unknown;
  readonly graceful: boolean | null;
  readonly durationBucket: DurationBucket;
  readonly inFlightCount: number | null;
  readonly errorCategory: ErrorCategory | Unknown | null;
}

export type SafeEvent =
  | HealthEvent
  | RequestCompleteEvent
  | WorkerDrainEvent
  | WorkerFailureEvent
  | StopEvent;

// ---------------------------------------------------------------------------
// Field readers
// ---------------------------------------------------------------------------

/**
 * Reads one own data property. Going through the descriptor costs a short-lived
 * object, but it never runs a getter and ignores inherited values, so prototype
 * pollution has no effect. A proxy trap can still run; whatever it returns is
 * validated like any other value, and whatever it throws is discarded unread.
 */
function readField(input: unknown, key: string): unknown {
  if (typeof input !== 'object' || input === null) return undefined;
  try {
    return Object.getOwnPropertyDescriptor(input, key)?.value;
  } catch {
    return undefined;
  }
}

/** Returns the vocabulary's own constant, never the caller's value. */
function toVocabulary<T extends string, F extends string | null>(
  vocabulary: readonly T[],
  value: unknown,
  fallback: F,
): T | F {
  if (typeof value === 'string') {
    for (const entry of vocabulary) {
      if (entry === value) return entry;
    }
  }
  return fallback;
}

/**
 * Only v4 and v7 are accepted: v1 and v6 can embed a MAC address, and v3 and v5
 * are hashes of a name that may be guessable.
 */
const CORRELATION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function toCorrelationId(value: unknown): string | null {
  return typeof value === 'string' && value.length === 36 && CORRELATION_ID_PATTERN.test(value)
    ? value
    : null;
}

function toCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null;
  // Adding zero turns -0 into 0.
  return value > MAX_COUNT ? MAX_COUNT : value + 0;
}

function toBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function toDurationBucket(value: unknown): DurationBucket {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return UNKNOWN;
  for (const [upperBound, label] of DURATION_BUCKETS) {
    if (value <= upperBound) return label;
  }
  return 'gt_300000ms';
}

function toResultClass(value: unknown): ResultClass {
  if (typeof value !== 'number' || !Number.isInteger(value)) return UNKNOWN;
  if (value < 100 || value > 599) return UNKNOWN;
  if (value < 200) return 'informational';
  if (value < 300) return 'success';
  if (value < 400) return 'redirect';
  return value < 500 ? 'client_error' : 'server_error';
}

// ---------------------------------------------------------------------------
// Severity: always derived, never accepted from the caller.
// ---------------------------------------------------------------------------

function healthSeverity(status: HealthStatus | Unknown): Severity {
  if (status === 'healthy') return 'info';
  return status === 'unhealthy' ? 'error' : 'warn';
}

/** 4xx stays at info: otherwise any client could raise the warning rate at will. */
function requestSeverity(resultClass: ResultClass): Severity {
  if (resultClass === 'server_error') return 'error';
  return resultClass === UNKNOWN ? 'warn' : 'info';
}

function drainSeverity(outcome: DrainOutcome | Unknown): Severity {
  return outcome === 'started' || outcome === 'completed' ? 'info' : 'warn';
}

function stopSeverity(reason: StopReason | Unknown, graceful: boolean | null): Severity {
  if (reason === 'fatal_error') return 'error';
  return graceful === true ? 'info' : 'warn';
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

function buildHealth(input: unknown): HealthEvent {
  const status = toVocabulary(HEALTH_STATUSES, readField(input, 'status'), UNKNOWN);
  return {
    event: 'health',
    severity: healthSeverity(status),
    correlationId: toCorrelationId(readField(input, 'correlationId')),
    status,
    durationBucket: toDurationBucket(readField(input, 'durationMs')),
    workerCount: toCount(readField(input, 'workerCount')),
    connectionCount: toCount(readField(input, 'connectionCount')),
    queueDepth: toCount(readField(input, 'queueDepth')),
  };
}

function buildRequestComplete(input: unknown, routes: unknown): RequestCompleteEvent {
  const resultClass = toResultClass(readField(input, 'statusCode'));
  return {
    event: 'request_complete',
    severity: requestSeverity(resultClass),
    correlationId: toCorrelationId(readField(input, 'correlationId')),
    method: toVocabulary(HTTP_METHODS, readField(input, 'method'), OTHER_METHOD),
    route: RouteAllowlist.match(routes, readField(input, 'route')),
    resultClass,
    durationBucket: toDurationBucket(readField(input, 'durationMs')),
    errorCategory:
      resultClass === 'server_error'
        ? toVocabulary(ERROR_CATEGORIES, readField(input, 'errorCategory'), UNKNOWN)
        : null,
  };
}

function buildWorkerDrain(input: unknown): WorkerDrainEvent {
  const outcome = toVocabulary(DRAIN_OUTCOMES, readField(input, 'outcome'), UNKNOWN);
  return {
    event: 'worker_drain',
    severity: drainSeverity(outcome),
    correlationId: toCorrelationId(readField(input, 'correlationId')),
    outcome,
    durationBucket: toDurationBucket(readField(input, 'durationMs')),
    completedCount: toCount(readField(input, 'completedCount')),
    remainingCount: toCount(readField(input, 'remainingCount')),
  };
}

function buildWorkerFailure(input: unknown): WorkerFailureEvent {
  const willRetry = toBoolean(readField(input, 'willRetry'));
  return {
    event: 'worker_failure',
    severity: willRetry === true ? 'warn' : 'error',
    correlationId: toCorrelationId(readField(input, 'correlationId')),
    errorCategory: toVocabulary(ERROR_CATEGORIES, readField(input, 'errorCategory'), UNKNOWN),
    durationBucket: toDurationBucket(readField(input, 'durationMs')),
    attemptCount: toCount(readField(input, 'attemptCount')),
    willRetry,
  };
}

function buildStop(input: unknown): StopEvent {
  const reason = toVocabulary(STOP_REASONS, readField(input, 'reason'), UNKNOWN);
  const graceful = toBoolean(readField(input, 'graceful'));
  return {
    event: 'stop',
    severity: stopSeverity(reason, graceful),
    correlationId: toCorrelationId(readField(input, 'correlationId')),
    reason,
    graceful,
    durationBucket: toDurationBucket(readField(input, 'durationMs')),
    inFlightCount: toCount(readField(input, 'inFlightCount')),
    errorCategory:
      reason === 'fatal_error'
        ? toVocabulary(ERROR_CATEGORIES, readField(input, 'errorCategory'), UNKNOWN)
        : null,
  };
}

// ---------------------------------------------------------------------------
// Public functions
// ---------------------------------------------------------------------------

/*
 * The builders accept `unknown`. These typed aliases let the compiler reject
 * misspelled or extra fields at ordinary call sites.
 */
export const sanitizeHealth: (input: HealthInput) => HealthEvent = buildHealth;
export const sanitizeRequestComplete: (
  input: RequestCompleteInput,
  routes: RouteAllowlist,
) => RequestCompleteEvent = buildRequestComplete;
export const sanitizeWorkerDrain: (input: WorkerDrainInput) => WorkerDrainEvent = buildWorkerDrain;
export const sanitizeWorkerFailure: (input: WorkerFailureInput) => WorkerFailureEvent = buildWorkerFailure;
export const sanitizeStop: (input: StopInput) => StopEvent = buildStop;

/**
 * Entry point for untyped data, such as a message from a worker thread.
 * Returns null for an unknown event type, which must then not be logged.
 */
export function sanitizeEvent(type: unknown, input: unknown, routes: RouteAllowlist): SafeEvent | null {
  switch (type) {
    case 'health':
      return buildHealth(input);
    case 'request_complete':
      return buildRequestComplete(input, routes);
    case 'worker_drain':
      return buildWorkerDrain(input);
    case 'worker_failure':
      return buildWorkerFailure(input);
    case 'stop':
      return buildStop(input);
    default:
      return null;
  }
}
