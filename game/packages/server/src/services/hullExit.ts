/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DESIGN_GUIDE.md §3.2/6 | docs/DAT.md §14.88 */
import {
  berthlessExit, canAcceptLanding, occupiesDock, type HullSize, type YardExits,
} from '@atg/shared';
import type pg from 'pg';
import { notices } from '../messages/catalogue.js';
import { groundBalances, groundSpace } from './combatStorage.js';
import { dockingBay, hasSpaceport } from './diplomacyPorts.js';
import { CommandError, worldLevelCap } from './planets.js';

type Hull = { category: string; size: HullSize };
export type YardExit =
  | { kind: 'orbit' | 'field' | 'deployment' | 'berth' }
  | { kind: 'vault'; warehouseId: string | null };

/** The physical berths and private places of an owned world. The caller
 * holds the world lock before relying on the answer. */
async function yardRoom(client: pg.PoolClient, bodyId: string, ownerId: string) {
  const { ports, docked } = await dockingBay(client, bodyId, ownerId);
  const balances = await groundBalances(client, bodyId);
  const exit = (hull: Hull): YardExit | null => {
    const free = berthlessExit(hull.category, hull.size);
    if (free) return { kind: free };
    if (canAcceptLanding(ports, docked, { size: hull.size, isOwner: true }).ok) return { kind: 'berth' };
    const { place } = groundSpace(balances, hull.size);
    return place ? { kind: 'vault', warehouseId: place.id } : null;
  };
  const occupy = (hull: Hull) => {
    const way = exit(hull);
    if (way?.kind === 'vault') {
      const store = balances.perStore.get(way.warehouseId) ?? { s: 0, m: 0, l: 0 };
      store[hull.size]++;
      balances.perStore.set(way.warehouseId, store);
    } else if (way && way.kind !== 'orbit' && occupiesDock(hull.category, hull.size)) {
      docked.push({ size: hull.size, isOwner: true });
    }
  };
  return { exit, occupy };
}

/** Hulls ordered from this world and not yet delivered. A finished hull
 * yields only to those that finished before it. */
async function promised(client: pg.PoolClient, bodyId: string, completing?: { id: string; finishedAtMs: number }) {
  const { rows } = await client.query<Hull>(
    `SELECT payload->>'category' AS category, payload->>'size' AS size FROM (
       SELECT id,payload,due_at AS at FROM events WHERE kind='ship_built' AND processed_at IS NULL
         AND payload->>'planetId'=$1::uuid::text AND NOT (payload ? 'workId')
         AND ($2::bigint IS NULL OR (id<>$2 AND ((payload->>'finishedAtMs')::float8,id)<($3::float8,$2)))
       UNION ALL
       SELECT NULL,payload,started_at FROM works WHERE closed_at IS NULL AND kind='ship' AND body_id=$1 AND $2::bigint IS NULL
     ) hulls ORDER BY at`,
    [bodyId, completing?.id ?? null, completing?.finishedAtMs ?? null],
  );
  return rows;
}

/** Null means that the finished hull has to wait in the yard. */
export async function finishedHullExit(
  client: pg.PoolClient, bodyId: string, ownerId: string, hull: Hull,
  completing: { id: string; finishedAtMs: number },
) {
  const room = await yardRoom(client, bodyId, ownerId);
  for (const other of await promised(client, bodyId, completing)) room.occupy(other);
  return room.exit(hull);
}

const refusal = { s: notices.noExitForSmallHull, m: notices.noExitForMediumHull, l: notices.noExitForLargeHull };

/** Refuse the order before any payment when nothing could receive it. */
export async function requireYardExit(client: pg.PoolClient, bodyId: string, ownerId: string, hull: Hull) {
  const room = await yardRoom(client, bodyId, ownerId);
  for (const other of await promised(client, bodyId)) room.occupy(other);
  if (room.exit(hull)) return;
  const { size } = hull;
  if (size !== 's' && await worldLevelCap(client, bodyId, 'spaceport') < (size === 'm' ? 2 : 3))
    throw new CommandError('not_available', size === 'm' ? notices.mediumBerthBeyondWorld : notices.largeBerthBeyondWorld);
  throw new CommandError('not_available', refusal[size]);
}

/** The same reading for the yard screen, one answer per size. */
export async function yardExits(client: pg.PoolClient, bodyId: string, ownerId: string): Promise<YardExits> {
  const room = await yardRoom(client, bodyId, ownerId);
  for (const other of await promised(client, bodyId)) room.occupy(other);
  const next = (size: HullSize) => {
    const kind = room.exit({ category: 'cargo', size })?.kind;
    return kind === 'berth' || kind === 'vault' ? kind : null;
  };
  return { s: next('s'), m: next('m'), l: next('l') };
}

/** A redeployed hull keeps its reservation, but the port may have shrunk
 * since the order. Only a real berth lets it out, unless the world has no
 * spaceport at all and therefore no berth to wait for. */
export async function vaultBerthFree(client: pg.PoolClient, bodyId: string, ship: pg.QueryResultRow) {
  if (!occupiesDock(ship.hull_category, ship.hull_size)) return true;
  const { ports } = await dockingBay(client, bodyId, ship.owner_id);
  if (!ports.length && !await hasSpaceport(client, bodyId)) return true;
  const { rows } = await client.query(
    `SELECT hull_category AS category,hull_size AS size FROM ships s WHERE docked_body_id=$1 AND status='docked'
       AND NOT EXISTS(SELECT 1 FROM combat_operations o WHERE o.actor_id=s.id AND o.kind='occupy' AND NOT o.interrupted)`,
    [bodyId],
  );
  const docked = rows.filter(row => occupiesDock(row.category, row.size))
    .map(row => ({ size: row.size as HullSize, isOwner: true }));
  return canAcceptLanding(ports, docked, { size: ship.hull_size, isOwner: true }).ok;
}
