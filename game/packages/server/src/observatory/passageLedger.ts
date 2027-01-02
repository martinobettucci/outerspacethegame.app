/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/**
 * Private analytical reducer: time-normalised profit of claimant versus transport passages.
 *
 * Pure function. The result carries aggregates and fixed cause names only: no identifier, corridor
 * or resource name ever leaves this module, failures included.
 */

export type Goods = Readonly<Record<string, number>>;

/** One physical accounting episode. `{}` is a known zero; `null` means the amount is unavailable. */
export type Passage = {
  id: string;
  vessel: string;
  from: string;
  to: string;
  depart: number;
  land: number | null;
  role: 'claimant' | 'transport' | null;
  /** Purchase input. */
  paid: Goods | null;
  /** Booty or sales revenue. */
  collected: Goods | null;
  /** Every other consumption, burn and tolls included. */
  used: Goods | null;
  complete: boolean;
};

/** Observed rate, in fuel cells per tonne. */
export type TickQuote = { at: number; resource: string; unit: number };

/** Exclusion causes in order of precedence: a receipt is counted under the first that applies. */
const CAUSES = [
  'malformed', // unreadable field or negative amount; counted whatever its dates
  'conflicting', // the same id carries different contents
  'overlapping', // the vessel is recorded on two passages at once
  'inProgress', // no landing yet
  'incomplete', // landed, but the accounts are not closed
  'clipped', // crosses a window boundary
  'noExposure', // zero duration
  'unknownRole',
  'unknownGoods', // at least one of the three accounts is null
  'unknownRate', // no usable quote at or before departure
  'overflow', // value not representable as a finite number
  'unmatched', // the directed corridor lacks the other role
  'nonPositiveTransport', // the transport baseline of the corridor is not a gain
] as const;

export type PassageExclusion = (typeof CAUSES)[number];

export interface RoleTotals {
  readonly passages: number;
  /** Net profit in fuel cells. */
  readonly profit: number;
  readonly days: number;
  /** Total profit over total days; null without exposure. */
  readonly profitPerDay: number | null;
}

export interface PassageStatistics {
  readonly ok: true;
  readonly claimant: RoleTotals;
  readonly transport: RoleTotals;
  /** Claimant rate over transport rate, from pooled totals; null when nothing is comparable. */
  readonly ratio: number | null;
  /** Number of directed corridors compared. */
  readonly corridors: number;
  /** Rows received = duplicates + outside + included + sum of excluded. */
  readonly received: number;
  readonly duplicates: number;
  readonly outside: number;
  readonly included: number;
  readonly excluded: Readonly<Record<PassageExclusion, number>>;
  readonly rejectedQuotes: number;
  readonly coverage: {
    /** Included passages over included plus excluded ones. */
    readonly passages: number | null;
    /** Included time over observed vessel time in the window, overlaps counted once. */
    readonly exposure: number | null;
  };
}

export type PassageSummary =
  | PassageStatistics
  | { readonly ok: false; readonly reason: 'invalid_window' | 'invalid_day' | 'overflow' };

type Role = NonNullable<Passage['role']>;
type Entry = { readonly profit: number; readonly span: number };
type RateLookup = (resource: string, at: number) => number | null;

const FUEL = 'fuel_cells';

const isTime = (value: unknown): value is number => Number.isSafeInteger(value);
const isLabel = (value: unknown): value is string => typeof value === 'string' && value !== '';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Object.prototype.toString.call(value) === '[object Object]';
const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isGoods = (value: unknown): value is Goods | null =>
  value === null ||
  (isRecord(value) && Object.entries(value).every(([key, amount]) => key !== '' && isAmount(amount)));

function isPassage(row: unknown): row is Passage {
  return (
    isRecord(row) &&
    [row.id, row.vessel, row.from, row.to].every(isLabel) &&
    isTime(row.depart) &&
    (row.land === null || (isTime(row.land) && row.land >= row.depart)) &&
    (row.role === null || row.role === 'claimant' || row.role === 'transport') &&
    [row.paid, row.collected, row.used].every(isGoods) &&
    typeof row.complete === 'boolean'
  );
}

/** Content key that ignores the order of keys in the row and in its goods. */
function fingerprint(trip: Passage): string {
  const sorted = (goods: Goods | null) =>
    goods && Object.entries(goods).sort(([a], [b]) => (a < b ? -1 : 1));
  return JSON.stringify([
    trip.vessel,
    trip.from,
    trip.to,
    trip.depart,
    trip.land,
    trip.role,
    sorted(trip.paid),
    sorted(trip.collected),
    sorted(trip.used),
    trip.complete,
  ]);
}

