/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec All declarations and algorithms in this file implement: docs/MASTER_PLAN.md §W7; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §6. */
/**
 * W7 — usinage partiel des usines L3 (MASTER_PLAN W7, JOURNAL
 * 2026-07-21) : dès qu'UNE industrie L3 ACTIVE existe sur le monde, les
 * fabrications (vaisseaux, items) sont débitées par PALIERS de 5 % × 20
 * au lieu du paiement à la commande. Un palier = durée totale/20 ;
 * impayable → `starved`, retry à cadence fixe (1 h-jeu [TUNE]), reprise
 * AUTO. Une usine traite ses ordres STRICTEMENT dans l'ordre d'insertion
 * BDD. Le 20e palier émet l'événement terminal EXISTANT (ship_built /
 * item_fabricated) — les handlers actuels restent la seule voie de
 * naissance. Les BÂTIMENTS en partiel : reste annoncé (MASTER_PLAN).
 */
import {
  resolveCost,
  MACHINING_STEPS,
  type MachiningOrder,
  BUILDINGS,
  CRUSADER,
  type BuildingKey,
} from '@atg/shared';
import type pg from 'pg';
import { enqueue } from '../sim/events.js';
import { config } from '../config.js';
import { evalLazy } from '../sim/lazy.js';

/** Cadence de retry d'un ordre affamé (h-jeu). [TUNE] */
export const WORK_ORDER_RETRY_HOURS = 1;

/** Industrie L3 active la MOINS chargée du monde (null : pas d'usine). */
export async function pickL3Factory(client: pg.PoolClient, bodyId: string): Promise<string | null> {
  const industryKeys = Object.values(BUILDINGS)
    .filter((b) => b.batchesPerDayByLevel)
    .map((b) => b.key);
  const { rows } = await client.query(
    `SELECT b.id,
            (SELECT count(*) FROM work_orders w
             WHERE w.factory_building_id = b.id) AS load
     FROM buildings b
     WHERE b.body_id = $1 AND b.status = 'active' AND b.level >= 3
       AND b.key = ANY($2::text[])
     ORDER BY load ASC, b.id LIMIT 1`,
    [bodyId, industryKeys],
  );
  return rows[0]?.id ?? null;
}

/**
 * Crée un ordre d'usinage partiel et arme son premier palier. À appeler
 * DANS la transaction de commande (aucun paiement d'avance).
 */
