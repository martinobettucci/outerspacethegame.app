/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Charter receipt reconciliation for the local development simulator.
 *
 * Pure functions only: no I/O, no ambient clock, no randomness. A quote never
 * creates worlds; the caller reserves candidates and `commit` accepts all of
 * them or none. See receiptGuide.md for the transaction boundaries.
 */

// ---------------------------------------------------------------------------
// Domain types
// ---------------------------------------------------------------------------

export type WorldCount = 1 | 5;
export type MinimumGrade = null | 'C' | 'D' | 'E';
export type CharterCurrency = 'EUR';
export type ReceiptStatus = 'paid' | 'cancelled' | 'declined';

/** Fixed terms issued by the server. Both instants use the server clock. */
export interface CharterQuote {
  readonly id: string;
  readonly owner: string;
  readonly realm: string;
  readonly worlds: WorldCount;
  readonly minimumGrade: MinimumGrade;
  readonly totalCents: number;
  readonly currency: CharterCurrency;
  readonly createdAt: number;
  readonly expiresAt: number;
}

/** `at` uses the sender's clock: it is kept as evidence and decides nothing. */
export interface ReceiptEvent {
  readonly id: string;
  readonly quoteId: string;
  readonly owner: string;
  readonly realm: string;
  readonly totalCents: number;
  readonly currency: CharterCurrency;
  readonly status: ReceiptStatus;
  readonly at: number;
}

/** Fields a client may send to look up the charter behind a quote. */
export interface ReceiptQuery {
  readonly quoteId: string;
  readonly owner: string;
  readonly realm: string;
}

export interface PendingState {
  readonly phase: 'pending';
  readonly quote: CharterQuote;
}

export interface AwardedState {
  readonly phase: 'awarded';
  readonly quote: CharterQuote;
  readonly receipt: ReceiptEvent;
  readonly worldIds: readonly string[];
  readonly settledAt: number;
}

export interface ExpiredState {
  readonly phase: 'expired';
  readonly quote: CharterQuote;
  /** Null when the quote lapsed without any receipt. */
  readonly receipt: ReceiptEvent | null;
  readonly settledAt: number;
}

export interface CancelledState {
  readonly phase: 'cancelled';
  readonly quote: CharterQuote;
  readonly receipt: ReceiptEvent;
  readonly settledAt: number;
}

export interface DeclinedState {
  readonly phase: 'declined';
  readonly quote: CharterQuote;
  readonly receipt: ReceiptEvent;
  readonly settledAt: number;
}

export type TerminalState = AwardedState | ExpiredState | CancelledState | DeclinedState;
export type CharterState = PendingState | TerminalState;

// ---------------------------------------------------------------------------
// Decisions and results
// ---------------------------------------------------------------------------

export type IssueCode =
  | 'not-an-object'
  | 'missing'
  | 'unexpected-field'
  | 'wrong-type'
  | 'not-allowed'
  | 'out-of-range'
  | 'invalid-identifier';

export interface DecodeIssue {
  /** Field name, or `$` when the value as a whole is unusable. */
  readonly field: string;
  readonly code: IssueCode;
}

export type DecodeResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly issues: readonly DecodeIssue[] };

export type RejectReason =
  | 'invalid-clock'
  | 'clock-before-quote'
  | 'malformed-quote'
  | 'malformed-receipt'
  | 'receipt-id-reused'
  | 'wrong-quote'
  | 'wrong-owner'
  | 'wrong-realm'
  | 'wrong-currency'
  | 'wrong-amount';

export type SettleReason =
  | 'paid-in-time'
  | 'cancelled-by-sender'
  | 'declined-by-sender'
  | 'paid-after-expiry'
  | 'notice-after-expiry';

export type ClosedReason = `already-${TerminalState['phase']}`;

/** The receipt cannot be applied to this charter; nothing may change. */
export interface RejectDecision {
  readonly kind: 'reject';
  readonly reason: RejectReason;
  /** Decoder findings; empty unless a value was malformed. */
  readonly issues: readonly DecodeIssue[];
}

/** This exact receipt already produced the recorded terminal state. */
export interface ReplayDecision {
  readonly kind: 'replay';
  readonly reason: 'receipt-already-applied';
  readonly phase: TerminalState['phase'];
  readonly receipt: ReceiptEvent;
  readonly decidedAt: number;
}

