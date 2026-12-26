/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
import { bourseRules as rules, type BourseOptionRow } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { houseFees } from '../observatory/business.js';
import { iso, ms, type Row } from '../services/exchangeBase.js';
import { readLedger, recordFill, settlePosting } from './ledger.js';
import { claim, refund } from './storage.js';

type Client = pg.PoolClient;

export function paymentDepot(body: string, named: string | null): rules.BourseDepot {
  if (!named) return { kind: 'title' };
  return named === body ? { kind: 'place' } : { kind: 'world', bodyId: named };
}

export function optionFrom(r: Row): rules.BourseOption {
  const option: rules.BourseOption = {
    id: r.id, placeId: r.body_id, writerId: r.writer_id, holderId: r.holder_id,
    kind: r.kind, base: r.base, quote: r.quote, baseMt: Number(r.base_mt),
    strikeMicros: Number(r.strike), listed: r.listed,
    writtenAtMs: ms(r.written_at), expiresAtMs: ms(r.expires_at),
    premium: { resource: r.premium_resource, amountMt: Number(r.premium_mt) },
    writerDepot: paymentDepot(r.body_id, r.depot_body_id),
  };
  if (rules.bourseOptionLock(option).bondMt !== Number(r.bond_mt) ||
      rules.bourseQuoteMt(option.baseMt, option.strikeMicros) !== Number(r.quote_mt)) {
    throw new Error('Option cover mismatch');
  }
  return option;
}

/** The two deposits of a signed exercise, shared as they were at signature. */
export function exerciseSplit(r: Row, held: rules.BourseLock): rules.BourseSplit | undefined {
  if (!r.exercise_fuel) return undefined;
  const lock = (resource: rules.BourseLock['resource'], principalMt: number, bondMt: number) =>
    ({ resource, principalMt, bondMt, totalMt: principalMt + bondMt });
  return {
    good: lock(held.resource, Number(r.exercise_good_mt), Number(r.exercise_bond_mt)),
    fuel: { ...lock(r.exercise_fuel, Number(r.exercise_fuel_mt), Number(r.exercise_fuel_bond_mt)),
      resource: r.exercise_fuel },
    rate: Number(r.exercise_rate),
  };
}

export function optionRow(r: Row, viewer: string, privateRow: boolean): BourseOptionRow {
  const o = optionFrom(r);
  const writer = o.writerId === viewer;
  const holder = o.holderId === viewer;
  let cover: BourseOptionRow['cover'] = null;
  if (privateRow && (writer || (holder && r.exercise_at))) {
    const bodyId = writer ? r.depot_body_id : r.exercise_depot_body_id;
    const held = writer ? rules.bourseOptionLock(o) : rules.bourseOptionPayment(
      o, 'exercise', viewer, paymentDepot(o.placeId, bodyId), r.house_id, ms(r.exercise_at),
    );
    const split = writer ? undefined : exerciseSplit(r, held);
    const good = split?.good ?? held;
    cover = { depot: bodyId ? { kind: 'world', bodyId } : { kind: 'title' },
      resource: good.resource, lockedMt: good.principalMt, bondMt: good.bondMt,
      ...(split && { fuel: { resource: split.fuel!.resource, principalMt: split.fuel!.principalMt,
        bondMt: split.fuel!.bondMt } }) };
  }
  return {
    id: o.id, revision: r.revision, bodyId: o.placeId, kind: o.kind,
    base: o.base, quote: o.quote, strike: o.strikeMicros, mT: o.baseMt, quoteMt: Number(r.quote_mt),
    premium: { resource: o.premium.resource, mT: o.premium.amountMt }, expiresAt: iso(o.expiresAtMs),
    listed: o.listed, resale: o.listed && o.holderId !== null,
    pending: !!r.exercise_at, writer, holder, cover,
  };
}

/** A writer can revoke only an unsold offer. Held rights survive closures,
 * bans, sales and conquest. Pending strikes are already irrevocable. */
