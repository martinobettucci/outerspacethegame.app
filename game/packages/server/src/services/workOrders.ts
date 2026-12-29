/** @spec docs/BACKLOG.md#O5-46 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.194 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DAT.md §14.88 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14–14.4 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10–14.12 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §14 | docs/MASTER_PLAN.md §W8 | docs/DESIGN_SYSTEM_APP.md §14.10 | docs/OVERHAUL.md §O6.8 | docs/MANUAL_PLAN.md §4 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.7 | docs/MASTER_PLAN.md §W7 | docs/COMBAT.md §6 | docs/DESIGN_GUIDE.md §5 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @spec All declarations and algorithms in this file implement: docs/MASTER_PLAN.md §W7; docs/GAME_BOOK.md §9; docs/DESIGN_GUIDE.md §6. */
import {
  BUILDINGS, CRUSADER, resolveCost, toGrams, toTonnes, unusedGrams, type CostBundle, type MachiningOrder, type OrderKind,
} from '@atg/shared';
import type pg from 'pg';
import { recomputePlanetRates } from '../sim/rebase.js';
import { settleShipWorks } from './shipWorks.js';
import { workRow, type SignedPace, type WorkReading } from './works.js';

/** Industrie L3 active la MOINS chargée du monde (null : pas d'usine). */
export async function pickL3Factory(client: pg.PoolClient, bodyId: string): Promise<string | null> {
  const industryKeys = Object.values(BUILDINGS)
    .filter((b) => b.batchesPerDayByLevel)
    .map((b) => b.key);
  const { rows } = await client.query(
    `SELECT b.id,
            (SELECT count(*) FROM works w
             WHERE w.line_id = b.id AND w.closed_at IS NULL) AS load
     FROM buildings b
     WHERE b.body_id = $1 AND b.status = 'active' AND b.level >= 3
       AND b.key = ANY($2::text[])
     ORDER BY load ASC, b.id LIMIT 1`,
    [bodyId, industryKeys],
  );
  return rows[0]?.id ?? null;
}

type Order = {
  bodyId: string | null;
  shipId?: string;
  hostId?: string;
  targetShipId?: string;
  factoryBuildingId?: string | null;
  gateId?: string;
  kind: OrderKind;
  payload: pg.QueryResultRow;
  cost: CostBundle;
  nowMs: number;
  limitMs?: number;
  /** A work that takes a crew: its terms and the adults sent at the order. */
  signed?: SignedPace;
  workers?: number;
} & ({ totalMs: number } | { totalHours: number; timeScale: number });

/** The caller holds the world or ship. Settle the old queue first so a new
 * order cannot draw during an overdue turn, even on a late worker. */
export async function createWorkOrder(c: pg.PoolClient, input: Order) {
  const { bodyId, shipId, kind, nowMs, payload } = input;
  const totalMs = Math.max(1, Math.ceil('totalMs' in input ? input.totalMs :
    input.totalHours * 3600000 / input.timeScale));
  if (!Number.isSafeInteger(totalMs) || Boolean(bodyId) === Boolean(shipId)) throw Error('Invalid work clock or store');
  const price = toGrams(await orderMaterials(c, bodyId, input.cost));
  const line = input.factoryBuildingId ?? (shipId && ['unit','item','ship'].includes(kind) ? shipId : null);
  if (line && bodyId && (kind === 'ship' || (kind === 'item' && !payload.foundry)))
    payload.factory = true;
  const settle = () => bodyId ? recomputePlanetRates(c, bodyId, nowMs) : settleShipWorks(c, shipId!, nowMs);
  await settle();
  const { rows: [job] } = await c.query(
    `INSERT INTO works(body_id,ship_id,cargo,host_id,target_ship_id,line_id,gate_id,kind,payload,price,
                        total_ms,as_of,started_at,limit_ms,terms,workers,requested_workers)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,$13,$14,$15,$15) RETURNING id`,
    [bodyId, shipId ?? null, kind === 'batch' && !payload.tank, input.hostId ?? payload.hostId ?? null,
      input.targetShipId ?? null, line, input.gateId ?? null, kind, payload, price, totalMs, new Date(nowMs),
      input.limitMs ?? null, input.signed ?? null, input.workers ?? 0]);
  await settle();
  // Retain the nominal length for existing command receipts. Only the
  // reading on the work announces an actual delivery to the captain.
  return { orderId: String(job.id), completesAt: new Date(nowMs + totalMs) };
}

/** A boarding, loss of crew or destruction ends the old commander's
 * manufacturing authority. Used goods stay spent and no later payment
 * or delivery may draw resources from a successor. */
