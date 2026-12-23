/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
/** Pure offline valuation from observed trades. Malformed or unrepresentable numbers throw. */

/** One settled trade: `given` units of `give` were exchanged for `taken` units of `take`. */
export interface ExchangePrint {
  id: string;
  at: number;
  give: string;
  take: string;
  given: number;
  taken: number;
}
export type Assets = Readonly<Record<string, number>>;
/**
 * `asOf` is the exclusive window end; `values` omits the quote currency, implicitly worth 1.
 * `volumes` and `samples` also cover goods below `minSamples`.
 * `excluded` counts distinct in-window trades supporting no published price.
 */
export interface Quote {
  quote: string;
  asOf: number;
  excluded: number;
  values: ReadonlyMap<string, number>;
  volumes: ReadonlyMap<string, number>;
  samples: ReadonlyMap<string, number>;
}
/** `amount` is null if any held good is unpriced; `priced` is then the partial sum of the others. */
export interface Evaluation {
  amount: number | null;
  unknown: string[];
  priced: number;
}
interface Lot {
  price: number;
  volume: number;
}

const MAX_ROWS = 1_000_000;
const MAX_GOODS = 10_000;
const MAX_TEXT = 256;
/** Absorbs decimal rounding only, so that 0.1 + 0.2 against 0.3 is still a half split. */
const HALF_TOLERANCE = 4 * Number.EPSILON;
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function assertText(value: unknown, label: string): void {
  if (typeof value !== 'string' || value.trim() === '' || value.length > MAX_TEXT) {
    throw new TypeError(`${label} must be a non-blank string of at most ${MAX_TEXT} characters`);
  }
}
function assertFinite(value: unknown, label: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${label} must be a finite number`);
}
function assertPositive(value: number, label: string): void {
  assertFinite(value, label);
  if (value <= 0) throw new RangeError(`${label} must be strictly positive`);
}
function assertRows(value: unknown, label: string): void {
  if (!Array.isArray(value)) throw new TypeError(`${label} must be an array`);
  if (value.length > MAX_ROWS) throw new RangeError(`${label} exceeds ${MAX_ROWS} rows`);
}
function assertRecord(value: unknown, label: string): void {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
}
/** Checks a product or quotient of nonzero operands for overflow and underflow. */
function representable(result: number, label: string): number {
  if (!Number.isFinite(result) || result === 0) throw new RangeError(`${label} is not representable`);
  return result;
}

/** Neumaier compensated running sum. */
function accumulator(label: string): (value: number) => number {
  let sum = 0;
  let carry = 0;
  return (value) => {
    const next = sum + value;
    carry += Math.abs(sum) >= Math.abs(value) ? sum - next + value : value - next + sum;
    sum = next;
    assertFinite(sum + carry, label);
    return sum + carry;
  };
}
/** Sorting first makes the rounded result independent of input order. */
function total(values: readonly number[], label: string): number {
  const add = accumulator(label);
  return [...values].sort((a, b) => a - b).reduce((_, value) => add(value), 0);
}

/** Collapses retries. Conflicts are sought over the whole input, before any time filter. */
function distinctPrints(prints: readonly ExchangePrint[]): Iterable<ExchangePrint> {
  assertRows(prints, 'prints');
  const unique = new Map<string, ExchangePrint>();
  for (const print of prints) {
    assertRecord(print, 'print');
    for (const key of ['id', 'give', 'take'] as const) assertText(print[key], `print.${key}`);
    assertFinite(print.at, 'print.at');
    assertPositive(print.given, 'print.given');
    assertPositive(print.taken, 'print.taken');
    const known = unique.get(print.id) ?? print;
    if (
      known.at !== print.at ||
      known.give !== print.give ||
      known.take !== print.take ||
      known.given !== print.given ||
      known.taken !== print.taken
    ) {
      throw new Error(`Conflicting prints share the id "${print.id}"`);
    }
    unique.set(print.id, known);
  }
  return unique.values();
}

function crossingPrice(lots: readonly Lot[], threshold: number): number {
  const add = accumulator('volume');
  for (const lot of lots) if (add(lot.volume) >= threshold) return lot.price;
  throw new Error('A weighted median needs at least one lot');
}
/** Midpoint of the lower and upper medians; they only differ on a half split. */
function weightedMedian(lots: readonly Lot[], volume: number): number {
  const ascending = [...lots].sort((a, b) => a.price - b.price || a.volume - b.volume);
  const threshold = volume / 2 - volume * HALF_TOLERANCE;
  const lower = crossingPrice(ascending, threshold);
  return lower + (crossingPrice(ascending.reverse(), threshold) - lower) / 2;
}

/** Prices goods traded directly against `quote` in [from, until). Pass settled trades only. */
export function estimateQuotes(
  prints: readonly ExchangePrint[],
  quote: string,
  from: number,
  until: number,
  minSamples = 1,
): Quote {
  assertText(quote, 'quote');
  assertFinite(from, 'from');
  assertFinite(until, 'until');
  if (from >= until) throw new RangeError('from must precede until');
  if (!Number.isSafeInteger(minSamples) || minSamples < 1) {
    throw new RangeError('minSamples must be a positive integer');
  }
  const lots = new Map<string, Lot[]>();
  let excluded = 0;
  for (const { at, give, take, given, taken } of distinctPrints(prints)) {
    if (at < from || at >= until) continue;
    if ((give === quote) === (take === quote)) {
      excluded += 1;
      continue;
    }
    const [good, volume, paid] = give === quote ? [take, taken, given] : [give, given, taken];
    const observed = lots.get(good) ?? [];
    observed.push({ price: representable(paid / volume, 'unit price'), volume });
    lots.set(good, observed);
  }
  const values = new Map<string, number>();
  const volumes = new Map<string, number>();
  const samples = new Map<string, number>();
  for (const [good, observed] of [...lots].sort((a, b) => byText(a[0], b[0]))) {
    const volume = total(
      observed.map((lot) => lot.volume),
      'volume',
    );
    volumes.set(good, volume);
    samples.set(good, observed.length);
    if (observed.length < minSamples) excluded += observed.length;
    else values.set(good, weightedMedian(observed, volume));
  }
  return { quote, asOf: until, values, volumes, samples, excluded };
}

/** Own holdings sorted by name. Zero holdings are valid but need no price. */
function holdings(bundle: Assets): [string, number][] {
  assertRecord(bundle, 'assets');
  const entries = Object.entries(bundle);
  if (entries.length > MAX_GOODS) throw new RangeError(`assets exceed ${MAX_GOODS} goods`);
  for (const [good, amount] of entries) {
    assertText(good, 'asset name');
    assertFinite(amount, 'asset amount');
    if (amount < 0) throw new RangeError('asset amount must not be negative');
  }
  return entries.filter(([, amount]) => amount > 0).sort((a, b) => byText(a[0], b[0]));
}

export function appraise(bundle: Assets, book: Quote): Evaluation {
  const unknown: string[] = [];
  const worth: number[] = [];
  for (const [good, amount] of holdings(bundle)) {
    const price = good === book.quote ? 1 : book.values.get(good);
    if (price === undefined) {
      unknown.push(good);
      continue;
    }
    assertPositive(price, 'book price');
    worth.push(representable(amount * price, 'asset value'));
  }
  const priced = total(worth, 'bundle value');
  return { amount: unknown.length === 0 ? priced : null, unknown, priced };
}

/** Ratio is attack / defense, null when either side is incomplete or the defense is free. */
export function compareCosts(
  attack: Assets,
  defense: Assets,
  book: Quote,
): { attack: Evaluation; defense: Evaluation; ratio: number | null } {
  const [left, right] = [appraise(attack, book), appraise(defense, book)];
  let ratio: number | null = null;
  if (left.amount !== null && right.amount !== null && right.amount > 0) {
    ratio = left.amount === 0 ? 0 : representable(left.amount / right.amount, 'cost ratio');
  }
  return { attack: left, defense: right, ratio };
}

/**
 * Pooled rate (total net / total days). Unexposed episodes are validated, then left out entirely.
 * `included` counts every exposed episode, even when a missing price makes the net null.
 */
export function dailyIncome(
  buckets: readonly { gain: Assets; expense: Assets; days: number }[],
  book: Quote,
): {
  net: number | null;
  days: number;
  rate: number | null;
  included: number;
  excluded: number;
  missing: string[];
} {
  assertRows(buckets, 'buckets');
  const exposed: { gain: Evaluation; expense: Evaluation; days: number }[] = [];
  for (const bucket of buckets) {
    assertRecord(bucket, 'bucket');
    const { gain, expense, days } = bucket;
    assertFinite(days, 'bucket.days');
    if (days > 0) exposed.push({ gain: appraise(gain, book), expense: appraise(expense, book), days });
    else [gain, expense].forEach(holdings);
  }
  const included = exposed.length;
  const days = total(
    exposed.map((episode) => episode.days),
    'days',
  );
  const missing = [...new Set(exposed.flatMap((e) => [...e.gain.unknown, ...e.expense.unknown]))].sort(
    byText,
  );
  let net: number | null = null;
  let rate: number | null = null;
  if (included > 0 && missing.length === 0) {
    net =
      total(
        exposed.map((e) => e.gain.priced),
        'gains',
      ) -
      total(
        exposed.map((e) => e.expense.priced),
        'expenses',
      );
    rate = net === 0 ? 0 : representable(net / days, 'daily rate');
  }
  return { net, days, rate, included, excluded: buckets.length - included, missing };
}
