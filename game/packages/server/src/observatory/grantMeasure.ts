/** @spec docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/**
 * End-of-campaign reconciliation of planetary grants.
 *
 * An awarded statement issues 1 or 5 new worlds in one atomic entry. For each of
 * those worlds this module requires exactly one title and exactly one journal
 * observation, in the same realm, at the same instant, with the same initial
 * masses. A dossier is accepted whole or rejected whole.
 *
 * Identifiers are local to a realm, so every lookup is keyed by realm and id.
 * Everything here is pure: no clock, no I/O, no mutation of the input, and a
 * result that does not depend on the order of the input lists.
 */

export type GrantState = 'pending' | 'cancelled' | 'expired' | 'awarded';

export type Quantities = Readonly<Record<string, number>>;

export interface GrantStatement {
  readonly id: string;
  readonly owner: string;
  readonly realm: string;
  /** Instant of the atomic entry, in the same unit as titles and journal. */
  readonly at: number;
  readonly state: GrantState;
  readonly count: 1 | 5;
  readonly worldIds: readonly string[];
}

export interface GrantTitle {
  /** World identifier. */
  readonly id: string;
  readonly at: number;
  readonly realm: string;
  /** Identifier of the statement that issued the world. */
  readonly docket: string;
  /** Masses physically injected at creation, never what remains today. */
  readonly initial: Quantities;
}

export interface JournalObservation {
  /** World identifier. */
  readonly id: string;
  readonly at: number;
  readonly realm: string;
  readonly deposits: Quantities;
}

export interface GrantCampaign {
  readonly statements: readonly GrantStatement[];
  readonly titles: readonly GrantTitle[];
  readonly journal: readonly JournalObservation[];
}

/**
 * Largest accepted gap per resource, in the unit of the masses. It is absolute
 * on purpose: a relative bound would let a slightly mined planet pass as new.
 */
export const QUANTITY_TOLERANCE = 1e-8;

/** Keeps every sum finite, even over millions of quantities. */
const MAX_QUANTITY = 1e290;

export const GRANT_ISSUE_CODES = [
  /** A statement field is missing or outside its domain. */
  'statement-invalid',
  /** Several statements share one realm and id. */
  'statement-duplicate',
  /** The owner is missing or blank. */
  'account-invalid',
  /** Statements sharing one realm and id name different owners. */
  'account-conflict',
  /** The number of listed worlds differs from the announced count. */
  'pack-size',
  /** One statement lists the same world more than once. */
  'pack-repeat',
  /** A pending, cancelled or expired statement lists worlds. */
  'unawarded-worlds',
  /** Several awarded dossiers list the same world. */
  'world-claimed-twice',
  /** Some worlds of an awarded pack match, but not all of them. */
  'partial-award',
  'title-invalid',
  'title-missing',
  'title-duplicate',
  /** The expected title exists only in another realm. */
  'title-wrong-realm',
  /** The title of a granted world names another dossier. */
  'title-wrong-docket',
  'title-time-shift',
  /** The title names a dossier that does not exist in its realm. */
  'title-unknown-docket',
  /** The title names a pending, cancelled or expired dossier. */
  'title-unawarded',
  /** The title names an awarded dossier that does not list its world. */
  'title-unlisted',
  'journal-invalid',
  'journal-missing',
  'journal-duplicate',
  /** The expected observation exists only in another realm. */
  'journal-wrong-realm',
  'journal-time-shift',
  /** Title and journal disagree on at least one resource. */
  'mass-mismatch',
] as const;

export type GrantIssueCode = (typeof GRANT_ISSUE_CODES)[number];

/** Identifying detail for investigators. Never publish it: see safeGrantReport. */
export interface GrantIssue {
  readonly code: GrantIssueCode;
  readonly realm: string | null;
  readonly docket: string | null;
  readonly world: string | null;
}

/** `nothing-awarded` is not a success: there was no grant to verify. */
export type GrantVerdict = 'reconciled' | 'rejected' | 'nothing-awarded';