export async function createWorkOrder(
  client: pg.PoolClient,
  input: {
    /** Monde cible — null pour un ordre DE BORD (W8e, Crusader). */
    bodyId: string | null;
    factoryBuildingId: string | null;
    /** W8e : ordre exécuté À BORD de ce Crusader (paliers payés sur
     *  crusader_stock, FIFO par coque). */
    shipId?: string;
    kind: MachiningOrder['kind'];
    payload: Record<string, unknown>;
    cost: Record<string, number>;
    totalHours: number;
    nowMs: number;
    timeScale: number;
  },
): Promise<{ orderId: string; completesAt: Date }> {
  const cost = await orderMaterials(client, input.bodyId, input.cost);
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO work_orders (body_id, factory_building_id, ship_id, kind, payload, cost,created_at)
     VALUES ($1,$2,$3,$4,$5,$6,
       greatest($7::timestamptz,(SELECT max(created_at) + interval '1 microsecond'
          FROM work_orders WHERE factory_building_id=$2 OR ship_id=$3))) RETURNING id`,
    [
      input.bodyId,
      input.factoryBuildingId,
      input.shipId ?? null,
      input.kind,
      JSON.stringify(input.payload),
      JSON.stringify(cost),
      new Date(input.nowMs),
    ],
  );
  // Sub-millisecond intervals cannot be represented by the event queue.
  // Never create a zero-duration retry, even at accelerated test speeds.
  const stepMs = Math.max(
    1,
    Math.ceil((input.totalHours * 3_600_000) / (input.timeScale * MACHINING_STEPS)),
  );
  const firstDue = new Date(input.nowMs + stepMs);
  await enqueue(client, 'work_step', firstDue, {
    orderId: rows[0]!.id,
    stepMs,
    afterStep: 0,
  });
  // Échéance INDICATIVE si jamais affamé ni mis en file.
  return {
    orderId: rows[0]!.id,
    completesAt: new Date(input.nowMs + stepMs * MACHINING_STEPS),
  };
}

/**
 * Paie 5 % du coût sur le stock lazy — false si UNE ressource manque
 * (rien n'est débité : le palier est atomique).
 */
export async function payStep(
  client: pg.PoolClient,
  bodyId: string,
  cost: Record<string, number>,
  nowMs: number,
): Promise<boolean> {
  const debits: { resource: string; take: number; available: number }[] = [];
  for (const [resource, total] of Object.entries(cost)) {
    const take = total / MACHINING_STEPS;
    const { rows } = await client.query(
      `SELECT amount_t, rate_t_per_day, as_of FROM planet_stock
       WHERE body_id = $1 AND resource = $2 FOR UPDATE`,
      [bodyId, resource],
    );
    const available = rows[0]
      ? evalLazy(
          {
            amount: rows[0].amount_t,
            ratePerDay: rows[0].rate_t_per_day,
            asOfMs: new Date(rows[0].as_of).getTime(),
          },
          nowMs,
          config.TIME_SCALE,
          { min: 0 },
        )
      : 0;
    if (available + 1e-9 < take) return false;
    debits.push({ resource, take, available });
  }
  for (const d of debits) {
    await client.query(
      `UPDATE planet_stock SET amount_t = $3, as_of = to_timestamp($4 / 1000.0)
       WHERE body_id = $1 AND resource = $2`,
      [bodyId, d.resource, d.available - d.take, nowMs],
    );
  }
  return true;
}

/** One atomic instalment out of the stores of a Crusader. Debits `stock`. */
export function payStepFrom(stock: Record<string, number>, cost: Record<string, number>): boolean {
  for (const [resource, total] of Object.entries(cost)) {
    if ((stock[resource] ?? 0) + 1e-9 < total / MACHINING_STEPS) return false;
  }
  for (const [resource, total] of Object.entries(cost)) {
    stock[resource] = Math.max(0, (stock[resource] ?? 0) - total / MACHINING_STEPS);
    if (stock[resource]! <= 1e-9) delete stock[resource];
  }
  return true;
}

/**
 * W8e — paie 5 % du coût sur le STOCK DE BORD d'un Crusader (carte
 * statique à ticks quotidiens — pas de lazy à bord, interp annoncée).
 * Palier atomique : false si UNE ressource manque, rien n'est débité.
 */
export async function payStepAboard(
  client: pg.PoolClient,
  shipId: string,
  cost: Record<string, number>,
  _nowMs: number,
): Promise<boolean> {
  const { rows } = await client.query(`SELECT crusader_stock FROM ships WHERE id = $1 FOR UPDATE`, [
    shipId,
  ]);
  if (!rows[0]) return false;
  const stock = { ...((rows[0].crusader_stock ?? {}) as Record<string, number>) };
  if (!payStepFrom(stock, cost)) return false;
  await client.query(`UPDATE ships SET crusader_stock = $2 WHERE id = $1`, [
    shipId,
    JSON.stringify(stock),
  ]);
  return true;
}


/** A boarding, loss of crew or destruction ends the old commander's
 * manufacturing authority. Paid stages stay spent and no later payment
 * or delivery may draw resources from a successor. */
export async function closeAboard(client: pg.PoolClient, id: string) {
  const { rows }=await client.query(
    'DELETE FROM work_orders WHERE ship_id=$1 RETURNING id',[id],
  );
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND (
       (kind='work_step' AND payload->>'orderId'=ANY($2::text[])) OR
       (kind IN ('item_fabricated','unit_built') AND payload->>'shipId'=$1) OR
       (kind='ship_built' AND payload->>'crusaderShipId'=$1))`,
    [id,rows.map(o=>o.id)],
  );
}

/** Attach real orders to the responsible producer. Losing an auxiliary
 * machining line preserves the worksite and all previous instalments.
 * A finished item no longer depends on its factory. It keeps waiting for
 * a private place or for the end of a siege, without a host. A finished
 * hull follows the same rule while it waits for its exit. */
