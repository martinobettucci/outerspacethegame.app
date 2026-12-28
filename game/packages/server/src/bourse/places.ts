/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-7 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-4 | docs/BOURSE.md §§2–5/10/11 | docs/DAT.md §14.31 | docs/SCHEMA.md §087 | docs/BALANCE_LOG.md Round 26 | docs/MANUAL_PLAN.md §10.30 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { gameNow } from '../sim/devClock.js';
import { notices } from '../messages/catalogue.js';
import { bourseRules as rules } from '@atg/shared';
import type pg from 'pg';
import { requireWorldService } from '../custody/worldAccess.js';
import { assertOffSiege } from '../services/combatRules.js';
import { forbidden, missing, unavailable } from '../services/exchangeBase.js';
import { burnFreight, closeLien, settleClocks } from './deadlines.js';
import { recoverForwards } from './forwards.js';
import { suspendOptions } from './optionLedger.js';
import { readLedger, saveAssets, tripById } from './ledger.js';
import {
  asResource, cancelRow, cancelRows, claim, clearOffer, lockScope, merchant, refundReward, releaseParcel, transaction, visibleWorld,
} from './storage.js';

type Client = pg.PoolClient;

async function suspend(c: Client, body: string, now: number, changingOwner = false, lost?: ReadonlySet<string>) {
  await c.query('UPDATE bourse_places SET is_open=false WHERE body_id=$1', [body]);
  const { rows } = await c.query(
    `SELECT id FROM bourse_orders WHERE body_id=$1 OR ($2::boolean AND depot_body_id=$1)
       ORDER BY body_id,id FOR UPDATE`, [body, changingOwner],
  );
  await cancelRows(c, rows, now, lost);
  await suspendOptions(c, body, now, changingOwner, lost);
}

/** @spec docs/BACKLOG.md#O3-11 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 */
/** A reward no pilot has accepted is still an offer: like a resting order,
 * it returns to the stock before the world changes hands. */
async function withdrawOpenRewards(c: Client, body: string, now: number) {
  const { rows } = await c.query(
    `SELECT t.* FROM bourse_trips t LEFT JOIN bourse_parcels p ON p.trip_id=t.id
     WHERE t.reward_body_id=$1 AND p.trip_id IS NULL AND (t.carrier_id IS NULL OR t.load_until<=$2)
     ORDER BY t.id FOR UPDATE OF t`, [body, new Date(now)],
  );
  for (const t of rows) {
    await refundReward(c, t, now);
    await clearOffer(c, t.id);
  }
}

export function setPlace(pool: pg.Pool, player: string, body: string, open: boolean) {
  return transaction(pool, async (c) => {
    await visibleWorld(c, player, body);
    const world = (await lockScope(c, [body])).get(body)!;
    if (world.owner_id !== player) forbidden(notices.currentOwnerManagePlace);
    if (open) {
      await requireWorldService(c, body, 'newMarket', true);
      await assertOffSiege(c, body);
      if (!await merchant(c, world)) unavailable(notices.merchantGovernHereOpenExchange);
      await c.query(
        `INSERT INTO bourse_places(body_id,is_open) VALUES($1,true)
         ON CONFLICT(body_id) DO UPDATE SET is_open=true`, [body],
      );
    } else await suspend(c, body, gameNow());
    return { ok: true };
  });
}

export function setShare(pool: pg.Pool, player: string, body: string, resource: string, pct: number) {
  return transaction(pool, async (c) => {
    await visibleWorld(c, player, body);
    const world = (await lockScope(c, [], [body])).get(body)!;
    if (world.owner_id !== player) forbidden(notices.doNotControlDepot);
    if (!Number.isInteger(pct) || pct < 0 || pct > rules.BOURSE_MAX_SHARE_PCT) {
      unavailable(notices.chooseShareWithinPermittedDepot);
    }
    await requireWorldService(c, body, 'newMarket', true);
    await c.query(
      `INSERT INTO bourse_shares(body_id,resource,pct) VALUES($1,$2,$3)
       ON CONFLICT(body_id,resource) DO UPDATE SET pct=excluded.pct`, [body, asResource(resource), pct],
    );
    return { ok: true };
  });
}

export function cancelOrder(pool: pg.Pool, player: string, order: string) {
  return transaction(pool, async (c) => {
    const { rows: [hint] } = await c.query('SELECT body_id FROM bourse_orders WHERE id=$1 AND player_id=$2', [order, player]);
    if (!hint) missing(notices.noOpenOrder);
    await lockScope(c, [hint.body_id]);
    const { rows: [row] } = await c.query('SELECT * FROM bourse_orders WHERE id=$1 AND player_id=$2 FOR UPDATE', [order, player]);
    if (!row) missing(notices.noOpenOrder);
    await cancelRow(c, row, gameNow());
    return { ok: true };
  });
}