/** total = reconciled + inactive + rejected */
export interface DossierTally {
  readonly total: number;
  readonly reconciled: number;
  /** Sound dossiers that were never awarded. */
  readonly inactive: number;
  readonly rejected: number;
}

/** promised = reconciled + rejected. A rejected dossier rejects all its worlds. */
export interface WorldTally {
  readonly promised: number;
  readonly reconciled: number;
  readonly rejected: number;
}

/** total = granted + free + disputed + invalid, counted in observations. */
export interface JournalTally {
  readonly total: number;
  /** Observations of a world listed by an awarded dossier, matching or not. */
  readonly granted: number;
  /** Ordinary worlds unrelated to any grant. They are not a fault. */
  readonly free: number;
  /** Unlisted worlds tied to a faulty title, dossier or realm. */
  readonly disputed: number;
  readonly invalid: number;
}

/** Sums over reconciled dossiers only, all resources together. */
export interface QuantityTally {
  readonly granted: number;
  readonly journaled: number;
  /** Sum of journal minus title, resource by resource. */
  readonly residual: number;
  /** Largest absolute gap on one resource, at most QUANTITY_TOLERANCE. */
  readonly largestDrift: number;
}

export interface GrantInspection {
  readonly verdict: GrantVerdict;
  readonly dossiers: DossierTally;
  readonly worlds: WorldTally;
  readonly titles: number;
  readonly journal: JournalTally;
  readonly quantities: QuantityTally;
  /** Sorted by realm, docket, world, then code. */
  readonly issues: readonly GrantIssue[];
}

export interface SafeGrantReport {
  readonly verdict: GrantVerdict;
  readonly dossiers: DossierTally;
  readonly worlds: WorldTally;
  readonly titles: number;
  readonly journal: JournalTally;
  readonly quantities: QuantityTally & { readonly tolerance: number };
  /** Every code is present, including those at zero. */
  readonly issues: Readonly<Record<GrantIssueCode, number>>;
}

interface Dossier {
  readonly realm: string;
  readonly docket: string;
  readonly owners: Set<string>;
  /** Distinct worlds listed by awarded statements. */
  readonly worlds: Set<string>;
  statements: number;
  awarded: boolean;
  /** At least one statement is malformed, so its worlds cannot be judged. */
  unreadable: boolean;
  faulty: boolean;
  promised: number;
  /** Meaningful only when the dossier has a single readable statement. */
  at: number;
}

interface TitleRecord {
  readonly docket: string;
  readonly at: number;
  readonly initial: Quantities;
}

interface JournalRecord {
  readonly at: number;
  readonly deposits: Quantities;
}

/** What is filed for one world. `record` is null when ambiguous or malformed. */
interface Slot<T> {
  entries: number;
  record: T | null;
}

interface JournalReference {
  readonly worldKey: string;
  readonly strayKey: string;
}

interface WorldMatch {
  readonly initial: Quantities;
  readonly deposits: Quantities;
  readonly gaps: readonly number[];
}

interface Survey {
  readonly issues: GrantIssue[];
  readonly dossiers: Map<string, Dossier>;
  /** Statements that cannot be attached to any dossier. */
  unidentified: number;
  /** World key to number of awarded dossiers listing it. */
  readonly claims: Map<string, number>;
  /** World keys listed by statements that were not awarded. */
  readonly unawardedWorlds: Set<string>;
  readonly titles: Map<string, Slot<TitleRecord>>;
  /** World and docket of titles whose world is not granted in their realm. */
  readonly strayTitles: Set<string>;
  readonly journal: Map<string, Slot<JournalRecord>>;
  readonly journalReferences: JournalReference[];
  /** World and instant of observations not granted in their realm. */
  readonly strayJournal: Set<string>;
  /** Stray observations recognised as belonging to another realm. */
  readonly misplacedJournal: Set<string>;
}

/**
 * Reconciles statements, titles and journal. Malformed records are reported as
 * issues, never thrown. Runs in linear time, plus sorting.
 */