/** The receipt may move the pending charter to `outcome`. */
export interface SettleDecision {
  readonly kind: 'settle';
  readonly reason: SettleReason;
  readonly outcome: TerminalState['phase'];
  readonly quote: CharterQuote;
  readonly receipt: ReceiptEvent;
  /** Exact number of world IDs `commit` will demand; 0 unless awarding. */
  readonly worldsRequired: 0 | WorldCount;
  readonly decidedAt: number;
}

/** A valid but different receipt reached a charter that is already terminal. */
export interface ClosedDecision {
  readonly kind: 'closed';
  readonly reason: ClosedReason;
  readonly receipt: ReceiptEvent;
  /** True when this receipt reports a payment that no award accounts for. */
  readonly unmatchedPayment: boolean;
  readonly decidedAt: number;
}

export type Decision = RejectDecision | ReplayDecision | SettleDecision | ClosedDecision;

export type CommitRefusal =
  | 'decision-not-committable'
  | 'stale-decision'
  | 'already-closed'
  | 'receipt-conflict'
  | 'invalid-world-list'
  | 'wrong-world-count'
  | 'invalid-world-id'
  | 'duplicate-world-id'
  | 'unexpected-worlds';

/**
 * `changed: false` means the terminal state was already recorded, so any
 * worlds offered with this call were ignored. On refusal, `state` is the input.
 */
export type CommitResult =
  | { readonly ok: true; readonly changed: boolean; readonly state: TerminalState }
  | { readonly ok: false; readonly reason: CommitRefusal; readonly state: CharterState };

// ---------------------------------------------------------------------------
// Field checks
// ---------------------------------------------------------------------------

type Checked<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: IssueCode };

type Check<T> = (value: unknown) => Checked<T>;

export const MAX_IDENTIFIER_LENGTH = 128;

const ROOT_FIELD = '$';

/** Control, invisible formatting, lone surrogate and line separator characters. */
const FORBIDDEN_IN_IDENTIFIER = /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u;

const checkIdentifier: Check<string> = (value) => {
  if (typeof value !== 'string') return { ok: false, code: 'wrong-type' };
  const usable =
    value.length > 0 &&
    value.length <= MAX_IDENTIFIER_LENGTH &&
    value === value.trim() &&
    !FORBIDDEN_IN_IDENTIFIER.test(value);
  return usable ? { ok: true, value } : { ok: false, code: 'invalid-identifier' };
};

function integerFrom(minimum: number): Check<number> {
  return (value) => {
    if (typeof value !== 'number') return { ok: false, code: 'wrong-type' };
    return Number.isSafeInteger(value) && value >= minimum
      ? { ok: true, value }
      : { ok: false, code: 'out-of-range' };
  };
}

function oneOf<T extends string | number | null>(allowed: readonly T[]): Check<T> {
  return (value) => {
    const match = allowed.find((candidate) => candidate === value);
    if (match !== undefined) return { ok: true, value: match };
    const familiarType = allowed.some((candidate) => typeof candidate === typeof value);
    return { ok: false, code: familiarType ? 'not-allowed' : 'wrong-type' };
  };
}

const checkCents = integerFrom(1);
const checkInstant = integerFrom(0);
const checkWorlds = oneOf<WorldCount>([1, 5]);
const checkGrade = oneOf<MinimumGrade>([null, 'C', 'D', 'E']);
const checkCurrency = oneOf<CharterCurrency>(['EUR']);
const checkStatus = oneOf<ReceiptStatus>(['paid', 'cancelled', 'declined']);

// ---------------------------------------------------------------------------
// Decoders
// ---------------------------------------------------------------------------

interface FieldReader {
  readonly issues: DecodeIssue[];
  read<T>(field: string, check: Check<T>): T | undefined;
}

function frozen<T extends object>(value: T): Readonly<T> {
  return Object.freeze(value);
}

/** Accepts plain records, including those created in another JS context. */
function isPlainRecord(raw: unknown): raw is object {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const prototype: unknown = Object.getPrototypeOf(raw);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}

/**
 * Reads own data properties only, each once and without invoking accessors.
 * Every issue is collected, unknown fields first and in alphabetical order.
 */
