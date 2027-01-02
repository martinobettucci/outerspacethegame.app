/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
/**
 * Pure reducers for space strategy trade research.
 *
 * Amounts and quantities are bigint values in the smallest indivisible unit.
 * Ticks are safe integers and every interval is half open.
 * A null quantity means unknown. An invalid record makes the whole result fail.
 * Outputs carry aggregate values and opaque identifiers only.
 */

export type EventId = string | number;

export interface GameWindow {
  readonly startTick: number;
  readonly endTick: number;
}

/** Reduced fraction with a strictly positive denominator. */
export interface Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

export type UnknownReason =
  | 'incomplete_exposure'
  | 'insufficient_exposure'
  | 'insufficient_subjects'
  | 'missing_cost'
  | 'missing_exposure'
  | 'missing_quantity'
  | 'no_classified_auctions'
  | 'no_events'
  | 'non_positive_denominator'
  | 'subject_without_events';

export interface KnownMeasure<T> {
  readonly status: 'known';
  readonly value: T;
}

export interface UnknownMeasure {
  readonly status: 'unknown';
  readonly reasons: readonly UnknownReason[];
}

export type Measure<T> = KnownMeasure<T> | UnknownMeasure;

export type StreamName =
  | 'auctions'
  | 'corridor_events'
  | 'corridor_exposures'
  | 'fortification_costs'
  | 'hub_exposures'
  | 'hub_income'
  | 'query'
  | 'trades';

export type IssueCode =
  | 'closing_below_reserve'
  | 'conflicting_duplicate'
  | 'event_outside_exposure'
  | 'identical_assets'
  | 'invalid_amount'
  | 'invalid_category'
  | 'invalid_event_id'
  | 'invalid_identifier'
  | 'invalid_interval'
  | 'invalid_list'
  | 'invalid_positive_integer'
  | 'invalid_tick'
  | 'missing_fuel_kind'
  | 'negative_amount'
  | 'settled_without_bidder';

/** Rejected values are never echoed because they may contain private text. */
export interface MeasureIssue {
  readonly stream: StreamName;
  readonly eventId: EventId | null;
  readonly field: string;
  readonly code: IssueCode;
}

export type MeasureResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly issues: readonly MeasureIssue[] };

export interface IngestAudit {
  readonly inputCount: number;
  readonly uniqueCount: number;
  readonly duplicateCount: number;
}

export interface WindowAudit extends IngestAudit {
  readonly inWindowCount: number;
  readonly outsideWindowCount: number;
}

export interface QuantitySummary {
  readonly sampleSize: number;
  readonly knownCount: number;
  readonly unknownCount: number;
  /** Known only when every sampled quantity is known. */
  readonly total: Measure<bigint>;
  /** Partial sum over known quantities. */
  readonly knownSubtotal: Measure<bigint>;
}

// ---------------------------------------------------------------------------
// Exact arithmetic
// ---------------------------------------------------------------------------

function absolute(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function greatestCommonDivisor(left: bigint, right: bigint): bigint {
  let a = absolute(left);
  let b = absolute(right);
  while (b !== 0n) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a;
}

export function rational(numerator: bigint, denominator: bigint): Rational {
  if (denominator === 0n) {
    throw new RangeError('A rational denominator must differ from zero');
  }
  const divisor = greatestCommonDivisor(numerator, denominator);
  const sign = denominator < 0n ? -1n : 1n;
  return Object.freeze({
    numerator: (sign * numerator) / divisor,
    denominator: (sign * denominator) / divisor,
  });
}

export function compareRationals(left: Rational, right: Rational): -1 | 0 | 1 {
  const a = left.numerator * right.denominator;
  const b = right.numerator * left.denominator;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Smallest integer greater than or equal to the fraction. */
export function ceilRational(value: Rational): bigint {
  const quotient = value.numerator / value.denominator;
  const hasRemainder = value.numerator % value.denominator !== 0n;
  return hasRemainder && value.numerator > 0n ? quotient + 1n : quotient;
}

/** Fixed point display text. Ties round away from zero. */
export function formatRational(value: Rational, fractionDigits: number): string {
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 30) {
    throw new RangeError('Fraction digits must be an integer from 0 to 30');
  }
  const scale = 10n ** BigInt(fractionDigits);
  const scaled = absolute(value.numerator) * scale;
  const rounded = (2n * scaled + value.denominator) / (2n * value.denominator);
  const sign = value.numerator < 0n && rounded !== 0n ? '-' : '';
  const digits = rounded.toString().padStart(fractionDigits + 1, '0');
  if (fractionDigits === 0) {
    return `${sign}${digits}`;
  }
  const split = digits.length - fractionDigits;
  return `${sign}${digits.slice(0, split)}.${digits.slice(split)}`;
}

// ---------------------------------------------------------------------------
// Shared internals
// ---------------------------------------------------------------------------

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;

/** Sorts before every character accepted in an identifier. */
const KEY_SEPARATOR = '\u0000';

type IssueLog = Map<string, MeasureIssue>;

interface Cursor {
  readonly log: IssueLog;
  readonly stream: StreamName;
  readonly eventId: EventId | null;
}

interface RecordCursor extends Cursor {
  readonly eventId: EventId;
}

interface Identified {
  readonly eventId: EventId;
}

interface Ingested<T> {
  readonly records: readonly T[];
  readonly audit: IngestAudit;
}

interface Span {
  readonly startTick: number;
  readonly endTick: number | null;
}

interface ExposureProfile {
  readonly spans: readonly GameWindow[];
  readonly isPresent: boolean;
  readonly observedTicks: Measure<bigint>;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Numeric identifiers come first in ascending order, then text by code unit. */
function compareEventIds(left: EventId, right: EventId): number {
  if (typeof left === 'number') {
    return typeof right === 'number' ? left - right : -1;
  }
  return typeof right === 'number' ? 1 : compareText(left, right);
}

function compareIssues(left: MeasureIssue, right: MeasureIssue): number {
  const byStream = compareText(left.stream, right.stream);
  if (byStream !== 0) return byStream;
  if (left.eventId === null || right.eventId === null) {
    if (left.eventId !== null) return 1;
    if (right.eventId !== null) return -1;
  } else {
    const byEvent = compareEventIds(left.eventId, right.eventId);
    if (byEvent !== 0) return byEvent;
  }
  return compareText(left.field, right.field) || compareText(left.code, right.code);
}

function eventKey(eventId: EventId): string {
  return typeof eventId === 'number' ? `n${eventId}` : `s${eventId}`;
}

function keyOf(...parts: readonly string[]): string {
  return parts.join(KEY_SEPARATOR);
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }
  }
  return value;
}

