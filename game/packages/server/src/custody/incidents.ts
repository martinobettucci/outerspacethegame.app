/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { lostWorld, wakeWorld } from './planetTime.js';
/** @spec docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import type { PoolClient } from 'pg';
import { lockAffected, MAX_IDS_PER_LIST, type Impact } from './impactReceipts.js';
import { advanceReceipt, lockReceipt } from './receiptWrites.js';

export async function hasHold(c: PoolClient, host: string) {
  return !!(
    await c.query(
      "SELECT 1 FROM custody_receipts WHERE host_id=$1 AND phase IN ('packing','sealed') LIMIT 1",
      [host],
    )
  ).rowCount;
}

/** Caller owns the affected body for the entire hazard and its ordinary physical effects. */
async function resolveIncident(c: PoolClient, impact: Impact, reason: string) {
  for (const { id, action } of await lockAffected(c, impact)) {
    const r = await lockReceipt(c, id);
    if (r?.kind === 'world' && r.phase === 'sealed') {
      if (action === 'conquered') await wakeWorld(c, r, impact.atMs, true);
      else if (action === 'lost') await lostWorld(c, r, impact.atMs, reason);
      continue;
    }
    if (r) await advanceReceipt(c, r, { phase: action, atMs: impact.atMs, reason });
  }
}

export async function loseHost(
  c: PoolClient,
  host: string,
  atMs: number,
  reason: 'capture' | 'nova' | 'extinction',
) {
  const target =
    reason === 'capture'
      ? { effect: 'capture' as const, conqueredHosts: [host] }
      : { effect: 'destroy' as const, destroyedHosts: [host] };
  await resolveIncident(c, { ...target, atMs: Math.trunc(atMs), damage: 0 }, reason);
}

export async function hitWorld(c: PoolClient, id: string, at: number, damage: number) {
  if (!(damage > 0)) return;
  await resolveIncident(c, { effect: 'impact', damage, atMs: Math.trunc(at), worldIds: [id] }, 'damage');
}

/** A building hit interrupts only goods being packed in that physical building. */
export async function hitStore(c: PoolClient, structure: string, atMs: number, damage: number) {
  if (damage <= 0) return;
  const { rows } = await c.query<{ id: string; kind: string }>(
    `SELECT p.id,r.kind FROM planet_items p JOIN custody_receipts r
   ON r.subject_id=p.id AND r.host_id=p.body_id WHERE p.warehouse_id=$1
   AND r.kind IN ('article','card') AND r.phase='packing'
    UNION ALL SELECT s.id,r.kind FROM ships s JOIN custody_receipts r
      ON r.subject_id=s.id AND r.host_id=s.docked_body_id
      WHERE s.warehouse_id=$1 AND r.kind='ship' AND r.phase='packing'
    UNION ALL SELECT g.id,r.kind FROM ground_units g JOIN custody_receipts r
      ON r.subject_id=g.id AND r.host_id=g.body_id
      WHERE g.warehouse_id=$1 AND r.kind='unit' AND r.phase='packing'
    ORDER BY id`,
    [structure],
  );
  for (let i = 0; i < rows.length; i += MAX_IDS_PER_LIST)
    await resolveIncident(
      c,
      {
        effect: 'impact',
        damage,
        atMs: Math.trunc(atMs),
        itemIds: rows
          .slice(i, i + MAX_IDS_PER_LIST)
          .filter((r) => r.kind === 'article' || r.kind === 'card')
          .map((r) => r.id),
        shipIds: rows
          .slice(i, i + MAX_IDS_PER_LIST)
          .filter((r) => r.kind === 'ship')
          .map((r) => r.id),
        unitIds: rows
          .slice(i, i + MAX_IDS_PER_LIST)
          .filter((r) => r.kind === 'unit')
          .map((r) => r.id),
      },
      'damage',
    );
}
