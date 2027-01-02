/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O2-15 | docs/FLEET_INSTRUCTIONS.md §1–3 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DESIGN_SYSTEM.md §6–9 | docs/DESIGN_SYSTEM_APP.md §14.30 | docs/DAT.md §14.12 | docs/MANUAL_PLAN.md §10.8 */
/**
 * Condition book: the checks a ship must satisfy before it acts.
 *
 * Patrol and trade orders share these checks. The module is pure: it reads no
 * clock and no store, so callers pass the current time along with the facts.
 *
 * - `validateChecks` turns untrusted input into canonical checks, or issues.
 * - `evaluateChecks` measures canonical checks against facts. It fails closed:
 *   a missing, stale or malformed fact is `unknown`, which never permits.
 * - `describeCheck` words a check for players, in English or French.
 */

// --- Checks -----------------------------------------------------------------

import { term } from '../vocabulary/catalogue.js';

export type GateCheck =
  | { kind: 'fuel' | 'food' | 'water' | 'oxygen' | 'hull'; minimumPercent: number }
  | { kind: 'toll'; ceiling: number }
  | { kind: 'price'; resource: string; side: 'sell' | 'buy'; limit: number }
  | { kind: 'stock'; port: 'home' | 'away'; resource: string; floor: number }
  | { kind: 'quiet'; radius: number }
  | { kind: 'rights'; permission: 'land' | 'store' | 'trade' };

export type CheckKind = GateCheck['kind'];

type CheckOf<K extends CheckKind, C = GateCheck> = C extends { kind: infer J }
  ? K extends J
    ? C
    : never
  : never;

type DetailsOf<C> = C extends unknown ? Exclude<keyof C, 'kind'> : never;

export type GaugeKind = CheckOf<'fuel'>['kind'];
export type TradeSide = CheckOf<'price'>['side'];
export type Port = CheckOf<'stock'>['port'];
export type Permission = CheckOf<'rights'>['permission'];

type DetailField = DetailsOf<GateCheck>;
type ChoiceField = 'side' | 'port' | 'permission';
type NumericField = Exclude<DetailField, ChoiceField | 'resource'>;

export type CheckField = 'kind' | DetailField;

export const MAX_CHECKS = 8;
export const MAX_RESOURCE_LENGTH = 48;

/** Fields required by each kind, in canonical order. Nothing else is allowed. */
const KIND_FIELDS: { readonly [K in CheckKind]: readonly DetailsOf<CheckOf<K>>[] } = {
  fuel: ['minimumPercent'],
  food: ['minimumPercent'],
  water: ['minimumPercent'],
  oxygen: ['minimumPercent'],
  hull: ['minimumPercent'],
  toll: ['ceiling'],
  price: ['resource', 'side', 'limit'],
  stock: ['port', 'resource', 'floor'],
  quiet: ['radius'],
  rights: ['permission'],
};

const CHOICES: {
  readonly side: readonly TradeSide[];
  readonly port: readonly Port[];
  readonly permission: readonly Permission[];
} = {
  side: ['sell', 'buy'],
  port: ['home', 'away'],
  permission: ['land', 'store', 'trade'],
};

interface NumericRule {
  readonly min: number;
  readonly max: number;
  /** Steps per unit: 100 means two decimals. */
  readonly scale: number;
  /** Largest believable measurement; anything above is a faulty reading. */
  readonly readingMax: number;
}

/**
 * Accepted thresholds. `max * scale` stays well below 2^53, so every step is
 * distinguishable and `noise` remains far smaller than one step.
 */
export const NUMERIC_RULES: { readonly [F in NumericField]: NumericRule } = {
  minimumPercent: { min: 0, max: 100, scale: 100, readingMax: 100 },
  ceiling: { min: 0, max: 1e9, scale: 100, readingMax: Number.MAX_VALUE },
  limit: { min: 0, max: 1e9, scale: 10_000, readingMax: Number.MAX_VALUE },
  floor: { min: 0, max: 1e9, scale: 1_000, readingMax: Number.MAX_VALUE },
  radius: { min: 0.001, max: 1e6, scale: 1_000, readingMax: Number.MAX_VALUE },
};