function success<T>(value: T): MeasureResult<T> {
  const result: MeasureResult<T> = { ok: true, value };
  return deepFreeze(result);
}

function failure(log: IssueLog): MeasureResult<never> {
  const result: MeasureResult<never> = {
    ok: false,
    issues: [...log.values()].sort(compareIssues),
  };
  return deepFreeze(result);
}

function known<T>(value: T): KnownMeasure<T> {
  return { status: 'known', value };
}

function unknown(reasons: Iterable<UnknownReason>): UnknownMeasure {
  return { status: 'unknown', reasons: [...new Set(reasons)].sort(compareText) };
}

function reasonsOf(...measures: readonly Measure<unknown>[]): UnknownReason[] {
  return measures.flatMap((measure) => (measure.status === 'unknown' ? [...measure.reasons] : []));
}

function report(at: Cursor, field: string, code: IssueCode): void {
  const id = at.eventId === null ? '' : eventKey(at.eventId);
  at.log.set(keyOf(at.stream, id, field, code), {
    stream: at.stream,
    eventId: at.eventId,
    field,
    code,
  });
}

function parseEventId(value: unknown): EventId | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value)) {
    return value === 0 ? 0 : value;
  }
  return typeof value === 'string' && IDENTIFIER.test(value) ? value : undefined;
}

function identifierOf(at: Cursor, field: string, value: unknown): string | undefined {
  if (typeof value === 'string' && IDENTIFIER.test(value)) return value;
  report(at, field, 'invalid_identifier');
  return undefined;
}

function tickOf(at: Cursor, field: string, value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value)) {
    return value === 0 ? 0 : value;
  }
  report(at, field, 'invalid_tick');
  return undefined;
}

function positiveIntegerOf(at: Cursor, field: string, value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  report(at, field, 'invalid_positive_integer');
  return undefined;
}

/** Returns null for an explicit unknown and undefined for a rejected value. */
function amountOf(
  at: Cursor,
  field: string,
  value: unknown,
  sign: 'signed' | 'non_negative',
): bigint | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'bigint') {
    report(at, field, 'invalid_amount');
    return undefined;
  }
  if (sign === 'non_negative' && value < 0n) {
    report(at, field, 'negative_amount');
    return undefined;
  }
  return value;
}

function memberOf<T extends string>(
  at: Cursor,
  field: string,
  value: unknown,
  allowed: readonly T[],
): T | undefined {
  const member = allowed.find((candidate) => candidate === value);
  if (member === undefined) report(at, field, 'invalid_category');
  return member;
}

function windowOf(at: Cursor, window: GameWindow): GameWindow | undefined {
  const startTick = tickOf(at, 'window.startTick', window.startTick);
  const endTick = tickOf(at, 'window.endTick', window.endTick);
  if (startTick === undefined || endTick === undefined) return undefined;
  if (startTick >= endTick) {
    report(at, 'window', 'invalid_interval');
    return undefined;
  }
  return { startTick, endTick };
}

function spanOf(at: Cursor, record: Span): Span | undefined {
  const startTick = tickOf(at, 'startTick', record.startTick);
  const endTick = record.endTick === null ? null : tickOf(at, 'endTick', record.endTick);
  if (startTick === undefined || endTick === undefined) return undefined;
  if (endTick !== null && startTick >= endTick) {
    report(at, 'endTick', 'invalid_interval');
    return undefined;
  }
  return { startTick, endTick };
}

/** Parsers build objects with a fixed key order, so this text is canonical. */
function fingerprint(record: Identified): string {
  return JSON.stringify(record, (_key, value: unknown) =>
    typeof value === 'bigint' ? `${value}n` : value,
  );
}

function ingest<T extends Identified>(
  log: IssueLog,
  stream: StreamName,
  records: readonly T[],
  parse: (record: T, at: RecordCursor) => T | undefined,
): Ingested<T> {
  const unique = new Map<string, { readonly record: T; readonly print: string }>();
  let duplicateCount = 0;
  for (const record of records) {
    const eventId = parseEventId(record.eventId);
    if (eventId === undefined) {
      report({ log, stream, eventId: null }, 'eventId', 'invalid_event_id');
      continue;
    }
    const at: RecordCursor = { log, stream, eventId };
    const parsed = parse(record, at);
    if (parsed === undefined) continue;
    const key = eventKey(eventId);
    const print = fingerprint(parsed);
    const existing = unique.get(key);
    if (existing === undefined) {
      unique.set(key, { record: parsed, print });
    } else if (existing.print === print) {
      duplicateCount += 1;
    } else {
      report(at, 'eventId', 'conflicting_duplicate');
    }
  }
  return {
    records: [...unique.values()]
      .map((entry) => entry.record)
      .sort((left, right) => compareEventIds(left.eventId, right.eventId)),
    audit: { inputCount: records.length, uniqueCount: unique.size, duplicateCount },
  };
}

