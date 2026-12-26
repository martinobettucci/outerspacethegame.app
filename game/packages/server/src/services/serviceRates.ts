/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/SCHEMA.md §126 | docs/DAT.md §14.107 */
/** Reads the rates written by the computation of a world. Nothing here computes one. */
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

/** Instant at which freight and people can move at the port of the owner, or
 * null when the quay is open: full crew, bare ground, or wait already over. */
export function quayOpensAt(
  ship: { status?: unknown; docked_at?: unknown; hull_size?: unknown }, rate: number, nowMs: number,
): number | null {
  if (ship.status !== 'docked' || !ship.docked_at || rate >= 1) return null;
  const hours = quayWaitHours((ship.hull_size as string | null) ?? null, rate);
  const at = Math.ceil(new Date(ship.docked_at as string | Date).getTime() + gameDaysToRealMs(hours / 24, config.TIME_SCALE));
  return at > nowMs ? at : null;
}
