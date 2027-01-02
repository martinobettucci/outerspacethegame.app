/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * Balance study for site awards in a fictional economy. Pure: no I/O, no clock, no randomness.
 * Ranks run from A (best) to F (worst). A quality floor may only lift a draw that is worse than the
 * floor up to the floor itself; every other draw, and therefore every A and B, must stay untouched.
 * The report holds aggregates only: no award, owner or pack identifier ever leaves this module.
 */

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type Floor = 'C' | 'D' | 'E' | null;
export type Award = {
  id: string;
  owner: string;
  pack: string;
  index: number;
  count: 1 | 5;
  base: Grade;
  granted: Grade;
  floor: Floor;
  distance: number;
  deposit: Readonly<Record<string, number>>;
};

const REASONS = [
  'malformed',
  'contradictory',
  'owner-changed',
  'option-changed',
  'excess',
  'clamp-mismatch',
] as const;
export type InvalidReason = (typeof REASONS)[number];

export type RankShare = { readonly rank: Grade; readonly awards: number; readonly percent: number | null };
export type Transition = { readonly from: Grade; readonly to: Grade; readonly awards: number };
export type Quantiles = { readonly p10: number; readonly median: number; readonly p90: number };
export type ResourceSpread = Quantiles & {
  readonly resource: string;
  /** Awards holding a strictly positive amount; the quantiles also cover the zeros. */
  readonly present: number;
  readonly max: number;
};
export type Uplift = {
  readonly awards: number;
  readonly uplifted: number;
  readonly percent: number;
  readonly low95: number;
  readonly high95: number;
  readonly method: 'wilson';
  /** Awards of one pack or owner may be correlated: never read this as a significance test. */
  readonly use: 'descriptive-only';
};

export type Cohort = {
  readonly label: string;
  /** Everything but `observed` covers complete, valid packs only. */
  readonly packs: number;
  readonly awards: number;
  readonly base: readonly RankShare[];
  readonly granted: readonly RankShare[];
  /** Same-draw pairs whose granted rank differs from the drawn rank. */
  readonly transitions: readonly Transition[];
  readonly uplift: Uplift | null;
  readonly distance: Quantiles | null;
  readonly tonnes: readonly ResourceSpread[];
  /** Every distinct readable record, including those of incomplete and invalid packs. */
  readonly observed: { readonly awards: number; readonly granted: readonly RankShare[] };
};

export type StudyReport = {
  readonly rows: {
    readonly received: number;
    readonly duplicatesCollapsed: number;
    readonly malformed: number;
    /** Malformed rows that cannot be tied to any pack. */
    readonly unattributable: number;
    /** Currency entries in complete packs, kept out of `tonnes`. */
    readonly currencyEntriesExcluded: number;
  };
  readonly packs: {
    readonly seen: number;
    readonly complete: number;
    readonly incomplete: number;
    readonly missingSlots: number;
    readonly invalid: number;
    /** One pack may carry several reasons, so these can add up to more than `invalid`. */
    readonly invalidReasons: readonly { readonly reason: InvalidReason; readonly packs: number }[];
  };
  /** Audited on all distinct readable records, so excluded packs cannot hide a violation. */
  readonly clamp: {
    readonly verdict: 'holds' | 'broken' | 'no-data';
    readonly checked: number;
    readonly mismatches: number;
    readonly topRankChanges: number;
    readonly ownersWithTopRankChange: number;
  };
  readonly floors: readonly Cohort[];
  readonly total: Cohort;
};

/** Deposit codes that denote money, not matter. Align this list with the host economy. */
export const CURRENCY_CODES: ReadonlySet<string> = new Set([
  'cash',
  'coin',
  'coins',
  'credit',
  'credits',
  'currency',
  'token',
  'tokens',
]);

