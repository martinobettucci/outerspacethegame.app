/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O5-45 | docs/DESIGN_GUIDE.md §6.5 | docs/DAT.md §14.192 */
/** A delivery belongs to a work. Its alarm is a consequence of the
 * clock, never authority to take goods or to finish an unpaid order. */
import type pg from 'pg';
import type { OrderKind, WorkSubject } from '@atg/shared';
import { enqueue, type EventKind } from '../sim/events.js';
import type { SiteWork } from './works.js';

export interface Delivery {
  kind: OrderKind;
  bodyId?: string;
  shipId?: string;
  hostId?: string;
  targetId?: string;
  gateId?: string;
  cargo: boolean;
  payload: pg.QueryResultRow;
}

const effects = {
  ship: 'ship_built', item: 'item_fabricated', unit: 'combat_ground', install: 'item_installed',
  remove: 'item_uninstalled', repair: 'structure_mended', port: 'hull_repaired', gate: 'stargate_built',
  habitat: 'work_step', course: 'orbital_step', batch: 'conversion_edge', retool: 'retool_complete',
  burn: 'work_step',
} satisfies Record<OrderKind, EventKind>;

export const deliveryKind = (o: Delivery): EventKind =>
  o.kind === 'unit' && o.shipId ? 'unit_built' : effects[o.kind];

/** Expose only the subject of the work. In particular no captain, hidden
 * destination, item identity, former recipe or other world's balance. */
export function orderSubject(w: SiteWork): WorkSubject | undefined {
  const o = w.order;
  if (!o) return;
  const p = o.payload;
  return {
    name: String(p.name ?? p.itemKey ?? p.unitKey ?? p.recipe ?? p.site ?? o.kind),
    store: p.tank ? 'tank' : o.cargo ? 'hold' : o.shipId ? 'ship' : 'world',
    hostId: o.hostId, targetId: o.targetId, queue: p.queue, level: p.level, size: p.size, category: p.category,
    ...(p.factory && !w.line && { missingLine: true }),
    ...(p.prior && { prior: p.prior }),
    ...(o.kind === 'gate' && { shared: !!p.shared }),
    ...(o.kind === 'habitat' && { parts: { fitted: (p.mounted?.length ?? 0) + (p.priorCores ?? 0), total: p.cores + (p.priorCores ?? 0),
      waiting: (p.mounted?.length ?? 0) < p.cores && w.doneMs >= (w.limitMs ?? w.totalMs) } }),
  };
}

/** A halted clock has no due date. A fully earned effect can still be
 * waiting in the event queue. Do not postpone it on every reading. */
export function orderDeadline(w: SiteWork, nowMs: number): number | null {
  const target = w.limitMs ?? w.totalMs;
  if (w.state === 'suspended' || w.state === 'held') return null;
  if (w.doneMs >= target) return w.paidAtMs ?? w.endsAtMs ?? nowMs;
  return w.state === 'running' ? nowMs + target - w.doneMs : null;
}

export async function clearAlarm(c: pg.PoolClient, id: string) {
  await c.query(`DELETE FROM events WHERE processed_at IS NULL AND payload ? 'workId' AND payload->>'workId'=$1`, [id]);
}

/** Keep the original busy flags until the effect or an explicit abandon.
 * The current alarm and the public countdown always come from works. */
export async function writeOrderAlarm(c: pg.PoolClient, w: SiteWork, nowMs: number) {
  const o = w.order!;
  const end = orderDeadline(w, nowMs);
  if (end === w.endsAtMs) return;
  const date = end === null ? null : new Date(end);
  await c.query('UPDATE works SET due_at=$2 WHERE id=$1', [w.id, date]);
  await clearAlarm(c, w.id);
  if (o.kind === 'repair' && date) {
    await c.query('UPDATE buildings SET repair_due_at=$2 WHERE id=$1 AND condition_revision=$3',
      [o.hostId, date, o.payload.revision]);
  } else if (o.kind === 'retool') {
    if (!o.payload.line) await c.query('UPDATE buildings SET completes_at=$2 WHERE id=$1', [o.hostId, date]);
    else if (date) await c.query(
      `UPDATE buildings SET lines=(SELECT jsonb_agg(CASE WHEN l->>'recipe'=$2
          THEN jsonb_set(l,'{readyAt}',to_jsonb($3::text)) ELSE l END ORDER BY n)
          FROM jsonb_array_elements(lines) WITH ORDINALITY AS line(l,n)) WHERE id=$1 AND lines IS NOT NULL`,
      [o.hostId, o.payload.line, date.toISOString()]);
  } else if (o.kind === 'gate') {
    await c.query(`UPDATE stargates SET completes_at=(SELECT CASE WHEN bool_and(due_at IS NOT NULL)
        THEN max(due_at) END FROM works WHERE gate_id=$1 AND closed_at IS NULL)
        WHERE id=$1 AND status='building'`, [o.gateId]);
  }
  if (!date) return;
  const payload = { ...o.payload, workId: w.id,
    ...(o.kind === 'unit' && o.bodyId && { phase: 'build', ready: end }),
    ...(o.kind === 'course' && { step: Number(o.payload.done) + 1 }) };
  await enqueue(c, deliveryKind(o), date, payload);
}
