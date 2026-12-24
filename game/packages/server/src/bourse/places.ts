/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { bourseRules as rules } from '@atg/shared';
import type pg from 'pg';
import { requireWorldService } from '../custody/worldAccess.js';
import { assertOffSiege } from '../services/combatRules.js';
import { forbidden, missing, unavailable } from '../services/exchangeBase.js';
import { burnFreight, closeLien, settleClocks } from './deadlines.js';
import { readLedger, saveAssets, tripById } from './ledger.js';
import {
  asResource, cancelRow, claim, lockScope, merchant, refundReward, transaction, visibleWorld,
} from './storage.js';

type Client = pg.PoolClient;

async function suspend(c: Client, body: string, now: number, changingOwner = false, lost?: string) {
  await c.query('UPDATE bourse_places SET is_open=false WHERE body_id=$1', [body]);
  const { rows } = await c.query(
    `SELECT * FROM bourse_orders WHERE body_id=$1 OR ($2::boolean AND depot_body_id=$1)
       ORDER BY body_id,id FOR UPDATE`, [body, changingOwner],
  );
  for (const order of rows) await cancelRow(c, order, now, lost);
}

export function setPlace(pool: pg.Pool, player: string, body: string, open: boolean) {
  return transaction(pool, async (c) => {
    await visibleWorld(c, player, body);
    const world = (await lockScope(c, [body])).get(body)!;
    if (world.owner_id !== player) forbidden('Only the current owner can manage this place.');
    if (open) {
      await requireWorldService(c, body, 'newMarket', true);
      await assertOffSiege(c, body);
      if (!await merchant(c, world)) unavailable('A Merchant must govern here to open the exchange.');
      await c.query(
        `INSERT INTO bourse_places(body_id,is_open) VALUES($1,true)
         ON CONFLICT(body_id) DO UPDATE SET is_open=true`, [body],
      );
    } else await suspend(c, body, Date.now());
    return { ok: true };
  });
}

export function setShare(pool: pg.Pool, player: string, body: string, resource: string, pct: number) {
  return transaction(pool, async (c) => {
    await visibleWorld(c, player, body);
    const world = (await lockScope(c, [], [body])).get(body)!;
    if (world.owner_id !== player) forbidden('You do not control this depot.');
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
    if (!hint) missing('No such open order.');
    await lockScope(c, [hint.body_id]);
    const { rows: [row] } = await c.query('SELECT * FROM bourse_orders WHERE id=$1 AND player_id=$2 FOR UPDATE', [order, player]);
    if (!row) missing('No such open order.');
    await cancelRow(c, row, Date.now());
    return { ok: true };
  });
}

/** Called after a personal ship actually leaves its berth. A permanent
 * Merchant may still hold office, even on a mixed council. */
export async function merchantDeparted(c: Client, body: string, now: number) {
  const { rowCount } = await c.query('SELECT FROM bourse_places WHERE body_id=$1 AND is_open', [body]);
  if (!rowCount) return;
  const world = (await lockScope(c, [body])).get(body)!;
  if (!await merchant(c, world)) await suspend(c, body, now);
}

async function recover(c: Client, body: string, now: number) {
  const { rows } = await c.query(
    `SELECT id FROM bourse_trips WHERE body_id=$1 OR from_body_id=$1 OR to_body_id=$1
      ORDER BY body_id,due_at,id`, [body],
  );
  for (const { id } of rows) {
    const trip = await tripById(c, id);
    if (!trip) continue;
    if (Number(trip.owed_mt)) {
      await closeLien(c, trip, now, body);
    } else {
      await claim(c, body, trip.player_id, trip.resource, Number(trip.amount_mt), 'bourse_recovery', now);
      await refundReward(c, trip, now, body);
      await c.query('DELETE FROM bourse_trips WHERE id=$1', [trip.id]);
    }
  }
  // With every lien closed, each remaining title is fully backed by the vault.
  const { rows: resources } = await c.query('SELECT DISTINCT resource FROM bourse_titles WHERE body_id=$1', [body]);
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

/** Existing world-transfer boundary, before plunder evaluates spendable
 * stores. Sale and conquest leave executed liens and titles in custody. */
export async function retireBourseWorld(c: Client, body: string, now: number, annihilated = false) {
  const { rows } = await c.query(
    `SELECT body_id FROM bourse_places WHERE body_id=$1
     UNION SELECT body_id FROM bourse_orders WHERE depot_body_id=$1
     UNION SELECT body_id FROM bourse_trips WHERE from_body_id=$1 OR to_body_id=$1 OR reward_body_id=$1`, [body],
  );
  if (!rows.length) return;
  const places = rows.map((r) => String(r.body_id));
  await lockScope(c, places, [body]);
  if (annihilated) {
    // At a nova, docked hulls disappear just after custody is evacuated.
    // Their parcels must burn before any surviving liens are converted.
    const { rows: doomed } = await c.query(
      `SELECT DISTINCT s.id FROM ships s JOIN bourse_parcels p ON p.ship_id=s.id
       LEFT JOIN ships host ON host.id=s.follow_ship_id
       WHERE (s.docked_body_id=$1 AND s.status IN ('warehoused','docked'))
          OR (host.docked_body_id=$1 AND host.status IN ('warehoused','docked')) ORDER BY s.id`, [body],
    );
    for (const { id } of doomed) await burnFreight(c, id, now);
  }
  await suspend(c, body, now, true, annihilated ? body : undefined);
  if (annihilated) await recover(c, body, now);
  else await settleClocks(c, body, now);
}