/** Compensated sum over sorted values, so input order cannot change it. Not finite on overflow. */
function total(values: readonly number[]): number {
  let sum = 0;
  let carry = 0;
  for (const value of [...values].sort((a, b) => a - b)) {
    const next = sum + value;
    carry += Math.abs(sum) >= Math.abs(value) ? sum - next + value : value - next + sum;
    sum = next;
  }
  return sum + carry;
}

function median(units: readonly number[]): number {
  if (units.some((unit) => Number.isNaN(unit))) return NaN;
  const sorted = [...units].sort((a, b) => a - b);
  const low = sorted[(sorted.length - 1) >> 1] ?? NaN;
  const high = sorted[sorted.length >> 1] ?? NaN;
  return low + (high - low) / 2;
}

function readQuotes(quotes: readonly unknown[]): { rateAt: RateLookup; rejected: number } {
  const observed = new Map<string, Map<number, number[]>>();
  let rejected = 0;
  for (const quote of quotes) {
    if (!isRecord(quote) || !isTime(quote.at) || !isLabel(quote.resource)) {
      rejected += 1;
      continue;
    }
    if (quote.resource === FUEL) continue;
    const usable = isAmount(quote.unit) && quote.unit > 0;
    if (!usable) rejected += 1;
    const ticks = observed.get(quote.resource) ?? new Map<number, number[]>();
    const units = ticks.get(quote.at) ?? [];
    // A dated but unusable rate makes its tick unknown instead of reviving an older rate.
    units.push(usable ? Number(quote.unit) : NaN);
    observed.set(quote.resource, ticks.set(quote.at, units));
  }
  const book = new Map(
    [...observed].map(
      ([resource, ticks]) =>
        [
          resource,
          [...ticks].sort(([a], [b]) => a - b).map(([at, units]) => ({ at, unit: median(units) })),
        ] as const,
    ),
  );
  const rateAt: RateLookup = (resource, at) => {
    if (resource === FUEL) return 1;
    const ticks = book.get(resource) ?? [];
    let low = 0;
    let high = ticks.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if ((ticks[middle]?.at ?? Infinity) <= at) low = middle + 1;
      else high = middle;
    }
    const unit = ticks[low - 1]?.unit ?? NaN;
    return Number.isNaN(unit) ? null : unit;
  };
  return { rateAt, rejected };
}

/** Marks every passage sharing vessel time with another, and measures observed time once. */
function surveyVessels(trips: readonly Passage[], from: number, until: number) {
  const fleets = new Map<string, { trip: Passage; end: number }[]>();
  for (const trip of trips) {
    const end = trip.land ?? Infinity;
    if (end === trip.depart) continue;
    const fleet = fleets.get(trip.vessel) ?? [];
    fleet.push({ trip, end });
    fleets.set(trip.vessel, fleet);
  }
  const overlapping = new Set<Passage>();
  let observed = 0;
  for (const fleet of fleets.values()) {
    let latest: { trip: Passage; end: number } | undefined;
    let cursor = from;
    for (const leg of fleet.sort((a, b) => a.trip.depart - b.trip.depart)) {
      if (latest && leg.trip.depart < latest.end) overlapping.add(latest.trip).add(leg.trip);
      if (!latest || leg.end > latest.end) latest = leg;
      const start = Math.max(cursor, leg.trip.depart);
      const stop = Math.min(until, leg.end);
      if (stop > start) {
        observed += stop - start;
        cursor = stop;
      }
    }
  }
  return { overlapping, observed };
}

/** Values one passage at its departure, or names the reason it cannot be valued. */
function assess(trip: Passage, from: number, until: number, rateAt: RateLookup) {
  const { depart, land, role, paid, collected, used } = trip;
  if (land === null) return 'inProgress';
  if (!trip.complete) return 'incomplete';
  if (depart < from || land > until) return 'clipped';
  if (land === depart) return 'noExposure';
  if (role === null) return 'unknownRole';
  if (!paid || !collected || !used) return 'unknownGoods';
  const lines: number[] = [];
  for (const [sign, goods] of [
    [1, collected],
    [-1, paid],
    [-1, used],
  ] as const) {
    for (const [resource, amount] of Object.entries(goods)) {
      if (amount === 0) continue; // nothing to price
      const unit = rateAt(resource, depart);
      if (unit === null) return 'unknownRate';
      lines.push(sign * amount * unit);
    }
  }
  const profit = total(lines);
  return Number.isFinite(profit) ? { role, profit, span: land - depart } : 'overflow';
}

