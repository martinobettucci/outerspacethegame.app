/** @spec docs/BACKLOG.md#O5-6b | docs/GAME_BOOK.md §16 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §3/4/7 | docs/SCHEMA.md §082 | docs/DAT.md §14.21 */
/**
 * Detects which custody receipts a physical hazard touches, and locks them.
 *
 * This module only decides and locks. The caller owns the transaction, applies
 * the returned actions to `custody_receipts` and appends to `custody_events`.
 * The rules are described in Hazards.md.
 */
import type { PoolClient } from 'pg';

export type ReceiptKind = 'world' | 'ship' | 'unit' | 'npc' | 'article' | 'card';
export type ImpactEffect = 'impact' | 'destroy' | 'capture';
export type ImpactAction = 'interrupted' | 'lost' | 'conquered';

export interface Impact {
  /** Game-clock instant of the hazard, in integer epoch milliseconds. */
  readonly atMs: number;
  readonly worldIds?: readonly string[] | undefined;
  readonly shipIds?: readonly string[] | undefined;
  readonly unitIds?: readonly string[] | undefined;
  readonly npcIds?: readonly string[] | undefined;
  /** Loose goods: matches receipts of kind `article` and `card`. */
  readonly itemIds?: readonly string[] | undefined;
  /** Hosts that no longer exist, whatever `effect` says of the listed subjects. */
  readonly destroyedHosts?: readonly string[] | undefined;
  /** Hosts that changed hands, whatever `effect` says of the listed subjects. */
  readonly conqueredHosts?: readonly string[] | undefined;
  /** Damage actually dealt per hit, after shields and misses. */
  readonly damage: number;
  /** What happened to the subjects listed by kind. */
  readonly effect: ImpactEffect;
}

export interface AffectedReceipt {
  readonly id: string;
  readonly action: ImpactAction;
}

/** Bound values of the locking query. Arrays of one group are parallel. */
export interface ImpactPlan {
  readonly atMs: number;
  readonly subjectKinds: readonly ReceiptKind[];
  readonly subjectIds: readonly string[];
  readonly subjectSeverities: readonly number[];
  readonly hostIds: readonly string[];
  readonly hostSeverities: readonly number[];
}

/** Largest accepted length of one id list, duplicates included. */
export const MAX_IDS_PER_LIST = 5_000;
/** Largest accepted sum of all id list lengths, duplicates included. */
export const MAX_IDS_PER_IMPACT = 10_000;

export class InvalidImpactError extends Error {
  readonly field: string;

  constructor(field: string, problem: string) {
    super(`Invalid impact: ${field} ${problem}`);
    this.name = 'InvalidImpactError';
    this.field = field;
  }
}

/**
 * When several causes reach one receipt, the highest severity wins: a destroyed
 * asset can be neither seized nor merely disturbed. The query relies on every
 * severity above `interrupted` being a physical removal.
 */
const SEVERITY = { interrupted: 1, conquered: 2, lost: 3 } as const satisfies Record<ImpactAction, number>;

const ACTION_BY_SEVERITY: ReadonlyMap<unknown, ImpactAction> = new Map<unknown, ImpactAction>([
  [SEVERITY.interrupted, 'interrupted'],
  [SEVERITY.conquered, 'conquered'],
  [SEVERITY.lost, 'lost'],
]);

const LISTED_SUBJECTS = [
  { field: 'worldIds', kinds: ['world'] },
  { field: 'shipIds', kinds: ['ship'] },
  { field: 'unitIds', kinds: ['unit'] },
  { field: 'npcIds', kinds: ['npc'] },
  { field: 'itemIds', kinds: ['article', 'card'] },
] as const;

const AFFECTED_HOSTS = [
  { field: 'destroyedHosts', severity: SEVERITY.lost },
  { field: 'conqueredHosts', severity: SEVERITY.conquered },
] as const;

/** A host can itself be in custody, for example a ship stored on a world. */
const HOST_KINDS: readonly ReceiptKind[] = ['world', 'ship'];