export function inspectGrants(campaign: GrantCampaign): GrantInspection {
  const survey: Survey = {
    issues: [],
    dossiers: new Map(),
    unidentified: 0,
    claims: new Map(),
    unawardedWorlds: new Set(),
    titles: new Map(),
    strayTitles: new Set(),
    journal: new Map(),
    journalReferences: [],
    strayJournal: new Set(),
    misplacedJournal: new Set(),
  };

  // Each step relies on the previous one: titles need the claims, and dossiers
  // can only be judged once every title and observation is filed.
  for (const statement of campaign.statements) fileStatement(survey, statement);
  for (const dossier of survey.dossiers.values()) registerClaims(survey, dossier);
  for (const title of campaign.titles) fileTitle(survey, title);
  for (const observation of campaign.journal) fileObservation(survey, observation);

  let reconciledDossiers = 0;
  let inactiveDossiers = 0;
  let promisedWorlds = 0;
  let reconciledWorlds = 0;
  const granted: number[] = [];
  const journaled: number[] = [];
  const gaps: number[] = [];

  for (const dossier of survey.dossiers.values()) {
    if (!dossier.awarded) {
      if (!dossier.faulty) inactiveDossiers += 1;
      continue;
    }
    promisedWorlds += dossier.promised;
    const matches = reconcileDossier(survey, dossier);
    if (matches === null) continue;
    reconciledDossiers += 1;
    reconciledWorlds += matches.length;
    for (const match of matches) {
      for (const quantity of Object.values(match.initial)) granted.push(quantity);
      for (const quantity of Object.values(match.deposits)) journaled.push(quantity);
      for (const gap of match.gaps) gaps.push(gap);
    }
  }

  const totalDossiers = survey.dossiers.size + survey.unidentified;
  survey.issues.sort(compareIssues);

  return {
    verdict:
      survey.issues.length > 0 ? 'rejected' : reconciledDossiers > 0 ? 'reconciled' : 'nothing-awarded',
    dossiers: {
      total: totalDossiers,
      reconciled: reconciledDossiers,
      inactive: inactiveDossiers,
      rejected: totalDossiers - reconciledDossiers - inactiveDossiers,
    },
    worlds: {
      promised: promisedWorlds,
      reconciled: reconciledWorlds,
      rejected: promisedWorlds - reconciledWorlds,
    },
    titles: campaign.titles.length,
    journal: tallyJournal(survey, campaign.journal.length),
    quantities: {
      granted: compensatedSum(granted),
      journaled: compensatedSum(journaled),
      residual: compensatedSum(gaps),
      largestDrift: largestMagnitude(gaps),
    },
    issues: survey.issues,
  };
}

/**
 * Reduces an inspection to totals that name no realm, dossier, owner, world,
 * resource or instant. Fields are copied one by one so that a field added to
 * the inspection later cannot leak by default.
 */
export function safeGrantReport(inspection: GrantInspection): SafeGrantReport {
  const { dossiers, worlds, journal, quantities } = inspection;
  const issues = Object.fromEntries(GRANT_ISSUE_CODES.map((code) => [code, 0])) as Record<
    GrantIssueCode,
    number
  >;
  for (const issue of inspection.issues) issues[issue.code] += 1;

  return {
    verdict: inspection.verdict,
    dossiers: {
      total: dossiers.total,
      reconciled: dossiers.reconciled,
      inactive: dossiers.inactive,
      rejected: dossiers.rejected,
    },
    worlds: {
      promised: worlds.promised,
      reconciled: worlds.reconciled,
      rejected: worlds.rejected,
    },
    titles: inspection.titles,
    journal: {
      total: journal.total,
      granted: journal.granted,
      free: journal.free,
      disputed: journal.disputed,
      invalid: journal.invalid,
    },
    quantities: {
      tolerance: QUANTITY_TOLERANCE,
      granted: quantities.granted,
      journaled: quantities.journaled,
      residual: quantities.residual,
      largestDrift: quantities.largestDrift,
    },
    issues,
  };
}