const RESOURCE_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

/**
 * Float error tolerated around `value`: a millionth of a step, plus a few units
 * in the last place for large magnitudes.
 */
function noise(value: number, scale: number): number {
  return 1e-6 / scale + 8 * Number.EPSILON * Math.abs(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * What a check is about, regardless of its threshold. Two checks with the same
 * identity cannot be stacked. Also suitable as a stable list key.
 */
export function checkIdentity(check: GateCheck): string {
  switch (check.kind) {
    case 'price':
      return `price:${check.side}:${check.resource}`;
    case 'stock':
      return `stock:${check.port}:${check.resource}`;
    case 'rights':
      return `rights:${check.permission}`;
    default:
      return check.kind;
  }
}

// --- Validation -------------------------------------------------------------

export type FieldIssueCode =
  | 'missing'
  | 'invalid_choice'
  | 'invalid_resource'
  | 'not_number'
  | 'out_of_range'
  | 'too_precise';

export type CheckIssue =
  | { readonly code: 'not_array' | 'too_many' | 'unreadable'; readonly path: readonly [] }
  | { readonly code: 'not_object'; readonly path: readonly [index: number] }
  | { readonly code: 'unknown_key'; readonly path: readonly [index: number]; readonly key: string }
  | {
      readonly code: 'duplicate';
      readonly path: readonly [index: number];
      readonly firstIndex: number;
    }
  | { readonly code: FieldIssueCode; readonly path: readonly [index: number, field: CheckField] };

export type ChecksValidation =
  | { readonly ok: true; readonly checks: readonly GateCheck[] }
  | { readonly ok: false; readonly issues: readonly CheckIssue[] };

type ParsedField =
  | { readonly ok: true; readonly value: string | number }
  | { readonly ok: false; readonly code: FieldIssueCode };

/**
 * Copies the own data properties of a plain object. Returns null for anything
 * else: arrays, class instances, inherited fields or accessors.
 */
function readPlainObject(value: unknown): ReadonlyMap<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  // Comparing depth rather than identity also accepts objects from other realms.
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== null && Object.getPrototypeOf(prototype) !== null) return null;

  const fields = new Map<string, unknown>();
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Reflect.getOwnPropertyDescriptor(value, key);
    if (descriptor === undefined || !('value' in descriptor)) return null;
    fields.set(String(key), descriptor.value);
  }
  return fields;
}

function isCheckKind(value: unknown): value is CheckKind {
  return typeof value === 'string' && Object.hasOwn(KIND_FIELDS, value);
}

/** Snaps float noise onto the field's grid and rejects genuine extra decimals. */
function parseNumber(raw: unknown, rule: NumericRule): ParsedField {
  if (!isFiniteNumber(raw)) return { ok: false, code: 'not_number' };
  const tolerance = noise(raw, rule.scale);
  if (raw < rule.min - tolerance || raw > rule.max + tolerance) {
    return { ok: false, code: 'out_of_range' };
  }
  const steps = Math.round(raw * rule.scale);
  const value = steps === 0 ? 0 : steps / rule.scale; // Also turns -0 into 0.
  if (Math.abs(raw - value) > tolerance) return { ok: false, code: 'too_precise' };
  return { ok: true, value };
}

function parseField(field: DetailField, raw: unknown): ParsedField {
  if (raw === undefined) return { ok: false, code: 'missing' };
  switch (field) {
    case 'resource':
      return typeof raw === 'string' && raw.length <= MAX_RESOURCE_LENGTH && RESOURCE_PATTERN.test(raw)
        ? { ok: true, value: raw }
        : { ok: false, code: 'invalid_resource' };
    case 'side':
    case 'port':
    case 'permission': {
      const choices: readonly string[] = CHOICES[field];
      return typeof raw === 'string' && choices.includes(raw)
        ? { ok: true, value: raw }
        : { ok: false, code: 'invalid_choice' };
    }
    default:
      return parseNumber(raw, NUMERIC_RULES[field]);
  }
}

