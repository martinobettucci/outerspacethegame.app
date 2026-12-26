/** @spec docs/BACKLOG.md#O2-16 | docs/FLIGHT.md §15 | docs/DESIGN_SYSTEM_APP.md §14.31 | docs/MANUAL_PLAN.md §10.9 | docs/OVERHAUL.md §O6.16 */
/** Hex digits in a UUID once its hyphens are removed. */
const UUID_DIGITS = 32;

const DEFAULT_MINIMUM = 6;

/**
 * The canonical 8-4-4-4-12 layout. Version and variant digits are not checked:
 * a call sign only needs the identifier to be well formed.
 */
const UUID_FORMAT =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

interface Vessel {
  /** The identifier exactly as the caller supplied it. */
  readonly id: string;
  /** The identifier as 32 uppercase hex digits. */
  readonly digits: string;
}

function sharedPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let length = 0;
  while (length < limit && a.charCodeAt(length) === b.charCodeAt(length)) {
    length += 1;
  }
  return length;
}

/** Validates the identifiers and drops exact repeats, keeping first-seen order. */
function distinctVessels(ids: readonly string[]): Vessel[] {
  const idByDigits = new Map<string, string>();
  const vessels: Vessel[] = [];

  for (const [index, id] of ids.entries()) {
    if (typeof id !== 'string' || !UUID_FORMAT.test(id)) {
      throw new TypeError(
        `Invalid vessel ID at index ${index}: expected a hyphenated UUID, received ${JSON.stringify(id)}`,
      );
    }

    const digits = id.replaceAll('-', '').toUpperCase();
    const known = idByDigits.get(digits);
    if (known === undefined) {
      idByDigits.set(digits, id);
      vessels.push({ id, digits });
    } else if (known !== id) {
      throw new TypeError(
        `Ambiguous vessel ID at index ${index}: ${JSON.stringify(id)} differs only by case from ${JSON.stringify(known)}`,
      );
    }
  }

  return vessels;
}

/**
 * Gives every vessel a short call sign: the shortest prefix of its UUID, in
 * uppercase hex without hyphens, that has at least `minimum` digits and that no
 * other vessel in `ids` shares.
 *
 * No call sign is a prefix of another. A vessel's call sign depends only on the
 * set of vessels and on `minimum`, never on input order. It can therefore grow
 * or shrink when the set changes, so treat it as a label, not as an identifier
 * to store.
 *
 * Sorting puts each vessel beside the ones it shares the longest prefix with,
 * so comparing neighbours is enough and the cost is O(n log n).
 *
 * @param ids Hyphenated UUIDs in either case. Exact repeats share one entry.
 * @param minimum Fewest digits to show, an integer from 1 to 32.
 * @returns Call signs keyed by the identifiers exactly as supplied, in
 *   first-seen order.
 * @throws {RangeError} If `minimum` is not an integer from 1 to 32.
 * @throws {TypeError} If an identifier is malformed, or differs from another
 *   only by case.
 */
export function callSigns(
  ids: readonly string[],
  minimum = DEFAULT_MINIMUM,
): ReadonlyMap<string, string> {
  if (!Number.isInteger(minimum) || minimum < 1 || minimum > UUID_DIGITS) {
    throw new RangeError(
      `Call sign minimum must be an integer from 1 to ${UUID_DIGITS}, received ${String(minimum)}`,
    );
  }

  const vessels = distinctVessels(ids);

  // The default sort compares code units, so it does not depend on the locale.
  const sorted = vessels.map(({ digits }) => digits).sort();
  const signByDigits = new Map<string, string>();
  let sharedWithPrevious = 0;

  for (const [index, digits] of sorted.entries()) {
    const next = sorted[index + 1];
    const sharedWithNext =
      next === undefined ? 0 : sharedPrefixLength(digits, next);

    // Distinct vessels share at most 31 digits, so this never exceeds 32.
    const length = Math.max(minimum, sharedWithPrevious + 1, sharedWithNext + 1);
    signByDigits.set(digits, digits.slice(0, length));
    sharedWithPrevious = sharedWithNext;
  }

  const signs = new Map<string, string>();
  for (const { id, digits } of vessels) {
    // Every vessel was sorted above; the full digits are a safe, unique fallback.
    signs.set(id, signByDigits.get(digits) ?? digits);
  }
  return signs;
}
