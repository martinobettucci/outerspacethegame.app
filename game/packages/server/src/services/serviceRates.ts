/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/SCHEMA.md §126 | docs/DAT.md §14.107 */
/** Reads the rates written by the computation of a world. Nothing here computes
 * one. The computation records here which quays had opened before it lowers the
 * rate of a port. */
import { quayWaitHours } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';

type Db = pg.Pool | pg.PoolClient;

/** The rate of one kind of building inside a query. `body` is the alias of the
 * world. A kind that is not written runs in full. */
export const rateSql = (body: string, kind: string) => `COALESCE((${body}.service_rates->>'${kind}')::float8,1)`;

export async function serviceRateOf(c: Db, bodyId: string, kind: string): Promise<number> {
  const { rows: [body] } = await c.query(
    'SELECT COALESCE((service_rates->>$2)::float8,1) AS rate FROM bodies WHERE id=$1', [bodyId, kind]);
  return body?.rate ?? 1;
}

/** The record of a quay already open, inside a query: the instant at which the
 * hull `ship` took the berth of the world `body` where its quay has opened. */
export const openBerthSql = (body: string, ship: string) => `${body}.config->'open_quays'->>(${ship})::text`;

/** The columns of a hull that the quay reads. `quay_berth` is `openBerthSql`. */
interface Berthed { status?: unknown; docked_at?: unknown; hull_size?: unknown; quay_berth?: unknown }

const berthedAt = (ship: Berthed) => new Date(ship.docked_at as string | Date).getTime();

/** Instant at which freight and people can move at the port of the owner, or
 * null when the quay is open: full crew, bare ground, wait already over, or
 * quay opened earlier during this stay. */
export function quayOpensAt(ship: Berthed, rate: number, nowMs: number): number | null {
  if (ship.status !== 'docked' || !ship.docked_at || rate >= 1) return null;
  if (ship.quay_berth != null && Number(ship.quay_berth) === berthedAt(ship)) return null;
  const hours = quayWaitHours((ship.hull_size as string | null) ?? null, rate);
  const at = Math.ceil(berthedAt(ship) + gameDaysToRealMs(hours / 24, config.TIME_SCALE));
  return at > nowMs ? at : null;
}

/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/**
 * A quay that has opened stays open until the hull leaves its berth. Only a
 * weaker crew can close one, so the record is taken just before a lower rate is
 * written: the hulls that the former rate has served by now. A late worker
 * computes a world at a past instant, hence the clock too: a quay that a captain
 * has seen open counts. The record holds {hull: instant it took its berth} on
 * the row of the world, which the computation already holds, so no hull is
 * locked. A new stay has another instant and waits again.
 */
export async function keepOpenQuays(
  c: pg.PoolClient, bodyId: string,
  port: { formerRate: number; nextRate: number; record: Record<string, number> | undefined },
  nowMs: number,
): Promise<void> {
  if (port.nextRate >= port.formerRate) return;
  const { rows: ships } = await c.query(
    "SELECT id,status,docked_at,hull_size FROM ships WHERE docked_body_id=$1 AND status='docked' AND docked_at IS NOT NULL",
    [bodyId],
  );
  const at = Math.max(nowMs, Date.now());
  const record = Object.fromEntries(ships
    .filter((ship) => quayOpensAt({ ...ship, quay_berth: port.record?.[ship.id] }, port.formerRate, at) === null)
    .map((ship) => [ship.id, berthedAt(ship)]));
  // Hulls that have left drop out of the record here.
  if (Object.keys(record).length === 0 && !port.record) return;
  await c.query(
    "UPDATE bodies SET config=coalesce(config,'{}'::jsonb)||jsonb_build_object('open_quays',$2::jsonb) WHERE id=$1",
    [bodyId, JSON.stringify(record)],
  );
}
