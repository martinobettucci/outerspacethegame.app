/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** A stale alarm must be harmless even if the same subject is ordered again.
 * The old effects still own the unique item, ship, gate, repair and unit. */
import { COLONIZER_ITEM_KEY, workDone } from '@atg/shared';
import type pg from 'pg';
import { enqueue, type EventHandler, type GameEvent } from '../sim/events.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { lockGround } from './hullLocks.js';
import { deliveryKind } from './orderClock.js';
import { settleShipWorks } from './shipWorks.js';
import { dayMs, workRow, type SiteWork } from './works.js';

type Client = pg.PoolClient;

/** Never bring a store backwards when a player has seen it after the due
 * instant. This lookup runs again under the locks taken by the caller. */
export async function earnedWork(c: Client, event: GameEvent): Promise<SiteWork | null> {
  const id = String(event.payload.workId);
  const read = async () => (await c.query(
    'SELECT * FROM works WHERE id=$1 AND closed_at IS NULL AND due_at=$2', [id, event.dueAt])).rows[0];
  const row = await read();
  if (!row) return null;
  const w = workRow(row);
  if (!w.order || deliveryKind(w.order) !== event.kind || w.state === 'suspended' || w.state === 'held') return null;
  const at = Math.max(event.dueAt.getTime(), w.asOfMs);
  if (row.body_id) await recomputePlanetRates(c, row.body_id, at);
  else await settleShipWorks(c, row.ship_id, at);
  const paid = await read();
  if (!paid || paid.state === 'held' || paid.state === 'suspended') return null;
  const result = workRow(paid);
  return result.doneMs >= (result.limitMs ?? result.totalMs) ? result : null;
}

export async function nextPoint(c: Client, w: SiteWork, payload: pg.QueryResultRow, limit: number | null) {
  await c.query(`UPDATE works SET payload=$2,limit_ms=$3,due_at=NULL,state='waiting',waiting_for='{}'
    WHERE id=$1 AND closed_at IS NULL`, [w.id, payload, limit]);
}

/** A physical, individually identified module can only be fitted whole.
 * Never consume it before that share of the structure has been built. */
async function fitModule(c: Client, event: GameEvent, w: SiteWork) {
  const { bodyId, payload: p } = w.order!;
  if (p.mounted.length < p.cores) {
    const { rows: [part] } = await c.query(
      `DELETE FROM planet_items WHERE id=(SELECT id FROM available_planet_items
          WHERE body_id=$1 AND item_key=$2 ORDER BY created_at,id LIMIT 1 FOR UPDATE) RETURNING id`,
      [bodyId, COLONIZER_ITEM_KEY]);
    if (!part) {
      // A store movement can also wake this work before this fallback.
      const retry = new Date(w.asOfMs + Math.max(1, Math.ceil(dayMs() / 24)));
      await c.query("UPDATE works SET state='waiting',due_at=$2 WHERE id=$1", [w.id, retry]);
      await enqueue(c, 'work_step', retry, event.payload);
      return;
    }
    p.mounted.push(part.id);
    if (!workDone(w)) {
      await nextPoint(c, w, p, Math.ceil((p.mounted.length + 1) * w.totalMs / p.cores));
      await recomputePlanetRates(c, bodyId!, w.asOfMs);
      return;
    }
  }
  await c.query('DELETE FROM works WHERE id=$1', [w.id]);
  await c.query('UPDATE orbital_projects SET ready_at=$2 WHERE id=$1', [p.projectId, event.dueAt]);
  await recomputePlanetRates(c, bodyId!, w.asOfMs);
}

/** Deliver a gate only after the two independent stores have covered
 * their own halves. The first paid row waits at zero flow. */
async function paidGate(c: Client, w: SiteWork, at: Date) {
  const { gateId, payload } = w.order!;
  const { rows } = await c.query(
    'SELECT * FROM works WHERE gate_id=$1 AND closed_at IS NULL ORDER BY body_id FOR UPDATE', [gateId]);
  if (rows.length !== (payload.shared ? 2 : 1) ||
      rows.some(r => !workDone(workRow(r)) || !r.due_at || r.due_at > at)) return false;
  await c.query('DELETE FROM works WHERE gate_id=$1 AND closed_at IS NULL', [gateId]);
  await c.query("UPDATE stargates SET completes_at=$2 WHERE id=$1 AND status='building'", [gateId, at]);
  return true;
}