function fileStatement(survey: Survey, statement: unknown): void {
  const realm = readText(statement, 'realm');
  const docket = readText(statement, 'id');
  const owner = readText(statement, 'owner');
  const at = readInstant(statement);
  const state = readState(statement);
  const count = readCount(statement);
  const listed = readWorldIds(statement);
  const malformed =
    realm === null ||
    docket === null ||
    at === null ||
    state === null ||
    count === null ||
    listed === null;

  if (malformed) report(survey, 'statement-invalid', realm, docket, null);
  if (owner === null) report(survey, 'account-invalid', realm, docket, null);
  if (realm === null || docket === null) {
    survey.unidentified += 1;
    return;
  }

  const dossier = openDossier(survey, realm, docket);
  dossier.statements += 1;
  if (malformed) dossier.unreadable = true;
  if (malformed || owner === null) dossier.faulty = true;
  if (owner !== null) dossier.owners.add(owner);
  if (at !== null) dossier.at = at;

  const worlds = new Set(listed ?? []);
  if (state === 'awarded') {
    dossier.awarded = true;
    for (const world of worlds) dossier.worlds.add(world);
    dossier.promised = Math.max(dossier.promised, count ?? 0, dossier.worlds.size);
    if (count !== null && listed !== null) {
      if (listed.length !== count) {
        dossier.faulty = true;
        report(survey, 'pack-size', realm, docket, null);
      }
      if (listed.length !== worlds.size) {
        dossier.faulty = true;
        report(survey, 'pack-repeat', realm, docket, null);
      }
    }
    return;
  }

  if (worlds.size === 0) return;
  for (const world of worlds) survey.unawardedWorlds.add(compositeKey(realm, world));
  if (state !== null) {
    dossier.faulty = true;
    report(survey, 'unawarded-worlds', realm, docket, null);
  }
}

function openDossier(survey: Survey, realm: string, docket: string): Dossier {
  const dossierKey = compositeKey(realm, docket);
  const known = survey.dossiers.get(dossierKey);
  if (known !== undefined) return known;
  const dossier: Dossier = {
    realm,
    docket,
    owners: new Set(),
    worlds: new Set(),
    statements: 0,
    awarded: false,
    unreadable: false,
    faulty: false,
    promised: 0,
    at: 0,
  };
  survey.dossiers.set(dossierKey, dossier);
  return dossier;
}

function registerClaims(survey: Survey, dossier: Dossier): void {
  if (dossier.statements > 1) {
    dossier.faulty = true;
    report(survey, 'statement-duplicate', dossier.realm, dossier.docket, null);
    if (dossier.owners.size > 1) {
      report(survey, 'account-conflict', dossier.realm, dossier.docket, null);
    }
  }
  for (const world of dossier.worlds) {
    const worldKey = compositeKey(dossier.realm, world);
    survey.claims.set(worldKey, (survey.claims.get(worldKey) ?? 0) + 1);
  }
}

function fileTitle(survey: Survey, title: unknown): void {
  const realm = readText(title, 'realm');
  const world = readText(title, 'id');
  const docket = readText(title, 'docket');
  const at = readInstant(title);
  const initial = readQuantities(title, 'initial');
  // Without any mass, a title would match an empty observation and prove nothing.
  const record: TitleRecord | null =
    docket !== null && at !== null && initial !== null && hasMass(initial)
      ? { docket, at, initial }
      : null;

  if (record === null || realm === null || world === null) {
    report(survey, 'title-invalid', realm, docket, world);
  }
  if (realm === null || world === null) return;

  const worldKey = compositeKey(realm, world);
  fileRecord(survey.titles, worldKey, record);
  // Titles of granted worlds are judged with their dossier.
  if (docket === null || survey.claims.has(worldKey)) return;

  survey.strayTitles.add(compositeKey(world, docket));
  const dossier = survey.dossiers.get(compositeKey(realm, docket));
  if (dossier === undefined) {
    report(survey, 'title-unknown-docket', realm, docket, world);
  } else if (!dossier.unreadable) {
    dossier.faulty = true;
    report(survey, dossier.awarded ? 'title-unlisted' : 'title-unawarded', realm, docket, world);
  }
}