function isInside(tick: number, window: GameWindow): boolean {
  return tick >= window.startTick && tick < window.endTick;
}

function windowAudit(audit: IngestAudit, inWindowCount: number): WindowAudit {
  return {
    ...audit,
    inWindowCount,
    outsideWindowCount: audit.uniqueCount - inWindowCount,
  };
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const id = key(item);
    const group = groups.get(id);
    if (group === undefined) groups.set(id, [item]);
    else group.push(item);
  }
  return groups;
}

function sortedEntries<T>(groups: ReadonlyMap<string, T>): (readonly [string, T])[] {
  return [...groups.entries()].sort(([left], [right]) => compareText(left, right));
}

function summarizeQuantities(values: readonly (bigint | null)[]): QuantitySummary {
  let subtotal = 0n;
  let knownCount = 0;
  for (const value of values) {
    if (value !== null) {
      subtotal += value;
      knownCount += 1;
    }
  }
  const unknownCount = values.length - knownCount;
  const emptyReason: UnknownReason = values.length === 0 ? 'no_events' : 'missing_quantity';
  const knownSubtotal = knownCount === 0 ? unknown([emptyReason]) : known(subtotal);
  return {
    sampleSize: values.length,
    knownCount,
    unknownCount,
    total: unknownCount > 0 ? unknown(['missing_quantity']) : knownSubtotal,
    knownSubtotal,
  };
}

/** Clips spans to the window and merges overlaps before measuring exposure. */
function profileExposure(spans: readonly Span[], window: GameWindow): ExposureProfile {
  const clipped: GameWindow[] = [];
  let isIncomplete = false;
  for (const span of spans) {
    if (span.startTick >= window.endTick) continue;
    if (span.endTick === null) {
      isIncomplete = true;
      continue;
    }
    const startTick = Math.max(span.startTick, window.startTick);
    const endTick = Math.min(span.endTick, window.endTick);
    if (startTick < endTick) clipped.push({ startTick, endTick });
  }
  clipped.sort((a, b) => a.startTick - b.startTick || a.endTick - b.endTick);

  const merged: GameWindow[] = [];
  for (const span of clipped) {
    const last = merged[merged.length - 1];
    if (last !== undefined && span.startTick <= last.endTick) {
      merged[merged.length - 1] = {
        startTick: last.startTick,
        endTick: Math.max(last.endTick, span.endTick),
      };
    } else {
      merged.push(span);
    }
  }

  let ticks = 0n;
  for (const span of merged) {
    ticks += BigInt(span.endTick) - BigInt(span.startTick);
  }
  let observedTicks: Measure<bigint> = known(ticks);
  if (isIncomplete) observedTicks = unknown(['incomplete_exposure']);
  else if (merged.length === 0) observedTicks = unknown(['missing_exposure']);
  return { spans: merged, isPresent: isIncomplete || merged.length > 0, observedTicks };
}

/** Coverage can be checked only when the full exposure is known. */
function contradictsExposure(tick: number, profile: ExposureProfile): boolean {
  return profile.observedTicks.status === 'known' && !profile.spans.some((span) => isInside(tick, span));
}

function ratePerDay(
  total: Measure<bigint>,
  observedTicks: Measure<bigint>,
  ticksPerDay: number,
): Measure<Rational> {
  if (total.status === 'known' && observedTicks.status === 'known') {
    return known(rational(total.value * BigInt(ticksPerDay), observedTicks.value));
  }
  return unknown(reasonsOf(total, observedTicks));
}

// ---------------------------------------------------------------------------
// Auctions with one distinct bidder closing at reserve
// ---------------------------------------------------------------------------

export const AUCTION_STATES = ['settled', 'unsold', 'cancelled'] as const;
export type AuctionState = (typeof AUCTION_STATES)[number];

export interface AuctionRecord {
  readonly eventId: EventId;
  readonly state: AuctionState;
  readonly closedAtTick: number;
  readonly currency: string;
  /** The value none states that no reserve existed. Null means unknown. */
  readonly reserveMinor: bigint | 'none' | null;
  readonly closingMinor: bigint | null;
  /** Opaque bidder references. Repeated bids by one bidder are allowed. */
  readonly bidderIds: readonly string[] | null;
}

export interface ReserveAuctionQuery {
  readonly window: GameWindow;
  readonly auctions: readonly AuctionRecord[];
}

export interface ReserveAuctionGroup {
  readonly currency: string;
  readonly settledCount: number;
  readonly classifiedCount: number;
  readonly unknownCount: number;
  readonly matchedCount: number;
  /** Sum over matched auctions within the classified sample. */
  readonly matchedClosingMinor: Measure<bigint>;
  /** Matched auctions divided by classified auctions. */
  readonly matchedShare: Measure<Rational>;
  readonly matchedEventIds: readonly EventId[];
}

export interface ReserveAuctionReport {
  readonly window: GameWindow;
  readonly audit: WindowAudit;
  readonly groups: readonly ReserveAuctionGroup[];
}

function biddersOf(at: Cursor, value: unknown): readonly string[] | null | undefined {
  if (value === null) return null;
  if (!Array.isArray(value)) {
    report(at, 'bidderIds', 'invalid_list');
    return undefined;
  }
  const distinct = new Set<string>();
  let isValid = true;
  for (const candidate of value as readonly unknown[]) {
    const bidder = identifierOf(at, 'bidderIds', candidate);
    if (bidder === undefined) isValid = false;
    else distinct.add(bidder);
  }
  return isValid ? [...distinct].sort(compareText) : undefined;
}

