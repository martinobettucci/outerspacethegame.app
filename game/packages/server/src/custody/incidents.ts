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

/** A building hit interrupts only goods being packed in that physical building. */
export async function hitStore(c: PoolClient, structure: string, atMs: number, damage: number) {
  if (damage <= 0) return;
  const { rows } = await c.query<{ id: string }>(
    `SELECT p.id FROM planet_items p JOIN custody_receipts r
   ON r.subject_id=p.id AND r.host_id=p.body_id WHERE p.warehouse_id=$1
   AND r.kind IN ('article','card') AND r.phase='packing' ORDER BY p.id`,
    [structure],
  );
  for (let i = 0; i < rows.length; i += MAX_IDS_PER_LIST)
    await resolveIncident(
      c,
      {
        effect: 'impact',
        damage,
        atMs: Math.trunc(atMs),
        itemIds: rows.slice(i, i + MAX_IDS_PER_LIST).map((r) => r.id),
      },
      'damage',
    );
}