/** Returns the canonical check, or null after recording at least one issue. */
function parseCheck(raw: unknown, index: number, issues: CheckIssue[]): GateCheck | null {
  const source = readPlainObject(raw);
  if (source === null) {
    issues.push({ code: 'not_object', path: [index] });
    return null;
  }

  const kind = source.get('kind');
  if (!isCheckKind(kind)) {
    const code = kind === undefined ? 'missing' : 'invalid_choice';
    issues.push({ code, path: [index, 'kind'] });
    return null;
  }

  const issuesBefore = issues.length;
  const fields: readonly DetailField[] = KIND_FIELDS[kind];
  const allowed: readonly string[] = ['kind', ...fields];

  // One unknown key is enough to reject; this keeps the issue list bounded.
  for (const key of source.keys()) {
    if (!allowed.includes(key)) {
      issues.push({ code: 'unknown_key', path: [index], key: key.slice(0, 64) });
      break;
    }
  }

  const canonical: Record<string, string | number> = { kind };
  for (const field of fields) {
    const parsed = parseField(field, source.get(field));
    if (parsed.ok) canonical[field] = parsed.value;
    else issues.push({ code: parsed.code, path: [index, field] });
  }

  // Sound cast: every field KIND_FIELDS lists for this kind was parsed above.
  return issues.length === issuesBefore ? (canonical as unknown as GateCheck) : null;
}

/**
 * Validates untrusted input. Never throws and never mutates `raw`.
 *
 * Canonical checks are fresh objects with a fixed key order and numbers snapped
 * to their grid. The author's order is kept, since it is the order players see.
 */
export function validateChecks(raw: unknown): ChecksValidation {
  try {
    if (!Array.isArray(raw)) return { ok: false, issues: [{ code: 'not_array', path: [] }] };
    const entries: readonly unknown[] = raw;
    if (entries.length > MAX_CHECKS) {
      return { ok: false, issues: [{ code: 'too_many', path: [] }] };
    }

    const checks: GateCheck[] = [];
    const issues: CheckIssue[] = [];
    const firstIndexes = new Map<string, number>();
    // An indexed loop also visits the holes of a sparse array.
    for (let index = 0; index < entries.length; index += 1) {
      const check = parseCheck(entries[index], index, issues);
      if (check === null) continue;
      const identity = checkIdentity(check);
      const firstIndex = firstIndexes.get(identity);
      if (firstIndex !== undefined) {
        issues.push({ code: 'duplicate', path: [index], firstIndex });
        continue;
      }
      firstIndexes.set(identity, index);
      checks.push(check);
    }
    return issues.length === 0 ? { ok: true, checks } : { ok: false, issues };
  } catch {
    // Only exotic objects, such as proxies with throwing traps, get here.
    return { ok: false, issues: [{ code: 'unreadable', path: [] }] };
  }
}

// --- Facts ------------------------------------------------------------------

type Maybe<T> = T | null | undefined;

/** A dated measurement. A null `value` states that it is explicitly unknown. */
export interface Reading<T> {
  readonly value: T | null;
  readonly observedAtMs: number;
}

export interface ContactScan {
  /** Distance to the closest contact; null means the scan found none. */
  readonly nearestContact: number | null;
  /** Radius the scan really covered, in the same unit as `quiet.radius`. */
  readonly scannedRadius: number;
}

export type ResourceReadings = Readonly<Record<string, Maybe<Reading<number>>>>;

/**
 * Everything known at decision time. Omitted or null entries are unknown.
 * Entries must be own properties: inherited ones are ignored.
 */