function fileObservation(survey: Survey, observation: unknown): void {
  const realm = readText(observation, 'realm');
  const world = readText(observation, 'id');
  const at = readInstant(observation);
  const deposits = readQuantities(observation, 'deposits');
  const record: JournalRecord | null = at !== null && deposits !== null ? { at, deposits } : null;

  if (record === null || realm === null || world === null) {
    report(survey, 'journal-invalid', realm, null, world);
  }
  if (realm === null || world === null) return;

  const worldKey = compositeKey(realm, world);
  fileRecord(survey.journal, worldKey, record);
  if (record === null) return;

  const strayKey = compositeKey(world, String(record.at));
  survey.journalReferences.push({ worldKey, strayKey });
  if (!survey.claims.has(worldKey)) survey.strayJournal.add(strayKey);
}

function fileRecord<T>(index: Map<string, Slot<T>>, worldKey: string, record: T | null): void {
  const slot = index.get(worldKey);
  if (slot === undefined) {
    index.set(worldKey, { entries: 1, record });
    return;
  }
  // Choosing between competing records would depend on input order.
  slot.entries += 1;
  slot.record = null;
}

/** Returns the matches of an accepted dossier, or null when it is rejected. */
function reconcileDossier(survey: Survey, dossier: Dossier): readonly WorldMatch[] | null {
  if (dossier.statements > 1 || dossier.unreadable) return null;

  const matches: WorldMatch[] = [];
  for (const world of dossier.worlds) {
    const match = reconcileWorld(survey, dossier, world);
    if (match !== null) matches.push(match);
  }
  if (matches.length < dossier.promised) {
    if (matches.length > 0) {
      report(survey, 'partial-award', dossier.realm, dossier.docket, null);
    }
    return null;
  }
  return dossier.faulty ? null : matches;
}

function reconcileWorld(survey: Survey, dossier: Dossier, world: string): WorldMatch | null {
  const { realm, docket, at } = dossier;
  const worldKey = compositeKey(realm, world);
  const issuesBefore = survey.issues.length;
  const reject = (code: GrantIssueCode): void => report(survey, code, realm, docket, world);

  if ((survey.claims.get(worldKey) ?? 0) > 1) {
    reject('world-claimed-twice');
    return null;
  }

  // A malformed record was reported when filed: it is present, so not missing.
  const titleSlot = survey.titles.get(worldKey);
  const title = titleSlot?.record ?? null;
  if (titleSlot === undefined) {
    const elsewhere = survey.strayTitles.has(compositeKey(world, docket));
    reject(elsewhere ? 'title-wrong-realm' : 'title-missing');
  } else if (titleSlot.entries > 1) {
    reject('title-duplicate');
  }
  if (title !== null) {
    if (title.docket !== docket) reject('title-wrong-docket');
    if (title.at !== at) reject('title-time-shift');
  }

  const journalSlot = survey.journal.get(worldKey);
  const entry = journalSlot?.record ?? null;
  if (journalSlot === undefined) {
    const strayKey = compositeKey(world, String(at));
    if (survey.strayJournal.has(strayKey)) {
      survey.misplacedJournal.add(strayKey);
      reject('journal-wrong-realm');
    } else {
      reject('journal-missing');
    }
  } else if (journalSlot.entries > 1) {
    reject('journal-duplicate');
  }
  if (entry !== null && entry.at !== at) reject('journal-time-shift');

  if (title === null || entry === null) return null;
  const gaps = quantityGaps(title.initial, entry.deposits);
  if (largestMagnitude(gaps) > QUANTITY_TOLERANCE) reject('mass-mismatch');

  return survey.issues.length > issuesBefore
    ? null
    : { initial: title.initial, deposits: entry.deposits, gaps };
}

function tallyJournal(survey: Survey, total: number): JournalTally {
  let granted = 0;
  let free = 0;
  let disputed = 0;
  for (const { worldKey, strayKey } of survey.journalReferences) {
    if (survey.claims.has(worldKey)) {
      granted += 1;
    } else if (
      survey.unawardedWorlds.has(worldKey) ||
      survey.titles.has(worldKey) ||
      survey.misplacedJournal.has(strayKey)
    ) {
      disputed += 1;
    } else {
      free += 1;
    }
  }
  return { total, granted, free, disputed, invalid: total - survey.journalReferences.length };
}

