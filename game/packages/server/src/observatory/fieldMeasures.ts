/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { ARCHETYPES } from '@atg/shared';
/**
 * Pure measures derived from the field event log.
 *
 * Every measure reads immutable snapshots and returns fresh plain data.
 * The clock is the integer game millisecond. Windows are half-open, so the
 * start belongs to the window and the end belongs to the next one.
 * Private account identifiers are read for validation and never returned.
 */

export const ITEM_CLASSES = ['warship', 'fortification', 'armament', 'module', 'freight'] as const;
export type ItemClass = (typeof ITEM_CLASSES)[number];

export const GOVERNOR_ARCHETYPES = ARCHETYPES;
export type GovernorArchetype = (typeof GOVERNOR_ARCHETYPES)[number];

export const STREAMS = ['foundry', 'siege', 'personnel', 'governance'] as const;
export type Stream = (typeof STREAMS)[number];

/** Upper bound on the rows returned by personnelFlow. */
export const MAX_PERIODS = 10_000;

export interface GameWindow {
  readonly startMs: number;
  readonly endMs: number;
}

interface EventBase {
  readonly eventId: string;
  readonly atMs: number;
}

interface FoundryBase extends EventBase {
  /** Private account identifier. */
  readonly commanderId: string;
  readonly itemClass: ItemClass;
  readonly quantity: number;
}

export interface FoundryProduced extends FoundryBase {
  readonly kind: 'foundry.produced';
}

export interface FoundryDestroyed extends FoundryBase {
  readonly kind: 'foundry.destroyed';
}

/** Movement of existing items. Excluded from foundry totals. */
export interface FoundryTransported extends FoundryBase {
  readonly kind: 'foundry.transported';
}

/** Voluntary dismantling. Excluded from foundry totals. */
export interface FoundryDismantled extends FoundryBase {
  readonly kind: 'foundry.dismantled';
}

export interface ValueLine {
  readonly itemClass: ItemClass;
  readonly quantity: number;
  /** Cell-equivalent per unit in integer minor units. Null means no known price. */
  readonly unitCellsMinor: number | null;
}

/** One recipient's copy of an engagement report. */
export interface SiegeReported extends EventBase {
  readonly kind: 'siege.reported';
  readonly engagementId: string;
  /** Instant of the engagement. It selects the window, whatever the delivery time. */
  readonly engagedAtMs: number;
  /** Private account identifier. */
  readonly recipientId: string;
  /** Null means unobserved. An empty list means an observed value of zero. */
  readonly attackersCommitted: readonly ValueLine[] | null;
  /** Null means unobserved. An empty list means an observed value of zero. */
  readonly fortifiedDefense: readonly ValueLine[] | null;
}

export interface CapsulesOpened extends EventBase {
  readonly kind: 'personnel.capsulesOpened';
  /** Private account identifier. */
  readonly commanderId: string;
  readonly quantity: number;
}

export interface PersonnelDied extends EventBase {
  readonly kind: 'personnel.died';
  /** Private account identifier. */
  readonly commanderId: string;
  readonly quantity: number;
}

export interface GovernorAppointed extends EventBase {
  readonly kind: 'governance.appointed';
  /** Private account identifier. */
  readonly commanderId: string;
  /** Private character identifier. */
  readonly governorId: string;
  readonly archetype: GovernorArchetype;
}

export type FieldEvent =
  | FoundryProduced
  | FoundryDestroyed
  | FoundryTransported
  | FoundryDismantled
  | SiegeReported
  | CapsulesOpened
  | PersonnelDied
  | GovernorAppointed;

export type FieldEventKind = FieldEvent['kind'];

/**
 * Declares that a stream is completely recorded over a half-open window.
 * Siege coverage refers to engagement instants.
 */
export interface Coverage extends GameWindow {
  readonly stream: Stream;
}

export interface FieldSnapshot {
  readonly kind: 'field.snapshot';
  readonly coverage: readonly Coverage[];
  readonly events: readonly FieldEvent[];
}

