/** @spec docs/BACKLOG.md#O5-23 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
import type pg from 'pg';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { CommandError } from './planets.js';
import { openBerthSql, quayOpensAt, rateSql } from './serviceRates.js';

/** Freight and people move once the crew of the port has made the quay ready,
 * and then until the hull leaves its berth.
 * The refusal carries the opening, so that an automatic order can wait for it. */
export async function requireOpenQuay(c: pg.PoolClient, ship: pg.QueryResultRow, nowMs: number): Promise<void> {
  if (!ship.docked_body_id) return;
  const { rows: [port] } = await c.query(
    `SELECT ${rateSql('q', 'spaceport')} AS rate, ${openBerthSql('q', '$2::uuid')} AS quay_berth FROM bodies q WHERE q.id=$1`,
    [ship.docked_body_id, ship.id],
  );
  const opensAtMs = quayOpensAt({ ...ship, quay_berth: port?.quay_berth }, port?.rate ?? 1, nowMs);
  if (opensAtMs === null) return;
  const hours = Math.max(0.1, Math.ceil(((opensAtMs - nowMs) * config.TIME_SCALE) / 360_000) / 10);
  throw Object.assign(new CommandError('not_available', notices.quayWait(hours)), { opensAtMs });
}

/** The opening carried by a refusal of the quay, or null for any other error. */
export const quayOpening = (error: unknown): number | null =>
  error instanceof CommandError && 'opensAtMs' in error ? Number(error.opensAtMs) : null;