function report(
  survey: Survey,
  code: GrantIssueCode,
  realm: string | null,
  docket: string | null,
  world: string | null,
): void {
  survey.issues.push({ code, realm, docket, world });
}

/** The length prefix keeps pairs distinct whatever characters they contain. */
function compositeKey(first: string, second: string): string {
  return `${first.length}:${first}${second}`;
}

function compareIssues(left: GrantIssue, right: GrantIssue): number {
  return (
    compareText(left.realm, right.realm) ||
    compareText(left.docket, right.docket) ||
    compareText(left.world, right.world) ||
    compareText(left.code, right.code)
  );
}

/** Code unit order, independent of the host locale. Null comes first. */
function compareText(left: string | null, right: string | null): number {
  if (left === right) return 0;
  if (left === null) return -1;
  if (right === null) return 1;
  return left < right ? -1 : 1;
}

/** Journal minus title for each resource. An absent resource weighs zero. */
function quantityGaps(initial: Quantities, deposits: Quantities): number[] {
  const gaps: number[] = [];
  for (const [resource, quantity] of Object.entries(initial)) {
    gaps.push(quantityOf(deposits, resource) - quantity);
  }
  for (const [resource, quantity] of Object.entries(deposits)) {
    if (!Object.hasOwn(initial, resource)) gaps.push(quantity);
  }
  return gaps;
}

/** Own properties only, so a resource named `toString` is not found by accident. */
function quantityOf(quantities: Quantities, resource: string): number {
  return Object.hasOwn(quantities, resource) ? (quantities[resource] ?? 0) : 0;
}

function hasMass(quantities: Quantities): boolean {
  return Object.values(quantities).some((quantity) => quantity > 0);
}

function largestMagnitude(values: readonly number[]): number {
  let largest = 0;
  for (const value of values) largest = Math.max(largest, Math.abs(value));
  return largest;
}

/** Neumaier summation over sorted values, so input order cannot alter a bit. */
function compensatedSum(values: readonly number[]): number {
  let sum = 0;
  let compensation = 0;
  for (const value of Float64Array.from(values).sort()) {
    const next = sum + value;
    compensation += Math.abs(sum) >= Math.abs(value) ? sum - next + value : value - next + sum;
    sum = next;
  }
  const total = sum + compensation;
  // Avoids publishing negative zero.
  return total === 0 ? 0 : total;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function isQuantity(value: unknown): value is number {
  // NaN and both infinities fail these comparisons.
  return typeof value === 'number' && value >= 0 && value <= MAX_QUANTITY;
}

function isQuantities(value: unknown): value is Quantities {
  return (
    isRecord(value) &&
    Object.entries(value).every(([resource, quantity]) => isText(resource) && isQuantity(quantity))
  );
}

function readField(source: unknown, field: string): unknown {
  return isRecord(source) ? source[field] : undefined;
}

function readText(source: unknown, field: string): string | null {
  const value = readField(source, field);
  return isText(value) ? value : null;
}

function readInstant(source: unknown): number | null {
  const value = readField(source, 'at');
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readState(source: unknown): GrantState | null {
  const value = readField(source, 'state');
  return value === 'pending' || value === 'cancelled' || value === 'expired' || value === 'awarded'
    ? value
    : null;
}

function readCount(source: unknown): 1 | 5 | null {
  const value = readField(source, 'count');
  return value === 1 || value === 5 ? value : null;
}

function readWorldIds(source: unknown): readonly string[] | null {
  const value = readField(source, 'worldIds');
  if (!Array.isArray(value)) return null;
  const worlds: string[] = [];
  for (const world of value as readonly unknown[]) {
    if (!isText(world)) return null;
    worlds.push(world);
  }
  return worlds;
}

function readQuantities(source: unknown, field: string): Quantities | null {
  const value = readField(source, field);
  return isQuantities(value) ? value : null;
}