export interface FlightFacts {
  readonly nowMs: number;
  /** Oldest acceptable reading, inclusive. */
  readonly maxAgeMs: number;
  /** Levels in percent, from 0 to 100. */
  readonly gauges?: Maybe<Readonly<Partial<Record<GaugeKind, Maybe<Reading<number>>>>>>;
  readonly toll?: Maybe<Reading<number>>;
  /** Unit prices from the ship's side: `sell` is received, `buy` is paid. */
  readonly prices?: Maybe<Readonly<Partial<Record<TradeSide, Maybe<ResourceReadings>>>>>;
  readonly stock?: Maybe<Readonly<Partial<Record<Port, Maybe<ResourceReadings>>>>>;
  readonly quiet?: Maybe<Reading<ContactScan>>;
  readonly rights?: Maybe<Readonly<Partial<Record<Permission, Maybe<Reading<boolean>>>>>>;
}

/** How far ahead of `nowMs` a reading may be dated before it is distrusted. */
export const CLOCK_SKEW_MS = 1_000;

// --- Evaluation -------------------------------------------------------------

export type CheckStatus = 'ok' | 'blocked' | 'unknown';

/**
 * - `missing`: no reading, or a reading explicitly marked unknown.
 * - `stale`: the reading is older than `maxAgeMs`.
 * - `invalid`: the reading is malformed, impossible or dated in the future.
 * - `out_of_scan`: no contact inside the radius, but the scan was too short.
 */
export type UnknownReason = 'missing' | 'stale' | 'invalid' | 'out_of_scan';

type Outcome<C, M, E> =
  | {
      readonly check: C;
      readonly expected: E;
      readonly status: 'ok' | 'blocked';
      readonly measured: M;
    }
  | {
      readonly check: C;
      readonly expected: E;
      readonly status: 'unknown';
      /** Last value read when it is stale or out of scan, otherwise null. */
      readonly measured: M | null;
      readonly reason: UnknownReason;
    };

type QuietCheck = CheckOf<'quiet'>;
type RightsCheck = CheckOf<'rights'>;
type NumericCheck = Exclude<GateCheck, QuietCheck | RightsCheck>;

export interface NumericExpectation {
  readonly comparison: 'at_least' | 'at_most';
  readonly value: number;
}
export interface QuietExpectation {
  readonly comparison: 'farther_than';
  readonly value: number;
}
export interface RightsExpectation {
  readonly comparison: 'granted';
  readonly value: true;
}

export type NumericResult = Outcome<NumericCheck, number, NumericExpectation>;
export type QuietResult = Outcome<QuietCheck, ContactScan, QuietExpectation>;
export type RightsResult = Outcome<RightsCheck, boolean, RightsExpectation>;
export type CheckResult = NumericResult | QuietResult | RightsResult;

export interface GateReport {
  /** True only when every check is `ok`. An empty list has nothing to refuse. */
  readonly permit: boolean;
  /** Overall status; `blocked` takes precedence over `unknown`. */
  readonly status: CheckStatus;
  /** One result per check, in the order the checks were given. */
  readonly results: readonly CheckResult[];
}

type Observation<T> =
  | { readonly known: true; readonly value: T }
  | { readonly known: false; readonly reason: UnknownReason; readonly last: T | null };

/** Own-property lookup, so a resource named `constructor` finds nothing. */
function own(container: unknown, key: string): unknown {
  if (typeof container !== 'object' || container === null) return undefined;
  return Object.hasOwn(container, key) ? (container as Record<string, unknown>)[key] : undefined;
}

/** Finds, parses and dates a reading. `parse` returns null for a bad value. */
function observe<T>(
  facts: FlightFacts,
  path: readonly string[],
  parse: (raw: unknown) => T | null,
): Observation<T> {
  const unknown = (reason: UnknownReason, last: T | null = null): Observation<T> => ({
    known: false,
    reason,
    last,
  });

  let reading: unknown = facts;
  for (const key of path) reading = own(reading, key);
  if (reading === undefined || reading === null) return unknown('missing');
  if (typeof reading !== 'object') return unknown('invalid');

  const raw = own(reading, 'value');
  if (raw === undefined || raw === null) return unknown('missing');
  const value = parse(raw);
  if (value === null) return unknown('invalid');

  const now = own(facts, 'nowMs');
  const maxAge = own(facts, 'maxAgeMs');
  const observedAt = own(reading, 'observedAtMs');
  if (!isFiniteNumber(now) || !isFiniteNumber(maxAge) || !isFiniteNumber(observedAt)) {
    return unknown('invalid');
  }
  const age = now - observedAt;
  if (maxAge < 0 || age < -CLOCK_SKEW_MS) return unknown('invalid');
  if (age > maxAge) return unknown('stale', value);
  return { known: true, value };
}