function parseAuction(record: AuctionRecord, at: RecordCursor): AuctionRecord | undefined {
  const state = memberOf(at, 'state', record.state, AUCTION_STATES);
  const closedAtTick = tickOf(at, 'closedAtTick', record.closedAtTick);
  const currency = identifierOf(at, 'currency', record.currency);
  const reserveMinor =
    record.reserveMinor === 'none'
      ? 'none'
      : amountOf(at, 'reserveMinor', record.reserveMinor, 'non_negative');
  const closingMinor = amountOf(at, 'closingMinor', record.closingMinor, 'non_negative');
  const bidderIds = biddersOf(at, record.bidderIds);
  if (
    state === undefined ||
    closedAtTick === undefined ||
    currency === undefined ||
    reserveMinor === undefined ||
    closingMinor === undefined ||
    bidderIds === undefined
  ) {
    return undefined;
  }
  if (state === 'settled') {
    if (bidderIds !== null && bidderIds.length === 0) {
      report(at, 'bidderIds', 'settled_without_bidder');
    }
    if (typeof reserveMinor === 'bigint' && closingMinor !== null && closingMinor < reserveMinor) {
      report(at, 'closingMinor', 'closing_below_reserve');
    }
  }
  return {
    eventId: at.eventId,
    state,
    closedAtTick,
    currency,
    reserveMinor,
    closingMinor,
    bidderIds,
  };
}

/** Three valued conjunction. One false condition settles the classification. */
function closesAtReserveWithOneBidder(auction: AuctionRecord): boolean | null {
  const hasOneBidder = auction.bidderIds === null ? null : auction.bidderIds.length === 1;
  let isAtReserve: boolean | null;
  if (auction.reserveMinor === 'none') isAtReserve = false;
  else if (auction.reserveMinor === null || auction.closingMinor === null) isAtReserve = null;
  else isAtReserve = auction.closingMinor === auction.reserveMinor;

  if (hasOneBidder === false || isAtReserve === false) return false;
  return hasOneBidder === null || isAtReserve === null ? null : true;
}

function measureAuctionGroup(currency: string, auctions: readonly AuctionRecord[]): ReserveAuctionGroup {
  const matchedEventIds: EventId[] = [];
  let closing = 0n;
  let unknownCount = 0;
  for (const auction of auctions) {
    const isMatch = closesAtReserveWithOneBidder(auction);
    if (isMatch === null) {
      unknownCount += 1;
    } else if (isMatch && auction.closingMinor !== null) {
      matchedEventIds.push(auction.eventId);
      closing += auction.closingMinor;
    }
  }
  const classifiedCount = auctions.length - unknownCount;
  const hasSample = classifiedCount > 0;
  return {
    currency,
    settledCount: auctions.length,
    classifiedCount,
    unknownCount,
    matchedCount: matchedEventIds.length,
    matchedClosingMinor: hasSample ? known(closing) : unknown(['no_classified_auctions']),
    matchedShare: hasSample
      ? known(rational(BigInt(matchedEventIds.length), BigInt(classifiedCount)))
      : unknown(['no_classified_auctions']),
    matchedEventIds,
  };
}

export function measureSingleBidderReserveAuctions(
  query: ReserveAuctionQuery,
): MeasureResult<ReserveAuctionReport> {
  const log: IssueLog = new Map();
  const window = windowOf({ log, stream: 'query', eventId: null }, query.window);
  const auctions = ingest(log, 'auctions', query.auctions, parseAuction);
  if (window === undefined || log.size > 0) return failure(log);

  const inWindow = auctions.records.filter((record) => isInside(record.closedAtTick, window));
  const settled = inWindow.filter((record) => record.state === 'settled');
  return success({
    window,
    audit: windowAudit(auctions.audit, inWindow.length),
    groups: sortedEntries(groupBy(settled, (record) => record.currency)).map(([currency, records]) =>
      measureAuctionGroup(currency, records),
    ),
  });
}

// ---------------------------------------------------------------------------
// Directed trade volumes
// ---------------------------------------------------------------------------

export const TRADE_CHANNELS = ['innate_hospitality', 'posted', 'manual', 'liquidity_pool'] as const;
export type TradeChannel = (typeof TRADE_CHANNELS)[number];

export interface FuelAsset {
  readonly kind: 'fuel';
  readonly fuelKind: string;
}

export interface CodedAsset {
  readonly kind: 'resource' | 'currency';
  readonly code: string;
}

export type TradeAsset = FuelAsset | CodedAsset;

export interface TradeLeg {
  readonly asset: TradeAsset;
  readonly quantity: bigint | null;
}

export interface TradeRecord {
  readonly eventId: EventId;
  readonly occurredAtTick: number;
  readonly channel: TradeChannel;
  /** Asset leaving the initiating party. */
  readonly given: TradeLeg;
  /** Asset entering the initiating party. */
  readonly received: TradeLeg;
}

export interface TradeVolumeQuery {
  readonly window: GameWindow;
  readonly trades: readonly TradeRecord[];
}

export interface TradeVolumeGroup {
  readonly givenAsset: TradeAsset;
  readonly receivedAsset: TradeAsset;
  readonly channel: TradeChannel;
  readonly tradeCount: number;
  readonly givenVolume: QuantitySummary;
  readonly receivedVolume: QuantitySummary;
}

export interface TradeVolumeReport {
  readonly window: GameWindow;
  readonly audit: WindowAudit;
  readonly groups: readonly TradeVolumeGroup[];
}

function assetOf(at: Cursor, field: string, asset: TradeAsset): TradeAsset | undefined {
  switch (asset.kind) {
    case 'fuel': {
      const fuelKind: unknown = asset.fuelKind;
      if (typeof fuelKind === 'string' && IDENTIFIER.test(fuelKind)) {
        return { kind: 'fuel', fuelKind };
      }
      report(at, `${field}.fuelKind`, 'missing_fuel_kind');
      return undefined;
    }
    case 'resource':
    case 'currency': {
      const code = identifierOf(at, `${field}.code`, asset.code);
      if (code === undefined) return undefined;
      if (code.toLowerCase() === 'fuel') {
        report(at, `${field}.code`, 'missing_fuel_kind');
        return undefined;
      }
      return { kind: asset.kind, code };
    }
    default:
      report(at, `${field}.kind`, 'invalid_category');
      return undefined;
  }
}