const GRADES: readonly Grade[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const FLOORS: readonly Floor[] = [null, 'E', 'D', 'C'];
const COUNTS: readonly Award['count'][] = [1, 5];
const RESOURCE_CODE = /^(?!(?:constructor|prototype)$)[a-z][a-z0-9_]{0,39}$/;
const Z95 = 1.959963984540054;

type Row = Omit<Award, 'deposit'> & {
  readonly deposit: ReadonlyMap<string, number>;
  readonly print: string;
};
type Pack = { readonly rows: Row[]; readonly reasons: Set<InvalidReason> };

/** The only transformation a floor may apply to a draw. */
export function clampGrade(base: Grade, floor: Floor): Grade {
  return floor !== null && GRADES.indexOf(base) > GRADES.indexOf(floor) ? floor : base;
}

/** Accepts 1–40 characters of lower-case ASCII, digits and underscore, starting with a letter. */
export function isResourceCode(value: unknown): value is string {
  return typeof value === 'string' && RESOURCE_CODE.test(value);
}

const isKey = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const isQuantity = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function oneOf<T>(allowed: readonly T[], value: unknown): value is T {
  return (allowed as readonly unknown[]).includes(value);
}

function isPlain(value: unknown): value is object {
  if (typeof value !== 'object' || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

/** Reads own data properties only: inherited values and accessors come back undefined. */
function own(source: object, key: string): unknown {
  return Object.getOwnPropertyDescriptor(source, key)?.value;
}

function parseDeposit(raw: unknown): ReadonlyMap<string, number> | null {
  if (!isPlain(raw)) return null;
  const deposit = new Map<string, number>();
  for (const code of Reflect.ownKeys(raw)) {
    if (!isResourceCode(code)) return null;
    const amount = own(raw, code);
    if (!isQuantity(amount)) return null;
    deposit.set(code, amount);
  }
  return deposit;
}

function parseRow(raw: unknown): Row | null {
  if (!isPlain(raw)) return null;
  const source: object = raw;
  const [id, owner, pack, index, count, base, granted, floor, distance] = [
    'id',
    'owner',
    'pack',
    'index',
    'count',
    'base',
    'granted',
    'floor',
    'distance',
  ].map((key) => own(source, key));
  const deposit = parseDeposit(own(source, 'deposit'));
  if (!isKey(id) || !isKey(owner) || !isKey(pack) || deposit === null || !isQuantity(distance))
    return null;
  if (!isQuantity(index) || !Number.isSafeInteger(index) || !oneOf(COUNTS, count)) return null;
  if (!oneOf(GRADES, base) || !oneOf(GRADES, granted) || !oneOf(FLOORS, floor)) return null;
  // An explicit zero and an absent key mean the same thing, and key order is irrelevant.
  const amounts = [...deposit].filter(([, amount]) => amount > 0).sort(([a], [b]) => (a < b ? -1 : 1));
  const print = JSON.stringify([id, owner, pack, index, count, base, granted, floor, distance, amounts]);
  return { id, owner, pack, index, count, base, granted, floor, distance, deposit, print };
}

const distinct = <T>(rows: readonly Row[], pick: (row: Row) => T): number => new Set(rows.map(pick)).size;
const isMismatch = (row: Row): boolean => row.granted !== clampGrade(row.base, row.floor);
const isTop = (grade: Grade): boolean => grade === 'A' || grade === 'B';

function auditPack({ rows, reasons }: Pack): void {
  const ids = distinct(rows, (row) => row.id);
  if (distinct(rows, (row) => row.index) < rows.length) reasons.add('contradictory');
  if (distinct(rows, (row) => row.owner) > 1) reasons.add('owner-changed');
  if (distinct(rows, (row) => `${row.count}${row.floor}`) > 1) reasons.add('option-changed');
  if (rows.some((row) => row.index >= row.count || ids > row.count)) reasons.add('excess');
  if (rows.some(isMismatch)) reasons.add('clamp-mismatch');
}

function shares(grades: readonly Grade[]): RankShare[] {
  return GRADES.map((rank) => {
    const awards = grades.filter((grade) => grade === rank).length;
    return { rank, awards, percent: grades.length === 0 ? null : (100 * awards) / grades.length };
  });
}

/** Linear-interpolation quantiles over `size` values; those missing from `values` count as zero. */
function spread(values: readonly number[], size: number): Quantiles | null {
  if (size === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const zeros = size - sorted.length;
  const at = (rank: number): number => (rank < zeros ? 0 : (sorted[rank - zeros] ?? 0));
  const quantile = (q: number): number => {
    const position = (size - 1) * q;
    const lower = Math.floor(position);
    const low = at(lower);
    return low + (at(Math.min(lower + 1, size - 1)) - low) * (position - lower);
  };
  return { p10: quantile(0.1), median: quantile(0.5), p90: quantile(0.9) };
}

function measureUplift(rows: readonly Row[]): Uplift | null {
  const n = rows.length;
  if (n === 0) return null;
  const uplifted = rows.filter((row) => row.granted !== row.base).length;
  const p = uplifted / n;
  const scale = 1 + Z95 ** 2 / n;
  const centre = (p + Z95 ** 2 / (2 * n)) / scale;
  const half = (Z95 / scale) * Math.sqrt((p * (1 - p)) / n + Z95 ** 2 / (4 * n ** 2));
  const low95 = uplifted === 0 ? 0 : 100 * Math.max(0, centre - half);
  const high95 = uplifted === n ? 100 : 100 * Math.min(1, centre + half);
  return {
    awards: n,
    uplifted,
    percent: 100 * p,
    low95,
    high95,
    method: 'wilson',
    use: 'descriptive-only',
  };
}

function describe(
  label: string,
  rows: readonly Row[],
  seen: readonly Row[],
  codes: readonly string[],
): Cohort {
  const transitions = GRADES.flatMap((from) =>
    GRADES.map((to) => ({
      from,
      to,
      awards: from === to ? 0 : rows.filter((row) => row.base === from && row.granted === to).length,
    })),
  ).filter(({ awards }) => awards > 0);
  const tonnes = codes.flatMap((resource): ResourceSpread[] => {
    const amounts = rows.map((row) => row.deposit.get(resource) ?? 0).filter((amount) => amount > 0);
    const quantiles = spread(amounts, rows.length);
    const max = amounts.reduce((highest, amount) => Math.max(highest, amount), 0);
    return quantiles === null ? [] : [{ resource, present: amounts.length, ...quantiles, max }];
  });
  return {
    label,
    packs: distinct(rows, (row) => row.pack),
    awards: rows.length,
    base: shares(rows.map((row) => row.base)),
    granted: shares(rows.map((row) => row.granted)),
    transitions,
    uplift: measureUplift(rows),
    distance: spread(
      rows.map((row) => row.distance),
      rows.length,
    ),
    tonnes,
    observed: { awards: seen.length, granted: shares(seen.map((row) => row.granted)) },
  };
}

/** Reduces award rows to an anonymous report. The result does not depend on row order. */
export function gradeStudy(rows: readonly Award[]): StudyReport {
  if (!Array.isArray(rows)) throw new TypeError('Award rows must be an array.');
  const packs = new Map<string, Pack>();
  const packFor = (key: string): Pack => {
    const pack = packs.get(key) ?? { rows: [], reasons: new Set<InvalidReason>() };
    packs.set(key, pack);
    return pack;
  };
  const prints = new Set<string>();
  const firstPackById = new Map<string, Pack>();
  const observed: Row[] = [];
  let [duplicatesCollapsed, malformed, unattributable] = [0, 0, 0];

  for (const raw of rows as readonly unknown[]) {
    const row = parseRow(raw);
    if (row === null) {
      malformed += 1;
      const key = isPlain(raw) ? own(raw, 'pack') : undefined;
      if (isKey(key)) packFor(key).reasons.add('malformed');
      else unattributable += 1;
    } else if (prints.has(row.print)) {
      duplicatesCollapsed += 1;
    } else {
      prints.add(row.print);
      observed.push(row);
      const pack = packFor(row.pack);
      pack.rows.push(row);
      const earlier = firstPackById.get(row.id);
      if (earlier === undefined) firstPackById.set(row.id, pack);
      else for (const party of [earlier, pack]) party.reasons.add('contradictory');
    }
  }

  const eligible: Row[] = [];
  let [complete, incomplete, missingSlots, invalid] = [0, 0, 0, 0];
  for (const pack of packs.values()) {
    auditPack(pack);
    const missing = (pack.rows[0]?.count ?? 0) - pack.rows.length;
    if (pack.reasons.size > 0) invalid += 1;
    else if (missing > 0) {
      incomplete += 1;
      missingSlots += missing;
    } else {
      complete += 1;
      eligible.push(...pack.rows);
    }
  }

  const held = eligible.flatMap((row) => [...row.deposit.keys()]);
  const codes = [...new Set(held)].filter((code) => !CURRENCY_CODES.has(code)).sort();
  const currencyEntriesExcluded = held.filter((code) => CURRENCY_CODES.has(code)).length;
  const mismatches = observed.filter(isMismatch).length;
  const topChanges = observed.filter(
    (row) => row.base !== row.granted && (isTop(row.base) || isTop(row.granted)),
  );
  const invalidReasons = REASONS.map((reason) => ({
    reason,
    packs: [...packs.values()].filter((pack) => pack.reasons.has(reason)).length,
  }));
  return {
    rows: {
      received: rows.length,
      duplicatesCollapsed,
      malformed,
      unattributable,
      currencyEntriesExcluded,
    },
    packs: { seen: packs.size, complete, incomplete, missingSlots, invalid, invalidReasons },
    clamp: {
      verdict: observed.length === 0 ? 'no-data' : mismatches > 0 ? 'broken' : 'holds',
      checked: observed.length,
      mismatches,
      topRankChanges: topChanges.length,
      ownersWithTopRankChange: distinct(topChanges, (row) => row.owner),
    },
    floors: FLOORS.map((floor) =>
      describe(
        floor === null ? 'No floor' : `Floor ${floor}`,
        eligible.filter((row) => row.floor === floor),
        observed.filter((row) => row.floor === floor),
        codes,
      ),
    ),
    total: describe('All floors', eligible, observed, codes),
  };
}
