/** @spec docs/BACKLOG.md#O5-20 | docs/DESIGN_GUIDE.md §§16, 19 | docs/OPTIONAL_SERVICES.md §5.5 | docs/DAT.md §14.108 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–3 | docs/BALANCE_LOG.md | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.12 */
import { CELLS_TOLERANCE_PERCENT } from '@atg/shared';

/**
 * Economy observatory: natural deposits added by newly registered worlds, and
 * evolution of the circulating currency per resident over [from, until).
 *
 * Every amount is placed on a microtonne grid held in BigInt, so sums do not
 * depend on input order and thresholds are compared without rounding. The
 * function is pure and does not throw on malformed field values: a datum that
 * cannot be established is returned as unavailable, with its reason.
 */

export interface Registration {
  universe: string;
  id: string;
  /** Game tick of the registration (safe integer). */
  at: number;
  /** Tonnes of natural deposit, by resource. */
  deposits: Readonly<Record<string, number>>;
}

export interface Census {
  universe: string;
  /** Game tick of the census: usable only at that exact boundary. */
  at: number;
  /** Primary currency in circulation. */
  cells: number;
  residents: number;
  /** False when part of the universe was not counted. */
  complete: boolean;
}

export interface SupplyInput {
  /** Registry of the universe. Rows of other universes are ignored. */
  worlds: readonly Registration[];
  opening: Census | null;
  closing: Census | null;
  /** First tick observed, inclusive. */
  from: number;
  /** End of the observation, exclusive; the closing census is taken here. */
  until: number;
  universe: string;
  /** Largest absolute drift, in percent, that raises no alert. Default: 20. */
  tolerancePercent?: number;
}

type InputFault = 'invalid-universe' | 'invalid-period';

/** Ordered by precedence, so the reported fault never depends on row order. */
const REGISTRY_FAULTS = [
  'malformed-registration',
  'invalid-registration-date',
  'invalid-resource-name',
  'invalid-deposit-quantity',
  'conflicting-registration',
] as const;

type RegistryFault = (typeof REGISTRY_FAULTS)[number];

type CensusFault =
  | 'absent-baseline'
  | 'absent-closing'
  | 'malformed-census'
  | 'invalid-census-date'
  | 'census-off-boundary'
  | 'incomplete-census'
  | 'invalid-currency'
  | 'invalid-population';

export type UnavailableReason =
  | InputFault
  | RegistryFault
  | CensusFault
  | 'empty-population'
  | 'zero-baseline'
  | 'invalid-tolerance';

export interface Unavailable {
  readonly available: false;
  readonly reason: UnavailableReason;
}

export type Measure<T> = { readonly available: true; readonly value: T } | Unavailable;

/**
 * Plain decimal notation without exponent or trailing zeros, such as "12.5".
 * A string keeps microtonnes that a number would lose on large totals.
 */
export type DecimalString = string;

export interface DepositTotal {
  readonly resource: string;
  readonly tonnes: DecimalString;
}

export type AlertLevel = 'within-tolerance' | 'above-tolerance' | 'below-tolerance';

export interface SupplyReport {
  /** Available only if usable censuses exist at both ends of the period. */
  readonly coverage: Measure<'entire-period'>;
  /** Distinct worlds registered during the period. */
  readonly registeredWorlds: Measure<number>;
  /** Strictly positive totals, sorted by resource name (UTF-16 code units). */
  readonly deposits: Measure<readonly DepositTotal[]>;
  /** Currency per resident, rounded to 12 decimals. */
  readonly perResident: {
    readonly opening: Measure<DecimalString>;
    readonly closing: Measure<DecimalString>;
  };
  /** Signed relative change of currency per resident, rounded to 12 decimals. */
  readonly driftPercent: Measure<DecimalString>;
  /** Based on the unrounded drift. Reaching the tolerance exactly is within it. */
  readonly alert: Measure<AlertLevel>;
}

/** Exact fraction; `den` is always positive. */
interface Ratio {
  readonly num: bigint;
  readonly den: bigint;
}

interface CensusFigures {
  readonly microCells: bigint;
  readonly residents: Ratio;
}

interface RegistryFigures {
  readonly count: number;
  readonly totals: readonly DepositTotal[];
}

type DepositEntry = readonly [resource: string, micro: bigint];

export const DEFAULT_TOLERANCE_PERCENT = CELLS_TOLERANCE_PERCENT;

const MICRO = 1_000_000n;
const AMOUNT_PLACES = 6;
const RATIO_PLACES = 12;
const MAX_RESOURCE_NAME_LENGTH = 64;