function assetKey(asset: TradeAsset): string {
  return asset.kind === 'fuel' ? `fuel:${asset.fuelKind}` : `${asset.kind}:${asset.code}`;
}

function legOf(at: Cursor, field: string, leg: TradeLeg): TradeLeg | undefined {
  const asset = assetOf(at, `${field}.asset`, leg.asset);
  const quantity = amountOf(at, `${field}.quantity`, leg.quantity, 'non_negative');
  return asset === undefined || quantity === undefined ? undefined : { asset, quantity };
}

function parseTrade(record: TradeRecord, at: RecordCursor): TradeRecord | undefined {
  const occurredAtTick = tickOf(at, 'occurredAtTick', record.occurredAtTick);
  const channel = memberOf(at, 'channel', record.channel, TRADE_CHANNELS);
  const given = legOf(at, 'given', record.given);
  const received = legOf(at, 'received', record.received);
  if (
    occurredAtTick === undefined ||
    channel === undefined ||
    given === undefined ||
    received === undefined
  ) {
    return undefined;
  }
  if (assetKey(given.asset) === assetKey(received.asset)) {
    report(at, 'received.asset', 'identical_assets');
  }
  return { eventId: at.eventId, occurredAtTick, channel, given, received };
}

function tradeGroupKey(trade: TradeRecord): string {
  return keyOf(
    assetKey(trade.given.asset),
    assetKey(trade.received.asset),
    String(TRADE_CHANNELS.indexOf(trade.channel)),
  );
}

export function measureTradeVolumes(query: TradeVolumeQuery): MeasureResult<TradeVolumeReport> {
  const log: IssueLog = new Map();
  const window = windowOf({ log, stream: 'query', eventId: null }, query.window);
  const trades = ingest(log, 'trades', query.trades, parseTrade);
  if (window === undefined || log.size > 0) return failure(log);

  const inWindow = trades.records.filter((record) => isInside(record.occurredAtTick, window));
  const groups: TradeVolumeGroup[] = [];
  for (const [, records] of sortedEntries(groupBy(inWindow, tradeGroupKey))) {
    const first = records[0];
    if (first === undefined) continue;
    groups.push({
      givenAsset: first.given.asset,
      receivedAsset: first.received.asset,
      channel: first.channel,
      tradeCount: records.length,
      givenVolume: summarizeQuantities(records.map((record) => record.given.quantity)),
      receivedVolume: summarizeQuantities(records.map((record) => record.received.quantity)),
    });
  }
  return success({ window, audit: windowAudit(trades.audit, inWindow.length), groups });
}

// ---------------------------------------------------------------------------
// Hub income and fortification cover time
// ---------------------------------------------------------------------------

export const INCOME_BASES = ['commission', 'net_margin'] as const;
export type IncomeBasis = (typeof INCOME_BASES)[number];

export interface HubIncomeRecord {
  readonly eventId: EventId;
  readonly hubId: string;
  readonly occurredAtTick: number;
  readonly currency: string;
  readonly basis: IncomeBasis;
  /** Commission is non negative. Net margin is signed. */
  readonly amountMinor: bigint | null;
}

export interface HubExposureRecord {
  readonly eventId: EventId;
  readonly hubId: string;
  readonly startTick: number;
  /** Null means that the end of observation is unknown. */
  readonly endTick: number | null;
}

export interface FortificationCostRecord {
  readonly eventId: EventId;
  readonly hubId: string;
  readonly currency: string;
  readonly costMinor: bigint | null;
}

export interface HubIncomeQuery {
  readonly window: GameWindow;
  readonly ticksPerDay: number;
  readonly income: readonly HubIncomeRecord[];
  readonly exposures: readonly HubExposureRecord[];
  readonly fortificationCosts: readonly FortificationCostRecord[];
}

export type CoverTime =
  | { readonly kind: 'finite'; readonly days: Rational; readonly completeDays: bigint }
  | { readonly kind: 'unreachable' };

export interface IncomeBasisMeasure {
  readonly amounts: QuantitySummary;
  readonly perDayMinor: Measure<Rational>;
}

export interface FortificationCoverage {
  readonly costEventId: EventId;
  readonly costMinor: Measure<bigint>;
  readonly byCommission: Measure<CoverTime>;
  readonly byNetMargin: Measure<CoverTime>;
}

export interface HubIncomeGroup {
  readonly hubId: string;
  readonly currency: string;
  readonly observedTicks: Measure<bigint>;
  readonly commission: IncomeBasisMeasure;
  readonly netMargin: IncomeBasisMeasure;
  readonly coverage: readonly FortificationCoverage[];
}

export interface HubIncomeReport {
  readonly window: GameWindow;
  readonly ticksPerDay: number;
  readonly incomeAudit: WindowAudit;
  readonly exposureAudit: IngestAudit;
  readonly costAudit: IngestAudit;
  readonly groups: readonly HubIncomeGroup[];
  /** Hubs observed in the window without any income event. */
  readonly hubIdsWithoutEvents: readonly string[];
}

function parseHubIncome(record: HubIncomeRecord, at: RecordCursor): HubIncomeRecord | undefined {
  const hubId = identifierOf(at, 'hubId', record.hubId);
  const occurredAtTick = tickOf(at, 'occurredAtTick', record.occurredAtTick);
  const currency = identifierOf(at, 'currency', record.currency);
  const basis = memberOf(at, 'basis', record.basis, INCOME_BASES);
  const amountMinor = amountOf(
    at,
    'amountMinor',
    record.amountMinor,
    basis === 'commission' ? 'non_negative' : 'signed',
  );
  if (
    hubId === undefined ||
    occurredAtTick === undefined ||
    currency === undefined ||
    basis === undefined ||
    amountMinor === undefined
  ) {
    return undefined;
  }
  return { eventId: at.eventId, hubId, occurredAtTick, currency, basis, amountMinor };
}