const KNOWN_FIELDS: ReadonlySet<string> = new Set<string>([
  'atMs',
  'damage',
  'effect',
  ...LISTED_SUBJECTS.map(({ field }) => field),
  ...AFFECTED_HOSTS.map(({ field }) => field),
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type UnknownFields = Readonly<Record<string, unknown>>;

function isRecord(value: unknown): value is UnknownFields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readAtMs(fields: UnknownFields): number {
  const value = fields['atMs'];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new InvalidImpactError('atMs', 'must be a non-negative safe integer');
  }
  return value;
}

function readDamage(fields: UnknownFields): number {
  const value = fields['damage'];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new InvalidImpactError('damage', 'must be a non-negative finite number');
  }
  return value;
}

function readEffect(fields: UnknownFields): ImpactEffect {
  const value = fields['effect'];
  if (value !== 'impact' && value !== 'destroy' && value !== 'capture') {
    throw new InvalidImpactError('effect', "must be 'impact', 'destroy' or 'capture'");
  }
  return value;
}

function readIds(fields: UnknownFields, field: string): readonly unknown[] {
  const value = fields[field];
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new InvalidImpactError(field, 'must be an array of UUIDs');
  }
  if (value.length > MAX_IDS_PER_LIST) {
    throw new InvalidImpactError(field, `must hold at most ${MAX_IDS_PER_LIST} ids`);
  }
  return value;
}

function parseId(value: unknown, field: string, index: number): string {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new InvalidImpactError(`${field}[${index}]`, 'must be a UUID');
  }
  return value.toLowerCase();
}

/** Severity for the subjects listed by kind, or null when nothing touched them. */
function listedSeverity(effect: ImpactEffect, damage: number): number | null {
  switch (effect) {
    case 'destroy':
      return SEVERITY.lost;
    case 'capture':
      return SEVERITY.conquered;
    case 'impact':
      return damage > 0 ? SEVERITY.interrupted : null;
  }
}

interface SubjectClaim {
  readonly kind: ReceiptKind;
  readonly id: string;
  readonly severity: number;
}

/**
 * Validates an impact and turns it into bound values. Pure: the input is
 * neither changed nor retained. Throws InvalidImpactError on malformed input.
 */
export function planImpact(impact: Impact): ImpactPlan {
  const fields: unknown = impact;
  if (!isRecord(fields)) {
    throw new InvalidImpactError('impact', 'must be an object');
  }
  // A misspelt list would otherwise silently spare the assets it names.
  for (const field of Object.keys(fields)) {
    if (!KNOWN_FIELDS.has(field)) throw new InvalidImpactError(field, 'is not a known field');
  }

  const atMs = readAtMs(fields);
  const severity = listedSeverity(readEffect(fields), readDamage(fields));

  const subjects = new Map<string, SubjectClaim>();
  const hosts = new Map<string, number>();
  let total = 0;

  const claimSubject = (kind: ReceiptKind, id: string, claimed: number): void => {
    const key = `${kind}:${id}`;
    const known = subjects.get(key);
    if (known === undefined || known.severity < claimed) {
      subjects.set(key, { kind, id, severity: claimed });
    }
  };
  const claimHost = (id: string, claimed: number): void => {
    hosts.set(id, Math.max(hosts.get(id) ?? 0, claimed));
  };
  const parseList = (field: string): string[] => {
    const values = readIds(fields, field);
    total += values.length;
    if (total > MAX_IDS_PER_IMPACT) {
      throw new InvalidImpactError('impact', `must hold at most ${MAX_IDS_PER_IMPACT} ids in all`);
    }
    // Array.from visits holes too, so a sparse array cannot skip validation.
    return Array.from(values, (value, index) => parseId(value, field, index));
  };

  for (const { field, kinds } of LISTED_SUBJECTS) {
    // Parsed even on a miss, so that malformed input never depends on damage.
    const ids = parseList(field);
    if (severity === null) continue;
    for (const id of ids) {
      for (const kind of kinds) claimSubject(kind, id, severity);
      // What is removed takes its contents along; a mere hit does not.
      if (severity > SEVERITY.interrupted) claimHost(id, severity);
    }
  }
  for (const { field, severity: hostSeverity } of AFFECTED_HOSTS) {
    for (const id of parseList(field)) {
      claimHost(id, hostSeverity);
      for (const kind of HOST_KINDS) claimSubject(kind, id, hostSeverity);
    }
  }

  const claims = [...subjects.values()];
  return {
    atMs,
    subjectKinds: claims.map((claim) => claim.kind),
    subjectIds: claims.map((claim) => claim.id),
    subjectSeverities: claims.map((claim) => claim.severity),
    hostIds: [...hosts.keys()],
    hostSeverities: [...hosts.values()],
  };
}