export async function closeAboard(client: pg.PoolClient, id: string) {
  const { rows }=await client.query(
    'DELETE FROM works WHERE ship_id=$1 AND closed_at IS NULL RETURNING id',[id],
  );
  if (rows.length) await client.query(
    `UPDATE ships SET conversions=coalesce((SELECT jsonb_object_agg(k,v) FROM jsonb_each(conversions) a(k,v)
       WHERE NOT (v ? 'workId')),'{}'::jsonb) WHERE id=$1`, [id]);
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND (
       (kind='work_step' AND payload->>'shipId'=$1) OR payload->>'workId'=ANY($2::text[]) OR
       (kind IN ('item_fabricated','unit_built') AND payload->>'shipId'=$1) OR
       (kind='ship_built' AND payload->>'crusaderShipId'=$1))`,
    [id,rows.map(o=>o.id)],
  );
}

/** Attach real orders to the responsible producer. Losing an auxiliary
 * machining line preserves the worksite and all progress.
 * A finished item no longer depends on its factory. It keeps waiting for
 * a private place or for the end of a siege, without a host. A finished
 * hull follows the same rule while it waits for its exit. */
export async function closeProductionAt(client: pg.PoolClient, buildingId: string, nowMs: number) {
  // The host can start demolition before it is deleted. Settle each
  // affected store under its lock, including the other end of a gate.
  const { rows: worlds } = await client.query(
    `SELECT DISTINCT body_id FROM works WHERE closed_at IS NULL AND body_id IS NOT NULL AND
       (host_id=$1 OR line_id=$1 OR gate_id IN
         (SELECT gate_id FROM works WHERE host_id=$1 AND kind='gate' AND closed_at IS NULL)) ORDER BY body_id`,
    [buildingId]);
  for (const w of worlds) await recomputePlanetRates(client, w.body_id, nowMs);
  const { rows } = await client.query(
    `DELETE FROM works WHERE host_id=$1 AND closed_at IS NULL RETURNING id,kind,payload,gate_id`, [buildingId]);
  for (const w of rows) {
    if (w.gate_id) await client.query("DELETE FROM stargates WHERE id=$1 AND status='building'", [w.gate_id]);
    if (w.kind === 'habitat') await client.query('DELETE FROM orbital_projects WHERE id=$1', [w.payload.projectId]);
  }
  await client.query(
    `UPDATE events SET payload=payload-'hostId' WHERE processed_at IS NULL
       AND kind IN ('item_fabricated','ship_built') AND payload->>'hostId'=$1 AND payload ? 'finishedAtMs'`, [buildingId],
  );
  await client.query(
    `DELETE FROM events WHERE processed_at IS NULL AND (
       payload->>'workId'=ANY($2::text[]) OR
       (kind IN ('item_fabricated','ship_built','construction_complete','retool_complete')
        AND (payload->>'hostId'=$1 OR payload->>'buildingId'=$1)))`,
    [buildingId, rows.map((o) => o.id)],
  );
  await client.query('UPDATE works SET line_id=NULL WHERE line_id=$1 AND closed_at IS NULL', [buildingId]);
  for (const w of worlds) await recomputePlanetRates(client, w.body_id, nowMs);
}

/** A climate key is a catalogue instruction, never a stock row. The air of
 * a Crusader answers for it aboard. */
export async function orderMaterials(
  client: pg.PoolClient,
  bodyId: string | null,
  cost: CostBundle,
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
  db: pg.Pool | pg.PoolClient, bodyId: string, playerId?: string, readings?: Map<string, WorkReading>,
): Promise<MachiningOrder[]> {
  const { rows } = await db.query(
    `SELECT w.*,row_number() OVER (PARTITION BY coalesce(w.line_id,w.id) ORDER BY w.started_at,w.seq) AS position
       FROM works w JOIN bodies b ON b.id=w.body_id
       WHERE w.body_id=$1 AND w.closed_at IS NULL AND w.kind IN ('item','ship')
         AND ($2::uuid IS NULL OR b.owner_id=$2) ORDER BY w.started_at,w.seq`, [bodyId, playerId ?? null]);
  return rows.map(r => orderView(r, readings?.get(r.id)));
}

function orderView(r: pg.QueryResultRow, reading?: WorkReading): MachiningOrder {
  const p = r.payload, w = workRow(r);
  const position = Number(r.position);
  const state = reading?.state ?? w.state;
  return {
    id: r.id, kind: r.kind, hostId: r.host_id, targetId: null, factoryId: r.line_id,
    ...(r.kind === 'ship' ? { category: p.category, size: p.size } : {}),
    ...(r.kind === 'unit' ? { level: Number(p.level) } : {}),
    name: p.name ?? p.itemKey ?? p.unitKey ?? r.kind,
    stepsDone: reading?.doneMs ?? w.doneMs, stepsTotal: w.totalMs, position: p.factory && !r.line_id ? null : position,
    nextCost: toTonnes(unusedGrams(w)),
    status: state === 'suspended' ? 'suspended' : p.factory && !r.line_id ? 'no_line'
      : state === 'running' ? 'running'
      : w.waitingFor.length ? 'starved' : 'queued',
  };
}

/** The readings carry the progress of this instant. A row alone stops at the
 * last settlement. */
export async function carrierWorkOrders(
  pool: pg.Pool, owner: string, carriers: string[], readings: Map<string, WorkReading>,
) {
  const result = new Map<string, MachiningOrder[]>();
  if (!carriers.length) return result;
  const { rows } = await pool.query(
    `SELECT w.*,row_number() OVER (PARTITION BY w.ship_id ORDER BY w.started_at,w.seq) AS position
       FROM works w JOIN ships s ON s.id=w.ship_id
       WHERE w.ship_id=ANY($1::uuid[]) AND s.owner_id=$2 AND s.crusader_infra IS NOT NULL
         AND w.closed_at IS NULL AND w.kind IN ('item','ship','unit') ORDER BY w.started_at,w.seq`,
    [carriers, owner]);
  for (const row of rows) {
    const queue = result.get(row.ship_id) ?? [];
    queue.push(orderView(row, readings.get(row.id)));
    result.set(row.ship_id, queue);
  }
  return result;
}