export type FieldRule = 'identifier' | 'instant' | 'quantity' | 'itemClass' | 'archetype' | 'valueLines';

export interface EventSchema<E extends FieldEvent> {
  readonly kind: E['kind'];
  readonly fields: { readonly [P in Exclude<keyof E, 'kind'>]: FieldRule };
}

export const foundryProducedSchema: EventSchema<FoundryProduced> = {
  kind: 'foundry.produced',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    itemClass: 'itemClass',
    quantity: 'quantity',
  },
};

export const foundryDestroyedSchema: EventSchema<FoundryDestroyed> = {
  kind: 'foundry.destroyed',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    itemClass: 'itemClass',
    quantity: 'quantity',
  },
};

export const foundryTransportedSchema: EventSchema<FoundryTransported> = {
  kind: 'foundry.transported',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    itemClass: 'itemClass',
    quantity: 'quantity',
  },
};

export const foundryDismantledSchema: EventSchema<FoundryDismantled> = {
  kind: 'foundry.dismantled',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    itemClass: 'itemClass',
    quantity: 'quantity',
  },
};

export const siegeReportedSchema: EventSchema<SiegeReported> = {
  kind: 'siege.reported',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    engagementId: 'identifier',
    engagedAtMs: 'instant',
    recipientId: 'identifier',
    attackersCommitted: 'valueLines',
    fortifiedDefense: 'valueLines',
  },
};

export const capsulesOpenedSchema: EventSchema<CapsulesOpened> = {
  kind: 'personnel.capsulesOpened',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    quantity: 'quantity',
  },
};

export const personnelDiedSchema: EventSchema<PersonnelDied> = {
  kind: 'personnel.died',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    quantity: 'quantity',
  },
};

export const governorAppointedSchema: EventSchema<GovernorAppointed> = {
  kind: 'governance.appointed',
  fields: {
    eventId: 'identifier',
    atMs: 'instant',
    commanderId: 'identifier',
    governorId: 'identifier',
    archetype: 'archetype',
  },
};

export type FieldMeasureErrorCode =
  | 'invalid-window'
  | 'invalid-period'
  | 'invalid-snapshot'
  | 'invalid-event'
  | 'conflicting-event'
  | 'conflicting-engagement'
  | 'arithmetic-overflow';

const ERROR_TEXT: Readonly<Record<FieldMeasureErrorCode, string>> = {
  'invalid-window': 'The window needs safe integer bounds with start before end',
  'invalid-period': 'The period must be a positive integer within the row limit',
  'invalid-snapshot': 'A snapshot does not match its schema',
  'invalid-event': 'An event does not match its schema',
  'conflicting-event': 'One event identifier carries different contents',
  'conflicting-engagement': 'Reports of one engagement contradict each other',
  'arithmetic-overflow': 'A total exceeds the safe integer range',
};

/** Error with a stable code. The message never carries an identifier. */
export class FieldMeasureError extends Error {
  readonly code: FieldMeasureErrorCode;

  constructor(code: FieldMeasureErrorCode) {
    super(ERROR_TEXT[code]);
    this.name = 'FieldMeasureError';
    this.code = code;
  }
}

export type Count =
  | { readonly kind: 'count.known'; readonly value: number }
  | { readonly kind: 'count.unknown'; readonly reason: 'coverage-gap' };

export type Amount =
  | { readonly kind: 'amount.known'; readonly cellsMinor: number }
  | { readonly kind: 'amount.unknown'; readonly reason: 'incomplete-valuation' };

export type UnknownReason =
  | 'coverage-gap'
  | 'no-observation'
  | 'incomplete-valuation'
  | 'zero-denominator';

/** The unknown variant has no numeric field, so it cannot be read as zero. */
export type Ratio =
  | {
      readonly kind: 'ratio.known';
      readonly numerator: number;
      readonly denominator: number;
      readonly value: number;
    }
  | { readonly kind: 'ratio.unknown'; readonly reason: UnknownReason };

export interface FoundryFlowRow {
  readonly itemClass: ItemClass;
  readonly produced: Count;
  readonly destroyed: Count;
}

