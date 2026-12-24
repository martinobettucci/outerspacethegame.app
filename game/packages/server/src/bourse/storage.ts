/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { bourseRules as rules, exchangeDeadline, isExchangeResource, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import {
  exchangeTransaction, grantExchangeClaim, lockWorlds, missing, moveStock, ms, readStock, unavailable,
  type Reader, type Row,
} from '../services/exchangeBase.js';
import { governingArchetypes } from '../services/planets.js';

export const tonnes = (mT: number) => mT / rules.BOURSE_MT_PER_T;
export const deadline = (now: number, hours: number) => new Date(exchangeDeadline(now, hours, config.TIME_SCALE));

/** Round down at the one boundary between continuous stores and discrete custody.
 * Recover an exactly representable debit such as 1.001 T after an IEEE multiplication. */
export function milli(tons: number) {
  const raw = tons * rules.BOURSE_MT_PER_T;
  const n = Math.round(raw);
  return tonnes(n) <= tons ? n : n - 1;
}

export function asResource(key: string): ResourceId {
  if (!isExchangeResource(key)) unavailable('Choose an exchange resource.');
  return key;
}

export async function visibleWorld(c: Reader, player: string, id: string) {
  const { rows: [world] } = await c.query(
    `SELECT b.*, p.is_open FROM bodies b LEFT JOIN bourse_places p ON p.body_id=b.id
     WHERE b.id=$1 AND b.body_type='planet' AND (b.config->>'annihilated') IS DISTINCT FROM 'true'
       AND (b.owner_id=$2 OR EXISTS
         (SELECT FROM bourse_visits v WHERE v.body_id=b.id AND v.player_id=$2))`, [id, player],
  );
  if (!world) missing('Unknown exchange.');
  return world;
}

export async function merchant(c: Reader, world: Row) {
  return !!world.owner_id && !world.awaiting_founders && !world.config?.annihilated &&
    (await governingArchetypes(c, world.id, world.owner_id)).includes('mercantile');
}

/** Include the worlds to which netting, cancellation or a reward refund can
 * return stock. A visit grants no read access to any of these balances. */
async function relatedWorlds(c: pg.PoolClient, places: string[]): Promise<string[]> {
  const { rows } = await c.query<{ world: string }>(
    `SELECT depot_body_id AS world FROM bourse_orders WHERE body_id=ANY($1::uuid[]) AND depot_body_id IS NOT NULL
     UNION SELECT from_body_id FROM bourse_trips WHERE body_id=ANY($1::uuid[])
     UNION SELECT to_body_id FROM bourse_trips WHERE body_id=ANY($1::uuid[])
     UNION SELECT reward_body_id FROM bourse_trips WHERE body_id=ANY($1::uuid[]) AND reward_body_id IS NOT NULL`,
    [places],
  );
  return rows.map((r) => r.world);
}

class ScopeChanged extends Error {}

/** World locks serialize against all other stock users. Re-read the set
 * after waiting, so a new depot cannot introduce a reverse lock order. */
export async function lockScope(
  c: pg.PoolClient, places: string[], extra: string[] = [], hulls: string[] = [],
) {
  const ids = [...new Set([...places, ...extra, ...await relatedWorlds(c, places)])];
  const worlds = await lockWorlds(c, ids, 'outbound');
  if (hulls.length) await c.query('SELECT id FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [hulls]);
  await c.query('SELECT body_id FROM bourse_places WHERE body_id=ANY($1::uuid[]) ORDER BY body_id FOR UPDATE', [places]);
  if ((await relatedWorlds(c, places)).some((id) => !worlds.has(id))) throw new ScopeChanged();
  return worlds;
}

export async function transaction<T>(pool: pg.Pool, work: (c: pg.PoolClient) => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await exchangeTransaction(pool, work);
    } catch (error) {
      if (!(error instanceof ScopeChanged) && (error as { code?: string })?.code !== '40P01') throw error;
      if (attempt >= 2) unavailable('This exchange has changed. Check the latest receipt.');
    }
  }
}

export function claim(c: pg.PoolClient, body: string, owner: string, resource: string, mT: number,
  reason: string, now: number) {
  return grantExchangeClaim(c, body, owner, { resource, tons: tonnes(mT) }, reason, now);
}

/** A lien remains the shipper's property after sale, conquest or extinction.
 * Refunding its bond must never pay a successor or advance a sleeping clock. */