/** Called after a personal ship actually leaves its berth. A permanent
 * Merchant may still hold office, even on a mixed council. */
export async function merchantDeparted(c: Client, body: string, now: number) {
  // Departure already owns its world. Do not lock unrelated depots if
  // a permanent Merchant remains, or wait on them while holding the hull.
  const { rows: [site] } = await c.query(
    `SELECT b.* FROM bodies b JOIN bourse_places p ON b.id=p.body_id
       WHERE p.body_id=$1 AND p.is_open FOR UPDATE OF b`, [body],
  );
  if (!site || await merchant(c, site)) return;
  await lockScope(c, [body], [], undefined, () => unavailable(notices.exchangeBusyRetryDeparture));
  await suspend(c, body, now);
}

async function recover(c: Client, body: string, now: number, ashes: ReadonlySet<string>) {
  await recoverForwards(c, body, now);
  const { rows } = await c.query(
    `SELECT id FROM bourse_trips WHERE body_id=$1 OR from_body_id=$1 OR to_body_id=$1
      ORDER BY body_id,due_at,id`, [body],
  );
  for (const { id } of rows) {
    const trip = await tripById(c, id);
    if (!trip) continue;
    if (Number(trip.owed_mt)) {
      await closeLien(c, trip, now, body, ashes);
    } else {
      await releaseParcel(c, trip, body, 'bourse_recovery', now);
      await refundReward(c, trip, now, ashes);
      await c.query('DELETE FROM bourse_trips WHERE id=$1', [trip.id]);
    }
  }
  // With every lien closed, each remaining title is fully backed by the vault.
  const { rows: resources } = await c.query('SELECT DISTINCT resource FROM bourse_titles WHERE body_id=$1 AND maturity_at IS NULL', [body]);
  for (const { resource } of resources) {
    const prior = await readLedger(c, body, resource);
    let next = prior;
    for (const player of new Set(prior.titles.map((t) => t.playerId))) {
      const result = rules.withdrawBourse(next, player, next.vaultMt);
      await claim(c, body, player, resource, result.withdrawnMt, 'bourse_recovery', now);
      next = result.ledger;
    }
    await saveAssets(c, prior, next, now);
  }
}

/** Resolve the entire blast before recovering any port. A ship docked
 * on a second doomed world must never turn into a surviving claim. */
export async function burnNovaFreight(c: Client, ashes: ReadonlySet<string>, exposed: string[], now: number) {
  const { rows } = await c.query(
    `SELECT s.id FROM ships s LEFT JOIN ships host ON host.id=s.follow_ship_id
       WHERE EXISTS (SELECT FROM bourse_parcels p WHERE p.ship_id=s.id)
         AND (s.id=ANY($1::uuid[])
           OR (s.docked_body_id=ANY($2::uuid[]) AND s.status IN ('warehoused','docked'))
           OR (host.docked_body_id=ANY($2::uuid[]) AND host.status IN ('warehoused','docked')))
       ORDER BY s.id FOR UPDATE OF s`, [exposed, [...ashes]],
  );
  for (const { id } of rows) await burnFreight(c, id, now, ashes);
}

/** Existing world-transfer boundary, before plunder evaluates spendable
 * stores. Sale and conquest leave executed liens and titles in custody. */
export async function retireBourseWorld(c: Client, body: string, now: number, annihilated = false,
  blast?: ReadonlySet<string>) {
  const { rows } = await c.query(
    `SELECT body_id FROM bourse_places WHERE body_id=$1
     UNION SELECT body_id FROM bourse_locks WHERE depot_body_id=$1
     UNION SELECT body_id FROM bourse_trips WHERE from_body_id=$1 OR to_body_id=$1 OR reward_body_id=$1`, [body],
  );
  if (!rows.length) return;
  const places = rows.map((r) => String(r.body_id));
  await lockScope(c, places, [body]);
  const ashes = annihilated ? blast ?? new Set([body]) : undefined;
  if (ashes && !blast) await burnNovaFreight(c, ashes, [], now);
  await suspend(c, body, now, true, ashes);
  if (ashes) await recover(c, body, now, ashes);
  else {
    await withdrawOpenRewards(c, body, now);
    await settleClocks(c, body, now);
  }
}
