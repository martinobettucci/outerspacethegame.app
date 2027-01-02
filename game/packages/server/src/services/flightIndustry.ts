/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-25 | docs/DESIGN_GUIDE.md §3.4.1/§8.1 | docs/FLIGHT.md §2 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/FLIGHT.md §14 | docs/SCHEMA.md §121 | docs/DAT.md §14.100 */
/** @spec docs/BACKLOG.md#O2-29 | docs/DESIGN_GUIDE.md §8.3 | docs/BALANCE_LOG.md Round 25 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import {
  COLONIZER_ITEM_KEY, CRUSADER, GAME_DAY_SECONDS, PROBE, colonizerCost, probeStartsPerDay, type ProbeLevel,
  type EngineType, type ProbeQuota, type ResourceBundle,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { postSql, rateSql } from './serviceRates.js';

/** Engine of a yard that was never retooled: the chemistry of the nearest star. */
export async function natalEngine(client: pg.PoolClient, at: { x: number; y: number }): Promise<EngineType> {
  const { rows: [star] } = await client.query<{ star_fuel_type: EngineType }>(
    `SELECT star_fuel_type FROM bodies
       WHERE body_type = 'star' AND star_fuel_type IS NOT NULL
       ORDER BY (x - $1)^2 + (y - $2)^2 LIMIT 1`, [at.x, at.y],
  );
  return star?.star_fuel_type ?? 'cold';
}

/** The caller holds the planet write lock for every order. The read-only
 * projection uses this exact rolling window, including overtaken capacity
 * when a new owner removes a pad or it becomes inactive. */
export async function probeQuota(
  client: pg.PoolClient, bodyId: string, nowMs: number, timeScale = config.TIME_SCALE,
): Promise<ProbeQuota> {
  const day = Math.max(1, Math.round(GAME_DAY_SECONDS * 1000 / timeScale));
  const { rows: [pads] } = await client.query(
    `SELECT COALESCE(max(level), 0)::int AS max_level,
            (SELECT ${postSql('b','probes')} FROM bodies b WHERE b.id=$1) AS discount,
            (SELECT ${rateSql('b','probe_pad')} FROM bodies b WHERE b.id=$1) AS rate
       FROM buildings WHERE body_id=$1 AND key='probe_pad' AND status='active'`,
    [bodyId],
  );
  // A concurrent request can win the body lock with a later request time.
  // Its committed receipt must count even for an earlier waiting request.
  const { rows: receipts } = await client.query<{ built_at: Date }>(
    `SELECT built_at FROM probe_builds WHERE body_id=$1 AND built_at > $2
       ORDER BY built_at`, [bodyId, new Date(nowMs - day)],
  );
  // A world has one pad: its level gives the figure.
  return {
    ...dailyLimit(receipts.map(r => r.built_at), probeStartsPerDay(pads.max_level, pads.rate ?? 1), pads.max_level, day),
    ...(pads.max_level && pads.discount ? { materialDiscount: pads.discount } : {}),
  };
}

function dailyLimit(receipts: Date[], capacity: number, maxLevel: 0 | ProbeLevel, day: number): ProbeQuota {
  const toExpire = receipts[receipts.length - capacity];
  return {
    built: receipts.length, capacity, maxLevel,
    nextAt: toExpire ? new Date(toExpire.getTime() + day).toISOString() : null,
  };
}

/** The same rolling day for the pads that a Crusader carries. The receipts
 * stay with the ship, so a new captain finds the day already spent. */
export async function carrierProbeQuotas(
  client: pg.Pool | pg.PoolClient, carriers: string[], nowMs: number, timeScale = config.TIME_SCALE,
): Promise<Map<string, ProbeQuota>> {
  const day = Math.max(1, Math.round(GAME_DAY_SECONDS * 1000 / timeScale));
  const { rows } = await client.query<{ ship_id: string; built_at: Date }>(
    `SELECT ship_id,built_at FROM probe_builds WHERE ship_id=ANY($1::uuid[]) AND built_at > $2
       ORDER BY built_at`, [carriers, new Date(nowMs - day)],
  );
  const pads = CRUSADER.infra.probePads;
  return new Map(carriers.map(id => [id, dailyLimit(
    rows.filter(r => r.ship_id === id).map(r => r.built_at), PROBE.startsPerDay.crusader, Math.max(...pads) as ProbeLevel, day,
  )]));
}

export async function colonyQuote(
  client: pg.PoolClient, bodyId: string, initial?: ResourceBundle,
) {
  const { rows: [row] } = await client.query(
    `SELECT (SELECT count(*)::int FROM available_planet_items WHERE body_id=$1 AND item_key=$2) AS stored,
         EXISTS(SELECT FROM tech_unlocks WHERE body_id=$1 AND node_key='colony_program') AS researched,
         EXISTS(SELECT FROM buildings WHERE body_id=$1 AND key='spaceport' AND status='active') AS port,
         (SELECT free_colonizer_granted FROM bodies WHERE id=$1) AS issued`,
    [bodyId, COLONIZER_ITEM_KEY],
  );
  if (!initial) {
    const { rows } = await client.query(
      'SELECT resource, initial_t FROM deposits WHERE body_id=$1', [bodyId],
    );
    initial = Object.fromEntries(rows.map(d => [d.resource, Number(d.initial_t)]));
  }
  return {
    issued: Boolean(row.issued), stored: Number(row.stored),
    researched: Boolean(row.researched), port: Boolean(row.port),
    cost: colonizerCost(initial ?? {}),
  };
}