function readFields(raw: unknown, known: readonly string[]): FieldReader {
  const issues: DecodeIssue[] = [];
  if (!isPlainRecord(raw)) {
    issues.push({ field: ROOT_FIELD, code: 'not-an-object' });
    return { issues, read: () => undefined };
  }

  const unknownFields = Reflect.ownKeys(raw)
    .filter((key) => typeof key !== 'string' || !known.includes(key))
    .map((key) => String(key))
    .sort();
  for (const field of unknownFields) issues.push({ field, code: 'unexpected-field' });

  return {
    issues,
    read<T>(field: string, check: Check<T>): T | undefined {
      const descriptor = Object.getOwnPropertyDescriptor(raw, field);
      if (descriptor === undefined) {
        issues.push({ field, code: 'missing' });
        return undefined;
      }
      if (descriptor.get !== undefined || descriptor.set !== undefined) {
        issues.push({ field, code: 'wrong-type' });
        return undefined;
      }
      const checked = check(descriptor.value);
      if (checked.ok) return checked.value;
      issues.push({ field, code: checked.code });
      return undefined;
    },
  };
}

function decodeFailure(issues: readonly DecodeIssue[]): {
  readonly ok: false;
  readonly issues: readonly DecodeIssue[];
} {
  return { ok: false, issues: frozen([...issues]) };
}

const QUOTE_FIELDS: readonly string[] = [
  'id',
  'owner',
  'realm',
  'worlds',
  'minimumGrade',
  'totalCents',
  'currency',
  'createdAt',
  'expiresAt',
];

export function decodeQuote(raw: unknown): DecodeResult<CharterQuote> {
  const fields = readFields(raw, QUOTE_FIELDS);
  const id = fields.read('id', checkIdentifier);
  const owner = fields.read('owner', checkIdentifier);
  const realm = fields.read('realm', checkIdentifier);
  const worlds = fields.read('worlds', checkWorlds);
  const minimumGrade = fields.read('minimumGrade', checkGrade);
  const totalCents = fields.read('totalCents', checkCents);
  const currency = fields.read('currency', checkCurrency);
  const createdAt = fields.read('createdAt', checkInstant);
  const expiresAt = fields.read('expiresAt', checkInstant);

  if (createdAt !== undefined && expiresAt !== undefined && expiresAt <= createdAt) {
    fields.issues.push({ field: 'expiresAt', code: 'out-of-range' });
  }
  if (
    fields.issues.length > 0 ||
    id === undefined ||
    owner === undefined ||
    realm === undefined ||
    worlds === undefined ||
    minimumGrade === undefined ||
    totalCents === undefined ||
    currency === undefined ||
    createdAt === undefined ||
    expiresAt === undefined
  ) {
    return decodeFailure(fields.issues);
  }
  return {
    ok: true,
    value: frozen<CharterQuote>({
      id,
      owner,
      realm,
      worlds,
      minimumGrade,
      totalCents,
      currency,
      createdAt,
      expiresAt,
    }),
  };
}

const RECEIPT_FIELDS: readonly string[] = [
  'id',
  'quoteId',
  'owner',
  'realm',
  'totalCents',
  'currency',
  'status',
  'at',
];

export function decodeReceiptEvent(raw: unknown): DecodeResult<ReceiptEvent> {
  const fields = readFields(raw, RECEIPT_FIELDS);
  const id = fields.read('id', checkIdentifier);
  const quoteId = fields.read('quoteId', checkIdentifier);
  const owner = fields.read('owner', checkIdentifier);
  const realm = fields.read('realm', checkIdentifier);
  const totalCents = fields.read('totalCents', checkCents);
  const currency = fields.read('currency', checkCurrency);
  const status = fields.read('status', checkStatus);
  const at = fields.read('at', checkInstant);

  if (
    fields.issues.length > 0 ||
    id === undefined ||
    quoteId === undefined ||
    owner === undefined ||
    realm === undefined ||
    totalCents === undefined ||
    currency === undefined ||
    status === undefined ||
    at === undefined
  ) {
    return decodeFailure(fields.issues);
  }
  return {
    ok: true,
    value: frozen<ReceiptEvent>({
      id,
      quoteId,
      owner,
      realm,
      totalCents,
      currency,
      status,
      at,
    }),
  };
}

const QUERY_FIELDS: readonly string[] = ['quoteId', 'owner', 'realm'];

/** Validates shape only: the caller must still check `owner` against the session. */
export function decodeReceiptQuery(raw: unknown): DecodeResult<ReceiptQuery> {
  const fields = readFields(raw, QUERY_FIELDS);
  const quoteId = fields.read('quoteId', checkIdentifier);
  const owner = fields.read('owner', checkIdentifier);
  const realm = fields.read('realm', checkIdentifier);

  if (fields.issues.length > 0 || quoteId === undefined || owner === undefined || realm === undefined) {
    return decodeFailure(fields.issues);
  }
  return { ok: true, value: frozen<ReceiptQuery>({ quoteId, owner, realm }) };
}