export async function refund(c: pg.PoolClient, body: string, player: string, resource: string,
  mT: number, now: number, lost?: string) {
  if (!mT) return;
  const { rows: [site] } = await c.query('SELECT owner_id,config FROM bodies WHERE id=$1', [body]);
  if (body === lost || site?.owner_id !== player || site.config?.annihilated ||
      await worldMode(c, body) === 'sealed') {
    await claim(c, body, player, resource, mT, 'bourse_refund', now);
  } else {
    await moveStock(c, body, { [resource]: tonnes(mT) }, now);
  }
}

export async function refundReward(c: pg.PoolClient, t: Row, now: number, lost?: string) {
  if (t.reward_mt) await refund(c, t.reward_body_id, t.player_id, t.reward_resource, Number(t.reward_mt), now, lost);
}

export async function stockAt(c: Reader, world: Row, now: number, lock = false) {
  const { rows: [sleep] } = await c.query('SELECT sealed_ms FROM sleeping_worlds WHERE body_id=$1', [world.id]);
  const stock = await readStock(c, world.id, sleep ? Number(sleep.sealed_ms) : now, lock);
  const freeMt: Partial<Record<ResourceId, number>> = {};
  for (const [key, tons] of Object.entries(stock)) freeMt[asResource(key)] = milli(tons);
  const { rows } = await c.query(
    `SELECT resource, sum(locked_mt+bond_mt) AS held FROM bourse_locks
     WHERE depot_body_id=$1 AND player_id=$2 AND kind<>'withdrawal' GROUP BY resource`,
    [world.id, world.owner_id],
  );
  const held: Record<string, number> = Object.fromEntries(rows.map((r) => [r.resource, Number(r.held)]));
  const { rows: settings } = await c.query('SELECT resource,pct FROM bourse_shares WHERE body_id=$1', [world.id]);
  const sharePct: Record<string, number> = Object.fromEntries(settings.map((r) => [r.resource, Number(r.pct)]));
  const unitsPerHead = 1_000_000;
  const children = Number(world.pop_children ?? 0), seniors = Number(world.pop_seniors ?? 0);
  const actives = Math.max(0, Number(world.population ?? 0) - children - seniors);
  const scale = (n: number) => Math.ceil(n * unitsPerHead);
  const population = { children: scale(children), seniors: scale(seniors), actives: scale(actives) };
  function cover(key: ResourceId): rules.BourseWorldStock {
    return { freeMt, population, unitsPerHead, climate: world.climate, lockedMt: held[key] ?? 0,
      sharePct: sharePct[key] ?? rules.BOURSE_DEFAULT_SHARE_PCT };
  }
  return { freeMt, held, sharePct, cover };
}

export const giving = (row: Row): ResourceId => row.side === 'sell' ? row.base : row.quote;

/** The shared matcher ages orders in game ms. Rebase around this operation
 * instead of multiplying an absolute Unix date by a potentially large scale. */
export function orderFrom(row: Row, now: number): rules.BourseOrder {
  const depot: rules.BourseDepot = !row.depot_body_id ? { kind: 'title' }
    : row.depot_body_id === row.body_id ? { kind: 'place' } : { kind: 'world', bodyId: row.depot_body_id };
  return {
    id: row.id, playerId: row.player_id, placeId: row.body_id, maturityMs: null, depot,
    base: row.base, quote: row.quote, side: row.side, baseMt: Number(row.open_mt),
    limitMicros: Number(row.price), duration: row.hours,
    placedAtMs: now - Math.floor((now - ms(row.placed_at)) * config.TIME_SCALE),
  };
}

export async function cancelRow(c: pg.PoolClient, order: Row, now: number, lost?: string) {
  const { rowCount } = await c.query('DELETE FROM bourse_orders WHERE id=$1', [order.id]);
  if (rowCount && order.depot_body_id) {
    await refund(c, order.depot_body_id, order.player_id, giving(order),
      Number(order.locked_mt) + Number(order.bond_mt), now, lost);
  }
}

export async function titleOrders(
  c: Reader, ledger: rules.BourseLedger, at: number, player?: string,
) {
  const { rows } = await c.query(
    `SELECT * FROM bourse_orders WHERE body_id=$1 AND depot_body_id IS NULL
       AND CASE side WHEN 'sell' THEN base ELSE quote END=$2
       AND expires_at>$3 AND ($4::uuid IS NULL OR player_id=$4)`,
    [ledger.placeId, ledger.resource, new Date(at), player ?? null],
  );
  return rows.map((r) => orderFrom(r, at));
}

export async function titleCover(c: Reader, ledger: rules.BourseLedger, player: string, at: number) {
  return rules.bourseTitleCover(ledger, player, await titleOrders(c, ledger, at, player), at);
}
