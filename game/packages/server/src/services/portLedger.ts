/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** Stock still committed to a visitor belongs to this port, out of reach
 * of other orders, until the service is earned or given back in kind. */
import { gameNow } from '../sim/devClock.js';
import type pg from 'pg';
import {
  isPortSupply, portLineDue, PORT_READING_DAYS, REPAIR_STEEL_T_PER_HP,
  PORT_RECEIPTS_PER_PAGE, type PortLine, type PortOrder, type PortReceipt,
  type PortService, type PortTotals, type ResourceBundle,
} from '@atg/shared';
import { config } from '../config.js';
import { notices } from '../messages/catalogue.js';
import { enqueue, type EventHandler } from '../sim/events.js';
import { crossingTime, gameDaysToRealMs } from '../sim/lazy.js';
import { evalShipHull, rebaseShipHull } from '../sim/shipDrain.js';
import { visitorRules } from './diplomacyAccess.js';
import { exchangeTransaction, grantExchangeClaim, iso, ms, postStock, unavailable, type Reader, type Row } from './exchangeBase.js';
import type { Payment } from './fuelPayment.js';
import { lockGround } from './hullLocks.js';
import { workRow } from './works.js';
import { balanceAt, workBalance, combine, fraction, items, less, type Advance } from './portAccounting.js';

export function advance(r: Row): Advance {
  return { line: r.line, paid: r.payment.received, materials: r.materials, served: r.delivered,
    started: ms(r.started_at), at: ms(r.as_of), rate: r.rate };
}

/** Load only the public receipt's own clock. NULL means a paid bin
 * predating the change. A lost workshop has no work left. */
async function attachWorks(c: Reader, receipts: Row[]) {
  const ids = receipts.filter(r => r.work_id && r.state === 'open').map(r => r.work_id);
  if (!ids.length) return;
  const { rows } = await c.query("SELECT * FROM works WHERE kind='port' AND id=ANY($1::uuid[])", [ids]);
  for (const r of receipts) {
    const row = rows.find(w => w.id === r.work_id && w.body_id === r.body_id && w.target_ship_id === r.ship_id);
    if (!row) continue;
    r.work = workRow(row);
    r.withdrawn = !!row.closed_at || !row.host_id;
  }
}

function balance(r: Row, at: number) {
  const a = advance(r);
  if (!r.work_id) return balanceAt(a, at, r.day_ms);
  if (r.work) return workBalance(a, r.work, at);
  return { delivered: r.delivered as number, used: r.used as ResourceBundle, earned: r.earned as ResourceBundle,
    unused: {}, unearned: less(a.paid, r.earned), done: false, end: at, next: at };
}

function statement(r: Row, at: number): PortReceipt {
  const reading = r.state === 'open' ? balance(r, at) : null;
  return { id: r.id, ref: r.ref, bodyId: r.body_id, port: r.port_name, shipId: r.ship_id, payerId: r.payer_id,
    at: iso(r.started_at), line: r.line, paid: r.payment.received, fromTankT: r.payment.fuel?.fromTankT ?? 0,
    delivered: reading?.delivered ?? r.delivered, state: r.state, returned: r.returned,
    ...(reading && r.work_id && r.work && !r.withdrawn && { workId: r.work_id }),
    ...(!r.work_id && Number.isFinite(r.until_ms) && { until: iso(Math.ceil(r.until_ms)) }) };
}

export async function signedReceipts(c: Reader, player: string, ref: string, now: number) {
  const { rows } = await c.query(
    'SELECT * FROM port_receipts WHERE player_id=$1 AND ref=$2 ORDER BY service', [player, ref]);
  await attachWorks(c, rows);
  return rows.map(r => statement(r, now));
}

export function portReceipts(pool: pg.Pool, player: string, ship?: string, now = gameNow(), before?: string) {
  return exchangeTransaction(pool, async c => {
    const { rows } = await c.query(
      `SELECT * FROM port_receipts WHERE player_id=$1 AND ($2::uuid IS NULL OR ship_id=$2 OR payer_id=$2)
        AND ($3::uuid IS NULL OR (started_at,id)<(SELECT started_at,id FROM port_receipts WHERE player_id=$1 AND id=$3))
       ORDER BY started_at DESC,id DESC LIMIT $4`, [player, ship, before, PORT_RECEIPTS_PER_PAGE]);
    await attachWorks(c, rows);
    return rows.map(r => statement(r, now));
  }, true);
}