// ---------------------------------------------------------------------------
// Comparisons
// ---------------------------------------------------------------------------

function sameQuote(left: CharterQuote, right: CharterQuote): boolean {
  return (
    left.id === right.id &&
    left.owner === right.owner &&
    left.realm === right.realm &&
    left.worlds === right.worlds &&
    left.minimumGrade === right.minimumGrade &&
    left.totalCents === right.totalCents &&
    left.currency === right.currency &&
    left.createdAt === right.createdAt &&
    left.expiresAt === right.expiresAt
  );
}

function sameReceipt(left: ReceiptEvent, right: ReceiptEvent): boolean {
  return (
    left.id === right.id &&
    left.quoteId === right.quoteId &&
    left.owner === right.owner &&
    left.realm === right.realm &&
    left.totalCents === right.totalCents &&
    left.currency === right.currency &&
    left.status === right.status &&
    left.at === right.at
  );
}

function sameSettlement(left: SettleDecision, right: SettleDecision): boolean {
  return (
    left.outcome === right.outcome &&
    left.reason === right.reason &&
    left.worldsRequired === right.worldsRequired &&
    left.decidedAt === right.decidedAt &&
    sameQuote(left.quote, right.quote) &&
    sameReceipt(left.receipt, right.receipt)
  );
}

// ---------------------------------------------------------------------------
// Inspection
// ---------------------------------------------------------------------------

function reject(reason: RejectReason, issues: readonly DecodeIssue[] = []): RejectDecision {
  return frozen<RejectDecision>({ kind: 'reject', reason, issues });
}

/** A foreign currency on an otherwise valid receipt deserves its own reason. */
function undecodableReason(issues: readonly DecodeIssue[]): RejectReason {
  const [first] = issues;
  const onlyForeignCurrency =
    issues.length === 1 && first?.field === 'currency' && first.code === 'not-allowed';
  return onlyForeignCurrency ? 'wrong-currency' : 'malformed-receipt';
}

/** Currency needs no comparison here: both decoders admit a single value. */
function findMismatch(quote: CharterQuote, receipt: ReceiptEvent): RejectReason | null {
  if (receipt.quoteId !== quote.id) return 'wrong-quote';
  if (receipt.owner !== quote.owner) return 'wrong-owner';
  if (receipt.realm !== quote.realm) return 'wrong-realm';
  if (receipt.totalCents !== quote.totalCents) return 'wrong-amount';
  return null;
}

function decideSettlement(quote: CharterQuote, receipt: ReceiptEvent, nowMs: number): SettleDecision {
  const common = { kind: 'settle', quote, receipt, decidedAt: nowMs } as const;
  if (nowMs >= quote.expiresAt) {
    return frozen<SettleDecision>({
      ...common,
      outcome: 'expired',
      reason: receipt.status === 'paid' ? 'paid-after-expiry' : 'notice-after-expiry',
      worldsRequired: 0,
    });
  }
  switch (receipt.status) {
    case 'paid':
      return frozen<SettleDecision>({
        ...common,
        outcome: 'awarded',
        reason: 'paid-in-time',
        worldsRequired: quote.worlds,
      });
    case 'cancelled':
      return frozen<SettleDecision>({
        ...common,
        outcome: 'cancelled',
        reason: 'cancelled-by-sender',
        worldsRequired: 0,
      });
    case 'declined':
      return frozen<SettleDecision>({
        ...common,
        outcome: 'declined',
        reason: 'declined-by-sender',
        worldsRequired: 0,
      });
  }
}

/**
 * Decides what a raw receipt means for a charter, without changing anything.
 *
 * Checks run in a fixed order, so the same inputs always give the same reason.
 * A known receipt ID is resolved before the terms are compared: altering any
 * field of an applied receipt is reported as identity reuse.
 */
