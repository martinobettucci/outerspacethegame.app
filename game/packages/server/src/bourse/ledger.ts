/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { noteQueued } from '../operations/requestLink.js';
import { bourseRules as rules, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { fillFees } from '../observatory/business.js';
import { enqueue } from '../sim/events.js';
import { ms, type Row } from '../services/exchangeBase.js';
import { instant, refundTotal, titleOrders } from './storage.js';

type Client = pg.PoolClient;
type Ledger = rules.BourseLedger;

export async function readLedger(
  c: Client, body: string, resource: ResourceId, maturityMs: number | null = null,
): Promise<Ledger> {
  const keys = [body, resource, instant(maturityMs)];
  const scope = 'body_id=$1 AND resource=$2 AND maturity_at IS NOT DISTINCT FROM $3::timestamptz';
  const { rows: [vault] } = await c.query(
    `SELECT amount_mt FROM bourse_vault WHERE ${scope}`, keys,
  );
  const { rows: titles } = await c.query(
    `SELECT * FROM bourse_titles WHERE ${scope} ORDER BY acquired_at,id`, keys,
  );
  const { rows: liens } = maturityMs === null ? await c.query(
    'SELECT * FROM bourse_trips WHERE body_id=$1 AND resource=$2 AND owed_mt>0 ORDER BY due_at,id',
    [body, resource],
  ) : await c.query(
    `SELECT id,player_id,depot_body_id AS from_body_id,maturity_at AS due_at,amount_mt AS owed_mt,bond_mt
     FROM bourse_forward_liens WHERE ${scope} ORDER BY id`, keys,
  );
  return {
    placeId: body, resource, maturityMs, vaultMt: Number(vault?.amount_mt ?? 0),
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
  // A delayed casualty can consume a title pledged after the event's timestamp.
  // Recheck the reservations that can execute now, including these newer rows.
  at = Math.max(at, gameNow());
  // A delivery can fall due after the longest resting order. If the
  // expiry worker is late, retire spent title reservations before
  // releasing their backing. A title never refunds physical stock.
  await c.query(
    `DELETE FROM bourse_orders WHERE body_id=$1 AND depot_body_id IS NULL
       AND CASE side WHEN 'sell' THEN base ELSE quote END=$2 AND expires_at <= $3 AND maturity_at IS NOT DISTINCT FROM $4::timestamptz`,
    [next.placeId, next.resource, new Date(at), instant(next.maturityMs)],
  );
  const orders = await titleOrders(c, next, at);
  const groups = new Map<string, { orders: rules.BourseOrder[]; titles: rules.BourseTitle[] }>();
  for (const order of orders) {
    if (!groups.has(order.playerId)) groups.set(order.playerId, { orders: [], titles: [] });
    groups.get(order.playerId)!.orders.push(order);
  }
  for (const title of next.titles) groups.get(title.playerId)?.titles.push(title);
  const retire: string[] = [];
  for (const [player, held] of groups) {
    // A net position cannot have both titles and debt. A debtor has no cover.
    const lots = { ...next, titles: held.titles, liens: [] };
    retire.push(...rules.bourseTitleCover(lots, player, held.orders, at).cancelOrderIds);
  }
  if (retire.length) await c.query('DELETE FROM bourse_orders WHERE id=ANY($1::uuid[])', [retire]);
}

/** Materialize only changed title lots. The position itself is a view.
 * The caller persists the corresponding physical movements before commit. */
export async function saveAssets(c: Client, before: Ledger, next: Ledger, at: number, promoting = false) {
  if (before.placeId !== next.placeId || before.resource !== next.resource || before.maturityMs !== next.maturityMs) {
    throw new Error('Ledger scope changed');
  }
  if (before.vaultMt !== next.vaultMt) {
    await c.query(
      `INSERT INTO bourse_vault(body_id,resource,amount_mt,maturity_at) VALUES($1,$2,$3,$4)
       ON CONFLICT(body_id,resource,maturity_at) DO UPDATE SET amount_mt=excluded.amount_mt`,
      [next.placeId, next.resource, next.vaultMt, instant(next.maturityMs)],
    );
  }
  const old = new Map(before.titles.map((lot) => [lot.id, lot]));
  const added: rules.BourseTitle[] = [], changed: rules.BourseTitle[] = [];
  for (const title of next.titles) {
    const prior = old.get(title.id);
    old.delete(title.id);
    if (!prior) added.push(title);
    else if (title.amountMt !== prior.amountMt) changed.push(title);
  }
  if (added.length) await c.query(
    `INSERT INTO bourse_titles(id,body_id,resource,player_id,amount_mt,acquired_at,maturity_at)
     SELECT coalesce(promoted, gen_random_uuid()),$1,$2,holder,amount,stamp,$7
       FROM unnest($3::uuid[],$4::bigint[],$5::timestamptz[],$6::uuid[]) AS lot(holder,amount,stamp,promoted)`,
    [next.placeId, next.resource, added.map((t) => t.playerId), added.map((t) => t.amountMt),
      added.map((t) => new Date(t.atMs)), added.map((t) => promoting ? t.id : null), instant(next.maturityMs)],
  );
  if (changed.length) await c.query(
    `UPDATE bourse_titles t SET amount_mt=lot.amount
     FROM unnest($1::uuid[],$2::bigint[]) AS lot(id,amount) WHERE t.id=lot.id`,
    [changed.map((t) => t.id), changed.map((t) => t.amountMt)],
  );
  if (old.size) await c.query('DELETE FROM bourse_titles WHERE id=ANY($1::uuid[])', [[...old.keys()]]);
  if (changed.length || old.size) await protectReservations(c, next, at);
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
export function postFills(
  base: Ledger, quote: Ledger, fills: readonly rules.BourseFill[], paid?: rules.BoursePaidInFuel,
) {
  return rules.settleBourseFills(fills.map((fill) => ({
    fill, tradeId: fill.incomingOrderId + '/' + fill.restingOrderId,
  })), base, quote, config.TIME_SCALE, paid);
}

/** There is no trip or delivery event for a forward. Removing a lot
 * here can mean a refund, conversion to a claim, or promotion to spot. */
export async function saveForwardLiens(c: Client, before: Ledger, next: Ledger) {
  if (next.maturityMs === null || next.maturityMs !== before.maturityMs) throw new Error('Undated forward');
  const old = new Map(before.liens.map((lot) => [lot.id, lot]));
  const added: rules.BourseLien[] = [];
  const changed: rules.BourseLien[] = [];
  for (const lien of next.liens) {
    const prior = old.get(lien.id);
    old.delete(lien.id);
    if (!prior) added.push(lien);
    else if (prior.amountMt !== lien.amountMt || prior.bondMt !== lien.bondMt) changed.push(lien);
  }
  if (added.length) await c.query(
    `INSERT INTO bourse_forward_liens(id,body_id,resource,player_id,depot_body_id,maturity_at,amount_mt,bond_mt)
     SELECT gen_random_uuid(), $1, $2, holder, depot, $3, amount, bond
       FROM unnest($4::uuid[],$5::uuid[],$6::bigint[],$7::bigint[]) AS lot(holder,depot,amount,bond)`,
    [next.placeId, next.resource, instant(next.maturityMs), added.map(l => l.playerId),
     added.map(l => l.depotId), added.map(l => l.amountMt), added.map(l => l.bondMt)]
  );
  if (changed.length) await c.query(
    `UPDATE bourse_forward_liens f SET amount_mt=lot.amount,bond_mt=lot.bond
       FROM unnest($1::uuid[],$2::bigint[],$3::bigint[]) AS lot(id,amount,bond) WHERE f.id=lot.id`,
    [changed.map(l => l.id), changed.map(l => l.amountMt), changed.map(l => l.bondMt)]
  );
  if (old.size) await c.query('DELETE FROM bourse_forward_liens WHERE id=ANY($1::uuid[])', [[...old.keys()]]);
}

export async function settlePosting(
  c: Client, before: Ledger, posting: rules.BoursePosting, now: number,
  timing: { effectiveAt: number; promoting?: boolean; lost?: ReadonlySet<string> } = { effectiveAt: now },
) {
  const { ledger: next, released } = posting;
  await saveAssets(c, before, next, now, timing.promoting);
  const old = new Map(before.liens.map((lot) => [lot.id, lot]));
  const remaining = new Map(next.liens.map((lot) => [lot.id, lot]));
  const aboard = new Set<string>();
  const refunds = new Map<string, { depot: string; player: string; resource: string; amount: bigint }>();
  function release(depot: string, player: string, resource: string, amount: bigint) {
    const key = [depot, player, resource].join('/');
    const group = refunds.get(key);
    if (group) group.amount += amount;
    else refunds.set(key, { depot, player, resource, amount });
  }
  if (next.maturityMs !== null) {
    await saveForwardLiens(c, before, next);
    for (const r of released) release(r.depotId, r.playerId, next.resource, BigInt(r.principalMt) + BigInt(r.bondMt));
    for (const r of refunds.values()) await refundTotal(c, r.depot, r.player, r.resource, r.amount, now, timing.lost);
    return;
  }
  const touched = before.liens.filter((l) => remaining.get(l.id)?.amountMt !== l.amountMt);
  if (touched.length) {
    const { rows } = await c.query(
      `SELECT t.*,p.ship_id FROM bourse_trips t LEFT JOIN bourse_parcels p ON p.trip_id=t.id
       WHERE t.id=ANY($1::uuid[]) ORDER BY t.id FOR UPDATE OF t`, [touched.map((l) => l.id)],
    );
    if (rows.length !== touched.length) throw new Error('Missing settlement lien');
    const remove: string[] = [];
    const update: { id: string; owed: number; bond: number; amount: number }[] = [];
    for (const t of rows) {
      const rest = remaining.get(t.id);
      if (t.ship_id) aboard.add(t.id);
      if (!rest && !t.ship_id) {
        if (t.reward_mt) release(t.reward_body_id, t.player_id, t.reward_resource, BigInt(t.reward_mt));
        if (t.reward_fuel_mt) release(t.reward_body_id, t.player_id, t.reward_fuel, BigInt(t.reward_fuel_mt));
        remove.push(t.id);
      } else {
        update.push({ id: t.id, owed: rest?.amountMt ?? 0, bond: rest?.bondMt ?? 0,
          amount: t.ship_id ? Number(t.amount_mt) : rest!.amountMt });
      }
    }
    if (remove.length) await c.query('DELETE FROM bourse_trips WHERE id=ANY($1::uuid[])', [remove]);
    if (update.length) await c.query(
      `UPDATE bourse_trips t SET owed_mt=u.owed,bond_mt=u.bond,amount_mt=u.amount
         FROM unnest($1::uuid[],$2::bigint[],$3::bigint[],$4::bigint[]) AS u(id,owed,bond,amount) WHERE t.id=u.id`,
      [update.map((r) => r.id), update.map((r) => r.owed), update.map((r) => r.bond), update.map((r) => r.amount)],
    );
  }
  const added = next.liens.filter((lien) => !old.has(lien.id));
  if (added.length) {
    const due = added.map((lien) => new Date(lien.dueAtMs));
    // Keep one event and one trace link per trip, without a round trip per fill.
    const { rows } = await c.query(
      `WITH debts AS (
         INSERT INTO bourse_trips(id,body_id,player_id,resource,from_body_id,to_body_id,
           amount_mt,owed_mt,bond_mt,created_at,due_at)
         SELECT gen_random_uuid(),$1,debtor,$2,depot,$1,amount,amount,bond,$3,due
         FROM unnest($4::uuid[],$5::uuid[],$6::bigint[],$7::bigint[],$8::timestamptz[])
           AS lot(debtor,depot,amount,bond,due)
         RETURNING id,due_at
       )
       INSERT INTO events(due_at,kind,payload)
       SELECT due_at,'bourse_delivery',jsonb_build_object('tripId',id) FROM debts ORDER BY due_at,id
       RETURNING id`,
      [next.placeId, next.resource, new Date(timing.effectiveAt), added.map((l) => l.playerId), added.map((l) => l.depotId),
        added.map((l) => l.amountMt), added.map((l) => l.bondMt), due],
    );
    for (const event of rows) noteQueued(event.id);
  }
  for (const r of released) {
    // At sea, the parcel still contains the principal. Its newly personal
    // part is paid on arrival and may still burn before reaching port.
    release(r.depotId, r.playerId, next.resource, BigInt(r.bondMt) + (aboard.has(r.lienId) ? 0n : BigInt(r.principalMt)));
  }
  for (const r of refunds.values()) await refundTotal(c, r.depot, r.player, r.resource, r.amount, now, timing.lost);
}

/** Trade sequence remains the last-price tie-breaker. A premium or the
 * promotion of a dated position never writes a trade in the pair. */
export async function recordFill(c: Client, f: rules.BourseFill) {
  await c.query(
    `INSERT INTO bourse_trades(body_id,base,quote,maker_id,taker_id,price,base_mt,quote_mt,
        base_fee_mt,quote_fee_mt,traded_at,maturity_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [f.placeId, f.base, f.quote, f.restingOrderId, f.incomingOrderId, f.priceMicros, f.baseMt, f.quoteMt,
      f.baseFeeMt, f.quoteFeeMt, new Date(f.atMs), instant(f.maturityMs)],
  );
  await fillFees(c, [f]);
}