export function observeSupply(input: SupplyInput): SupplyReport {
  const { universe, from, until, tolerancePercent = DEFAULT_TOLERANCE_PERCENT } = input;
  const fault = findInputFault(universe, from, until);
  if (fault !== null) return refuseAll(fault);

  const registry = readRegistry(input.worlds, universe, from, until);
  const opening = readCensus(input.opening, universe, from, 'absent-baseline');
  const closing = readCensus(input.closing, universe, until, 'absent-closing');
  const openingShare = derive(opening, sharePerResident);
  const closingShare = derive(closing, sharePerResident);
  const drift = derive(openingShare, (before) =>
    derive(closingShare, (after) => relativeDrift(before, after)),
  );

  return {
    coverage: derive(opening, () => derive(closing, () => available<'entire-period'>('entire-period'))),
    registeredWorlds: derive(registry, ({ count }) => available(count)),
    deposits: derive(registry, ({ totals }) => available(totals)),
    perResident: {
      opening: derive(openingShare, (share) => available(formatRatio(share, RATIO_PLACES))),
      closing: derive(closingShare, (share) => available(formatRatio(share, RATIO_PLACES))),
    },
    driftPercent: derive(drift, ({ num, den }) =>
      available(formatRatio({ num: num * 100n, den }, RATIO_PLACES)),
    ),
    alert: derive(drift, (ratio) => assessDrift(ratio, tolerancePercent)),
  };
}

function available<T>(value: T): Measure<T> {
  return { available: true, value };
}

function unavailable(reason: UnavailableReason): Unavailable {
  return { available: false, reason };
}

/** Continues from an available measure, or passes its reason on unchanged. */
function derive<T, U>(measure: Measure<T>, next: (value: T) => Measure<U>): Measure<U> {
  return measure.available ? next(measure.value) : measure;
}

function refuseAll(reason: InputFault): SupplyReport {
  const missing = unavailable(reason);
  return {
    coverage: missing,
    registeredWorlds: missing,
    deposits: missing,
    perResident: { opening: missing, closing: missing },
    driftPercent: missing,
    alert: missing,
  };
}

function findInputFault(universe: unknown, from: unknown, until: unknown): InputFault | null {
  if (!isIdentifier(universe)) return 'invalid-universe';
  return isTick(from) && isTick(until) && from < until ? null : 'invalid-period';
}

function isTick(value: unknown): value is number {
  return Number.isSafeInteger(value);
}

