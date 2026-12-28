/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { randomUUID } from 'node:crypto';
import { bourseRules as rules, type BourseOrderInput, type BourseReceipt, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import { fillFees, houseFees } from '../observatory/business.js';
import { isUnderSiege, recordTradeReceipts, tradeAllowance } from '../services/combatRules.js';
import { canUseTrade } from '../services/diplomacyAccess.js';
import {
  exchangeTransaction, iso, moveStock, tryExchange, unavailable, type Row,
} from '../services/exchangeBase.js';
import { enqueue } from '../sim/events.js';
import { settleClocks } from './deadlines.js';
import { fuelCover, observeFuel, paidLines, type CoverProblem } from './fuel.js';
import { datedBooks, openSeries } from './forwards.js';
import { postFills, readLedger, settlePosting } from './ledger.js';
import {
  asResource, deadline, instant, lockScope, merchant, orderFrom, refund, stockAt, titleCover, tonnes, transaction, visibleWorld,
} from './storage.js';

type Client = pg.PoolClient;
export type OrderInput = BourseOrderInput;
type Order = rules.BourseOrder;

function depotId(o: Order) {
  return o.depot.kind === 'place' ? o.placeId : o.depot.kind === 'world' ? o.depot.bodyId : null;
}

/** Public depth applies the host's exclusions. Execution also applies
 * the taker's exclusions without naming an anonymous maker. */
export async function activeOrders(
  c: Client, bodyIds: string[], pair: rules.BoursePair, viewer: string, now: number,
  dates?: ReadonlyMap<string, number>,
) {
  const { rows } = await c.query(
    `SELECT o.* FROM bourse_orders o JOIN bodies b ON b.id=o.body_id
      JOIN unnest($1::uuid[],$6::timestamptz[]) AS m(place,at_date)
        ON o.body_id=m.place AND o.maturity_at IS NOT DISTINCT FROM m.at_date
      WHERE o.base=$2 AND o.quote=$3 AND o.expires_at>$4
        AND NOT EXISTS (SELECT FROM planet_permits p WHERE p.body_id=o.body_id
                         AND p.guest_id=o.player_id AND p.banned)
        AND NOT EXISTS (SELECT FROM hostilities h
          WHERE (h.player_a=LEAST(o.player_id,b.owner_id) AND h.player_b=GREATEST(o.player_id,b.owner_id))
             OR (h.player_a=LEAST(o.player_id,$5::uuid) AND h.player_b=GREATEST(o.player_id,$5::uuid)))`,
    [bodyIds, pair.base, pair.quote, new Date(now), viewer, bodyIds.map((id) => instant(dates?.get(id) ?? null))],
  );
  return rows.map((r) => orderFrom(r, now));
}

function describe(r: rules.BourseRefusal | { code: string }) {
  return 'conflictingOrderId' in r ? `self_match ${r.conflictingOrderId}` : r.code;
}

/** What the depot of an order may still give of a resource. */
async function depotCover(c: Client, order: Order, world: Row | undefined, now: number, write: boolean) {
  const stock = world && await stockAt(c, world, now, write);
  return async (resource: ResourceId) => {
    if (stock) return stock.cover(resource);
    const current = await readLedger(c, order.placeId, resource, order.maturityMs);
    return titleCover(c, current, order.playerId, now);
  };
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
    const durationEnd = deadline(now, prior.duration);
    const due = prior.maturityMs === null ? durationEnd : new Date(Math.min(prior.maturityMs, durationEnd.getTime()));
    await c.query(
      `INSERT INTO bourse_orders(id,body_id,player_id,base,quote,side,price,open_mt,filled_mt,depot_body_id,
          locked_mt,bond_mt,placed_at,hours,expires_at,maturity_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [prior.id, prior.placeId, prior.playerId, prior.base, prior.quote, prior.side, prior.limitMicros,
        remaining.baseMt, filled, depot, lock.principalMt, lock.bondMt, new Date(now), prior.duration, due, instant(prior.maturityMs)],
    );
    await enqueue(c, 'bourse_expiry', due, { orderId: prior.id });
  } else {
    await c.query(
      `UPDATE bourse_orders SET open_mt=$2,filled_mt=filled_mt+$3,locked_mt=$4,bond_mt=$5 WHERE id=$1`,
      [prior.id, remaining.baseMt, filled, lock.principalMt, lock.bondMt],
    );
  }
}

export async function authorizeTransfers(
  c: Client, fills: readonly rules.BourseFill[], taker: string, owner: string, now: number,
  /** The incoming payment shared with fuel: every tonne handed over counts. */
  paid?: { side: rules.BourseSide; shares: readonly rules.BourseShare[] },
) {
  if (!fills.length) return true;
  const incoming = new Map<string, bigint>();
  function credit(player: string, mt: number) {
    incoming.set(player, (incoming.get(player) ?? 0n) + BigInt(mt));
  }
  for (const [i, f] of fills.entries()) {
    const share = paid?.shares[i];
    const leg = (gross: number, fee: number, side: rules.BourseSide) => share && paid.side === side
      ? { gross: share.goodMt + share.fuelMt, fee: share.goodFeeMt + share.fuelFeeMt } : { gross, fee };
    const quote = leg(f.quoteMt, f.quoteFeeMt, 'buy'), base = leg(f.baseMt, f.baseFeeMt, 'sell');
    credit(f.seller.playerId, quote.gross - quote.fee);
    credit(f.buyer.playerId, base.gross - base.fee);
    // Retaining part of one's own payment is not a transfer.
    if (base.fee && f.seller.playerId !== owner) credit(owner, base.fee);
    if (quote.fee && f.buyer.playerId !== owner) credit(owner, quote.fee);
  }
  const parties = [...new Set([owner, ...incoming.keys()])];
  await c.query('SELECT id FROM players WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [parties]);
  // Declarations also lock the players. The book may have changed while
  // we waited. Two unrelated makers need not be at peace with each other.
  const result = await tryExchange(c, async () => {
    const { rowCount } = await c.query(
      `SELECT FROM hostilities WHERE player_a=ANY($1::uuid[]) AND player_b=ANY($1::uuid[])
         AND (player_a=ANY($2::uuid[]) OR player_b=ANY($2::uuid[])) LIMIT 1`,
      [parties, [owner, taker]],
    );
    if (rowCount) unavailable(notices.transferUnavailable);
    await recordTradeReceipts(c, new Map([...incoming].map(([id, mt]) => [id, tonnes(Number(mt))])), now);
  });
  return result.ok;
}

export async function newTradeProblem(c: Client, world: Row, player: string, depot: string | null) {
  if (!world.is_open || !await merchant(c, world)) return 'suspended';
  if (await worldMode(c, world.id) !== 'active' || (depot && await worldMode(c, depot) !== 'active')) {
    return 'market_unavailable';
  }
  if (!await canUseTrade(c, world.id, player, 'correspondence')) return 'trade_excluded';
  if (await isUnderSiege(c, world.id) || (depot && await isUnderSiege(c, depot))) return 'siege';
  return null;
}

export function protectionNotice(status: Awaited<ReturnType<typeof tradeAllowance>>) {
  return status.protected ? 'An execution ends your initial protection.'
    : status.remainingT === null ? null : `${status.remainingT} T remaining on ${status.utcDay} UTC.`;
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
  const now = gameNow();
  const status = await tradeAllowance(c, player, now);
  const receipt: BourseReceipt = {
    ok: false, refusal: null, missingMt: null, lockMt: 0, bondMt: 0, feeMt: 0,
    fills: [], restingMt: 0, dueAt: iso(deadline(now, rules.BOURSE_DELIVERY_DAYS * 24)),
    maturityAt: null, protection: protectionNotice(status),
  };
  let covered = false;
  function refuse(reason: CoverProblem) {
    receipt.refusal = typeof reason === 'string' ? reason : describe(reason);
    if (typeof reason !== 'string' && 'missingMt' in reason) receipt.missingMt = reason.missingMt;
    // A refusal that comes after the cover leaves nothing to sign in fuel.
    if (covered) delete receipt.fuel;
    return { orderId: null, receipt };
  }

  const restriction = await newTradeProblem(c, world, player, named);
  if (restriction) return refuse(restriction);
  if (named && source?.owner_id !== player) return refuse('invalid_depot');
  const pair = rules.boursePair(input.give, input.get);
  if (!pair) return refuse('invalid_pair');
  if (write) await settleClocks(c, bodyId, now);
  const { termDays, expectedMaturityAt } = input;
  const dates = await datedBooks(c, [bodyId], termDays, now);
  const current = dates.get(bodyId);
  if (termDays !== undefined && expectedMaturityAt !== (current === undefined ? null : iso(current))) {
    return refuse('series_changed');
  }
  const maturityMs = termDays === undefined ? null : current ?? rules.bourseTermEnd(now, termDays, config.TIME_SCALE);
  if (maturityMs !== null) {
    receipt.maturityAt = iso(maturityMs);
    receipt.dueAt = iso(deadline(maturityMs, 24 * rules.BOURSE_DELIVERY_DAYS));
    dates.set(bodyId, maturityMs);
  }
  const order: Order = {
    ...pair, id: randomUUID(), playerId: player, placeId: bodyId, maturityMs, placedAtMs: now,
    limitMicros: input.price, baseMt: input.mT, duration: input.hours || 'immediate',
    depot: named === bodyId ? { kind: 'place' } : depot,
  };
  const problem = rules.validateBourseOrder(order);
  if (problem) return refuse(problem);
  const lock = rules.bourseLock(order);
  receipt.lockMt = lock.principalMt;
  receipt.bondMt = lock.bondMt;
  // A resting order is itself an offer: it is covered in its good.
  if (input.fuel && input.hours !== 0) return refuse('fuel_immediate_only');
  const pays = await fuelCover(c, {
    held: lock, depot: order.depot, cover: await depotCover(c, order, source, now, write),
    signed: input.fuel, buying: asResource(input.get),
  });
  // A preview without signature goes on to show the terms, then keeps the refusal.
  const offered = input.hours === 0 ? pays.quote : undefined;
  if (offered) receipt.fuel = offered;
  if (pays.problem && (write || !offered || !pays.split || input.fuel)) {
    return refuse(pays.problem);
  }
  const split = pays.split?.fuel ? pays.split : null;
  covered = true;

  const active = await activeOrders(c, [bodyId], pair, player, now, dates);
  const match = rules.matchBourseOrder(order, active, world.owner_id);
  if (!match.ok) return refuse(match);
  const base = await readLedger(c, bodyId, pair.base, maturityMs);
  const quote = await readLedger(c, bodyId, pair.quote, maturityMs);
  const shares = split ? rules.shareBourseFills(match.fills, pair.side, split) : undefined;
  const paid = shares && match.fills.length ? {
    side: pair.side, shares, ledger: await readLedger(c, bodyId, split!.fuel!.resource, maturityMs),
  } : undefined;
  let postings: ReturnType<typeof postFills>;
  try {
    postings = postFills(base, quote, match.fills, paid);
  } catch (error) {
    if (error instanceof RangeError && ['insufficient_title', 'overflow'].includes(error.message)) {
      return refuse(error.message);
    }
    throw error;
  }
  const total = (key: keyof rules.BourseShare) => shares?.reduce((sum, share) => sum + share[key], 0) ?? 0;
  const lines = paid && paidLines(
    { resource: lock.resource, principalMt: total('goodMt'), bondMt: total('goodBondMt') },
    { resource: split!.fuel!.resource, principalMt: total('fuelMt'), bondMt: total('fuelBondMt') },
  );
  const receives = match.fills.reduce((sum, f) =>
    sum + (pair.side === 'buy' ? f.baseMt - f.baseFeeMt : f.quoteMt - f.quoteFeeMt), 0);
  if (status.remainingT !== null && tonnes(receives) > status.remainingT + 1e-9) return refuse('receive_limit');

  if (write) {
    if (!await authorizeTransfers(c, match.fills, player, world.owner_id, now, paid)) return refuse('transfer_not_available');
    if (termDays !== undefined && current === undefined && (match.incoming.remaining || match.fills.length)) {
      await openSeries(c, bodyId, termDays, now);
    }
    // A price improvement or immediate remainder never leaves the depot.
    const committed = lines ?? [{
      resource: lock.resource, principalMt: lock.totalMt - match.incoming.released.totalMt, bondMt: 0,
    }];
    const taken = committed.filter((line) => line.principalMt + line.bondMt);
    if (named && taken.length) {
      await moveStock(c, named, Object.fromEntries(taken.map((line) =>
        [line.resource, -tonnes(line.principalMt + line.bondMt)])), now);
    }
    const makers = new Map(active.map((o) => [o.id, o]));
    const retired: string[] = [];
    let filled = 0;
    for (const [i, f] of match.fills.entries()) {
      const change = match.makers[i]!;
      if (!change.remaining && !change.released.totalMt) retired.push(f.restingOrderId);
      else await persistOrder(c, makers.get(f.restingOrderId)!, change, f.baseMt, false, now);
      filled += f.baseMt;
    }
    if (retired.length) await c.query('DELETE FROM bourse_orders WHERE id=ANY($1::uuid[])', [retired]);
    if (filled) {
      // Preserve execution order for the identity tie-break on the last price.
      // The fee recorded in a resource is the one collected in that resource.
      const fills = !paid ? match.fills : match.fills.map((f, i) => pair.side === 'buy'
        ? { ...f, quoteFeeMt: paid.shares[i]!.goodFeeMt } : { ...f, baseFeeMt: paid.shares[i]!.goodFeeMt });
      await c.query(
        `INSERT INTO bourse_trades(body_id,base,quote,maker_id,taker_id,price,base_mt,quote_mt,
           base_fee_mt,quote_fee_mt,traded_at,maturity_at)
         SELECT $1,$2,$3,maker,$4,price,b,q,bf,qf,$5,$12
         FROM unnest($6::uuid[],$7::bigint[],$8::bigint[],$9::bigint[],$10::bigint[],$11::bigint[])
           WITH ORDINALITY AS f(maker,price,b,q,bf,qf,seq) ORDER BY seq`,
        [bodyId, pair.base, pair.quote, order.id, new Date(now), fills.map((f) => f.restingOrderId),
          fills.map((f) => f.priceMicros), fills.map((f) => f.baseMt), fills.map((f) => f.quoteMt),
          fills.map((f) => f.baseFeeMt), fills.map((f) => f.quoteFeeMt), instant(maturityMs)],
      );
      await fillFees(c, fills);
      if (paid && total('fuelMt')) {
        const fuel = split!.fuel!.resource;
        await houseFees(c, match.fills.map((f, i) => ({
          key: f.incomingOrderId + '/' + f.restingOrderId + '/fuel', at: f.atMs, world: bodyId, owner: f.ownerId,
          trader: pair.side === 'buy' ? f.seller.playerId : f.buyer.playerId, resource: fuel,
          feeMt: paid.shares[i]!.fuelFeeMt,
        })));
        await observeFuel(c, {
          world: bodyId, payer: player, channel: 'order', atMs: now, resource: lock.resource,
          dueMt: match.fills.reduce((sum, f) => sum + (pair.side === 'buy' ? f.quoteMt : f.baseMt), 0),
          goodMt: total('goodMt'), fuel, fuelMt: total('fuelMt'),
        });
      }
    }
    await persistOrder(c, order, match.incoming, filled, true, now);
    if (filled) {
      await settlePosting(c, base, postings.base, now);
      await settlePosting(c, quote, postings.quote, now);
      if (paid && postings.fuel) await settlePosting(c, paid.ledger, postings.fuel, now);
    }
  }
  if (lines?.length) receipt.paid = lines;
  receipt.ok = !pays.problem;
  if (pays.problem) {
    receipt.refusal = typeof pays.problem === 'string' ? pays.problem : describe(pays.problem);
    if (typeof pays.problem !== 'string' && 'missingMt' in pays.problem) receipt.missingMt = pays.problem.missingMt;
  }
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