function parseMeasure(raw: unknown, rule: NumericRule): number | null {
  if (!isFiniteNumber(raw)) return null;
  const tolerance = noise(raw, rule.scale);
  return raw >= -tolerance && raw - rule.readingMax <= tolerance ? raw : null;
}

function parseScan(raw: unknown): ContactScan | null {
  const scannedRadius = parseMeasure(own(raw, 'scannedRadius'), NUMERIC_RULES.radius);
  if (scannedRadius === null) return null;
  // Only an explicit null means "no contact"; an absent field is a faulty scan.
  const contact = own(raw, 'nearestContact');
  if (contact === null) return { nearestContact: null, scannedRadius };
  const nearestContact = parseMeasure(contact, NUMERIC_RULES.radius);
  return nearestContact === null ? null : { nearestContact, scannedRadius };
}

function parseFlag(raw: unknown): boolean | null {
  return typeof raw === 'boolean' ? raw : null;
}

function judge<C, M, E>(
  check: C,
  expected: E,
  observation: Observation<M>,
  passes: (measured: M) => boolean,
): Outcome<C, M, E> {
  if (!observation.known) {
    const { last, reason } = observation;
    return { check, expected, status: 'unknown', measured: last, reason };
  }
  const measured = observation.value;
  return { check, expected, status: passes(measured) ? 'ok' : 'blocked', measured };
}

function judgeNumber(
  check: NumericCheck,
  facts: FlightFacts,
  path: readonly string[],
  field: NumericField,
  expected: NumericExpectation,
): NumericResult {
  const rule = NUMERIC_RULES[field];
  const tolerance = noise(expected.value, rule.scale);
  return judge(
    check,
    expected,
    observe(facts, path, (raw) => parseMeasure(raw, rule)),
    (measured) =>
      expected.comparison === 'at_least'
        ? measured >= expected.value - tolerance
        : measured <= expected.value + tolerance,
  );
}

/** A contact exactly on the radius counts as inside, float noise included. */
function judgeQuiet(check: QuietCheck, facts: FlightFacts): QuietResult {
  const { radius } = check;
  const tolerance = noise(radius, NUMERIC_RULES.radius.scale);
  const isClear = ({ nearestContact }: ContactScan): boolean =>
    nearestContact === null || nearestContact > radius + tolerance;

  let observation = observe(facts, ['quiet'], parseScan);
  if (observation.known) {
    const scan = observation.value;
    // A short scan can prove an intrusion, but never that the area is quiet.
    if (isClear(scan) && !(scan.scannedRadius >= radius - tolerance)) {
      observation = { known: false, reason: 'out_of_scan', last: scan };
    }
  }
  return judge(check, { comparison: 'farther_than', value: radius }, observation, isClear);
}

function evaluateCheck(check: GateCheck, facts: FlightFacts): CheckResult {
  switch (check.kind) {
    case 'fuel':
    case 'food':
    case 'water':
    case 'oxygen':
    case 'hull':
      return judgeNumber(check, facts, ['gauges', check.kind], 'minimumPercent', {
        comparison: 'at_least',
        value: check.minimumPercent,
      });
    case 'toll':
      return judgeNumber(check, facts, ['toll'], 'ceiling', {
        comparison: 'at_most',
        value: check.ceiling,
      });
    case 'price':
      return judgeNumber(check, facts, ['prices', check.side, check.resource], 'limit', {
        comparison: check.side === 'sell' ? 'at_least' : 'at_most',
        value: check.limit,
      });
    case 'stock':
      return judgeNumber(check, facts, ['stock', check.port, check.resource], 'floor', {
        comparison: 'at_least',
        value: check.floor,
      });
    case 'quiet':
      return judgeQuiet(check, facts);
    case 'rights':
      return judge(
        check,
        { comparison: 'granted', value: true } as const,
        observe(facts, ['rights', check.permission], parseFlag),
        (granted) => granted,
      );
    default: {
      const unsupported: never = check;
      throw new TypeError(`Unsupported check: ${JSON.stringify(unsupported)}`);
    }
  }
}

