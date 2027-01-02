/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O6-45 | docs/OBSERVATORY.md §§1, 2, 4.1, 5 | docs/BOURSE.md §2 | docs/BALANCE_LOG.md M8 | docs/SCHEMA.md §079 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { randomUUID } from 'node:crypto';
import { bourseRules as rules, type BourseOptionInput, type BourseOptionReceipt } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import { houseFees } from '../observatory/business.js';
import { isUnderSiege, recordTradeTransfer, tradeAllowance } from '../services/combatRules.js';
import { canUseTrade } from '../services/diplomacyAccess.js';
import {
  exchangeTransaction, iso, missing, moveStock, ms, recordExchange, tryExchange, type Row,
} from '../services/exchangeBase.js';
import { enqueue } from '../sim/events.js';
import { settleClocks } from './deadlines.js';
import { fuelCover, observeFuel, paidLines, type CoverProblem, type DepotCover } from './fuel.js';
import { readLedger, saveAssets, settlePosting } from './ledger.js';
import { optionFrom, paymentDepot, planStrike, postStrike, releaseOption } from './optionLedger.js';
import { authorizeTransfers, newTradeProblem, protectionNotice } from './orders.js';
import { asResource, deadline, lockScope, stockAt, titleCover, tonnes, transaction, visibleWorld } from './storage.js';

type Client = pg.PoolClient;
type Receipt = BourseOptionReceipt;

/** An excluded seller cannot still trade through an old listing. A
 * transferred option keeps the original writer, including for self-cross. */
async function mayBuy(c: Client, o: rules.BourseOption, player: string) {
  const seller = o.holderId ?? o.writerId;
  if (!await canUseTrade(c, o.placeId, seller, 'correspondence')) return false;
  const { rowCount } = await c.query(
    `SELECT FROM hostilities WHERE (player_a=$1 AND player_b=ANY($2::uuid[]))
       OR (player_b=$1 AND player_a=ANY($2::uuid[]))`, [player, [seller, o.writerId]],
  );
  return !rowCount;
}