export async function closeProductionAt(client: pg.PoolClient, buildingId: string) {
  const { rows } = await client.query(
    `DELETE FROM work_orders WHERE payload->>'hostId'=$1 OR payload->>'buildingId'=$1 RETURNING id`,
    [buildingId],
  );
  await client.query(
    `UPDATE events SET payload=payload-'hostId' WHERE processed_at IS NULL
       AND kind IN ('item_fabricated','ship_built') AND payload->>'hostId'=$1 AND payload ? 'finishedAtMs'`, [buildingId],
  );
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND (
       (kind='work_step' AND payload->>'orderId'=ANY($2::text[])) OR
       (kind IN ('item_fabricated','ship_built','construction_complete','retool_complete')
        AND (payload->>'hostId'=$1 OR payload->>'buildingId'=$1)))`,
    [buildingId, rows.map((o) => o.id)],
  );
  await client.query('UPDATE work_orders SET factory_building_id=NULL WHERE factory_building_id=$1', [
    buildingId,
  ]);
}

/** A climate key is a catalogue instruction, never a stock row. The air of
 * a Crusader answers for it aboard. */
export async function orderMaterials(
  client: pg.PoolClient,
  bodyId: string | null,
  cost: Record<string, number>,
): Promise<Record<string, number>> {
  if (!('crystal_any' in cost)) return cost;
  if (!bodyId) return resolveCost(cost, CRUSADER.climate);
  const {
    rows: [planet],
  } = await client.query('SELECT climate FROM bodies WHERE id=$1', [bodyId]);
  if (!planet?.climate) throw new Error('Missing climate for planetary order.');
  return resolveCost(cost, planet.climate);
}

/** Views carry progress separately from the immutable display name or
 * equipment key. Never report a creation timestamp as a completion time. */
export async function listWorkOrders(
  pool: pg.Pool | pg.PoolClient,
  bodyId: string,
  playerId?: string,
): Promise<MachiningOrder[]> {
  const { rows } = await pool.query(
    `SELECT w.*,target.key AS building_key,b.climate,
       row_number() OVER (PARTITION BY w.factory_building_id ORDER BY w.created_at,w.id) AS position
       FROM work_orders w JOIN bodies b ON b.id=w.body_id
       LEFT JOIN buildings target ON target.id::text=w.payload->>'buildingId' AND target.body_id=w.body_id
       WHERE w.body_id=$1 AND ($2::uuid IS NULL OR b.owner_id=$2) ORDER BY w.created_at,w.id`,
    [bodyId, playerId ?? null],
  );
  return rows.map(orderView);
}

function orderView(r: pg.QueryResultRow): MachiningOrder {
  const p = r.payload;
  const cost = r.ship_id ? r.cost : resolveCost(r.cost, r.climate);
  const stepsTotal = Number(r.steps_total);
  const nextCost = Object.fromEntries(
    Object.entries(cost as Record<string, number>).map(([k, total]) => [k, total / stepsTotal]),
  );
  const position = r.factory_building_id || r.ship_id ? Number(r.position) : null;
  return {
    id: r.id,
    kind: r.kind,
    hostId: p.hostId ?? null,
    targetId: p.buildingId ?? null,
    factoryId: r.factory_building_id,
    ...(r.kind === 'ship' ? { category: p.category, size: p.size } : {}),
    ...(r.kind === 'unit' ? { level: Number(p.level) } : {}),
    name: p.name ?? p.itemKey ?? p.unitKey ?? r.building_key ?? r.kind,
    stepsDone: Number(r.steps_done),
    stepsTotal,
    position,
    nextCost,
    status: position === null ? 'no_line' : position > 1 ? 'queued' : r.status,
  };
}

/** One owner-scoped query for all mobile workshops on the chart.
 * Onboard bills contain actual commodities and have no surface climate. */
export async function carrierWorkOrders(pool: pg.Pool, owner: string, carriers: string[]) {
  const result = new Map<string, MachiningOrder[]>();
  if (!carriers.length) return result;
  const { rows } = await pool.query(
    `SELECT w.*,row_number() OVER (PARTITION BY w.ship_id ORDER BY w.created_at,w.id) AS position
       FROM work_orders w JOIN ships s ON s.id=w.ship_id
       WHERE w.ship_id=ANY($1::uuid[]) AND s.owner_id=$2 AND s.crusader_infra IS NOT NULL
       ORDER BY w.created_at,w.id`,
    [carriers, owner],
  );
  for (const row of rows) {
    const queue = result.get(row.ship_id) ?? [];
    queue.push(orderView(row));
    result.set(row.ship_id, queue);
  }
  return result;
}

/** Le monde a-t-il une industrie L3 active ? (gate du chemin partiel). */
export async function hasL3Factory(client: pg.PoolClient, bodyId: string): Promise<boolean> {
  const industryKeys = Object.values(BUILDINGS)
    .filter((b) => b.batchesPerDayByLevel)
    .map((b) => b.key as BuildingKey);
  const { rows } = await client.query(
    `SELECT 1 FROM buildings
     WHERE body_id = $1 AND status = 'active' AND level >= 3
       AND key = ANY($2::text[]) LIMIT 1`,
    [bodyId, industryKeys],
  );
  return !!rows[0];
}