/**
 * Measures every check against the facts. All checks must hold, and all are
 * reported even when an earlier one fails.
 *
 * `checks` must come from `validateChecks`; an unsupported kind throws rather
 * than being skipped.
 */
export function evaluateChecks(checks: readonly GateCheck[], facts: FlightFacts): GateReport {
  const results = checks.map((check) => evaluateCheck(check, facts));
  let status: CheckStatus = 'ok';
  if (results.some((result) => result.status === 'blocked')) status = 'blocked';
  else if (results.some((result) => result.status === 'unknown')) status = 'unknown';
  return { permit: status === 'ok', status, results };
}

// --- Wording ----------------------------------------------------------------

export type Language = 'en' | 'fr';

const NUMBER_FORMATS: { readonly [L in Language]: Intl.NumberFormat } = {
  en: new Intl.NumberFormat('en', { maximumFractionDigits: 4 }),
  fr: new Intl.NumberFormat('fr', { maximumFractionDigits: 4 }),
};

const GAUGE_NAMES: { readonly [L in Language]: { readonly [K in GaugeKind]: string } } = {
  en: { fuel: 'Fuel', food: 'Food', water: 'Water', oxygen: 'Oxygen', hull: 'Hull' },
  fr: { fuel: 'Carburant', food: 'Vivres', water: 'Eau', oxygen: 'Oxygène', hull: 'Coque' },
};

const RIGHTS_NAMES: { readonly [L in Language]: { readonly [P in Permission]: string } } = {
  en: {
    land: 'Landing rights granted',
    store: 'Storage rights granted',
    trade: 'Trading rights granted',
  },
  fr: {
    land: 'Droit d’atterrir accordé',
    store: 'Droit d’entreposer accordé',
    trade: 'Droit de commercer accordé',
  },
};

/**
 * Short plain-text wording of a check. It relies on neither symbols nor colour,
 * so it can serve directly as an accessible label. Resources take their name in
 * the language of the sentence unless `resourceName` words them otherwise.
 */
export function describeCheck(
  check: GateCheck,
  language: Language,
  resourceName: (resource: string) => string = (resource) => term(language, resource),
): string {
  const french = language === 'fr';
  const format = (value: number): string => NUMBER_FORMATS[language].format(value);
  switch (check.kind) {
    case 'toll':
      return french
        ? `Péage\u00a0: au plus ${format(check.ceiling)}`
        : `Toll: at most ${format(check.ceiling)}`;
    case 'price': {
      const name = resourceName(check.resource);
      const limit = format(check.limit);
      if (check.side === 'sell') {
        return french ? `Vente (${name})\u00a0: au moins ${limit}` : `Sell ${name}: at least ${limit}`;
      }
      return french ? `Achat (${name})\u00a0: au plus ${limit}` : `Buy ${name}: at most ${limit}`;
    }
    case 'stock': {
      const name = resourceName(check.resource);
      const floor = format(check.floor);
      if (french) {
        const port = check.port === 'home' ? 'au port d’attache' : 'au port distant';
        return `Stock ${port}\u00a0: au moins ${floor} (${name})`;
      }
      return `${check.port === 'home' ? 'Home' : 'Away'} port stock: at least ${floor} ${name}`;
    }
    case 'quiet':
      return french
        ? `Aucun contact dans un rayon de ${format(check.radius)}`
        : `No contact within a radius of ${format(check.radius)}`;
    case 'rights':
      return RIGHTS_NAMES[language][check.permission];
    default: {
      const name = GAUGE_NAMES[language][check.kind];
      const percent = format(check.minimumPercent);
      return french ? `${name}\u00a0: au moins ${percent}\u00a0%` : `${name}: at least ${percent}%`;
    }
  }
}
