/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §3.2-v2/§4.2 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @spec docs/BACKLOG.md#O5-6e | docs/OPTIONAL_SERVICES.md §3/4/7.5 | docs/GAME_BOOK.md §7/10/16 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24 */
/**
 * Planetary famine alarms: pure deadline arithmetic, without I/O or a clock.
 *
 * A deadline is a canonical UTC string, `YYYY-MM-DDTHH:mm:ss.sssZ`, between
 * 1970-01-01T00:00:00.000Z and 9999-12-31T23:59:59.999Z inclusive.
 */

export type Family = 'water' | 'food' | 'cultured';
export type Deadlines = Partial<Record<Family, string>>;

/** Stable reasons, suitable for logs and for choosing a localized message. */
export type DeadlineErrorCode = 'json' | 'shape' | 'property' | 'timestamp' | 'pause' | 'range';

export class DeadlineError extends Error {
  override readonly name = 'DeadlineError';
  readonly code: DeadlineErrorCode;

  constructor(code: DeadlineErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}

const FAMILIES: readonly Family[] = ['water', 'food', 'cultured'];
const MAX_EPOCH_MS = 253_402_300_799_999;
const CANONICAL_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function isFamily(key: unknown): key is Family {
  return FAMILIES.some((family) => family === key);
}

function requirePlainRecord(value: unknown): object {
  if (typeof value === 'object' && value !== null) {
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype === null || prototype === Object.prototype) return value;
  }
  throw new DeadlineError('shape', 'Deadlines must be a plain object.');
}

/** Reads an own data property without consulting prototypes or running getters. */
function readOwn(record: object, family: Family): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(record, family);
  if (descriptor === undefined) return undefined;
  if (!Object.hasOwn(descriptor, 'value') || descriptor.enumerable !== true) {
    throw new DeadlineError('property', `Deadline "${family}" must be an enumerable data property.`);
  }
  return descriptor.value as unknown;
}

function toEpochMs(raw: unknown, family: Family): number {
  if (typeof raw === 'string' && CANONICAL_UTC.test(raw)) {
    const epochMs = Date.parse(raw);
    // The round trip rejects dates that Date.parse may normalize, such as 30 February.
    if (epochMs >= 0 && epochMs <= MAX_EPOCH_MS && new Date(epochMs).toISOString() === raw) {
      return epochMs;
    }
  }
  throw new DeadlineError(
    'timestamp',
    `Deadline "${family}" must be a real YYYY-MM-DDTHH:mm:ss.sssZ instant from 1970 to 9999.`,
  );
}

/** Validates everything, then builds a fresh object holding only known families. */
function rebuild(value: unknown, offsetMs: number): Deadlines {
  const record = requirePlainRecord(value);
  for (const key of Reflect.ownKeys(record)) {
    if (!isFamily(key)) {
      const label = JSON.stringify(String(key).slice(0, 40));
      throw new DeadlineError('property', `Unknown deadline property ${label}.`);
    }
  }

  const result: Deadlines = {};
  for (const family of FAMILIES) {
    const raw = readOwn(record, family);
    if (raw === undefined) continue;
    const epochMs = toEpochMs(raw, family) + offsetMs;
    if (epochMs > MAX_EPOCH_MS) {
      throw new DeadlineError('range', `Deadline "${family}" would move past the year 9999.`);
    }
    result[family] = new Date(epochMs).toISOString();
  }
  return result;
}

/**
 * Validates an already decoded value, for example a `jsonb` column.
 * An explicit `undefined` means "no deadline" and is omitted; `null` is rejected.
 * @throws {DeadlineError}
 */
export function parseDeadlines(value: unknown): Deadlines {
  return rebuild(value, 0);
}

/**
 * Decodes and validates JSON text.
 * @throws {DeadlineError} With code `json`, and the syntax error as `cause`, if decoding fails.
 */
export function parseDeadlinesJson(text: string): Deadlines {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (cause) {
    throw new DeadlineError('json', 'Deadlines are not valid JSON.', { cause });
  }
  return parseDeadlines(value);
}

/**
 * Moves every deadline later by the elapsed pause. The input is never modified,
 * and a failure in either family prevents any result from being returned.
 * @throws {DeadlineError}
 */
export function shiftDeadlines(clocks: Deadlines, pauseMs: number): Deadlines {
  if (!Number.isSafeInteger(pauseMs) || pauseMs < 0) {
    throw new DeadlineError('pause', 'Pause must be a nonnegative safe integer of milliseconds.');
  }
  return rebuild(clocks, pauseMs);
}

/**
 * Tells whether a scheduled alarm still matches the stored deadline of its family.
 * Fractional `dueAtMs` is floored to its millisecond. Invalid input yields `false`.
 * Only the requested family is examined, so a damaged sibling cannot silence it.
 * This compares identities only: it does not check whether the alarm is due yet.
 */
export function isCurrentAlarm(clocks: Deadlines, family: Family, dueAtMs: number): boolean {
  try {
    if (!isFamily(family) || !Number.isFinite(dueAtMs)) return false;
    const raw = readOwn(requirePlainRecord(clocks), family);
    return raw !== undefined && toEpochMs(raw, family) === Math.floor(dueAtMs);
  } catch {
    return false;
  }
}
