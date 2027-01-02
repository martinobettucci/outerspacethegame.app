/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
import type pg from 'pg';
import type { ActiveRoom } from '@atg/shared';

/** Allocation and browsing must agree on the active rooms and their visibility.
 * Writers hold the world lock. A stable tile order breaks ties between rooms. */
export async function activeRooms(c: pg.Pool | pg.PoolClient, bodyId: string) {
  const { rows } = await c.query<ActiveRoom & { tile: number }>(
    `SELECT id,level,tile_index AS tile,COALESCE(config->>'visibility'='public',false) AS public,
            COALESCE(config @> '{"guestParking":true}'::jsonb,false) AS "guestParking"
       FROM buildings WHERE body_id=$1 AND key='warehouse' AND status='active'
       ORDER BY tile_index,id`, [bodyId],
  );
  return rows;
}