function changes(r: Row, at: number) {
  const a = advance(r);
  const b = balance(r, at);
  const lines: (PortTotals & { from: number; to: number })[] = [];
  if (a.line.service === 'repair') {
    // When the workshop switched steel during this interval, split the
    // posting there. The rolling reading can cut through either steel.
    const add = (from: number, to: number, before: PortTotals, after: PortTotals) => {
      const earned = less(after.earned, before.earned), used = less(after.used, before.used);
      if (items(earned).length || items(used).length) lines.push({ from, to, earned, used });
    };
    const to = Math.min(at, b.end);
    if (!r.work_id && b.used.steel_h && !r.used.steel_h && (b.used.steel_l ?? 0) > (r.used.steel_l ?? 0)) {
      // Use the physical boundary itself. Recomputing work from the
      // absolute timestamp of the turn mixes traces of the two steels.
      const light = a.materials.steel_l!;
      const points = light / REPAIR_STEEL_T_PER_HP;
      const turn = Math.min(to, a.at + Math.max(0, points - a.served) * r.day_ms / a.rate);
      const ceiling = portLineDue(a.line);
      const share = ceiling ? Math.min(1, points * a.line.price.unitT / ceiling) : 0;
      const middle = { earned: fraction(a.paid, share), used: { steel_l: light } };
      add(a.at, turn, r as PortTotals, middle);
      add(turn, to, middle, b);
    } else add(a.at, to, r as PortTotals, b);
  } else {
    let before = r.earned;
    for (let n = r.delivered + 1; n <= b.delivered; n++) {
      const from = a.started + (n - 1) * r.day_ms;
      const earned = fraction(a.paid, n / a.line.quantity);
      lines.push({ from, to: from, earned: less(earned, before), used: {} });
      before = earned;
    }
  }
  return { lines, b };
}

/** A snapshot doesn't write a tick. The last, unposted interval counts too. */
export async function portReading(c: Reader, body: string, host: string, at: number) {
  const cut = at - gameDaysToRealMs(PORT_READING_DAYS, config.TIME_SCALE);
  const result: Partial<Record<PortService, PortTotals>> = {};
  const count = (service: PortService, from: number, to: number, delta: PortTotals) => {
    if (to < cut || from > at) return;
    const share = to === from ? 1 : (Math.min(to, at) - Math.max(cut, from)) / (to - from);
    const total = result[service] ??= { earned: {}, used: {} };
    total.earned = combine(total.earned, fraction(delta.earned, share));
    total.used = combine(total.used, fraction(delta.used, share));
  };
  const { rows } = await c.query(
    'SELECT * FROM port_postings WHERE body_id=$1 AND host_id=$2 AND posted_ms>=$3',
    [body, host, cut]);
  for (const r of rows) count(r.service, r.started_ms, r.posted_ms, { earned: r.earned, used: r.used });
  const active = await c.query(
    "SELECT * FROM port_receipts WHERE body_id=$1 AND host_id=$2 AND state='open'", [body, host]);
  await attachWorks(c, active.rows);
  for (const r of active.rows) {
    for (const delta of changes(r, at).lines) count(r.service, delta.from, delta.to, delta);
  }
  return result;
}