/**
 * $1 instant; $2-$4 kinds, ids and severities of subjects; $5-$6 ids and
 * severities of hosts.
 *
 * `hit` collects receipts by subject, then by host, then follows containment:
 * a removed subject may itself host other receipts. UNION drops rows already
 * seen, so a containment cycle terminates.
 *
 * Severity 1 only reaches packing still under way at $1. A receipt whose due
 * time has passed is already packed, even if its phase was not updated yet.
 *
 * The outer query repeats the row conditions on purpose: after waiting for a
 * lock, READ COMMITTED re-evaluates them on the latest row version, whereas the
 * CTE result is not recomputed.
 */
const LOCK_AFFECTED_SQL = `
with recursive hit (id, subject_id, severity) as (
  select r.id, r.subject_id, s.severity
    from unnest($2::text[], $3::uuid[], $4::int[]) as s (kind, id, severity)
    join custody_receipts r on r.kind = s.kind and r.subject_id = s.id
   where r.phase in ('packing', 'sealed')
     and r.ordered_ms <= $1::bigint
     and (s.severity > 1 or (r.phase = 'packing' and r.due_ms > $1::bigint))
  union
  select r.id, r.subject_id, h.severity
    from unnest($5::uuid[], $6::int[]) as h (id, severity)
    join custody_receipts r on r.host_id = h.id
   where r.phase in ('packing', 'sealed')
     and r.ordered_ms <= $1::bigint
  union
  select r.id, r.subject_id, parent.severity
    from hit parent
    join custody_receipts r on r.host_id = parent.subject_id
   where parent.severity > 1
     and r.phase in ('packing', 'sealed')
     and r.ordered_ms <= $1::bigint
),
verdict (id, severity) as (
  select id, max(severity) from hit group by id
)
select r.id, v.severity
  from custody_receipts r
  join verdict v on v.id = r.id
 where r.phase in ('packing', 'sealed')
   and r.ordered_ms <= $1::bigint
   and (v.severity > 1 or (r.phase = 'packing' and r.due_ms > $1::bigint))
 order by r.id
   for update of r
`;

type LockedRow = { id: string; severity: number };

/**
 * Locks the active receipts affected by `impact` until the caller's transaction
 * ends, and returns what must happen to each, ordered by receipt id.
 *
 * Must run inside a transaction. Changes no row. Issues no query when the
 * impact cannot affect anything, such as a miss.
 */
export async function lockAffected(c: PoolClient, impact: Impact): Promise<AffectedReceipt[]> {
  const plan = planImpact(impact);
  if (plan.subjectIds.length === 0 && plan.hostIds.length === 0) return [];

  const { rows } = await c.query<LockedRow>(LOCK_AFFECTED_SQL, [
    plan.atMs,
    plan.subjectKinds,
    plan.subjectIds,
    plan.subjectSeverities,
    plan.hostIds,
    plan.hostSeverities,
  ]);

  return rows.map(({ id, severity }) => {
    const action = ACTION_BY_SEVERITY.get(severity);
    if (action === undefined) {
      throw new Error(`Unexpected severity for custody receipt ${id}`);
    }
    return { id, action };
  });
}
