/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-40 | docs/DESIGN_GUIDE.md §6.4 | docs/DAT.md §14.183 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O4 | docs/COMBAT.md §10 | docs/SCHEMA.md §073 | docs/ANIMATION.md §3 | docs/DESIGN_SYSTEM_APP.md §14.17 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { notices, worlds } from '../messages/catalogue.js';
import type pg from 'pg';
import { EMERGENCY_HOURS, isGenerator, isGenericMine, siteQuote } from '@atg/shared';
import { deliverOrder } from './orderDelivery.js';
import { createWorkOrder } from './workOrders.js';
import { type EventHandler, type GameEvent } from '../sim/events.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { combatTransaction, gameHoursMs, assertOffSiege } from './combatRules.js';
import { CommandError, loadOwnedPlanet } from './planets.js';

/** The body lock serializes payment with transfer, siege and other orders. */
export function orderSiteRepair(
  pool: pg.Pool,
  playerId: string,
  bodyId: string,
  buildingId: string,
  quote: { revision: number; ore: number },
  at?: number,
) {
  return combatTransaction(pool, async (c) => {
    await loadOwnedPlanet(c, playerId, bodyId);
    await assertOffSiege(c, bodyId);
    if (
      (
        await c.query(
          "SELECT 1 FROM combat_operations WHERE kind='occupy' AND body_id=$1 AND NOT interrupted",
          [bodyId],
        )
      ).rowCount
    ) {
      throw new CommandError('not_available', notices.orbitalOccupationWaitLandingEnd);
    }
    const {
      rows: [b],
    } = await c.query(
      `SELECT key,level,combat_hp,abandoned_at,repair_due_at,condition_revision,status
       FROM buildings WHERE body_id=$1 AND id=$2 FOR UPDATE`,
      [bodyId, buildingId],
    );
    if (!b) throw new CommandError('not_found', notices.installationNotFound);
    if (b.status === 'unpowered') throw new CommandError('not_available', notices.plotWithoutPower);
    if (b.status !== 'active' || b.repair_due_at !== null)
      throw new CommandError('not_available', notices.siteBeActiveFreeStructural);
    const { repairOre } = siteQuote(b.level, b.combat_hp, b.abandoned_at !== null);
    if (!repairOre || quote.revision !== b.condition_revision || quote.ore !== repairOre)
      throw new CommandError('not_available', notices.siteConditionChangedCheckLatest);
    const now = at ?? gameNow();
    const dueAt = new Date(now + gameHoursMs(EMERGENCY_HOURS));
    const revision = b.condition_revision + 1;
    await c.query(`UPDATE buildings SET repair_due_at=$2,condition_revision=$3 WHERE id=$1`, [
      buildingId,
      dueAt,
      revision,
    ]);
    await createWorkOrder(c, {
      bodyId, kind: 'repair', hostId: buildingId, nowMs: now, totalMs: dueAt.getTime() - now,
      payload: { bodyId, playerId, buildingId, revision, site: b.key }, cost: { ore: repairOre },
    });
    return { revision, dueAt: dueAt.toISOString(), paidOre: 0 };
  }, worlds.pending);
}

/** Any intervening hit or change of title invalidates this exact event. */
export const finishSiteRepair: EventHandler = async (c, event) => {
  if (event.payload.workId) return deliverOrder(c, event, mendSite);
  return mendSite(c, event, true);
};

async function mendSite(c: pg.PoolClient, event: GameEvent, direct = false) {
  const { bodyId, buildingId, playerId, revision } = event.payload;
  const { rowCount } = await c.query('SELECT 1 FROM bodies WHERE id=$1 AND owner_id=$2 FOR UPDATE', [
    bodyId,
    playerId,
  ]);
  if (!rowCount) return;
  const { rows: [repaired] } = await c.query(
    `UPDATE buildings
    SET combat_hp=NULL,incident_at=NULL,abandoned_at=NULL,repair_due_at=NULL,
        condition_revision=condition_revision+1
    WHERE body_id=$1 AND id=$2 AND condition_revision=$3 AND repair_due_at=$4 AND status='active' RETURNING key,recipe`,
    [bodyId, buildingId, revision, event.dueAt],
  );
  // A paid order already resets stock rates at its accounting time. A saved
  // alarm without a work order must restart the separator at the alarm itself.
  if (repaired && (isGenerator(repaired.key) || (direct && isGenericMine(repaired.key, repaired.recipe))))
    await recomputePlanetRates(c, String(bodyId), event.dueAt.getTime());
}