/**
 * A weapon sold before the change still holds the foundry. Settle the
 * waiting queue with that hold in place, then mark the paid weapon as
 * finished before serving the line. Storage or siege retries are separate
 * from the turn on the line. The worker marks the event processed later.
 */
export async function releasePaidFoundry(c: Client, event: GameEvent, bodyId: string) {
  const hostId = event.payload.hostId;
  if (!hostId || event.payload.finishedAtMs !== undefined) return;
  const { rows: [tail] } = await c.query(
    `SELECT max(w.as_of) AS last FROM works w
       WHERE w.body_id=$1 AND w.host_id=$2 AND w.closed_at IS NULL AND w.payload->>'foundry'='true'
         AND EXISTS (SELECT FROM events WHERE id=$3 AND processed_at IS NULL AND NOT (payload ? 'workId'))`,
    [bodyId, hostId, event.id]);
  if (!tail?.last) return;
  const at = Math.max(event.dueAt.getTime(), tail.last.getTime());
  await recomputePlanetRates(c, bodyId, at);
  await c.query("UPDATE events SET payload=payload||jsonb_build_object('finishedAtMs',$2::bigint) WHERE id=$1",
    [event.id, event.dueAt.getTime()]);
  await recomputePlanetRates(c, bodyId, at);
}

/** Hand the ordinary effect a paid event. Its later storage or siege retries
 * no longer carry a work identifier and cannot charge a second time. */
export async function deliverOrder(c: Client, event: GameEvent, effect: EventHandler) {
  const { rows: [row] } = await c.query(
    'SELECT * FROM works WHERE id=$1 AND closed_at IS NULL AND due_at=$2', [event.payload.workId, event.dueAt]);
  if (!row) return;
  const ports: string[] = row.gate_id
    ? (await c.query('SELECT body_id FROM works WHERE gate_id=$1 AND closed_at IS NULL', [row.gate_id])).rows.map(r => r.body_id)
    : row.body_id ? [row.body_id] : [];
  await lockGround(c, { ports, hulls: [row.ship_id, row.target_ship_id], port: true });
  const w = await earnedWork(c, event);
  if (!w) return;
  const o = w.order!, p = o.payload;
  if (o.kind === 'habitat') return fitModule(c, event, w);
  if (!workDone(w)) return;
  if (o.gateId) {
    if (!await paidGate(c, w, event.dueAt)) return;
  } else {
    await c.query('DELETE FROM works WHERE id=$1', [w.id]);
  }
  const payload = { ...p };
  if (o.kind === 'unit' && o.bodyId) {
    await c.query('UPDATE unit_queue SET ready_at=$2 WHERE id=$1', [p.queue, event.dueAt]);
    Object.assign(payload, { phase: 'build', ready: event.dueAt.getTime() });
  }
  if (o.kind === 'batch') {
    // Arm the existing completion exactly once, preserving its outputs,
    // stowage limits and hull effects. Other reads cannot arm it.
    const { rowCount } = await c.query(
      `UPDATE ships SET conversions=jsonb_set(conversions,ARRAY[$2::text],
          ((conversions->$2::text)-'workId') || jsonb_build_object('processEndsAtMs',$4::bigint))
        WHERE id=$1 AND conversions->$2::text->>'workId'=$3`,
      [o.shipId, p.itemKey, w.id, event.dueAt.getTime()]);
    if (!rowCount) return;
  }
  await effect(c, { ...event, payload });
  if (o.shipId) await settleShipWorks(c, o.shipId, w.asOfMs);
  else if (o.bodyId && o.kind !== 'gate') await recomputePlanetRates(c, o.bodyId, w.asOfMs);
}

export const workStep: EventHandler = async (c, event) => {
  if (event.payload.workId) return deliverOrder(c, event, async () => {});
  if (!event.payload.shipId) return;
  const id = String(event.payload.shipId);
  await lockGround(c, { hulls: [id] });
  await settleShipWorks(c, id, event.dueAt.getTime());
};