export interface FoundryFlow {
  readonly kind: 'measure.foundryFlow';
  readonly window: GameWindow;
  /** One row per item class in ITEM_CLASSES order. */
  readonly rows: readonly FoundryFlowRow[];
}

export interface SiegeRatioRow {
  /** Rank in the result, starting at one. It replaces the engagement identifier. */
  readonly ordinal: number;
  readonly engagedAtMs: number;
  readonly attackersCommitted: Amount;
  readonly fortifiedDefense: Amount;
  readonly ratio: Ratio;
}

export interface SiegeRatios {
  readonly kind: 'measure.siegeRatios';
  readonly window: GameWindow;
  readonly engagements: Count;
  /** Observed engagements ordered by instant, then by internal identifier. */
  readonly rows: readonly SiegeRatioRow[];
  /** Sum of attacker values over sum of defense values, once per engagement. */
  readonly pooled: Ratio;
}

export interface PersonnelFlowRow extends GameWindow {
  readonly capsulesOpened: Count;
  readonly deaths: Count;
  readonly governorAppointments: Count;
}

export interface PersonnelFlow {
  readonly kind: 'measure.personnelFlow';
  readonly window: GameWindow;
  readonly periodMs: number;
  /** Consecutive periods. The last one stops at the window end. */
  readonly rows: readonly PersonnelFlowRow[];
}

export interface GovernorShareRow {
  readonly archetype: GovernorArchetype;
  readonly appointments: Count;
  readonly share: Ratio;
}

export type Dominance =
  | { readonly kind: 'dominance.archetype'; readonly archetype: GovernorArchetype }
  | { readonly kind: 'dominance.none' }
  | {
      readonly kind: 'dominance.unknown';
      readonly reason: 'coverage-gap' | 'no-observation';
    };

export interface GovernorShares {
  readonly kind: 'measure.governorShares';
  readonly window: GameWindow;
  readonly appointments: Count;
  /** Descending appointments. Ties and unknown rows keep GOVERNOR_ARCHETYPES order. */
  readonly rows: readonly GovernorShareRow[];
  readonly dominant: Dominance;
}

interface ErasedSchema {
  readonly kind: string;
  readonly fields: Readonly<Record<string, FieldRule>>;
}

const EVENT_SCHEMAS: readonly ErasedSchema[] = [
  foundryProducedSchema,
  foundryDestroyedSchema,
  foundryTransportedSchema,
  foundryDismantledSchema,
  siegeReportedSchema,
  capsulesOpenedSchema,
  personnelDiedSchema,
  governorAppointedSchema,
];

const SCHEMA_BY_KIND: ReadonlyMap<unknown, ErasedSchema> = new Map<unknown, ErasedSchema>(
  EVENT_SCHEMAS.map((schema) => [schema.kind, schema] as const),
);

