/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-24 | docs/OPTIONAL_SERVICES.md §7.7 | docs/SCHEMA.md §123 | docs/DAT.md §14.103 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/8 | docs/DESIGN_GUIDE.md §6 | docs/MASTER_PLAN.md §W9a */
import { automaticStorage, CRUSADER, itemCapacity, planetItemCapacity } from '@atg/shared';
import type pg from 'pg';
import { activeRooms } from './storageRooms.js';

/** The caller locks the world before placing an item. Physical inventory
 * includes sealed items. An open listing still holds its own display slot.
 * Pending work is charged once, either as an order or as a completion.
 * When space shrinks, a finished job yields only to items that finished
 * before it, never to unfinished work. Keep places promised to returning
 * hardware. */
export async function groundItemDestination(
  client: pg.PoolClient, bodyId: string, completing: string | null = null, finishedAtMs: number | null = null,
) {
  const rooms = await activeRooms(client, bodyId);
  const { rows } = await client.query<{ warehouse_id: string | null; n: number }>(
    `SELECT warehouse_id,count(*)::int AS n FROM (
       SELECT warehouse_id FROM planet_items WHERE body_id=$1
       UNION ALL
       SELECT warehouse_id FROM exchange_listings WHERE body_id=$1 AND asset_kind='item' AND status='open'
     ) physical GROUP BY warehouse_id`, [bodyId],
  );
  const { rows: [pending] } = await client.query(
    `SELECT ((SELECT count(*) FROM events WHERE processed_at IS NULL AND NOT (payload ? 'workId')
                AND id IS DISTINCT FROM $2::bigint AND payload->>'bodyId'=$1::uuid::text
                AND ((kind='item_fabricated' AND ($3::float8 IS NULL OR (payload->>'finishedAtMs')::float8 < $3))
                  OR (kind='item_uninstalled' AND payload->>'reserved'='true')))
           + (SELECT count(*) FROM works WHERE body_id=$1 AND closed_at IS NULL AND
                ((kind='item' AND $3::float8 IS NULL) OR kind='install' OR (kind='remove' AND payload->>'reserved'='true'))))::int AS n`,
    [bodyId, completing, finishedAtMs],
  );
  const occupied = new Map(rows.map(row => [row.warehouse_id, row.n]));
  const capacity = planetItemCapacity(rooms.map(room => room.level));
  const reserved = rows.reduce((count, row) => count + row.n, Number(pending.n));
  return { reserved, capacity, ...automaticStorage('items', rooms, occupied, { reserved: pending.n }) };
}

export async function groundItemSpace(
  client: pg.PoolClient, bodyId: string, completing: string | null = null,
) {
  const { reserved, capacity, available } = await groundItemDestination(client, bodyId, completing);
  return { reserved, capacity, available };
}

export async function storeItem(
  client: pg.PoolClient, bodyId: string, key: string, warehouseId: string | null, id?: string | null,
) {
  const { rows: [item] } = await client.query<{ id: string }>(
    `INSERT INTO planet_items(body_id,item_key,warehouse_id,id)
       VALUES($1,$2,$3,COALESCE($4::uuid,gen_random_uuid())) RETURNING id`, [bodyId, key, warehouseId, id ?? null],
  );
  return item!.id;
}

export async function carrierItemSpace(
  client: pg.PoolClient, carrier: pg.QueryResultRow, completing: string | null = null,
) {
  const { rows: [pending] } = await client.query(
    `SELECT ((SELECT count(*) FROM works WHERE ship_id=$1 AND closed_at IS NULL AND
                (kind IN ('item','install') OR (kind='remove' AND payload->>'reserved'='true')))
           + (SELECT count(*) FROM events WHERE processed_at IS NULL AND NOT (payload ? 'workId') AND id IS DISTINCT FROM $2::bigint
               AND ((kind='item_fabricated' AND payload->>'shipId'=$1::uuid::text)
                OR (kind='item_uninstalled' AND payload->>'reserved'='true'
                    AND payload->>'carrierId'=$1::uuid::text))))::int AS n`,
    [carrier.id, completing],
  );
  const capacity = itemCapacity([...CRUSADER.infra.warehouses]);
  const counts = (carrier.crusader_items ?? {}) as Record<string,number>;
  const reserved = Object.values(counts).reduce((sum, n) => sum + n, Number(pending.n));
  return { reserved, capacity, available: Math.max(0, capacity - reserved) };
}
