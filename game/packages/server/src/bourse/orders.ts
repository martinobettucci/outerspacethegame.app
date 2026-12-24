/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { randomUUID } from 'node:crypto';
import { bourseRules as rules, type BourseDepot, type BourseReceipt } from '@atg/shared';
import type pg from 'pg';
import { worldMode } from '../custody/worldAccess.js';
import { isUnderSiege, recordTradeTransfer, tradeAllowance } from '../services/combatRules.js';
import { canUseTrade } from '../services/diplomacyAccess.js';
import {
  exchangeTransaction, iso, moveStock, recordExchange, tryExchange, type Row,
} from '../services/exchangeBase.js';
import { enqueue } from '../sim/events.js';
import { settleClocks } from './deadlines.js';
import { postFills, readLedger, settlePosting } from './ledger.js';
import {
  deadline, lockScope, merchant, orderFrom, refund, stockAt, titleCover, tonnes, transaction, visibleWorld,
} from './storage.js';

type Client = pg.PoolClient;
export interface OrderInput {
  bodyId: string; give: string; get: string; mT: number; price: number;
  hours: 0 | 24 | 72 | 168; depot: BourseDepot;
}
type Match = Extract<rules.BourseMatch, { ok: true }>;
type Order = rules.BourseOrder;

function depotId(o: Order) {
  return o.depot.kind === 'place' ? o.placeId : o.depot.kind === 'world' ? o.depot.bodyId : null;
}

/** The same eligible depth drives comparison, the public book and matching.
 * A later ban gives no authority to seize a trader's previous obligations. */
export async function activeOrders(
  c: Client, bodyIds: string[], pair: rules.BoursePair, viewer: string, now: number,
) {
  const { rows } = await c.query(
    `SELECT o.* FROM bourse_orders o JOIN bodies b ON b.id=o.body_id
      WHERE o.body_id=ANY($1::uuid[]) AND o.base=$2 AND o.quote=$3 AND o.expires_at>$4
        AND NOT EXISTS (SELECT FROM planet_permits p WHERE p.body_id=o.body_id
                         AND p.guest_id=o.player_id AND p.banned)
        AND NOT EXISTS (SELECT FROM hostilities h
          WHERE (h.player_a=LEAST(o.player_id,b.owner_id) AND h.player_b=GREATEST(o.player_id,b.owner_id))
             OR (h.player_a=LEAST(o.player_id,$5::uuid) AND h.player_b=GREATEST(o.player_id,$5::uuid)))`,
    [bodyIds, pair.base, pair.quote, new Date(now), viewer],
  );
  return rows.map((r) => orderFrom(r, now));
}

function describe(r: rules.BourseRefusal) {
  return r.code === 'self_match' ? `self_match ${r.conflictingOrderId}` : r.code;
}

async function cover(
  c: Client, order: Order, world: Row | undefined, now: number, write: boolean,
): Promise<rules.BourseRefusal | null> {
  const { resource } = rules.bourseLock(order);
  if (!world) {
    const current = await readLedger(c, order.placeId, resource);
    return rules.checkBourseCover(order, await titleCover(c, current, order.playerId, now));
  }
  return rules.checkBourseCover(order, (await stockAt(c, world, now, write)).cover(resource));
}

/** The matcher has already split the hard budget and bond. No rounding
 * or price calculation is repeated in the storage adapter. */
