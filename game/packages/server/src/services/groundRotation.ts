/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { COMBAT, groundTaken, type GroundPost } from '@atg/shared';
import { combatMs, gameHoursMs, type CombatReader } from './combatRules.js';
import { firingTurn, type GroundRotation } from './groundSteps.js';

export interface ActiveRotation extends GroundRotation {
  id: string;
  captain: string;
}

/** All writers already hold the world. The read-only forecast shares this
 * selection. Activation times also order guns across distinct raid clocks. */
export async function surfaceRotation(c: CombatReader, body: string, at: number): Promise<ActiveRotation | undefined> {
  const { rows: [op] } = await c.query(
    'SELECT id,owner_id,fired,last_fire_at FROM ground_operations WHERE body_id=$1 AND ended_at IS NULL', [body]);
  if (!op) return;
  const { rows } = await c.query<{post: GroundPost}>(
    `SELECT p.post FROM ground_sites p JOIN buildings b ON b.id=p.building_id
       WHERE p.operation_id=$1 AND NOT p.destroyed`, [op.id]);
  return { id: op.id, captain: op.owner_id, fired: op.fired,
    ready: firingTurn(op.last_fire_at && combatMs(op.last_fire_at), at, gameHoursMs(COMBAT.roundSeconds / 3600)),
    silent: rows.flatMap(({post}) => groundTaken(post.control) ? post.guns ?? [] : []) };
}

export async function fireAtSurface(c: CombatReader, operation: string, source: string, at: number) {
  await c.query(`UPDATE ground_operations SET last_fire_at=$2,fired=fired || jsonb_build_object($3::text,$4::bigint)
    WHERE id=$1 AND ended_at IS NULL`, [operation,new Date(at),source,at]);
}