function parseHubExposure(record: HubExposureRecord, at: RecordCursor): HubExposureRecord | undefined {
  const hubId = identifierOf(at, 'hubId', record.hubId);
  const span = spanOf(at, record);
  return hubId === undefined || span === undefined
    ? undefined
    : { eventId: at.eventId, hubId, startTick: span.startTick, endTick: span.endTick };
}

function parseFortificationCost(
  record: FortificationCostRecord,
  at: RecordCursor,
): FortificationCostRecord | undefined {
  const hubId = identifierOf(at, 'hubId', record.hubId);
  const currency = identifierOf(at, 'currency', record.currency);
  const costMinor = amountOf(at, 'costMinor', record.costMinor, 'non_negative');
  return hubId === undefined || currency === undefined || costMinor === undefined
    ? undefined
    : { eventId: at.eventId, hubId, currency, costMinor };
}

function coverTime(cost: Measure<bigint>, rate: Measure<Rational>): Measure<CoverTime> {
  if (cost.status === 'known' && cost.value === 0n) {
    return known({ kind: 'finite', days: rational(0n, 1n), completeDays: 0n });
  }
  if (cost.status === 'unknown' || rate.status === 'unknown') {
    return unknown(reasonsOf(cost, rate));
  }
  if (rate.value.numerator <= 0n) return known({ kind: 'unreachable' });
  const days = rational(cost.value * rate.value.denominator, rate.value.numerator);
  return known({ kind: 'finite', days, completeDays: ceilRational(days) });
}

export function measureHubIncome(query: HubIncomeQuery): MeasureResult<HubIncomeReport> {
  const log: IssueLog = new Map();
  const at: Cursor = { log, stream: 'query', eventId: null };
  const window = windowOf(at, query.window);
  const ticksPerDay = positiveIntegerOf(at, 'ticksPerDay', query.ticksPerDay);
  const income = ingest(log, 'hub_income', query.income, parseHubIncome);
  const exposures = ingest(log, 'hub_exposures', query.exposures, parseHubExposure);
  const costs = ingest(log, 'fortification_costs', query.fortificationCosts, parseFortificationCost);
  if (window === undefined || ticksPerDay === undefined || log.size > 0) return failure(log);

  const absent = profileExposure([], window);
  const profiles = new Map<string, ExposureProfile>();
  for (const [hubId, spans] of groupBy(exposures.records, (record) => record.hubId)) {
    profiles.set(hubId, profileExposure(spans, window));
  }

  const inWindow = income.records.filter((record) => isInside(record.occurredAtTick, window));
  for (const record of inWindow) {
    if (contradictsExposure(record.occurredAtTick, profiles.get(record.hubId) ?? absent)) {
      report(
        { log, stream: 'hub_income', eventId: record.eventId },
        'occurredAtTick',
        'event_outside_exposure',
      );
    }
  }
  if (log.size > 0) return failure(log);

  const hubKey = (record: { readonly hubId: string; readonly currency: string }): string =>
    keyOf(record.hubId, record.currency);
  const incomeByHub = groupBy(inWindow, hubKey);
  const costsByHub = groupBy(costs.records, hubKey);
  const identities = new Map<string, { readonly hubId: string; readonly currency: string }>();
  for (const record of [...inWindow, ...costs.records]) {
    identities.set(hubKey(record), { hubId: record.hubId, currency: record.currency });
  }

  const groups = sortedEntries(identities).map(([key, identity]): HubIncomeGroup => {
    const records = incomeByHub.get(key) ?? [];
    const observedTicks = (profiles.get(identity.hubId) ?? absent).observedTicks;
    const measureBasis = (basis: IncomeBasis): IncomeBasisMeasure => {
      const amounts = summarizeQuantities(
        records.filter((record) => record.basis === basis).map((record) => record.amountMinor),
      );
      return { amounts, perDayMinor: ratePerDay(amounts.total, observedTicks, ticksPerDay) };
    };
    const commission = measureBasis('commission');
    const netMargin = measureBasis('net_margin');
    return {
      hubId: identity.hubId,
      currency: identity.currency,
      observedTicks,
      commission,
      netMargin,
      coverage: (costsByHub.get(key) ?? []).map((record): FortificationCoverage => {
        const costMinor: Measure<bigint> =
          record.costMinor === null ? unknown(['missing_cost']) : known(record.costMinor);
        return {
          costEventId: record.eventId,
          costMinor,
          byCommission: coverTime(costMinor, commission.perDayMinor),
          byNetMargin: coverTime(costMinor, netMargin.perDayMinor),
        };
      }),
    };
  });

  const activeHubs = new Set(inWindow.map((record) => record.hubId));
  return success({
    window,
    ticksPerDay,
    incomeAudit: windowAudit(income.audit, inWindow.length),
    exposureAudit: exposures.audit,
    costAudit: costs.audit,
    groups,
    hubIdsWithoutEvents: sortedEntries(profiles)
      .filter(([hubId, profile]) => profile.isPresent && !activeHubs.has(hubId))
      .map(([hubId]) => hubId),
  });
}

// ---------------------------------------------------------------------------
// Claimant and transport rates in matched corridors
// ---------------------------------------------------------------------------

export const CORRIDOR_ROLES = ['claimant', 'transport'] as const;
export type CorridorRole = (typeof CORRIDOR_ROLES)[number];

