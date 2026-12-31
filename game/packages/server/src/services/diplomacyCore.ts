/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §§14.134, 14.231 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices } from '../messages/catalogue.js';
import { orderTransaction } from './orderTransaction.js';
import { requireWorldService } from '../custody/worldAccess.js'
/** @spec docs/BACKLOG.md#O3 | docs/DIPLOMACY.md §1–§5 | docs/DESIGN_GUIDE.md §4.1/§5.1/§15. */
import {
  GOVERNANCE_PRIVILEGE_CAP, HAIL_WINDOW_REAL_HOURS, diplomaticAllowance, governancePrivileges,
  type FactionBanner, type SignalDesk,
} from '@atg/shared';
import type pg from 'pg';
import { CommandError, governingArchetypes } from './planets.js';
import { rateSql } from './serviceRates.js';
import { postedHails } from './speciality.js';

export type Db = pg.Pool | pg.PoolClient;

/** A single writer transaction. All service calls below use this same
 * connection, never another pool connection with a different snapshot. */
/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
export function diplomaticCommand<T>(
  pool: pg.Pool,
  execute: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  return orderTransaction(pool, execute, notices.changeArrivedNothingRecorded);
}

export function asBanner(row: pg.QueryResultRow | undefined): FactionBanner | null {
  if (!row?.id) return null;
  return {
    id: row.id,
    name: row.name,
    tag: row.tag,
    crest: row.crest,
    retiredUntil: row.retired_until ? new Date(row.retired_until).toISOString() : null,
  };
}

export async function currentBanner(db: Db, playerId: string): Promise<FactionBanner | null> {
  const { rows } = await db.query('SELECT * FROM faction_banners WHERE player_id = $1', [playerId]);
  return asBanner(rows[0]);
}

/** Discovery may include a candidate for a permit. Keep decisions about
 * unknown or forbidden guests with the order that checks the invitation. */
export function lockExistingSovereigns(client: pg.PoolClient, ids: string[]) {
  return client.query(
    'SELECT id FROM players WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE',
    [ids],
  );
}

export async function lockSovereigns(client: pg.PoolClient, ids: string[]): Promise<void> {
  const { rowCount } = await lockExistingSovereigns(client, ids);
  if (rowCount !== new Set(ids).size) throw new CommandError('not_found', notices.noSovereign);
}

export async function requireWorld(client: pg.PoolClient, playerId: string, bodyId: string) {
  const { rows } = await client.query(
    "SELECT id, owner_id, name, climate FROM bodies WHERE id=$1 AND body_type='planet' FOR UPDATE",
    [bodyId],
  );
  const world = rows[0];
  if (!world || world.owner_id !== playerId) {
    throw new CommandError('forbidden', notices.currentRulerMayIssueOrders);
  }
  await requireWorldService(client,bodyId,'credits',true);
  return world;
}

export async function hasContact(db: Db, a: string, b: string): Promise<boolean> {
  if (a === b) return false;
  const { rows } = await db.query(
    `SELECT 1 FROM channels WHERE player_a=LEAST($1::uuid,$2::uuid)
       AND player_b=GREATEST($1::uuid,$2::uuid)`,
    [a, b],
  );
  return !!rows[0];
}

export async function requireContact(db: Db, a: string, b: string) {
  if (!(await hasContact(db, a, b))) {
    throw new CommandError('forbidden', notices.establishDirectChannelByExchanging);
  }
}

export function cleanText(value: string, min: number, max: number, subject: string) {
  const text = value.normalize('NFC').trim();
  if (text.length < min || text.length > max || text.includes('\u0000')) {
    throw new CommandError('not_available', notices.nameLength(subject, min, max));
  }
  return text;
}

export async function signalBudget(db: Db, playerId: string): Promise<SignalDesk['allowance']> {
  const { rows } = await db.query(
    `WITH voices AS (
        SELECT b.id,
          COALESCE((SELECT max(d.level) FROM buildings d WHERE d.body_id=b.id
            AND d.status='active' AND d.key='diplomatic_district'),0) * ${rateSql('b','diplomatic_district')} AS district,
          (SELECT count(*) FROM npcs n WHERE n.bound_host_type='planet'
             AND n.bound_host_id=b.id AND n.role='diplomat') +
          (EXISTS (SELECT 1 FROM ships s JOIN players p ON p.id=s.owner_id
             WHERE s.docked_body_id=b.id AND s.status='docked' AND s.hull_category='personal'
               AND s.owner_id=b.owner_id AND p.politics='diplomatic'))::int AS speakers
        FROM bodies b WHERE b.owner_id=$1
      )
      SELECT COALESCE(sum(floor(district + 1e-9)),0)::int AS levels,
        COALESCE(sum(GREATEST(0, LEAST($2::int, speakers)-1)),0)::int AS extras,
        (SELECT count(*)::int FROM pings WHERE from_player=$1
           AND created_at > now() - $3::int * interval '1 hour') AS pings,
        (SELECT count(*)::int FROM planet_shares WHERE giver_id=$1) +
        (SELECT count(*)::int FROM gate_permits gp JOIN stargates g ON g.id=gp.gate_id
           WHERE g.owner_id=$1 AND g.restricted) AS shares FROM voices`,
    [playerId, GOVERNANCE_PRIVILEGE_CAP, HAIL_WINDOW_REAL_HOURS],
  );
  const r = rows[0]!;
  return { ...diplomaticAllowance(r.levels, r.extras, await postedHails(db, playerId)), pings: r.pings, shares: r.shares };
}

export async function privilegesAt(db: Db, bodyId: string, ownerId?: string | null) {
  if (ownerId === undefined) {
    const { rows } = await db.query('SELECT owner_id FROM bodies WHERE id=$1', [bodyId]);
    ownerId = rows[0]?.owner_id;
  }
  return governancePrivileges(ownerId ? await governingArchetypes(db, bodyId, ownerId) : []);
}