const VALUE_LINE_KEYS = ['itemClass', 'quantity', 'unitCellsMinor'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(record: Readonly<Record<string, unknown>>, expected: readonly string[]): boolean {
  return (
    Object.keys(record).length === expected.length && expected.every((key) => Object.hasOwn(record, key))
  );
}

function isMember(options: readonly unknown[], value: unknown): boolean {
  return options.includes(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isPositiveInteger(value: unknown): value is number {
  return isNonNegativeInteger(value) && value > 0;
}

function areValueLines(value: unknown): boolean {
  if (value === null) return true;
  if (!Array.isArray(value)) return false;
  const lines: readonly unknown[] = value;
  // The iterator visits sparse slots, which every() would skip.
  for (const line of lines) {
    if (!isRecord(line) || !hasExactKeys(line, VALUE_LINE_KEYS)) return false;
    if (!isMember(ITEM_CLASSES, line['itemClass'])) return false;
    if (!isPositiveInteger(line['quantity'])) return false;
    const unit = line['unitCellsMinor'];
    if (unit !== null && !isNonNegativeInteger(unit)) return false;
  }
  return true;
}

function satisfiesRule(rule: FieldRule, value: unknown): boolean {
  switch (rule) {
    case 'identifier':
      return typeof value === 'string' && value.length > 0;
    case 'instant':
      return isNonNegativeInteger(value);
    case 'quantity':
      return isPositiveInteger(value);
    case 'itemClass':
      return isMember(ITEM_CLASSES, value);
    case 'archetype':
      return isMember(GOVERNOR_ARCHETYPES, value);
    case 'valueLines':
      return areValueLines(value);
  }
}

/** Validates an untrusted value against the schema named by its kind. */
export function parseFieldEvent(candidate: unknown): FieldEvent {
  if (!isRecord(candidate)) throw new FieldMeasureError('invalid-event');
  const schema = SCHEMA_BY_KIND.get(candidate['kind']);
  if (schema === undefined) throw new FieldMeasureError('invalid-event');

  const rules = Object.entries(schema.fields);
  const expectedKeys = ['kind', ...rules.map(([key]) => key)];
  if (
    !hasExactKeys(candidate, expectedKeys) ||
    !rules.every(([key, rule]) => satisfiesRule(rule, candidate[key]))
  ) {
    throw new FieldMeasureError('invalid-event');
  }

  const event = candidate as unknown as FieldEvent;
  if (event.kind === 'siege.reported' && event.atMs < event.engagedAtMs) {
    throw new FieldMeasureError('invalid-event');
  }
  return event;
}

function canonicalLines(lines: readonly ValueLine[] | null): readonly string[] | null {
  if (lines === null) return null;
  return lines.map((line) => JSON.stringify([line.itemClass, line.quantity, line.unitCellsMinor])).sort();
}

/** Content key independent of property order and value line order. */
function fingerprint(event: FieldEvent): string {
  const content: Record<string, unknown> = { ...event };
  if (event.kind === 'siege.reported') {
    content['attackersCommitted'] = canonicalLines(event.attackersCommitted);
    content['fortifiedDefense'] = canonicalLines(event.fortifiedDefense);
  }
  const keys = Object.keys(content).sort();
  return JSON.stringify(keys.map((key) => [key, content[key]]));
}

function isGameWindow(value: unknown): value is GameWindow {
  return (
    isRecord(value) &&
    isNonNegativeInteger(value['startMs']) &&
    isNonNegativeInteger(value['endMs']) &&
    value['startMs'] < value['endMs']
  );
}

function readWindow(candidate: unknown): GameWindow {
  if (!isGameWindow(candidate)) throw new FieldMeasureError('invalid-window');
  return { startMs: candidate.startMs, endMs: candidate.endMs };
}

function contains(window: GameWindow, instantMs: number): boolean {
  return instantMs >= window.startMs && instantMs < window.endMs;
}

function mergeWindows(windows: readonly GameWindow[]): readonly GameWindow[] {
  const ordered = [...windows].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  const merged: GameWindow[] = [];
  for (const current of ordered) {
    const last = merged.at(-1);
    if (last !== undefined && current.startMs <= last.endMs) {
      merged[merged.length - 1] = {
        startMs: last.startMs,
        endMs: Math.max(last.endMs, current.endMs),
      };
    } else {
      merged.push({ startMs: current.startMs, endMs: current.endMs });
    }
  }
  return merged;
}

interface Ledger {
  readonly events: readonly FieldEvent[];
  covers(stream: Stream, window: GameWindow): boolean;
}

function readCoverage(candidate: unknown): Coverage {
  if (
    !isRecord(candidate) ||
    !hasExactKeys(candidate, ['stream', 'startMs', 'endMs']) ||
    !isMember(STREAMS, candidate['stream']) ||
    !isGameWindow(candidate)
  ) {
    throw new FieldMeasureError('invalid-snapshot');
  }
  return candidate as unknown as Coverage;
}

/**
 * Validates every snapshot and keeps each event identifier once.
 * Conflicts are rejected even when the event falls outside the queried window.
 */
function readLedger(snapshots: readonly unknown[]): Ledger {
  const coverage: Coverage[] = [];
  const events: FieldEvent[] = [];
  const fingerprints = new Map<string, string>();

  for (const snapshot of snapshots) {
    if (
      !isRecord(snapshot) ||
      !hasExactKeys(snapshot, ['kind', 'coverage', 'events']) ||
      snapshot['kind'] !== 'field.snapshot'
    ) {
      throw new FieldMeasureError('invalid-snapshot');
    }
    const rawCoverage = snapshot['coverage'];
    const rawEvents = snapshot['events'];
    if (!Array.isArray(rawCoverage) || !Array.isArray(rawEvents)) {
      throw new FieldMeasureError('invalid-snapshot');
    }

    for (const item of rawCoverage as readonly unknown[]) {
      coverage.push(readCoverage(item));
    }
    for (const item of rawEvents as readonly unknown[]) {
      const event = parseFieldEvent(item);
      const content = fingerprint(event);
      const known = fingerprints.get(event.eventId);
      if (known === undefined) {
        fingerprints.set(event.eventId, content);
        events.push(event);
      } else if (known !== content) {
        throw new FieldMeasureError('conflicting-event');
      }
    }
  }

  const mergedByStream = new Map<Stream, readonly GameWindow[]>(
    STREAMS.map(
      (stream) => [stream, mergeWindows(coverage.filter((item) => item.stream === stream))] as const,
    ),
  );

  return {
    events,
    covers: (stream, window) =>
      (mergedByStream.get(stream) ?? []).some(
        (span) => span.startMs <= window.startMs && span.endMs >= window.endMs,
      ),
  };
}

/** A safe rounded result proves that the exact result was representable. */
function requireSafe(value: number): number {
  if (!Number.isSafeInteger(value)) throw new FieldMeasureError('arithmetic-overflow');
  return value;
}

function addTo<K>(totals: Map<K, number>, key: K, quantity: number): void {
  totals.set(key, requireSafe((totals.get(key) ?? 0) + quantity));
}

function countOf(covered: boolean, value: number): Count {
  return covered ? { kind: 'count.known', value } : { kind: 'count.unknown', reason: 'coverage-gap' };
}

function unknownRatio(reason: UnknownReason): Ratio {
  return { kind: 'ratio.unknown', reason };
}

function ratioOf(numerator: number, denominator: number): Ratio {
  if (denominator === 0) return unknownRatio('zero-denominator');
  return {
    kind: 'ratio.known',
    numerator,
    denominator,
    value: numerator / denominator,
  };
}

/** Totals produced and destroyed quantities for every item class. */
export function foundryFlow(snapshots: readonly FieldSnapshot[], window: GameWindow): FoundryFlow {
  const range = readWindow(window);
  const ledger = readLedger(snapshots);
  const produced = new Map<ItemClass, number>();
  const destroyed = new Map<ItemClass, number>();

  for (const event of ledger.events) {
    if (!contains(range, event.atMs)) continue;
    if (event.kind === 'foundry.produced') {
      addTo(produced, event.itemClass, event.quantity);
    } else if (event.kind === 'foundry.destroyed') {
      addTo(destroyed, event.itemClass, event.quantity);
    }
  }

  const covered = ledger.covers('foundry', range);
  return {
    kind: 'measure.foundryFlow',
    window: range,
    rows: ITEM_CLASSES.map((itemClass) => ({
      itemClass,
      produced: countOf(covered, produced.get(itemClass) ?? 0),
      destroyed: countOf(covered, destroyed.get(itemClass) ?? 0),
    })),
  };
}

interface Valuation {
  readonly complete: boolean;
  /** Full value when complete, otherwise the subtotal of priced lines. */
  readonly cellsMinor: number;
}

function appraise(lines: readonly ValueLine[] | null): Valuation {
  if (lines === null) return { complete: false, cellsMinor: 0 };
  let complete = true;
  let cellsMinor = 0;
  for (const line of lines) {
    if (line.unitCellsMinor === null) {
      complete = false;
    } else {
      cellsMinor = requireSafe(cellsMinor + requireSafe(line.quantity * line.unitCellsMinor));
    }
  }
  return { complete, cellsMinor };
}

/**
 * Combines two views of the same value without adding them.
 * A complete view wins. A priced subtotal above a complete total is a conflict.
 */
function reconcile(a: Valuation, b: Valuation): Valuation {
  if (a.complete && b.complete) {
    if (a.cellsMinor !== b.cellsMinor) throw new FieldMeasureError('conflicting-engagement');
    return a;
  }
  if (!a.complete && !b.complete) {
    return { complete: false, cellsMinor: Math.max(a.cellsMinor, b.cellsMinor) };
  }
  const [full, partial] = a.complete ? [a, b] : [b, a];
  if (partial.cellsMinor > full.cellsMinor) {
    throw new FieldMeasureError('conflicting-engagement');
  }
  return full;
}

interface Engagement {
  readonly engagementId: string;
  readonly engagedAtMs: number;
  readonly attackers: Valuation;
  readonly defense: Valuation;
}

function reduceEngagements(events: readonly FieldEvent[]): readonly Engagement[] {
  const engagements = new Map<string, Engagement>();
  for (const event of events) {
    if (event.kind !== 'siege.reported') continue;
    const { engagementId, engagedAtMs } = event;
    const attackers = appraise(event.attackersCommitted);
    const defense = appraise(event.fortifiedDefense);
    const known = engagements.get(engagementId);
    if (known === undefined) {
      engagements.set(engagementId, { engagementId, engagedAtMs, attackers, defense });
      continue;
    }
    if (known.engagedAtMs !== engagedAtMs) {
      throw new FieldMeasureError('conflicting-engagement');
    }
    engagements.set(engagementId, {
      engagementId,
      engagedAtMs,
      attackers: reconcile(known.attackers, attackers),
      defense: reconcile(known.defense, defense),
    });
  }
  return [...engagements.values()];
}

function compareEngagements(a: Engagement, b: Engagement): number {
  if (a.engagedAtMs !== b.engagedAtMs) return a.engagedAtMs - b.engagedAtMs;
  if (a.engagementId === b.engagementId) return 0;
  return a.engagementId < b.engagementId ? -1 : 1;
}

function amountOf(valuation: Valuation): Amount {
  return valuation.complete
    ? { kind: 'amount.known', cellsMinor: valuation.cellsMinor }
    : { kind: 'amount.unknown', reason: 'incomplete-valuation' };
}

function engagementRatio(engagement: Engagement): Ratio {
  const { attackers, defense } = engagement;
  if (!attackers.complete || !defense.complete) return unknownRatio('incomplete-valuation');
  return ratioOf(attackers.cellsMinor, defense.cellsMinor);
}

function poolEngagements(engagements: readonly Engagement[], covered: boolean): Ratio {
  if (!covered) return unknownRatio('coverage-gap');
  if (engagements.length === 0) return unknownRatio('no-observation');
  if (engagements.some((item) => !item.attackers.complete || !item.defense.complete)) {
    return unknownRatio('incomplete-valuation');
  }
  let attackers = 0;
  let defense = 0;
  for (const engagement of engagements) {
    attackers = requireSafe(attackers + engagement.attackers.cellsMinor);
    defense = requireSafe(defense + engagement.defense.cellsMinor);
  }
  return ratioOf(attackers, defense);
}

/** Compares committed attacker value with fortified defense, once per engagement. */
export function siegeRatios(snapshots: readonly FieldSnapshot[], window: GameWindow): SiegeRatios {
  const range = readWindow(window);
  const ledger = readLedger(snapshots);
  const engagements = reduceEngagements(ledger.events)
    .filter((engagement) => contains(range, engagement.engagedAtMs))
    .sort(compareEngagements);
  const covered = ledger.covers('siege', range);

  return {
    kind: 'measure.siegeRatios',
    window: range,
    engagements: countOf(covered, engagements.length),
    rows: engagements.map((engagement, index) => ({
      ordinal: index + 1,
      engagedAtMs: engagement.engagedAtMs,
      attackersCommitted: amountOf(engagement.attackers),
      fortifiedDefense: amountOf(engagement.defense),
      ratio: engagementRatio(engagement),
    })),
    pooled: poolEngagements(engagements, covered),
  };
}

/** Integer quotient computed without rounding a fractional division. */
function wholeQuotient(value: number, divisor: number): number {
  return (value - (value % divisor)) / divisor;
}

function splitWindow(window: GameWindow, periodMs: number): readonly GameWindow[] {
  if (!isPositiveInteger(periodMs)) throw new FieldMeasureError('invalid-period');
  const spanMs = window.endMs - window.startMs;
  const total = wholeQuotient(spanMs, periodMs) + (spanMs % periodMs === 0 ? 0 : 1);
  if (total > MAX_PERIODS) throw new FieldMeasureError('invalid-period');
  return Array.from({ length: total }, (_, index) => {
    const startMs = window.startMs + index * periodMs;
    return { startMs, endMs: Math.min(startMs + periodMs, window.endMs) };
  });
}

/** Counts capsules, deaths and governor appointments in consecutive periods. */
export function personnelFlow(
  snapshots: readonly FieldSnapshot[],
  window: GameWindow,
  periodMs: number,
): PersonnelFlow {
  const range = readWindow(window);
  const periods = splitWindow(range, periodMs);
  const ledger = readLedger(snapshots);
  const capsules = new Map<number, number>();
  const deaths = new Map<number, number>();
  const appointments = new Map<number, number>();

  for (const event of ledger.events) {
    if (!contains(range, event.atMs)) continue;
    const index = wholeQuotient(event.atMs - range.startMs, periodMs);
    switch (event.kind) {
      case 'personnel.capsulesOpened':
        addTo(capsules, index, event.quantity);
        break;
      case 'personnel.died':
        addTo(deaths, index, event.quantity);
        break;
      case 'governance.appointed':
        addTo(appointments, index, 1);
        break;
      default:
        break;
    }
  }

  return {
    kind: 'measure.personnelFlow',
    window: range,
    periodMs,
    rows: periods.map((period, index) => {
      const personnelCovered = ledger.covers('personnel', period);
      const governanceCovered = ledger.covers('governance', period);
      return {
        startMs: period.startMs,
        endMs: period.endMs,
        capsulesOpened: countOf(personnelCovered, capsules.get(index) ?? 0),
        deaths: countOf(personnelCovered, deaths.get(index) ?? 0),
        governorAppointments: countOf(governanceCovered, appointments.get(index) ?? 0),
      };
    }),
  };
}

/** Computes each archetype's share of the appointments made in the window. */
export function governorShares(snapshots: readonly FieldSnapshot[], window: GameWindow): GovernorShares {
  const range = readWindow(window);
  const ledger = readLedger(snapshots);
  const covered = ledger.covers('governance', range);
  const tally = new Map<GovernorArchetype, number>();
  let total = 0;

  for (const event of ledger.events) {
    if (event.kind !== 'governance.appointed' || !contains(range, event.atMs)) continue;
    addTo(tally, event.archetype, 1);
    total += 1;
  }

  const unknownReason = !covered ? 'coverage-gap' : total === 0 ? 'no-observation' : null;
  const ranked = GOVERNOR_ARCHETYPES.map((archetype) => ({
    archetype,
    value: tally.get(archetype) ?? 0,
  }));
  // An incomplete ranking would leak partial counts as if they were final.
  if (covered) ranked.sort((a, b) => b.value - a.value);

  const majority = ranked.find((entry) => entry.value * 2 > total);
  let dominant: Dominance;
  if (unknownReason !== null) {
    dominant = { kind: 'dominance.unknown', reason: unknownReason };
  } else if (majority !== undefined) {
    dominant = { kind: 'dominance.archetype', archetype: majority.archetype };
  } else {
    dominant = { kind: 'dominance.none' };
  }

  return {
    kind: 'measure.governorShares',
    window: range,
    appointments: countOf(covered, total),
    rows: ranked.map(({ archetype, value }) => ({
      archetype,
      appointments: countOf(covered, value),
      share: unknownReason === null ? ratioOf(value, total) : unknownRatio(unknownReason),
    })),
    dominant,
  };
}
