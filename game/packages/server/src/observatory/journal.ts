/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/OBSERVATORY.md §1 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import type pg from 'pg';
import { config } from '../config.js';

export const streams = [
  'census',
  'registration',
  'bargain',
  'toll',
  'fuel_payment',
  'house_fee',
  'income',
  'gear',
  'personnel',
  'engagement',
  'price',
  'voyage',
  'piracy',
  'assembly',
  'empire',
  'refinery',
  'storage',
  'escrow',
  'auction',
  'settlement',
  'eligible',
] as const;
export type Stream = (typeof streams)[number];
export type DurationStream = 'storage' | 'empire' | 'refinery' | 'escrow' | 'assembly';
export type Details = Readonly<Record<string, unknown>>;
export type Observation = {
  key: string;
  sequence: string;
  stream: Stream;
  at: number;
  scale: number;
  data: Details;
};
export type Evidence = { universe: string; installedAt: number; facts: Observation[] };

function encode(facts: Details) {
  return JSON.stringify(facts, (_, v: unknown) => {
    if (typeof v === 'number' && !Number.isFinite(v)) throw new Error('Unmeasurable economic quantity');
    return v;
  });
}
const instant = (ms: number) => {
  if (!Number.isFinite(ms) || ms < 0 || ms > 8640000000000000)
    throw new RangeError('Bad observation time');
  return Math.trunc(ms);
};

/** The caller owns the domain transaction. Use a domain key when one
 * exists. Unkeyed effects (e.g. simultaneous accepted orders) acquire a
 * unique key here and are deduplicated by the source transaction itself. */
export async function observe(
  c: pg.PoolClient,
  stream: Stream,
  key: string | null,
  now: number,
  data: Details,
  scale = config.TIME_SCALE,
): Promise<boolean> {
  const values = [stream, key, instant(now), scale, encode(data)];
  const inserted = await c.query(
    `INSERT INTO economic_observations(stream,source_key,effective_ms,time_scale,evidence)
  VALUES($1,COALESCE($2,gen_random_uuid()::text),$3,$4,$5::jsonb)
  ON CONFLICT (stream,source_key) DO NOTHING`,
    values,
  );
  if (inserted.rowCount) return true;
  const existing = await c.query(
    `SELECT 1 FROM economic_observations
 WHERE stream=$1 AND source_key=$2 AND effective_ms=$3 AND time_scale=$4 AND evidence=$5::jsonb`,
    values,
  );
  if (!existing.rowCount) throw Error('Conflicting economic observation: ' + stream);
  return false;
}

/** Several facts of one command in one statement, with the same identity
 * rule as observe. A large order must not add a query per execution. */
export async function observeAll(
  c: pg.PoolClient,
  stream: Stream,
  facts: readonly { key: string; at: number; data: Details }[],
  scale = config.TIME_SCALE,
) {
  if (!facts.length) return;
  const values = [stream, scale, facts.map((f) => f.key), facts.map((f) => instant(f.at)), facts.map((f) => encode(f.data))];
  const given = `unnest($3::text[],$4::bigint[],$5::text[]) WITH ORDINALITY AS f(key,ms,data,seq)`;
  const inserted = await c.query(
    `INSERT INTO economic_observations(stream,source_key,effective_ms,time_scale,evidence)
     SELECT $1,key,ms,$2,data::jsonb FROM ${given} ORDER BY seq
     ON CONFLICT (stream,source_key) DO NOTHING`,
    values,
  );
  if (inserted.rowCount === facts.length) return;
  const agreed = await c.query(
    `SELECT FROM ${given} JOIN economic_observations o ON o.stream=$1 AND o.source_key=f.key
      AND o.effective_ms=f.ms AND o.time_scale=$2 AND o.evidence=f.data::jsonb`,
    values,
  );
  if (agreed.rowCount !== facts.length) throw Error('Conflicting economic observation: ' + stream);
}

/** Append a change, never another interval for the same unaltered state.
 * The active bit survives close/reopen within a millisecond. Backdated
 * catch-up facts enter the chronology without rewinding the live cache. */
export async function transition(
  c: pg.PoolClient,
  stream: DurationStream,
  subject: string,
  ms: number,
  state: Details,
  scale = config.TIME_SCALE,
) {
  const at = instant(ms);
  const {
    rows: [change],
  } = await c.query<{ revision: number; late: boolean }>(
    `INSERT INTO observation_intervals AS old
 (stream,subject,revision,changed_ms,current_state) VALUES($1,$2,1,$3,$4)
 ON CONFLICT(stream,subject) DO UPDATE SET revision=old.revision+1,
 changed_ms=GREATEST(old.changed_ms,EXCLUDED.changed_ms),
 current_state=CASE WHEN old.changed_ms<=EXCLUDED.changed_ms THEN EXCLUDED.current_state ELSE old.current_state END
 WHERE old.current_state<>EXCLUDED.current_state OR old.changed_ms>EXCLUDED.changed_ms
 RETURNING revision,changed_ms>$3 AS late`,
    [stream, subject, at, encode(state)],
  );
  if (!change) return false;
  return observe(
    c,
    stream,
    subject + ':' + change.revision,
    at,
    { subject, revision: change.revision, late: change.late, state },
    scale,
  );
}

/** Reporting is private. No row is returned by any player route. */
export async function evidence(c: pg.PoolClient, until: number): Promise<Evidence> {
  const {
    rows: [origin],
  } = await c.query('SELECT universe,installed_at FROM observation_origin WHERE singleton');
  if (!origin) throw Error('No observation origin');
  const { rows } = await c.query(
    `SELECT sequence::text AS seq,stream,source_key,effective_ms,time_scale,evidence
    FROM economic_observations WHERE effective_ms<=$1 ORDER BY effective_ms,sequence`,
    [instant(until)],
  );
  return {
    universe: origin.universe,
    installedAt: new Date(origin.installed_at).getTime(),
    facts: rows.map((r) => ({
      sequence: r.seq,
      stream: r.stream,
      key: r.source_key,
      at: Number(r.effective_ms),
      scale: r.time_scale,
      data: r.evidence,
    })),
  };
}