const spanOf = (entries: readonly Entry[]) => entries.reduce((sum, entry) => sum + entry.span, 0);
const profitOf = (entries: readonly Entry[]) => total(entries.map((entry) => entry.profit));

function roleTotals(entries: readonly Entry[], day: number): RoleTotals {
  const profit = profitOf(entries);
  const days = spanOf(entries) / day;
  return { passages: entries.length, profit, days, profitPerDay: days > 0 ? profit / days : null };
}

/** Compares both roles over the passages lying entirely within `[from, until)`. */
export function passageSummary(
  trips: readonly Passage[],
  quotes: readonly TickQuote[],
  from: number,
  until: number,
  day = 86400000,
): PassageSummary {
  if (!isTime(from) || !isTime(until) || from >= until || !isTime(until - from)) {
    return { ok: false, reason: 'invalid_window' };
  }
  if (!isTime(day) || day <= 0) return { ok: false, reason: 'invalid_day' };

  const excluded = Object.fromEntries(CAUSES.map((cause) => [cause, 0])) as Record<
    PassageExclusion,
    number
  >;
  const receipts = new Map<string, Map<string, Passage>>();
  const tainted = new Set<string>(); // ids also carried by a malformed row
  let duplicates = 0;
  for (const row of trips as readonly unknown[]) {
    if (!isPassage(row)) {
      excluded.malformed += 1;
      if (isRecord(row) && isLabel(row.id)) tainted.add(row.id);
      continue;
    }
    const versions = receipts.get(row.id) ?? new Map<string, Passage>();
    const key = fingerprint(row);
    if (versions.has(key)) duplicates += 1;
    else receipts.set(row.id, versions.set(key, row));
  }

  const unique = [...receipts.values()].flatMap((versions) => [...versions.values()]);
  const present = unique.filter(
    ({ depart, land }) => depart < until && (land === null || land > from || depart >= from),
  );
  const { overlapping, observed } = surveyVessels(present, from, until);
  const { rateAt, rejected } = readQuotes(quotes);

  const corridors = new Map<string, Record<Role, Entry[]>>();
  for (const trip of present) {
    const contested = tainted.has(trip.id) || (receipts.get(trip.id)?.size ?? 0) > 1;
    const outcome = contested
      ? 'conflicting'
      : overlapping.has(trip)
        ? 'overlapping'
        : assess(trip, from, until, rateAt);
    if (typeof outcome === 'string') {
      excluded[outcome] += 1;
      continue;
    }
    const key = JSON.stringify([trip.from, trip.to]);
    const corridor = corridors.get(key) ?? { claimant: [], transport: [] };
    corridor[outcome.role].push(outcome);
    corridors.set(key, corridor);
  }

  const compared: Record<Role, Entry[]>[] = [];
  for (const corridor of corridors.values()) {
    const { claimant, transport } = corridor;
    const baseline = profitOf(transport);
    const size = claimant.length + transport.length;
    if (claimant.length === 0 || transport.length === 0) excluded.unmatched += size;
    else if (!Number.isFinite(baseline)) excluded.overflow += size;
    else if (baseline <= 0) excluded.nonPositiveTransport += size;
    else compared.push(corridor);
  }

  const claims = compared.flatMap((corridor) => corridor.claimant);
  const hauls = compared.flatMap((corridor) => corridor.transport);
  const claimant = roleTotals(claims, day);
  const transport = roleTotals(hauls, day);
  const ratio =
    claimant.profitPerDay === null || transport.profitPerDay === null
      ? null
      : claimant.profitPerDay / transport.profitPerDay;
  const figures = [
    claimant.profit,
    transport.profit,
    claimant.profitPerDay,
    transport.profitPerDay,
    ratio,
  ];
  if (figures.some((figure) => figure !== null && !Number.isFinite(figure))) {
    return { ok: false, reason: 'overflow' };
  }

  const included = claims.length + hauls.length;
  const considered = included + CAUSES.reduce((sum, cause) => sum + excluded[cause], 0);
  return {
    ok: true,
    claimant,
    transport,
    ratio,
    corridors: compared.length,
    received: trips.length,
    duplicates,
    outside: unique.length - present.length,
    included,
    excluded,
    rejectedQuotes: rejected,
    coverage: {
      passages: considered > 0 ? included / considered : null,
      exposure: observed > 0 ? (spanOf(claims) + spanOf(hauls)) / observed : null,
    },
  };
}