/** Two cohorts are comparable only when all three attributes are equal. */
export interface CohortDescriptor {
  readonly rulesetId: string;
  readonly progressTier: string;
  readonly capitalBand: string;
}

export interface CorridorEventRecord {
  readonly eventId: EventId;
  readonly corridorId: string;
  readonly cohort: CohortDescriptor;
  readonly role: CorridorRole;
  /** Opaque participant reference. Reports expose counts only. */
  readonly subjectId: string;
  readonly occurredAtTick: number;
  readonly currency: string;
  readonly netMinor: bigint | null;
}

export interface CorridorExposureRecord {
  readonly eventId: EventId;
  readonly corridorId: string;
  readonly cohort: CohortDescriptor;
  readonly role: CorridorRole;
  readonly subjectId: string;
  readonly startTick: number;
  readonly endTick: number | null;
}

export interface ComparabilityPolicy {
  readonly minimumSubjectsPerRole: number;
  readonly minimumObservedTicksPerRole: number;
}

export interface CorridorRateQuery {
  readonly window: GameWindow;
  readonly ticksPerDay: number;
  readonly policy: ComparabilityPolicy;
  readonly events: readonly CorridorEventRecord[];
  readonly exposures: readonly CorridorExposureRecord[];
}

export interface CorridorRoleMeasure {
  readonly subjectCount: number;
  readonly subjectsWithoutEventsCount: number;
  readonly net: QuantitySummary;
  /** Sum of merged observation ticks across subjects. */
  readonly observedSubjectTicks: Measure<bigint>;
  readonly netPerObservedDayMinor: Measure<Rational>;
}

export interface CorridorRateGroup {
  readonly corridorId: string;
  readonly cohort: CohortDescriptor;
  readonly currency: string;
  readonly claimant: CorridorRoleMeasure;
  readonly transport: CorridorRoleMeasure;
  /** Claimant rate divided by transport rate. */
  readonly claimantToTransportRatio: Measure<Rational>;
}

export interface CorridorCohort {
  readonly corridorId: string;
  readonly cohort: CohortDescriptor;
}

export interface CorridorRateReport {
  readonly window: GameWindow;
  readonly ticksPerDay: number;
  readonly policy: ComparabilityPolicy;
  readonly eventAudit: WindowAudit;
  readonly exposureAudit: IngestAudit;
  readonly groups: readonly CorridorRateGroup[];
  /** Corridor cohorts observed in the window without any event. */
  readonly cohortsWithoutEvents: readonly CorridorCohort[];
}

type CorridorSubject = Pick<CorridorEventRecord, 'corridorId' | 'cohort' | 'role' | 'subjectId'>;

function subjectOf(at: Cursor, record: CorridorSubject): CorridorSubject | undefined {
  const corridorId = identifierOf(at, 'corridorId', record.corridorId);
  const rulesetId = identifierOf(at, 'cohort.rulesetId', record.cohort.rulesetId);
  const progressTier = identifierOf(at, 'cohort.progressTier', record.cohort.progressTier);
  const capitalBand = identifierOf(at, 'cohort.capitalBand', record.cohort.capitalBand);
  const role = memberOf(at, 'role', record.role, CORRIDOR_ROLES);
  const subjectId = identifierOf(at, 'subjectId', record.subjectId);
  if (
    corridorId === undefined ||
    rulesetId === undefined ||
    progressTier === undefined ||
    capitalBand === undefined ||
    role === undefined ||
    subjectId === undefined
  ) {
    return undefined;
  }
  return { corridorId, cohort: { rulesetId, progressTier, capitalBand }, role, subjectId };
}

function parseCorridorEvent(
  record: CorridorEventRecord,
  at: RecordCursor,
): CorridorEventRecord | undefined {
  const subject = subjectOf(at, record);
  const occurredAtTick = tickOf(at, 'occurredAtTick', record.occurredAtTick);
  const currency = identifierOf(at, 'currency', record.currency);
  const netMinor = amountOf(at, 'netMinor', record.netMinor, 'signed');
  return subject === undefined ||
    occurredAtTick === undefined ||
    currency === undefined ||
    netMinor === undefined
    ? undefined
    : { eventId: at.eventId, ...subject, occurredAtTick, currency, netMinor };
}

function parseCorridorExposure(
  record: CorridorExposureRecord,
  at: RecordCursor,
): CorridorExposureRecord | undefined {
  const subject = subjectOf(at, record);
  const span = spanOf(at, record);
  return subject === undefined || span === undefined
    ? undefined
    : { eventId: at.eventId, ...subject, ...span };
}

function corridorCohortKey(record: CorridorCohort): string {
  const { rulesetId, progressTier, capitalBand } = record.cohort;
  return keyOf(record.corridorId, rulesetId, progressTier, capitalBand);
}

function roleKey(cohortKey: string, role: CorridorRole): string {
  return keyOf(cohortKey, role);
}

function measureCorridorRole(
  events: readonly CorridorEventRecord[],
  profiles: ReadonlyMap<string, ExposureProfile>,
  ticksPerDay: number,
): CorridorRoleMeasure {
  const activeSubjects = new Set(events.map((event) => event.subjectId));
  const subjects = new Set(activeSubjects);
  for (const [subjectId, profile] of profiles) {
    if (profile.isPresent) subjects.add(subjectId);
  }

  const missing = unknown(['missing_exposure']);
  const reasons: UnknownReason[] = subjects.size === 0 ? ['missing_exposure'] : [];
  let ticks = 0n;
  for (const subjectId of subjects) {
    const observed = profiles.get(subjectId)?.observedTicks ?? missing;
    if (observed.status === 'known') ticks += observed.value;
    else reasons.push(...observed.reasons);
  }

  const net = summarizeQuantities(events.map((event) => event.netMinor));
  const observedSubjectTicks: Measure<bigint> = reasons.length > 0 ? unknown(reasons) : known(ticks);
  const subjectsWithoutEventsCount = subjects.size - activeSubjects.size;
  const rate = ratePerDay(net.total, observedSubjectTicks, ticksPerDay);
  return {
    subjectCount: subjects.size,
    subjectsWithoutEventsCount,
    net,
    observedSubjectTicks,
    netPerObservedDayMinor:
      subjectsWithoutEventsCount > 0 ? unknown([...reasonsOf(rate), 'subject_without_events']) : rate,
  };
}

