/** @spec docs/BACKLOG.md#O3-18 | docs/EXCHANGE.md §14 | docs/DAT.md §14.225 | docs/SCHEMA.md §174 | docs/BALANCE_LOG.md Round 93 */
import type pg from 'pg';
import { EXCHANGE_HOUR_MS, hasLivingResidents, hasResidents, RESCUE, type RescueReading, type RescueState, type Residents } from '@atg/shared';

export const nextRescue = (at: number) => at + RESCUE.cooldownHours * EXCHANGE_HOUR_MS;

/** Same exclusions as a change of title during combat. An occupied
 * workplace cannot receive a party, even between two battle turns. */
async function atWar(c: pg.PoolClient, id: string) {
  const { rowCount } = await c.query(
    `SELECT 1 WHERE EXISTS (SELECT FROM combat_engagements WHERE body_id=$1)
       OR EXISTS (SELECT FROM combat_operations WHERE body_id=$1 AND NOT interrupted)
       OR EXISTS (SELECT FROM ground_operations WHERE body_id=$1 AND ended_at IS NULL)
       OR EXISTS (SELECT FROM buildings WHERE body_id=$1 AND status='occupied')`, [id]);
  return !!rowCount;
}

/** Read only after authorizing the owner. Never infer a local loss from
 * a population count. A transfer or a group of new settlers may intervene. */
export async function rescueState(c: pg.PoolClient, body: pg.QueryResultRow, residents: Residents,
  last: Date | null, wall: number, closed: boolean): Promise<RescueState | undefined> {
  const lost = Boolean(body.rescue_loss && !body.awaiting_founders && !body.config?.annihilated &&
    body.climate !== 'poison' && hasResidents(Number(body.population)) && !hasLivingResidents(residents));
  const until = last && nextRescue(last.getTime());
  const nextAt = until && until > wall ? new Date(until).toISOString() : null;
  if (!lost && !nextAt) return;
  const blocked = !lost || nextAt ? undefined : closed ? 'closed' : await atWar(c, body.id) ? 'battle' : undefined;
  return { lost, nextAt, ...(blocked && { blocked }) };
}

/** Compare the forecast dates on the game clock. The same warning
 * counts down while the captain reads. A new risk needs a fresh offer. */
export function newDanger(was: RescueReading, now: RescueReading, elapsedMs: number, dayMs: number) {
  if (now.homeless && !was.homeless || now.crowded && !was.crowded) return true;
  return (['water', 'food', 'oxygen'] as const).some(key => {
    const next = now.warnings[key], old = was.warnings[key];
    return next && (!old || next.days === 0 && old.days > 0 ||
      Math.ceil(next.days * dayMs) + elapsedMs < Math.floor(old.days * dayMs) ||
      next.cause && next.cause.resource !== old.cause?.resource || next.hungry?.some(p => !old.hungry?.includes(p)));
  });
}
