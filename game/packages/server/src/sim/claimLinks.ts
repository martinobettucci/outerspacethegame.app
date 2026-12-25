/** @spec docs/BACKLOG.md#O2-27 | docs/FLIGHT.md §22 | docs/GAME_BOOK.md §4/6/22 | docs/DESIGN_GUIDE.md §8.8/9.2/10.4 | docs/SCHEMA.md §102 | docs/MANUAL_PLAN.md §5/10.7/10.9 */
import type pg from 'pg';
import { canHoldClaim } from '@atg/shared';
import type { ShipRow } from './shipDrain.js';

/** The legacy effect flag and the physical installation must agree (034). */
export function holdsRig(ship: ShipRow, fuelUnits: number) {
  return canHoldClaim({
    claimRig: !!ship.claim_rig && Array.isArray(ship.accessories) && ship.accessories.includes('claim_rig'),
    status: ship.status, followShipId: ship.follow_ship_id, fuelUnits,
  });
}

/** All callers already hold the claimant lock. Leave the current event
 * to the worker for its normal processed_at receipt. */
export async function releaseClaim(db: pg.PoolClient, ship: ShipRow, currentEvent: string | null = null) {
  if (!ship.claiming_target_id) return;
  await db.query(
    `UPDATE ships SET claiming_target_id=NULL WHERE id=$1 AND claiming_target_id=$2`,
    [ship.id, ship.claiming_target_id],
  );
  await db.query(
    `DELETE FROM events WHERE kind='salvage_claimed' AND processed_at IS NULL
       AND lower(payload->>'shipId')=$1 AND lower(payload->>'targetId')=$2
       AND id IS DISTINCT FROM $3::bigint`,
    [ship.id, ship.claiming_target_id, currentEvent],
  );
}

/** The first successful recovery or loss of the wreck ends every
 * competing order. ON DELETE SET NULL alone would leave their clocks. */
export async function releaseWreck(db: pg.PoolClient, target: string, currentEvent: string | null = null) {
  await db.query('UPDATE ships SET claiming_target_id=NULL WHERE claiming_target_id=$1', [target]);
  await db.query(
    `DELETE FROM events WHERE kind='salvage_claimed' AND processed_at IS NULL
       AND lower(payload->>'targetId')=$1 AND id IS DISTINCT FROM $2::bigint`,
    [target, currentEvent],
  );
}
