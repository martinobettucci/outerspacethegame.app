/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { bourseRules as rules } from '@atg/shared';
import type pg from 'pg';
import { z } from 'zod';
import { moveStock, ms, readStock, type Row } from '../services/exchangeBase.js';
import type { EventHandler } from '../sim/events.js';
import { matureSeries } from './forwards.js';
import { finishExercise, optionFrom, releaseOption } from './optionLedger.js';
import { readLedger, saveAssets, tripById } from './ledger.js';
import { cancelRow, cancelRows, claim, depotTime, lockDeadline, lockScope, milli, refundReward, tonnes } from './storage.js';

type Client = pg.PoolClient;
const eventId = z.string().uuid();
const validId = (id: unknown): id is string => eventId.safeParse(id).success;

async function available(c: Client, t: Row, at: number) {
  const effective = await depotTime(c, t.from_body_id, t.player_id, at);
  if (effective === null) return { freeMt: 0, effective: at };
  const stock = await readStock(c, t.from_body_id, effective, true);
  return { freeMt: milli(stock[t.resource as keyof typeof stock] ?? 0), effective };
}

/** A destroyed package is no longer counted. Only funded replacement
 * goods may reappear, at the same depot and with the original deadline. */
async function replaceLost(c: Client, t: Row, at: number, before: rules.BourseLedger, freeMt: number,
  stillAboard = false) {
  const result = rules.allocateBourseLoss(before, t.id, freeMt,
    t.reward_mt ? { resource: t.reward_resource, amountMt: Number(t.reward_mt) } : null);
  if (result.fromStockMt) {
    await moveStock(c, t.from_body_id, { [t.resource]: -tonnes(result.fromStockMt) }, at);
  }
  // A missing hull is final. A late parcel, however, can still reach port.
  if (stillAboard && result.writeOffs.length) {
    await c.query(
      `INSERT INTO bourse_restitution(trip_id,player_id,amount_mt)
       SELECT $1,holder,sum(amount)::bigint FROM unnest($2::uuid[],$3::bigint[]) AS lot(holder,amount)
       GROUP BY holder`,
      [t.id, result.writeOffs.map((o) => o.playerId), result.writeOffs.map((o) => o.amountMt)],
    );
  }
  return result.ledger;
}

export async function burnFreight(c: Client, ship: string, at: number, lost?: ReadonlySet<string>) {
  const { rows } = await c.query(
    `SELECT t.id,t.body_id FROM bourse_parcels p JOIN bourse_trips t ON t.id=p.trip_id
     WHERE p.ship_id=$1 ORDER BY t.body_id,t.due_at,t.id`, [ship],
  );
  if (!rows.length) return;
  await lockScope(c, rows.map((r) => r.body_id));
  for (const row of rows) {
    const t = await tripById(c, row.id);
    if (!t || t.ship_id !== ship) continue;
    await c.query('DELETE FROM bourse_parcels WHERE trip_id=$1', [t.id]);
    if (!Number(t.owed_mt)) {
      await refundReward(c, t, at, lost);
      await c.query('DELETE FROM bourse_trips WHERE id=$1', [t.id]);
      continue;
    }
    const before = await readLedger(c, t.body_id, t.resource);
    const { freeMt, effective } = await available(c, t, at);
    const next = await replaceLost(c, t, effective, before, freeMt);
    // Do not seize a refunded reward as replacement stock for this loss.
    await refundReward(c, t, at, lost);
    await saveAssets(c, before, next, at);
    const rest = next.liens.find((l) => l.id === t.id);
    if (!rest) {
      await c.query('DELETE FROM bourse_trips WHERE id=$1', [t.id]);
    } else {
      await c.query(
        `UPDATE bourse_trips SET amount_mt=$2,owed_mt=$2,bond_mt=$3,carrier_id=NULL,
           reward_body_id=NULL,reward_resource=NULL,reward_mt=NULL,reward_fuel=NULL,reward_fuel_mt=NULL
         WHERE id=$1`,
        [t.id, rest.amountMt, rest.bondMt],
      );
      if (ms(t.due_at) <= at) await closeLien(c, (await tripById(c, t.id))!, at);
    }
  }
}

/** Resolve precisely the event's lot. The pure sweep sees a single due
 * lien. An earlier id at the same instant may already have settled. */
export async function closeLien(c: Client, t: Row, at: number, lost?: string, ashes?: ReadonlySet<string>) {
  if (!Number(t.owed_mt)) return;
  const before = await readLedger(c, t.body_id, t.resource);
  let ledger = before;
  if (t.ship_id && !lost) {
    // At sea, the principal cannot be claimed in two places. Replace it
    // locally before distributing it. If that fails, use the same collateral
    // and title seniority as a missing convoy. The seal remains on the ship.
    const { freeMt, effective } = await available(c, t, at);
    if (freeMt >= Number(t.owed_mt)) {
      await moveStock(c, t.from_body_id, { [t.resource]: -tonnes(Number(t.owed_mt)) }, effective);
    } else ledger = await replaceLost(c, t, effective, ledger, freeMt, true);
  }
  const closing = rules.closeBourseDeadlines({
    ...ledger, liens: ledger.liens.map((l) => l.id === t.id ? { ...l, dueAtMs: 0 } : l),
  }, 0);
  for (const portion of closing.claims) {
    await claim(c, lost ?? portion.depotId, portion.playerId, t.resource, portion.totalMt, 'bourse_default', at);
  }
  await saveAssets(c, before, closing.ledger, at);
  if (t.ship_id && !lost) {
    await c.query('UPDATE bourse_trips SET owed_mt=0,bond_mt=0 WHERE id=$1', [t.id]);
    return;
  }
  if (lost && Number(t.amount_mt) > Number(t.owed_mt)) {
    await claim(c, lost, t.player_id, t.resource, Number(t.amount_mt) - Number(t.owed_mt), 'bourse_recovery', at);
  }
  await refundReward(c, t, at, ashes);
  await c.query('DELETE FROM bourse_trips WHERE id=$1', [t.id]);
}