async function persistOrder(
  c: Client, prior: Order, change: rules.BourseOrderChange, filled: number, incoming: boolean, now: number,
) {
  const depot = depotId(prior);
  const { remaining, released } = change;
  if (!incoming && depot && released.totalMt) {
    await refund(c, depot, prior.playerId, released.resource, released.totalMt, now);
  }
  if (!remaining) {
    if (!incoming) await c.query('DELETE FROM bourse_orders WHERE id=$1', [prior.id]);
    return;
  }
  const lock = rules.bourseLock(remaining);
  if (incoming) {
    if (prior.duration === 'immediate') throw new Error('An immediate order cannot rest');
    const due = deadline(now, prior.duration);
    await c.query(
      `INSERT INTO bourse_orders(id,body_id,player_id,base,quote,side,price,open_mt,filled_mt,depot_body_id,
          locked_mt,bond_mt,placed_at,hours,expires_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [prior.id, prior.placeId, prior.playerId, prior.base, prior.quote, prior.side, prior.limitMicros,
        remaining.baseMt, filled, depot, lock.principalMt, lock.bondMt, new Date(now), prior.duration, due],
    );
    await enqueue(c, 'bourse_expiry', due, { orderId: prior.id });
  } else {
    await c.query(
      `UPDATE bourse_orders SET open_mt=$2,filled_mt=filled_mt+$3,locked_mt=$4,bond_mt=$5 WHERE id=$1`,
      [prior.id, remaining.baseMt, filled, lock.principalMt, lock.bondMt],
    );
  }
}

async function authorizeTransfers(c: Client, match: Match, now: number) {
  if (!match.fills.length) return true;
  const parties = [...new Set(match.fills.flatMap((f) => [f.buyer.playerId, f.seller.playerId, f.ownerId]))];
  await c.query('SELECT id FROM players WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [parties]);
  // One receipt per real transfer. Never echo another account's allowance
  // or publish which particular anonymous order failed the final check.
  const result = await tryExchange(c, async () => {
    for (const f of match.fills) {
      await recordExchange(c, f.buyer.playerId, f.seller.playerId,
        tonnes(f.quoteMt - f.quoteFeeMt), tonnes(f.baseMt - f.baseFeeMt), now);
      // The withheld part of each payment is a separate house receipt.
      // A trading owner keeps part of their own payment, which is exempt.
      if (f.baseFeeMt) await recordTradeTransfer(c, f.seller.playerId, f.ownerId, tonnes(f.baseFeeMt), now);
      if (f.quoteFeeMt) await recordTradeTransfer(c, f.buyer.playerId, f.ownerId, tonnes(f.quoteFeeMt), now);
    }
  });
  return result.ok;
}

async function placeOrPreview(c: Client, player: string, input: OrderInput, write: boolean) {
  const { bodyId, depot } = input;
  const named = depot.kind === 'world' ? depot.bodyId : null;
  let world = await visibleWorld(c, player, bodyId);
  let source = named ? await visibleWorld(c, player, named) : undefined;
  if (write) {
    const worlds = await lockScope(c, [bodyId], named ? [named] : []);
    world = await visibleWorld(c, player, bodyId);
    source = named ? worlds.get(named) : undefined;
  }
  const now = Date.now();
  const status = await tradeAllowance(c, player, now);
  const receipt: BourseReceipt = {
    ok: false, refusal: null, missingMt: null, lockMt: 0, bondMt: 0, feeMt: 0,
    fills: [], restingMt: 0, dueAt: iso(deadline(now, rules.BOURSE_DELIVERY_DAYS * 24)),
    protection: status.protected ? 'An execution ends your initial protection.'
      : status.remainingT === null ? null : `${status.remainingT} T remaining on ${status.utcDay} UTC.`,
  };
  function refuse(reason: string | rules.BourseRefusal) {
    receipt.refusal = typeof reason === 'string' ? reason : describe(reason);
    if (typeof reason !== 'string' && 'missingMt' in reason) receipt.missingMt = reason.missingMt;
    return { orderId: null, receipt };
  }

  if (!world.is_open || !await merchant(c, world)) return refuse('suspended');
  if (source && source.owner_id !== player) return refuse('invalid_depot');
  if (await worldMode(c, bodyId) !== 'active' || (named && await worldMode(c, named) !== 'active')) {
    return refuse('market_unavailable');
  }
  if (!await canUseTrade(c, bodyId, player, 'correspondence')) return refuse('trade_excluded');
  if (await isUnderSiege(c, bodyId) || (named && await isUnderSiege(c, named))) return refuse('siege');
  const pair = rules.boursePair(input.give, input.get);
  if (!pair) return refuse('invalid_pair');
  const order: Order = {
    ...pair, id: randomUUID(), playerId: player, placeId: bodyId, maturityMs: null, placedAtMs: now,
    limitMicros: input.price, baseMt: input.mT, duration: input.hours || 'immediate',
    depot: named === bodyId ? { kind: 'place' } : depot,
  };
  const problem = rules.validateBourseOrder(order);
  if (problem) return refuse(problem);
  if (write) await settleClocks(c, bodyId, now);
  const lock = rules.bourseLock(order);
  receipt.lockMt = lock.principalMt;
  receipt.bondMt = lock.bondMt;
  const issue = await cover(c, order, source, now, write);
  if (issue) return refuse(issue);

  const active = await activeOrders(c, [bodyId], pair, player, now);
  const match = rules.matchBourseOrder(order, active, world.owner_id);
  if (!match.ok) return refuse(match);
  const base = await readLedger(c, bodyId, pair.base);
  const quote = await readLedger(c, bodyId, pair.quote);
  let postings: ReturnType<typeof postFills>;
  try {
    postings = postFills(base, quote, match.fills);
  } catch (error) {
    if (error instanceof RangeError && ['insufficient_title', 'overflow'].includes(error.message)) {
      return refuse(error.message);
    }
    throw error;
  }
  const receives = match.fills.reduce((sum, f) =>
    sum + (pair.side === 'buy' ? f.baseMt - f.baseFeeMt : f.quoteMt - f.quoteFeeMt), 0);
  if (status.remainingT !== null && tonnes(receives) > status.remainingT + 1e-9) return refuse('receive_limit');

  if (write) {
    if (!await authorizeTransfers(c, match, now)) return refuse('transfer_not_available');
    // A price improvement or immediate remainder never leaves the depot.
    const committed = lock.totalMt - match.incoming.released.totalMt;
    if (named && committed) await moveStock(c, named, { [lock.resource]: -tonnes(committed) }, now);
    const makers = new Map(active.map((o) => [o.id, o]));
    let filled = 0;
    for (const [i, f] of match.fills.entries()) {
      await persistOrder(c, makers.get(f.restingOrderId)!, match.makers[i]!, f.baseMt, false, now);
      filled += f.baseMt;
      await c.query(
        `INSERT INTO bourse_trades(body_id,base,quote,maker_id,taker_id,price,base_mt,quote_mt,
           base_fee_mt,quote_fee_mt,traded_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [bodyId, pair.base, pair.quote, f.restingOrderId, order.id, f.priceMicros,
          f.baseMt, f.quoteMt, f.baseFeeMt, f.quoteFeeMt, new Date(now)],
      );
    }
    await persistOrder(c, order, match.incoming, filled, true, now);
    if (filled) {
      await settlePosting(c, base, postings.base, now);
      await settlePosting(c, quote, postings.quote, now);
    }
  }
  receipt.ok = true;
  receipt.fills = match.fills.map((f) => ({ price: f.priceMicros, mT: f.baseMt }));
  receipt.feeMt = match.fills.reduce((sum, f) => sum + (pair.side === 'buy' ? f.baseFeeMt : f.quoteFeeMt), 0);
  receipt.restingMt = match.incoming.remaining?.baseMt ?? 0;
  return { orderId: match.incoming.remaining?.id ?? null, receipt };
}

export function previewOrder(pool: pg.Pool, player: string, input: OrderInput) {
  return exchangeTransaction(pool, async (c) => (await placeOrPreview(c, player, input, false)).receipt, true);
}

export function placeOrder(pool: pg.Pool, player: string, input: OrderInput) {
  return transaction(pool, (c) => placeOrPreview(c, player, input, true));
}