export function inspect(state: CharterState, receipt: unknown, nowMs: number): Decision {
  if (!checkInstant(nowMs).ok) return reject('invalid-clock');

  const decodedQuote = decodeQuote(state.quote);
  if (!decodedQuote.ok) return reject('malformed-quote', decodedQuote.issues);
  const quote = decodedQuote.value;

  const decodedReceipt = decodeReceiptEvent(receipt);
  if (!decodedReceipt.ok) {
    return reject(undecodableReason(decodedReceipt.issues), decodedReceipt.issues);
  }
  const event = decodedReceipt.value;

  if (state.phase !== 'pending') {
    const applied = state.receipt;
    if (applied !== null && applied.id === event.id) {
      if (!sameReceipt(applied, event)) return reject('receipt-id-reused');
      return frozen<ReplayDecision>({
        kind: 'replay',
        reason: 'receipt-already-applied',
        phase: state.phase,
        receipt: event,
        decidedAt: nowMs,
      });
    }
  }

  const mismatch = findMismatch(quote, event);
  if (mismatch !== null) return reject(mismatch);

  if (state.phase !== 'pending') {
    return frozen<ClosedDecision>({
      kind: 'closed',
      reason: `already-${state.phase}` as const,
      receipt: event,
      unmatchedPayment: event.status === 'paid',
      decidedAt: nowMs,
    });
  }

  // Both instants come from the server clock, unlike `event.at`.
  if (nowMs < quote.createdAt) return reject('clock-before-quote');
  return decideSettlement(quote, event, nowMs);
}

// ---------------------------------------------------------------------------
// Commit
// ---------------------------------------------------------------------------

type WorldListCheck =
  | { readonly ok: true; readonly worldIds: readonly string[] }
  | { readonly ok: false; readonly reason: CommitRefusal };

function checkWorldIds(raw: unknown, required: 0 | WorldCount): WorldListCheck {
  if (!Array.isArray(raw)) return { ok: false, reason: 'invalid-world-list' };
  const candidates: readonly unknown[] = raw;
  if (candidates.length !== required) {
    return { ok: false, reason: required === 0 ? 'unexpected-worlds' : 'wrong-world-count' };
  }

  const worldIds: string[] = [];
  for (const candidate of candidates) {
    const checked = checkIdentifier(candidate);
    if (!checked.ok) return { ok: false, reason: 'invalid-world-id' };
    worldIds.push(checked.value);
  }
  if (new Set(worldIds).size !== worldIds.length) {
    return { ok: false, reason: 'duplicate-world-id' };
  }
  return { ok: true, worldIds: frozen(worldIds) };
}

function buildTerminal(decision: SettleDecision, worldIds: readonly string[]): TerminalState {
  const common = {
    quote: decision.quote,
    receipt: decision.receipt,
    settledAt: decision.decidedAt,
  };
  switch (decision.outcome) {
    case 'awarded':
      return frozen<AwardedState>({ phase: 'awarded', ...common, worldIds });
    case 'expired':
      return frozen<ExpiredState>({ phase: 'expired', ...common });
    case 'cancelled':
      return frozen<CancelledState>({ phase: 'cancelled', ...common });
    case 'declined':
      return frozen<DeclinedState>({ phase: 'declined', ...common });
  }
}

function refuse(state: CharterState, reason: CommitRefusal): CommitResult {
  return { ok: false, reason, state };
}

/**
 * Applies a decision to the current state, all or nothing.
 *
 * The decision is treated as a claim: it is derived again from `state`, and any
 * difference refuses the commit. A terminal state is never replaced; committing
 * its own receipt again returns that same state and ignores `worldIds`.
 */
export function commit(
  state: CharterState,
  decision: Decision,
  worldIds: readonly string[],
): CommitResult {
  if (decision.kind === 'reject' || decision.kind === 'closed') {
    return refuse(state, 'decision-not-committable');
  }

  const fresh = inspect(state, decision.receipt, decision.decidedAt);

  if (state.phase !== 'pending') {
    if (fresh.kind === 'replay') return { ok: true, changed: false, state };
    return refuse(state, fresh.kind === 'closed' ? 'already-closed' : 'receipt-conflict');
  }

  if (decision.kind !== 'settle' || fresh.kind !== 'settle' || !sameSettlement(decision, fresh)) {
    return refuse(state, 'stale-decision');
  }

  const worlds = checkWorldIds(worldIds, fresh.worldsRequired);
  if (!worlds.ok) return refuse(state, worlds.reason);
  return { ok: true, changed: true, state: buildTerminal(fresh, worlds.worldIds) };
}

/**
 * Expires a pending charter that never received a receipt.
 * Returns the same reference when there is nothing to change.
 */
export function lapse(state: CharterState, nowMs: number): CharterState {
  if (state.phase !== 'pending' || !checkInstant(nowMs).ok) return state;
  const quote = decodeQuote(state.quote);
  if (!quote.ok || nowMs < quote.value.expiresAt) return state;
  return frozen<ExpiredState>({
    phase: 'expired',
    quote: quote.value,
    receipt: null,
    settledAt: nowMs,
  });
}