/** A command arriving between worker passes cannot trade an expired
 * order, extend a reservation or race the title holders at maturity. */
export async function settleClocks(c: Client, body: string, now: number) {
  const { rows } = await c.query(
    `SELECT id FROM bourse_orders WHERE body_id=$1 AND expires_at <= $2 ORDER BY expires_at,id FOR UPDATE`,
    [body, new Date(now)],
  );
  await cancelRows(c, rows, now);
  await c.query(
    `UPDATE bourse_trips SET carrier_id=NULL,reserved_ship_id=NULL,load_until=NULL
      WHERE body_id=$1 AND load_until <= $2`, [body, new Date(now)],
  );
  // Read the next edge again after promotion. A delivery created during
  // catch-up may itself be due before another series reaches maturity.
  for (;;) {
    const { rows: [edge] } = await c.query(
      `SELECT due_at,id,kind FROM (
         SELECT due_at,id,'delivery' AS kind FROM bourse_trips WHERE body_id=$1 AND owed_mt>0
         UNION ALL SELECT maturity_at,body_id,'maturity' FROM bourse_maturities WHERE body_id=$1
         UNION ALL SELECT coalesce(exercise_at,expires_at),id,
           CASE WHEN exercise_at IS NULL THEN 'expiry' ELSE 'exercise' END FROM bourse_options WHERE body_id=$1
       ) AS edges WHERE due_at<=$2 ORDER BY due_at,kind,id LIMIT 1`,
      [body, new Date(now)],
    );
    if (!edge) break;
    if (edge.kind === 'delivery') {
      const t = await tripById(c, edge.id);
      if (!t) throw new Error('Missing due delivery');
      await closeLien(c, t, now);
    } else if (edge.kind === 'maturity') {
      await matureSeries(c, body, edge.due_at, now);
    } else {
      const { rows: [row] } = await c.query('SELECT * FROM bourse_options WHERE id=$1 FOR UPDATE', [edge.id]);
      if (row.exercise_at) await finishExercise(c, row, now);
      else if (rules.expireBourseOption(optionFrom(row), now)) await releaseOption(c, row, now);
      else throw new Error('Invalid option deadline');
    }
  }
}

export const onBourseExpiry: EventHandler = async (c, e) => {
  const id = e.payload.orderId;
  if (!validId(id)) return;
  const { rows: [hint] } = await c.query(
    'SELECT body_id,depot_body_id FROM bourse_orders WHERE id=$1 AND expires_at=$2', [id, e.dueAt],
  );
  if (!hint) return;
  await lockDeadline(c, hint.body_id, hint.depot_body_id);
  const { rows: [row] } = await c.query(
    'SELECT * FROM bourse_orders WHERE id=$1 AND expires_at=$2 FOR UPDATE', [id, e.dueAt],
  );
  if (row) await cancelRow(c, row, e.dueAt.getTime());
};

export const onBourseDelivery: EventHandler = async (c, e) => {
  const id = e.payload.tripId;
  if (!validId(id)) return;
  const { rows: [hint] } = await c.query('SELECT body_id FROM bourse_trips WHERE id=$1 AND owed_mt>0', [id]);
  if (!hint) return;
  await lockScope(c, [hint.body_id]);
  const t = await tripById(c, id);
  if (t?.due_at && ms(t.due_at) === e.dueAt.getTime()) await settleClocks(c, t.body_id, e.dueAt.getTime());
};

export const onBourseLoadWindow: EventHandler = async (c, e) => {
  const { tripId, shipId } = e.payload;
  if (!validId(tripId) || !validId(shipId)) return;
  const { rows: [hint] } = await c.query('SELECT body_id FROM bourse_trips WHERE id=$1', [tripId]);
  if (!hint) return;
  await lockDeadline(c, hint.body_id);
  await c.query(
    `UPDATE bourse_trips SET carrier_id=NULL,reserved_ship_id=NULL,load_until=NULL
      WHERE id=$1 AND load_until=$2 AND reserved_ship_id=$3`, [tripId, e.dueAt, shipId],
  );
};

export const onBourseMaturity: EventHandler = async (c, e) => {
  const { bodyId, maturityMs } = e.payload;
  if (!validId(bodyId) || maturityMs !== e.dueAt.getTime()) return;
  const live = async () => (await c.query(
    'SELECT FROM bourse_maturities WHERE body_id=$1 AND maturity_at=$2', [bodyId, e.dueAt],
  )).rowCount;
  if (!await live()) return;
  await lockScope(c, [bodyId]);
  if (await live()) await settleClocks(c, bodyId, maturityMs);
};

function optionEdge(exercise: boolean): EventHandler {
  return async (c, e) => {
    const { optionId, exerciseId } = e.payload;
    if (!validId(optionId) || (exercise && !validId(exerciseId))) return;
    const { rows: [hint] } = await c.query('SELECT body_id FROM bourse_options WHERE id=$1', [optionId]);
    if (!hint) return;
    await lockScope(c, [hint.body_id]);
    const { rows: [row] } = await c.query('SELECT * FROM bourse_options WHERE id=$1 FOR UPDATE', [optionId]);
    if (!row) return;
    if (exercise && (row.exercise_id !== exerciseId || !row.exercise_at)) return;
    const at = ms(exercise ? row.exercise_at : row.expires_at);
    if (at === e.dueAt.getTime()) await settleClocks(c, hint.body_id, at);
  };
}

export const onBourseExercise = optionEdge(true);
export const onBourseOptionExpiry = optionEdge(false);
