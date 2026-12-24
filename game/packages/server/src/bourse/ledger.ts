/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import { bourseRules as rules, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue } from '../sim/events.js';
import { ms, type Row } from '../services/exchangeBase.js';
import { refund, refundReward, titleOrders } from './storage.js';

type Client = pg.PoolClient;
type Ledger = rules.BourseLedger;

export async function readLedger(c: Client, body: string, resource: ResourceId): Promise<Ledger> {
  const keys = [body, resource];
  const { rows: [vault] } = await c.query(
    'SELECT amount_mt FROM bourse_vault WHERE body_id=$1 AND resource=$2', keys,
  );
  const { rows: titles } = await c.query(
    'SELECT * FROM bourse_titles WHERE body_id=$1 AND resource=$2 ORDER BY acquired_at,id', keys,
  );
  const { rows: liens } = await c.query(
    'SELECT * FROM bourse_trips WHERE body_id=$1 AND resource=$2 AND owed_mt>0 ORDER BY due_at,id', keys,
  );
  return {
    placeId: body, resource, maturityMs: null, vaultMt: Number(vault?.amount_mt ?? 0),
    titles: titles.map((r) => ({ id: r.id, playerId: r.player_id, atMs: ms(r.acquired_at), amountMt: Number(r.amount_mt) })),
    liens: liens.map((r) => ({
      id: r.id, playerId: r.player_id, depotId: r.from_body_id, dueAtMs: ms(r.due_at),
      amountMt: Number(r.owed_mt), bondMt: Number(r.bond_mt),
    })),
  };
}

/** A deadline or casualty can consume a pledged title. Retire only orders
 * which no longer have cover. Earlier reservations have priority. */
async function protectReservations(c: Client, next: Ledger, at: number) {
  const orders = await titleOrders(c, next, at);
  const retire: string[] = [];
  for (const player of new Set(orders.map((order) => order.playerId))) {
    retire.push(...rules.bourseTitleCover(next, player, orders, at).cancelOrderIds);
  }
  if (retire.length) await c.query('DELETE FROM bourse_orders WHERE id=ANY($1::uuid[])', [retire]);
}

/** Materialize only changed title lots. The position itself is a view.
 * The caller persists the corresponding physical movements before commit. */
export async function saveAssets(c: Client, before: Ledger, next: Ledger, at: number) {
  if (before.vaultMt !== next.vaultMt) {
    await c.query(
      `INSERT INTO bourse_vault(body_id,resource,amount_mt) VALUES($1,$2,$3)
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_mt=excluded.amount_mt`,
      [next.placeId, next.resource, next.vaultMt],
    );
  }
  const old = new Map(before.titles.map((lot) => [lot.id, lot]));
  let consumed = false;
  for (const title of next.titles) {
    const prior = old.get(title.id);
    old.delete(title.id);
    if (!prior) {
      // The pure fill uses local leg identifiers. Persist independent identities for both legs.
      await c.query(
        `INSERT INTO bourse_titles(id,body_id,resource,player_id,amount_mt,acquired_at)
         VALUES($1,$2,$3,$4,$5,$6)`,
        [randomUUID(), next.placeId, next.resource, title.playerId, title.amountMt, new Date(title.atMs)],
      );
    } else if (title.amountMt !== prior.amountMt) {
      await c.query('UPDATE bourse_titles SET amount_mt=$2 WHERE id=$1', [title.id, title.amountMt]);
      consumed = true;
    }
  }
  if (old.size) await c.query('DELETE FROM bourse_titles WHERE id=ANY($1::uuid[])', [[...old.keys()]]);
  if (consumed || old.size) await protectReservations(c, next, at);
}

export async function scheduleDelivery(c: Client, tripId: string, due: Date) {
  await enqueue(c, 'bourse_delivery', due, { tripId });
}

export async function tripById(c: Client, id: string): Promise<Row | undefined> {
  const { rows } = await c.query(
    `SELECT t.*,p.ship_id,p.containers FROM bourse_trips t
     LEFT JOIN bourse_parcels p ON p.trip_id=t.id WHERE t.id=$1 FOR UPDATE OF t`, [id],
  );
  return rows[0];
}

/** Apply a complete crossing in memory first, so previews and submitted
 * orders agree even when several fills repay the same lien. */
export function postFills(base: Ledger, quote: Ledger, fills: readonly rules.BourseFill[]) {
  return rules.settleBourseFills(fills.map((fill) => ({
    fill, tradeId: fill.incomingOrderId + '/' + fill.restingOrderId,
  })), base, quote);
}

export async function settlePosting(c: Client, before: Ledger, posting: rules.BoursePosting, now: number) {
  const { ledger: next, released } = posting;
  await saveAssets(c, before, next, now);
  const old = new Map(before.liens.map((lot) => [lot.id, lot]));
  const remaining = new Map(next.liens.map((lot) => [lot.id, lot]));
  const aboard = new Set<string>();
  for (const prior of old.values()) {
    const rest = remaining.get(prior.id);
    if (rest?.amountMt === prior.amountMt) continue;
    const t = await tripById(c, prior.id);
    if (!t) throw new Error('Missing settlement lien');
    if (t.ship_id) aboard.add(prior.id);
    if (!rest && !t.ship_id) {
      await refundReward(c, t, now);
      await c.query('DELETE FROM bourse_trips WHERE id=$1', [prior.id]);
    } else {
      await c.query(
        `UPDATE bourse_trips SET owed_mt=$2,bond_mt=$3,amount_mt=$4 WHERE id=$1`,
        [prior.id, rest?.amountMt ?? 0, rest?.bondMt ?? 0, t.ship_id ? t.amount_mt : rest!.amountMt],
      );
    }
  }
  for (const lien of next.liens) {
    if (old.has(lien.id)) continue;
    const id = randomUUID();
    const due = new Date(now + Math.ceil((lien.dueAtMs - now) / config.TIME_SCALE));
    await c.query(
      `INSERT INTO bourse_trips(id,body_id,player_id,resource,from_body_id,to_body_id,
          amount_mt,owed_mt,bond_mt,created_at,due_at)
       VALUES($1,$2,$3,$4,$5,$2,$6,$6,$7,$8,$9)`,
      [id, next.placeId, lien.playerId, next.resource, lien.depotId, lien.amountMt, lien.bondMt, new Date(now), due],
    );
    await scheduleDelivery(c, id, due);
  }
  for (const r of released) {
    // At sea, the parcel still contains the principal. Its newly personal
    // part is paid on arrival and may still burn before reaching port.
    const returned = r.bondMt + (aboard.has(r.lienId) ? 0 : r.principalMt);
    await refund(c, r.depotId, r.playerId, next.resource, returned, now);
  }
}