async function authorizePremium(c: Client, buyer: string, seller: string, owner: string,
  gross: number, fee: number, now: number) {
  await c.query('SELECT id FROM players WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [[buyer, seller, owner]]);
  const result = await tryExchange(c, async () => {
    await recordExchange(c, buyer, seller, tonnes(gross - fee), 0, now);
    if (fee) await recordTradeTransfer(c, buyer, owner, tonnes(fee), now);
  });
  return result.ok;
}

async function writeOption(c: Client, o: rules.BourseOption, owner: string, named: string | null, held: rules.BourseLock) {
  if (named) {
    await moveStock(c, named, { [held.resource]: -tonnes(held.totalMt) }, o.writtenAtMs);
  } else {
    const ledger = await readLedger(c, o.placeId, held.resource);
    const { reservedMt } = await titleCover(c, ledger, o.writerId, o.writtenAtMs);
    const reserved = rules.withdrawBourse(ledger, o.writerId, held.principalMt, reservedMt);
    if (reserved.withdrawnMt !== held.principalMt) throw new Error('Unfunded option cover');
    await saveAssets(c, ledger, reserved.ledger, o.writtenAtMs);
  }
  await c.query(
    `INSERT INTO bourse_options(id,body_id,writer_id,house_id,kind,base,quote,base_mt,strike,quote_mt,
        premium_resource,premium_mt,written_at,expires_at,depot_body_id,bond_mt)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    [o.id, o.placeId, o.writerId, owner, o.kind, o.base, o.quote, o.baseMt, o.strikeMicros,
      rules.bourseQuoteMt(o.baseMt, o.strikeMicros), o.premium.resource, o.premium.amountMt,
      new Date(o.writtenAtMs), new Date(o.expiresAtMs), named, held.bondMt],
  );
  await enqueue(c, 'bourse_option_expiry', new Date(o.expiresAtMs), { optionId: o.id });
}

async function existing(
  c: Client, player: string, input: Exclude<BourseOptionInput, { action: 'write' }>, write: boolean,
): Promise<Row> {
  const { rows: [row] } = await c.query(
    `SELECT * FROM bourse_options WHERE body_id=$1 AND id=$2
       AND (holder_id=$3 OR writer_id=$3 OR ($4::boolean AND listed))
       ${write ? 'FOR UPDATE' : ''}`, [input.bodyId, input.optionId, player, input.action === 'buy'],
  );
  if (!row) missing(notices.noOption);
  return row;
}

function refusal(r: Receipt, issue: CoverProblem): Receipt {
  r.refusal = typeof issue === 'string' ? issue : issue.code;
  if (typeof issue !== 'string' && 'missingMt' in issue) r.missingMt = issue.missingMt;
  return r;
}

/** A preview without signature shows the terms of a fuel payment and keeps the refusal. */
function answered(r: Receipt, problem: CoverProblem | null): Receipt {
  if (!problem) return { ...r, ok: true };
  return refusal(r, problem);
}

async function command(c: Client, player: string, input: BourseOptionInput, write: boolean): Promise<Receipt> {
  const { bodyId, action } = input;
  const named = 'depot' in input && input.depot.kind === 'world' ? input.depot.bodyId : null;
  let world = await visibleWorld(c, player, bodyId);
  let source = named ? await visibleWorld(c, player, named) : undefined;
  if (write) {
    const worlds = await lockScope(c, [bodyId], named ? [named] : []);
    world = await visibleWorld(c, player, bodyId);
    source = named ? worlds.get(named) : undefined;
  }
  const now = gameNow();
  const status = await tradeAllowance(c, player, now);
  const r: Receipt = {
    ok: false, refusal: null, missingMt: null, optionId: null, revision: null, pending: false,
    expiresAt: null, dueAt: null, lock: null, receive: null,
    protection: action === 'cancel' ? null : protectionNotice(status),
  };
  if (named && source?.owner_id !== player) return refusal(r, 'invalid_depot');
  if (action !== 'cancel' && action !== 'exercise') {
    const issue = await newTradeProblem(c, world, player, named);
    if (issue) return refusal(r, issue);
  } else if (named) {
    // Exercising an existing right survives suspension and a later trade
    // ban. Its new payment still needs an active, unbesieged source.
    if (await worldMode(c, named) !== 'active') return refusal(r, 'market_unavailable');
    if (await isUnderSiege(c, named)) return refusal(r, 'siege');
  }
  // Authorize while the row still exists. Catch-up can consume this very
  // option. Returning a refusal then commits the release or signed exercise.
  const row = action === 'write' ? undefined : await existing(c, player, input, write);
  if (write) await settleClocks(c, bodyId, now);
  const depot = paymentDepot(bodyId, named);
  let o: rules.BourseOption;
  if (action === 'write') {
    o = {
      id: randomUUID(), placeId: bodyId, writerId: player, writerDepot: depot, holderId: null, listed: true,
      base: asResource(input.base), quote: asResource(input.quote), kind: input.kind,
      baseMt: input.mT, strikeMicros: input.strike,
      premium: { resource: asResource(input.premium.resource), amountMt: input.premium.mT },
      writtenAtMs: now, expiresAtMs: rules.bourseTermEnd(now, input.days, config.TIME_SCALE),
    };
  } else {
    if (!row) throw new Error('Missing authorized option');
    if (row.exercise_at) return refusal(r, 'option_changed');
    if (ms(row.expires_at) <= now) return refusal(r, 'option_expired');
    if (row.revision !== input.revision) return refusal(r, 'option_changed');
    o = optionFrom(row);
    r.optionId = o.id;
    r.revision = row.revision;
  }
  const owner = world.owner_id ?? row?.house_id;
  r.expiresAt = iso(o.expiresAtMs);
  if (action === 'buy' && !await mayBuy(c, o, player)) return refusal(r, 'trade_excluded');

  if (action === 'cancel' || action === 'resell') {
    const next = action === 'cancel' ? rules.cancelBourseListing(o, player, now)
      : rules.listBourseOption(o, player, input.premiumMt, now);
    // Only the writer cancelling an unsold contract regains the pledged stock.
    // A holder withdrawing a resale keeps the right and sees no writer depot.
    if (!next) {
      const { resource, principalMt, bondMt } = rules.bourseOptionLock(o);
      r.lock = { resource, principalMt, bondMt };
    }
    if (action === 'resell' && next) {
      r.receive = { resource: next.premium.resource, grossMt: next.premium.amountMt,
        feeMt: rules.bourseHouseFeeMt(next.premium.amountMt, player, owner) };
    }
    if (write && next) {
      await c.query(
        'UPDATE bourse_options SET listed=$2,premium_mt=$3,revision=revision+1 WHERE id=$1',
        [o.id, next.listed, next.premium.amountMt],
      );
      r.revision = input.revision + 1;
    } else if (write) {
      await releaseOption(c, row!, now);
      r.revision = null;
    }
    return { ...r, ok: true };
  }

  const held = action === 'write' ? rules.writeBourseOption(o, owner)
    : rules.bourseOptionPayment(o, action, player, depot, owner, now);
  r.lock = { resource: held.resource, principalMt: held.principalMt, bondMt: held.bondMt };
  const stock = source && await stockAt(c, source, now, write);
  const cover: DepotCover = async (resource) => {
    if (stock) return stock.cover(resource);
    const ledger = await readLedger(c, bodyId, resource);
    const { availableTitleMt } = await titleCover(c, ledger, player, now);
    return { availableTitleMt: action === 'write' ? Math.min(availableTitleMt, ledger.vaultMt) : availableTitleMt };
  };
  // The cover of a written option is matched without the other side reading it:
  // it is given in its good. The one who buys or exercises may pay in fuel.
  const signed = input.action === 'buy' || input.action === 'exercise' ? input.fuel : undefined;
  let split: rules.BourseSplit | undefined;
  let problem: CoverProblem | null;
  if (action === 'write') problem = rules.checkBourseLock(held, depot, await cover(held.resource));
  else {
    const pays = await fuelCover(c, {
      held, depot, cover, signed,
      buying: action === 'exercise' ? (o.kind === 'call' ? o.base : o.quote) : undefined,
    });
    if (pays.quote) r.fuel = pays.quote;
    problem = pays.problem;
    if (problem && (write || signed || !pays.split)) return refusal(r, problem);
    if (pays.split?.fuel) split = pays.split;
    if (split) r.paid = paidLines(split.good, split.fuel!);
  }
  if (action === 'write' && problem) return refusal(r, problem);
  /** A refusal that comes later leaves nothing to sign in fuel. */
  const refused = (issue: CoverProblem) => {
    delete r.fuel;
    delete r.paid;
    return refusal(r, issue);
  };

  if (action === 'write') {
    r.receive = { resource: o.premium.resource, grossMt: o.premium.amountMt,
      feeMt: rules.bourseHouseFeeMt(o.premium.amountMt, player, owner) };
    if (write) {
      await writeOption(c, o, owner, named, held);
      r.optionId = o.id;
      r.revision = 1;
    }
  } else if (action === 'buy') {
    const ledger = await readLedger(c, bodyId, held.resource);
    const fuelLedger = split && { split, ledger: await readLedger(c, bodyId, split.fuel!.resource) };
    const sale = rules.buyBourseOption(
      o, player, depot, owner, now, ledger, randomUUID(), config.TIME_SCALE, fuelLedger,
    );
    r.dueAt = iso(deadline(now, 24 * rules.BOURSE_DELIVERY_DAYS));
    if (write) {
      const { fuel } = sale;
      const gross = sale.grossMt + (fuel?.grossMt ?? 0), fee = sale.feeMt + (fuel?.feeMt ?? 0);
      if (!await authorizePremium(c, player, sale.recipientId, owner, gross, fee, now)) {
        return refused('transfer_not_available');
      }
      const lines = split ? r.paid! : [{ resource: held.resource, principalMt: held.totalMt, bondMt: 0 }];
      if (named) {
        await moveStock(c, named, Object.fromEntries(lines.map((line) =>
          [line.resource, -tonnes(line.principalMt + line.bondMt)])), now);
      }
      await settlePosting(c, ledger, sale.posting, now);
      if (fuel) await settlePosting(c, fuelLedger!.ledger, fuel.posting, now);
      // The record names the good, or the fuel alone when the depot had none of it.
      const first = sale.grossMt ? { resource: held.resource, grossMt: sale.grossMt, feeMt: sale.feeMt } : fuel!;
      const second = sale.grossMt ? fuel : null;
      await c.query(
        `INSERT INTO bourse_premiums(option_id,revision,body_id,seller_id,buyer_id,resource,amount_mt,fee_mt,paid_at,
           fuel,fuel_mt,fuel_fee_mt) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [o.id, input.revision, bodyId, sale.recipientId, player, first.resource, first.grossMt, first.feeMt,
          new Date(now), second?.resource ?? null, second?.grossMt ?? null, second?.feeMt ?? null],
      );
      await houseFees(c, [first, second].filter((part) => !!part).map((part, i) => ({
        key: `${o.id}/${input.revision}/premium${i ? '/fuel' : ''}`, at: now, world: bodyId, owner,
        trader: sale.recipientId, resource: part!.resource, feeMt: part!.feeMt,
      })));
      if (fuel) {
        await observeFuel(c, {
          world: bodyId, payer: player, channel: 'premium', atMs: now, resource: held.resource,
          dueMt: held.principalMt, goodMt: sale.grossMt, fuel: fuel.resource, fuelMt: split!.fuel!.totalMt,
        });
      }
      await c.query('UPDATE bourse_options SET holder_id=$2,listed=false,revision=revision+1 WHERE id=$1',
        [o.id, sale.next.holderId]);
      r.revision = input.revision + 1;
    }
  } else {
    const id = randomUUID();
    const plan = await planStrike(c, o, player, depot, owner, now, id, split);
    const f = plan.result.fill;
    r.receive = o.kind === 'call' ? { resource: f.base, grossMt: f.baseMt, feeMt: f.baseFeeMt }
      : { resource: f.quote, grossMt: f.quoteMt, feeMt: f.quoteFeeMt };
    r.dueAt = iso(deadline(now, 24 * rules.BOURSE_DELIVERY_DAYS));
    if (status.remainingT !== null && tonnes(r.receive.grossMt - r.receive.feeMt) > status.remainingT + 1e-9) {
      return refused('receive_limit');
    }
    if (write) {
      const { shares, side } = plan.result;
      if (!await authorizeTransfers(c, [f], player, owner, now, shares && { side, shares })) {
        return refused('transfer_not_available');
      }
      if (split) {
        await observeFuel(c, {
          world: bodyId, payer: player, channel: 'exercise', atMs: now, resource: held.resource,
          dueMt: held.principalMt, goodMt: split.good.principalMt, fuel: split.fuel!.resource,
          fuelMt: split.fuel!.totalMt,
        });
      }
      if (named) {
        const lines = split ? r.paid! : [{ resource: held.resource, principalMt: held.totalMt, bondMt: 0 }];
        await moveStock(c, named, Object.fromEntries(lines.map((line) =>
          [line.resource, -tonnes(line.principalMt + line.bondMt)])), now);
        await c.query(
          `UPDATE bourse_options SET listed=false,revision=revision+1,house_id=$2,exercise_at=$3,
             exercise_id=$4,exercise_depot_body_id=$5,exercise_bond_mt=$6,exercise_good_mt=$7,
             exercise_fuel=$8,exercise_fuel_mt=$9,exercise_fuel_bond_mt=$10,exercise_rate=$11 WHERE id=$1`,
          [o.id, owner, new Date(now), id, named, split?.good.bondMt ?? held.bondMt,
            split?.good.principalMt ?? null, split?.fuel!.resource ?? null, split?.fuel!.principalMt ?? null,
            split?.fuel!.bondMt ?? null, split?.rate ?? null],
        );
        await enqueue(c, 'bourse_exercise', new Date(now), { optionId: o.id, exerciseId: id });
        r.pending = true;
      } else {
        // A title (including one in transit) must be spent in this very
        // posting. It can never become unsecured pending collateral.
        await postStrike(c, plan, now);
      }
      r.revision = null;
    }
  }
  return answered(r, problem);
}

export async function optionCommand(pool: pg.Pool, player: string, input: BourseOptionInput, write: boolean) {
  try {
    return await (write ? transaction(pool, (c) => command(c, player, input, true))
      : exchangeTransaction(pool, (c) => command(c, player, input, false), true));
  } catch (error) {
    // Catch only after rollback, never commit partial stock or shield changes.
    if (!(error instanceof RangeError) || ![
      'invalid_time', 'invalid_option', 'invalid_order', 'invalid_resource', 'same_resource', 'invalid_pair',
      'invalid_amount', 'invalid_limit', 'invalid_premium', 'zero_quote', 'overflow', 'option_expired',
      'not_holder', 'not_listed', 'already_listed', 'self_match', 'invalid_depot', 'insufficient_title',
    ].includes(error.message)) throw error;
    return {
      ok: false, refusal: error.message, missingMt: null, optionId: null, revision: null,
      expiresAt: null, dueAt: null, lock: null, receive: null, pending: false, protection: null,
    } satisfies Receipt;
  }
}
