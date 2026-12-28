/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 */
/** @spec docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DIPLOMACY.md §4 | docs/SCHEMA.md §132 | docs/DAT.md §14.135 */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import { orderTransaction } from './orderTransaction.js';
import { carriesTransponder, transponderAudience, type TransponderBeacon } from '@atg/shared';
import { notices } from '../messages/catalogue.js';
import { lockHulls } from './hullLocks.js';
import { CommandError } from './planets.js';
import { shipPosition } from './ships.js';

/** The ships of other captains that show themselves to this reader, read anew at each call.
 * `known` is the chart of the reader: a world outside it is never named. */
export async function transponderBeacons(
  db: pg.Pool | pg.PoolClient,
  playerId: string,
  known: readonly { id: string; name: string }[],
  nowMs = gameNow(),
): Promise<TransponderBeacon[]> {
  const { rows } = await db.query(
    `WITH friends AS (
       SELECT CASE WHEN player_a=$1 THEN player_b ELSE player_a END AS id
         FROM channels WHERE $1 IN (player_a,player_b)
     ), peers AS (
       SELECT peer.player_id AS id FROM faction_members mine
         JOIN faction_members peer ON peer.faction_id=mine.faction_id AND peer.role IN ('owner','moderator','member')
         JOIN factions f ON f.id=mine.faction_id AND f.minted_at IS NOT NULL
        WHERE mine.player_id=$1 AND mine.role IN ('owner','moderator','member')
     ), blocked AS (
       SELECT CASE WHEN player_a=$1 THEN player_b ELSE player_a END AS id
         FROM hostilities WHERE $1 IN (player_a,player_b)
       UNION SELECT p.guest_id FROM planet_permits p JOIN bodies b ON b.id=p.body_id
        WHERE p.banned AND b.owner_id=$1
       UNION SELECT b.owner_id FROM planet_permits p JOIN bodies b ON b.id=p.body_id
        WHERE p.banned AND p.guest_id=$1 AND b.owner_id IS NOT NULL
     )
     SELECT s.id,s.name,s.issued_name,s.hull_category,s.hull_size,s.accessories,s.status,s.follow_ship_id,
         s.transponder_on,s.x,s.y,s.origin_x,s.origin_y,s.dest_x,s.dest_y,s.departed_at,s.arrives_at,s.flight_leg,
         s.docked_body_id,s.hover_body_id,s.dest_body_id,p.display_name,
         s.owner_id IN (SELECT id FROM friends) AS friend,
         s.owner_id IN (SELECT id FROM peers) AS faction,
         s.owner_id IN (SELECT id FROM blocked) AS blocked,
         CASE WHEN leader.id IS NOT NULL THEN to_jsonb(leader) END AS leader
       FROM ships s JOIN players p ON p.id=s.owner_id
       LEFT JOIN ships leader ON leader.id=s.follow_ship_id
      WHERE s.transponder_on AND s.owner_id<>$1 AND s.hull_category<>'personal'
        AND s.owner_id IN (SELECT id FROM friends UNION SELECT id FROM peers)
      ORDER BY p.display_name,s.name,s.id`,
    [playerId],
  );
  const names = new Map(known.map((body) => [body.id, body.name]));
  const world = (id: string | null) => {
    const name = id ? names.get(id) : undefined;
    return name === undefined ? undefined : { id: id!, name };
  };
  return rows.flatMap((row) => {
    const link = transponderAudience(
      { on: row.transponder_on, accessories: row.accessories ?? [], status: row.status, followShipId: row.follow_ship_id },
      { captain: false, friend: row.friend, faction: row.faction, blocked: row.blocked },
    );
    if (!link) return [];
    const route = row.leader ?? row;
    const moving = route.status === 'transit' && route.dest_x !== null;
    const at = moving ? undefined : world(route.status === 'docked' ? route.docked_body_id : route.hover_body_id);
    const goal = moving ? world(route.dest_body_id) : undefined;
    return [{
      id: row.id,
      name: row.name,
      ...(row.issued_name && { issuedName: row.issued_name }),
      category: row.hull_category,
      size: row.hull_size,
      ownerName: row.display_name,
      link,
      ...shipPosition(route, nowMs),
      ...(at && { at }),
      ...(moving && { to: { x: Number(route.dest_x), y: Number(route.dest_y), ...(goal && { body: goal }) } }),
    }];
  });
}

/** Only the captain turns it. The write locks the hull and nothing else. */
export async function setTransponder(pool: pg.Pool, playerId: string, shipId: string, on: boolean) {
  return orderTransaction(pool, async (client) => {
    const [ship] = await lockHulls(client, [shipId]);
    if (!ship) throw new CommandError('not_found', notices.shipNotFound);
    if (ship.owner_id !== playerId) throw new CommandError('forbidden', notices.doNotCommandShip);
    if (!carriesTransponder(ship.accessories ?? [])) {
      throw new CommandError('not_available', notices.noTransponderAboard);
    }
    await client.query('UPDATE ships SET transponder_on=$2 WHERE id=$1', [shipId, on]);
    return { on };
  });
}