function compareRoles(
  claimant: CorridorRoleMeasure,
  transport: CorridorRoleMeasure,
  policy: ComparabilityPolicy,
): Measure<Rational> {
  const claimantRate = claimant.netPerObservedDayMinor;
  const transportRate = transport.netPerObservedDayMinor;
  const reasons = reasonsOf(claimantRate, transportRate);
  for (const role of [claimant, transport]) {
    if (role.subjectCount < policy.minimumSubjectsPerRole) {
      reasons.push('insufficient_subjects');
    }
    if (
      role.observedSubjectTicks.status === 'known' &&
      role.observedSubjectTicks.value < BigInt(policy.minimumObservedTicksPerRole)
    ) {
      reasons.push('insufficient_exposure');
    }
  }
  if (transportRate.status === 'known' && transportRate.value.numerator <= 0n) {
    reasons.push('non_positive_denominator');
  }
  if (reasons.length > 0 || claimantRate.status === 'unknown' || transportRate.status === 'unknown') {
    return unknown(reasons);
  }
  return known(
    rational(
      claimantRate.value.numerator * transportRate.value.denominator,
      claimantRate.value.denominator * transportRate.value.numerator,
    ),
  );
}

export function measureCorridorRates(query: CorridorRateQuery): MeasureResult<CorridorRateReport> {
  const log: IssueLog = new Map();
  const at: Cursor = { log, stream: 'query', eventId: null };
  const window = windowOf(at, query.window);
  const ticksPerDay = positiveIntegerOf(at, 'ticksPerDay', query.ticksPerDay);
  const minimumSubjectsPerRole = positiveIntegerOf(
    at,
    'policy.minimumSubjectsPerRole',
    query.policy.minimumSubjectsPerRole,
  );
  const minimumObservedTicksPerRole = positiveIntegerOf(
    at,
    'policy.minimumObservedTicksPerRole',
    query.policy.minimumObservedTicksPerRole,
  );
  const events = ingest(log, 'corridor_events', query.events, parseCorridorEvent);
  const exposures = ingest(log, 'corridor_exposures', query.exposures, parseCorridorExposure);
  if (
    window === undefined ||
    ticksPerDay === undefined ||
    minimumSubjectsPerRole === undefined ||
    minimumObservedTicksPerRole === undefined ||
    log.size > 0
  ) {
    return failure(log);
  }
  const policy: ComparabilityPolicy = { minimumSubjectsPerRole, minimumObservedTicksPerRole };

  const absent = profileExposure([], window);
  const noProfiles: ReadonlyMap<string, ExposureProfile> = new Map();
  const profilesByRole = new Map<string, ReadonlyMap<string, ExposureProfile>>();
  const observedCohorts = new Map<string, CorridorCohort>();
  const exposuresByRole = groupBy(exposures.records, (record) =>
    roleKey(corridorCohortKey(record), record.role),
  );
  for (const [key, records] of exposuresByRole) {
    const profiles = new Map<string, ExposureProfile>();
    for (const [subjectId, spans] of groupBy(records, (record) => record.subjectId)) {
      profiles.set(subjectId, profileExposure(spans, window));
    }
    profilesByRole.set(key, profiles);
    const first = records[0];
    if (first !== undefined && [...profiles.values()].some((profile) => profile.isPresent)) {
      observedCohorts.set(corridorCohortKey(first), {
        corridorId: first.corridorId,
        cohort: first.cohort,
      });
    }
  }

  const inWindow = events.records.filter((record) => isInside(record.occurredAtTick, window));
  for (const record of inWindow) {
    const profiles = profilesByRole.get(roleKey(corridorCohortKey(record), record.role));
    if (contradictsExposure(record.occurredAtTick, profiles?.get(record.subjectId) ?? absent)) {
      report(
        { log, stream: 'corridor_events', eventId: record.eventId },
        'occurredAtTick',
        'event_outside_exposure',
      );
    }
  }
  if (log.size > 0) return failure(log);

  const groups: CorridorRateGroup[] = [];
  const cells = groupBy(inWindow, (record) => keyOf(corridorCohortKey(record), record.currency));
  for (const [, records] of sortedEntries(cells)) {
    const first = records[0];
    if (first === undefined) continue;
    const cohortKey = corridorCohortKey(first);
    const measureRole = (role: CorridorRole): CorridorRoleMeasure =>
      measureCorridorRole(
        records.filter((record) => record.role === role),
        profilesByRole.get(roleKey(cohortKey, role)) ?? noProfiles,
        ticksPerDay,
      );
    const claimant = measureRole('claimant');
    const transport = measureRole('transport');
    groups.push({
      corridorId: first.corridorId,
      cohort: first.cohort,
      currency: first.currency,
      claimant,
      transport,
      claimantToTransportRatio: compareRoles(claimant, transport, policy),
    });
  }

  const activeCohorts = new Set(inWindow.map(corridorCohortKey));
  return success({
    window,
    ticksPerDay,
    policy,
    eventAudit: windowAudit(events.audit, inWindow.length),
    exposureAudit: exposures.audit,
    groups,
    cohortsWithoutEvents: sortedEntries(observedCohorts)
      .filter(([key]) => !activeCohorts.has(key))
      .map(([, cohort]) => cohort),
  });
}