function isIdentifier(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/** Rejects arrays, maps and dates, whose content Object.entries would misread. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === '[object Object]';
}

/** Refuses blank edges and invisible or control characters, unsafe in logs. */
function isResourceName(name: string): boolean {
  return (
    name.length > 0 &&
    name.length <= MAX_RESOURCE_NAME_LENGTH &&
    name === name.trim() &&
    !/\p{C}/u.test(name)
  );
}

/** Reads a finite, non-negative number as an exact fraction, else null. */
function readQuantity(value: unknown): Ratio | null {
  const valid = typeof value === 'number' && Number.isFinite(value) && value >= 0;
  return valid ? toRatio(value) : null;
}

/**
 * Validates every row of the universe, even outside the period: a world whose
 * date is contradicted elsewhere cannot be placed. Any fault refuses the whole
 * registry, because a partial total would be an estimate.
 */
function readRegistry(
  worlds: unknown,
  universe: string,
  from: number,
  until: number,
): Measure<RegistryFigures> {
  if (!Array.isArray(worlds)) return unavailable('malformed-registration');
  const rows: readonly unknown[] = worlds;
  const faults = new Set<RegistryFault>();
  const contentById = new Map<string, string>();
  const microByResource = new Map<string, bigint>();
  let count = 0;

  for (const row of rows) {
    if (!isRecord(row)) {
      faults.add('malformed-registration');
      continue;
    }
    const { universe: owner, id, at, deposits } = row;
    if (isIdentifier(owner) && owner !== universe) continue;
    // Without a readable owner, the row cannot be safely ignored either.
    const identified = isIdentifier(owner) && isIdentifier(id);
    if (!identified) faults.add('malformed-registration');
    const dated = isTick(at);
    if (!dated) faults.add('invalid-registration-date');
    const entries = readDeposits(deposits, faults);
    if (!identified || !dated || entries === null) continue;

    const content = JSON.stringify([at, entries.map(([name, micro]) => [name, String(micro)])]);
    const known = contentById.get(id);
    if (known !== undefined) {
      if (known !== content) faults.add('conflicting-registration');
      continue;
    }
    contentById.set(id, content);
    if (at < from || at >= until) continue;
    count += 1;
    for (const [resource, micro] of entries) {
      microByResource.set(resource, (microByResource.get(resource) ?? 0n) + micro);
    }
  }

  const fault = REGISTRY_FAULTS.find((candidate) => faults.has(candidate));
  if (fault !== undefined) return unavailable(fault);
  const totals = [...microByResource].sort(byResource).map(([resource, num]) => ({
    resource,
    tonnes: formatRatio({ num, den: MICRO }, AMOUNT_PLACES),
  }));
  return available({ count, totals });
}

/** Sorted, non-zero deposits in microtonnes; null once a fault is recorded. */
function readDeposits(deposits: unknown, faults: Set<RegistryFault>): DepositEntry[] | null {
  if (!isRecord(deposits)) {
    faults.add('malformed-registration');
    return null;
  }
  const entries: DepositEntry[] = [];
  let sound = true;
  for (const [resource, value] of Object.entries(deposits)) {
    if (!isResourceName(resource)) {
      faults.add('invalid-resource-name');
      sound = false;
    }
    const quantity = readQuantity(value);
    if (quantity === null) {
      faults.add('invalid-deposit-quantity');
      sound = false;
      continue;
    }
    const micro = toMicro(quantity);
    if (micro > 0n) entries.push([resource, micro]);
  }
  return sound ? entries.sort(byResource) : null;
}

/** Code-unit order: unlike localeCompare, identical on every server. */
function byResource([left]: DepositEntry, [right]: DepositEntry): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function readCensus(
  census: unknown,
  universe: string,
  boundary: number,
  absent: 'absent-baseline' | 'absent-closing',
): Measure<CensusFigures> {
  if (census === null || census === undefined) return unavailable(absent);
  if (!isRecord(census)) return unavailable('malformed-census');
  const { universe: owner, at, cells, residents, complete } = census;
  if (!isIdentifier(owner)) return unavailable('malformed-census');
  if (owner !== universe) return unavailable(absent);
  if (typeof complete !== 'boolean') return unavailable('malformed-census');
  if (!isTick(at)) return unavailable('invalid-census-date');
  if (at !== boundary) return unavailable('census-off-boundary');
  if (!complete) return unavailable('incomplete-census');
  const currency = readQuantity(cells);
  if (currency === null) return unavailable('invalid-currency');
  const population = readQuantity(residents);
  if (population === null) return unavailable('invalid-population');
  return available({ microCells: toMicro(currency), residents: population });
}

function sharePerResident({ microCells, residents }: CensusFigures): Measure<Ratio> {
  if (residents.num === 0n) return unavailable('empty-population');
  return available({ num: microCells * residents.den, den: MICRO * residents.num });
}

/** (after - before) / before, exactly. Undefined when nothing circulated. */
function relativeDrift(before: Ratio, after: Ratio): Measure<Ratio> {
  if (before.num === 0n) return unavailable('zero-baseline');
  const reference = before.num * after.den;
  return available({ num: after.num * before.den - reference, den: reference });
}

function assessDrift(drift: Ratio, tolerancePercent: unknown): Measure<AlertLevel> {
  const tolerance = readQuantity(tolerancePercent);
  if (tolerance === null) return unavailable('invalid-tolerance');
  // |drift| * 100 <= tolerance, cross-multiplied to stay on integers.
  const magnitude = drift.num < 0n ? -drift.num : drift.num;
  const within = magnitude * 100n * tolerance.den <= tolerance.num * drift.den;
  if (within) return available<AlertLevel>('within-tolerance');
  return available<AlertLevel>(drift.num > 0n ? 'above-tolerance' : 'below-tolerance');
}

/**
 * Reads the shortest decimal form of a finite, non-negative number, so 0.12 is
 * 12/100 and not its binary neighbour. Handles exponents such as "1.5e-7".
 */
function toRatio(value: number): Ratio {
  const [mantissa = '0', exponent = '0'] = String(value).split('e');
  const [whole = '0', fraction = ''] = mantissa.split('.');
  const digits = BigInt(whole + fraction);
  const shift = Number(exponent) - fraction.length;
  return shift >= 0
    ? { num: digits * 10n ** BigInt(shift), den: 1n }
    : { num: digits, den: 10n ** BigInt(-shift) };
}

/** Nearest integer, ties upward, for a non-negative numerator. */
function divideRounded(num: bigint, den: bigint): bigint {
  return (num * 2n + den) / (den * 2n);
}

function toMicro({ num, den }: Ratio): bigint {
  return divideRounded(num * MICRO, den);
}

function formatRatio({ num, den }: Ratio, places: number): DecimalString {
  const scale = 10n ** BigInt(places);
  const rounded = divideRounded((num < 0n ? -num : num) * scale, den);
  const sign = num < 0n && rounded > 0n ? '-' : '';
  const fraction = String(rounded % scale)
    .padStart(places, '0')
    .replace(/0+$/, '');
  return `${sign}${rounded / scale}${fraction === '' ? '' : `.${fraction}`}`;
}