export async function releaseOption(c: Client, row: Row, now: number, lost?: ReadonlySet<string>) {
  if (row.exercise_at) throw new Error('Cannot release an exercised option');
  const o = optionFrom(row);
  const held = rules.bourseOptionLock(o);
  const { rowCount } = await c.query('DELETE FROM bourse_options WHERE id=$1 AND exercise_at IS NULL', [o.id]);
  if (!rowCount) return;
  if (row.depot_body_id) {
    await refund(c, row.depot_body_id, o.writerId, held.resource, held.totalMt, now, lost);
  } else if (lost?.has(o.placeId)) {
    await claim(c, o.placeId, o.writerId, held.resource, held.principalMt, 'bourse_recovery', now);
  } else {
    const ledger = await readLedger(c, o.placeId, held.resource);
    await settlePosting(c, ledger, rules.returnBourseTitleCover(o, ledger, now), now);
  }
}

export async function planStrike(
  c: Client, o: rules.BourseOption, player: string, depot: rules.BourseDepot, owner: string, at: number, id: string,
  split?: rules.BourseSplit,
) {
  const base = await readLedger(c, o.placeId, o.base);
  const quote = await readLedger(c, o.placeId, o.quote);
  const fuel = split?.fuel ? { split, ledger: await readLedger(c, o.placeId, split.fuel.resource) } : undefined;
  const result = rules.exerciseBourseOption(o, player, depot, owner, at, id, base, quote, config.TIME_SCALE, fuel);
  return { base, quote, fuel, result };
}

export async function postStrike(c: Client, plan: Awaited<ReturnType<typeof planStrike>>, now: number, lost?: ReadonlySet<string>) {
  const { result, base, quote, fuel } = plan;
  const share = result.shares?.[0];
  // The fee recorded in a resource is the one collected in that resource.
  const fill = !share ? result.fill : result.side === 'buy'
    ? { ...result.fill, quoteFeeMt: share.goodFeeMt } : { ...result.fill, baseFeeMt: share.goodFeeMt };
  const { rowCount } = await c.query('DELETE FROM bourse_options WHERE id=$1', [fill.restingOrderId]);
  if (rowCount !== 1) throw new Error('Missing option at exercise');
  await recordFill(c, fill);
  if (share && fuel) {
    await houseFees(c, [{
      key: fill.incomingOrderId + '/' + fill.restingOrderId + '/fuel', at: fill.atMs, world: fill.placeId,
      owner: fill.ownerId, trader: result.side === 'buy' ? fill.seller.playerId : fill.buyer.playerId,
      resource: fuel.ledger.resource, feeMt: share.fuelFeeMt,
    }]);
  }
  const timing = { effectiveAt: fill.atMs, lost };
  await settlePosting(c, base, result.base, now, timing);
  await settlePosting(c, quote, result.quote, now, timing);
  if (fuel && result.fuel) await settlePosting(c, fuel.ledger, result.fuel, now, timing);
}

/** No repeat debit or allowance check. Both world locks left stock at
 * signature. Use the holder, house and time captured before expiry. */
export async function finishExercise(c: Client, row: Row, now: number, lost?: ReadonlySet<string>) {
  const o = optionFrom(row);
  const depot = paymentDepot(row.body_id, row.exercise_depot_body_id);
  const at = ms(row.exercise_at);
  const split = exerciseSplit(row, rules.bourseOptionPayment(o, 'exercise', row.holder_id, depot, row.house_id, at));
  const plan = await planStrike(c, o, row.holder_id, depot, row.house_id, at, row.exercise_id, split);
  const bond = split?.good.bondMt ?? plan.result.held.bondMt;
  if (bond !== Number(row.exercise_bond_mt)) throw new Error('Exercise cover mismatch');
  await postStrike(c, plan, now, lost);
}

export async function suspendOptions(c: Client, body: string, now: number, changingOwner: boolean, lost?: ReadonlySet<string>) {
  const { rows } = await c.query(
    `SELECT * FROM bourse_options WHERE body_id=$1 OR ($2::boolean AND depot_body_id=$1)
       OR ($2::boolean AND exercise_depot_body_id=$1) ORDER BY body_id,exercise_at,id FOR UPDATE`,
    [body, changingOwner],
  );
  for (const row of rows) {
    if (row.exercise_at) await finishExercise(c, row, now, lost);
    else if (!row.holder_id || lost) await releaseOption(c, row, now, lost);
    else if (row.body_id === body && row.listed) {
      await c.query('UPDATE bourse_options SET listed=false,revision=revision+1 WHERE id=$1', [row.id]);
    }
  }
}
