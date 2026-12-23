/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/8 | docs/DESIGN_GUIDE.md §6 | docs/MASTER_PLAN.md §W9a */
import { CRUSADER, itemCapacity, planetItemCapacity } from '@atg/shared';
import type pg from 'pg';

/** The caller holds a lock on the destination. A fabricator turns a
 * work order into a completion event and then into inventory. Count only
 * its current stage. A removal may already have reserved a vacant place. */
export async function itemReservations(
  client: pg.PoolClient, bodyId: string, completing: string | null = null,
): Promise<number> {
  const { rows: [balance] } = await client.query(
    `SELECT ((SELECT count(*) FROM planet_items WHERE body_id=$1)
           + (SELECT count(*) FROM exchange_listings WHERE body_id=$1 AND asset_kind='item' AND status='open')
           + (SELECT count(*) FROM events WHERE processed_at IS NULL
                AND id IS DISTINCT FROM $2::bigint AND payload->>'bodyId'=$1::uuid::text
                AND (kind='item_fabricated' OR (kind='item_uninstalled' AND payload->>'reserved'='true')))
           + (SELECT count(*) FROM work_orders WHERE body_id=$1 AND kind='item'))::int AS n`,
    [bodyId, completing],
  );
  return balance.n;
}

export async function groundItemSpace(
  client: pg.PoolClient, bodyId: string, completing: string | null = null,
) {
  const { rows } = await client.query(
    "SELECT level FROM buildings WHERE body_id=$1 AND key='warehouse' AND status='active'", [bodyId],
  );
  const capacity = planetItemCapacity(rows.map(w => Number(w.level)));
  const reserved = await itemReservations(client, bodyId, completing);
  return { reserved, capacity, available: Math.max(0, capacity - reserved) };
}

export async function carrierItemSpace(
  client: pg.PoolClient, carrier: pg.QueryResultRow, completing: string | null = null,
) {
  const { rows: [pending] } = await client.query(
    `SELECT ((SELECT count(*) FROM work_orders WHERE ship_id=$1 AND kind='item')
           + (SELECT count(*) FROM events WHERE processed_at IS NULL AND id IS DISTINCT FROM $2::bigint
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