async function post(c: pg.PoolClient, r: Row, from: number, to: number, totals: PortTotals) {
  await c.query(
    `INSERT INTO port_postings(receipt_id,body_id,host_id,service,started_ms,posted_ms,earned,used)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
    [r.id, r.body_id, r.host_id, r.service, from, to, totals.earned, totals.used]);
}

/** A payment reaches the host now. Return the change in spendable stock.
 * The remainder is held in the receipt, never in both places. */
export async function openReceipt(c: pg.PoolClient, order: PortOrder, player: string,
  ship: string, line: PortLine, payment: Payment, now: number, workId?: string) {
  const type = line.service;
  const day = gameDaysToRealMs(1, config.TIME_SCALE);
  const ongoing = type === 'repair' || ((type === 'berth' || type === 'parking') && payment.receivedT > 0);
  const delivered = !ongoing ? line.quantity : type === 'repair' ? 0 : 1;
  const earned = fraction(payment.received, delivered / line.quantity);
  const used = isPortSupply(type) ? { [type]: line.quantity } : {};
  const until = ongoing && type !== 'repair' ? now + line.quantity * day : null;
  const { rows: [r] } = await c.query(
    `INSERT INTO port_receipts(ref,body_id,host_id,player_id,ship_id,payer_id,service,ally,line,payment,
       started_at,day_ms,state,as_of,delivered,materials,earned,used,until_ms,port_name,first_line,work_id)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$11,$14,$15,$16,$17,$18,
       (SELECT name FROM bodies WHERE id=$2),$19,$20) ON CONFLICT DO NOTHING RETURNING *`,
    [order.ref, order.bodyId, order.hostId, player, ship, order.payerId, type, order.ally, line, payment,
      new Date(now), day, ongoing ? 'open' : 'done', delivered, {}, earned, used, until, order.lines[0]?.service === type, workId]);
  if (!r) unavailable(notices.portDuplicate);
  if (delivered) await post(c, r, now, now, { earned, used });
  if (until != null) await enqueue(c, 'port_day', crossingTime(now + day, now),
    { receiptId: r.id, shipId: ship, bodyId: order.bodyId });
  return combine(earned, fraction(used, -1));
}

/** The paid share less what the host has already received, and the steel
 * not yet fitted. Also used by the single-snapshot census. */
export function heldAtPort(r: Row, now: number) {
  const a = advance(r);
  if (r.work_id) return less(a.paid, r.earned);
  const { unused } = balanceAt(a, now, r.day_ms);
  return combine(less(a.paid, r.earned), unused);
}

async function settle(c: pg.PoolClient, r: Row, now: number, stop?: 'left' | 'closed' | 'done') {
  const at = Math.max(now, ms(r.as_of));
  const { b, lines } = changes(r, at);
  const state = b.done ? !r.work_id && r.service === 'repair' && b.delivered + 1e-9 < r.line.quantity ? 'steel' : 'done'
    : stop ?? 'open';
  const closed = state !== 'open';
  if (!closed && b.delivered === r.delivered && (r.service !== 'repair' || at === ms(r.as_of))) return r;
  const returned = closed ? b.unearned : {};
  for (const [resource, tons] of items(returned)) {
    await grantExchangeClaim(c, r.body_id, r.player_id, { resource, tons }, 'port_return', at);
  }
  for (const delta of lines) await post(c, r, delta.from, delta.to, delta);
  const credit = combine(less(b.earned, r.earned), closed ? b.unused : {});
  if (items(credit).length) await postStock(c, r.body_id, credit, at, r.host_id);
  const { rows: [updated] } = await c.query(
    `UPDATE port_receipts SET state=$2,earned=$3,used=$4,returned=$5,as_of=$6,delivered=$7
     WHERE id=$1 RETURNING *`, [r.id, state, b.earned, b.used, returned, new Date(at), b.delivered]);
  return closed ? null : updated;
}

export async function timeWorkshop(c: pg.PoolClient, r: Row, rate: number, turn?: number | null) {
  if (r.work_id) {
    await c.query('UPDATE port_receipts SET rate=$2,until_ms=$3 WHERE id=$1', [r.id, rate, turn]);
    return turn ?? null;
  }
  const a = { ...advance(r), rate };
  const { end } = balanceAt(a, a.at, r.day_ms);
  await c.query('UPDATE port_receipts SET rate=$2,until_ms=$3 WHERE id=$1', [r.id, rate, end]);
  return end;
}

/** Called under the world lock, immediately before reading the free stock
 * and computing the next rates. Every departure rebases its original port. */
export async function settlePort(c: pg.PoolClient, body: string, now: number, shutdown = false, ended = new Set<string>()) {
  const jobs = new Map<string, Row>();
  const { rows } = await c.query(
    `SELECT * FROM port_receipts WHERE body_id=$1 AND state='open'
     AND ($2 OR service<>'parking') ORDER BY ship_id,service FOR UPDATE`, [body, shutdown]);
  if (!rows.length) return jobs;
  await attachWorks(c, rows);
  const rules = await visitorRules(c, body, rows.map(r => r.player_id));
  const { rows: hulls } = await c.query(
    `SELECT * FROM ships WHERE id=ANY($1::uuid[]) AND docked_body_id=$2 AND status='docked'`,
    [rows.map(r => r.ship_id), body]);
  const workshop = rows.some(r => r.service === 'repair') && (await c.query(
    `SELECT FROM buildings WHERE body_id=$1 AND key='workshop' AND status='active'
       AND NOT EXISTS (SELECT FROM sleeping_worlds WHERE body_id=$1) LIMIT 1`, [body])).rowCount;
  for (const r of rows) {
    const rule = rules.get(r.player_id);
    const ship = hulls.find(h => h.id === r.ship_id && h.owner_id === r.player_id);
    const repair = r.service === 'repair';
    const closed = shutdown || (r.work_id && (!r.work || r.withdrawn)) || rule?.ownerId !== r.host_id || (repair &&
      (!workshop || !rule?.canRepair || (r.ally && !rule.ally)));
    const hull = ship && repair && evalShipHull(ship, now);
    const active = await settle(c, r, now, closed ? 'closed' : !ship ? 'left'
      : hull && hull.hp >= hull.maxHp - 1e-9 ? 'done' : undefined);
    if (r.work_id && !active) ended.add(r.work_id);
    if (repair && active) jobs.set(r.ship_id, active);
    if (shutdown && ship && repair) await rebaseShipHull(c, ship, now, { portUntilMs: null });
  }
  return jobs;
}

/** Keep an abandonment receipt for an idempotent retry. */
export async function clearRepairs(c: pg.PoolClient, ids: string[]) {
  await c.query("DELETE FROM works WHERE id=ANY($1::uuid[]) AND kind='port' AND closed_at IS NULL", [ids]);
}

export async function retireCounter(c: pg.PoolClient, body: string, now: number) {
  const ended = new Set<string>();
  await settlePort(c, body, now, true, ended);
  if (ended.size) await clearRepairs(c, [...ended]);
  await c.query('DELETE FROM port_prices WHERE body_id=$1', [body]);
  await c.query('DELETE FROM port_reserves WHERE body_id=$1', [body]);
}

export async function leaveParking(c: pg.PoolClient, ship: string, now: number) {
  const { rows: [r] } = await c.query(
    "SELECT * FROM port_receipts WHERE ship_id=$1 AND service='parking' AND state='open' FOR UPDATE", [ship]);
  if (r) await settle(c, r, now, 'left');
}

export const portDay: EventHandler = async (c, e) => {
  const id = String(e.payload.receiptId), body = String(e.payload.bodyId), ship = String(e.payload.shipId);
  await lockGround(c, { hulls: [ship], ports: [body] });
  const { rows: [r] } = await c.query(
    `SELECT *, (SELECT max(as_of) FROM planet_stock WHERE body_id=$2) AS stock_at
     FROM port_receipts WHERE id=$1 AND body_id=$2 AND ship_id=$3 AND state='open'
     AND service IN ('parking','berth')
     AND EXISTS (SELECT FROM events WHERE id=$4 AND processed_at IS NULL AND due_at=$5
                   AND kind='port_day' AND payload->>'receiptId'=($1::uuid)::text)
     FOR UPDATE`, [id, body, ship, e.id, e.dueAt]);
  if (!r) return;
  const now = e.dueAt.getTime();
  const here = (await c.query(
    'SELECT FROM ships WHERE id=$1 AND docked_body_id=$2 AND owner_id=$3 AND status=$4',
    [ship, body, r.player_id, r.service === 'parking' ? 'warehoused' : 'docked'])).rowCount;
  // A world order can overtake a parked hull's clock without touching
  // its room. Catch up to that stock reading. The ledger still dates each
  // day at its own boundary. Only this event arms the next one.
  const at = Math.max(now, ms(r.as_of), r.stock_at ? ms(r.stock_at) : now);
  const active = await settle(c, r, at, here ? undefined : 'left');
  if (active) {
    const { next } = balanceAt(advance(active), at, r.day_ms);
    await enqueue(c, 'port_day', crossingTime(next, at), e.payload);
    if (active === r) return;
  } else if (here && r.service === 'parking') {
    await c.query('UPDATE ships SET warehouse_id=NULL,port_collection=true WHERE id=$1', [ship]);
  }
  const { recomputePlanetRates } = await import('../sim/rebase.js');
  await recomputePlanetRates(c, body, at);
};
