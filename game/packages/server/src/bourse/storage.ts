/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O2-39 | docs/DESIGN_GUIDE.md §4.2 | docs/BOURSE.md §3 | docs/DAT.md §14.98 */
/** @spec docs/BACKLOG.md#O3-11 | docs/BOURSE.md §§3/11 | docs/BALANCE_LOG.md Round 34 | docs/MANUAL_PLAN.md §10.83 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2e | docs/BOURSE.md §§1–13 | docs/SCHEMA.md §088 | docs/DAT.md §14.32 | docs/DESIGN_SYSTEM_APP.md §14.53 | docs/MANUAL_PLAN.md §10.31 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { notices } from '../messages/catalogue.js';
import { bourseRules as rules, exchangeDeadline, isExchangeResource, residentsOf, type Pyramid, type ResourceId } from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { worldMode } from '../custody/worldAccess.js';
import { WorldBusy } from '../sim/events.js';
import {
  exchangeTransaction, grantExchangeClaim, lockWorlds, missing, moveStock, ms, readStocks, unavailable,
  type Reader, type Row,
} from '../services/exchangeBase.js';
import { governingArchetypes } from '../services/planets.js';

export const tonnes = (mT: number) => mT / rules.BOURSE_MT_PER_T;
export const instant = (ms: number | null) => ms === null ? null : new Date(ms);
export const deadline = (now: number, hours: number) => new Date(exchangeDeadline(now, hours, config.TIME_SCALE));

/** Round down at the one boundary between continuous stores and discrete custody.
 * Recover an exactly representable debit such as 1.001 T after an IEEE multiplication. */
export function milli(tons: number) {
  const raw = tons * rules.BOURSE_MT_PER_T;
  const n = Math.round(raw);
  return tonnes(n) <= tons ? n : n - 1;
}

export function asResource(key: string): ResourceId {
  if (!isExchangeResource(key)) unavailable(notices.chooseExchangeResource);
  return key;
}

export async function visibleWorld(c: Reader, player: string, id: string) {
  const { rows: [world] } = await c.query(
    `SELECT b.*, p.is_open FROM bodies b LEFT JOIN bourse_places p ON p.body_id=b.id
     WHERE b.id=$1 AND b.body_type='planet' AND (b.config->>'annihilated') IS DISTINCT FROM 'true'
       AND (b.owner_id=$2 OR EXISTS
         (SELECT FROM bourse_visits v WHERE v.body_id=b.id AND v.player_id=$2))`, [id, player],
  );
  if (!world) missing(notices.unknownExchange);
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
    `SELECT depot_body_id AS world FROM bourse_locks WHERE body_id=ANY($1::uuid[]) AND depot_body_id IS NOT NULL
     UNION SELECT from_body_id FROM bourse_trips WHERE body_id=ANY($1::uuid[])
     UNION SELECT to_body_id FROM bourse_trips WHERE body_id=ANY($1::uuid[])
     UNION SELECT reward_body_id FROM bourse_trips WHERE body_id=ANY($1::uuid[]) AND reward_body_id IS NOT NULL`,
    [places],
  );
  return rows.map((r) => r.world);
}

type HullLock = { id: string; owner: string | null };

/** World locks serialize against all other stock users. Re-read the set
 * after waiting, so a new depot cannot introduce a reverse lock order. */
export async function lockScope(
  c: pg.PoolClient, places: string[], extra: string[] = [], hull?: HullLock,
  onBusy: (id: string) => never = (id) => { throw new WorldBusy(id); },
) {
  const ids = [...new Set([...places, ...extra, ...await relatedWorlds(c, places)])];
  const worlds = await lockWorlds(c, ids, 'outbound', onBusy);
  if (hull) {
    // Hull destruction already owns the ship and may need these very worlds.
    // Never queue behind it, or lock a stranger's hull by a supplied id.
    const { rowCount } = await c.query(
      'SELECT id FROM ships WHERE id=$1 AND ($2::uuid IS NULL OR owner_id=$2) FOR UPDATE NOWAIT',
      [hull.id, hull.owner],
    );
    if (!rowCount) missing(notices.chooseOneAvailableVessels);
  }
  await c.query('SELECT body_id FROM bourse_places WHERE body_id=ANY($1::uuid[]) ORDER BY body_id FOR UPDATE', [places]);
  const added = (await relatedWorlds(c, places)).find((id) => !worlds.has(id));
  if (added) onBusy(added);
  return worlds;
}

/** An expiry only refunds its own immutable depot. A load window only
 * clears a reservation. Neither event can touch the rest of the book. */
export async function lockDeadline(c: pg.PoolClient, place: string, depot?: string | null) {
  await lockWorlds(c, depot && depot !== place ? [place, depot] : [place], 'outbound',
    (id) => { throw new WorldBusy(id); });
  await c.query('SELECT body_id FROM bourse_places WHERE body_id=$1 FOR UPDATE', [place]);
}

/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140 */
export function transaction<T>(pool: pg.Pool, work: (c: pg.PoolClient) => Promise<T>) {
  return exchangeTransaction(pool, work);
}

export function claim(c: pg.PoolClient, body: string, owner: string, resource: string, mT: number,
  reason: string, now: number) {
  return grantExchangeClaim(c, body, owner, { resource, tons: tonnes(mT) }, reason, now);
}

/** A delayed worker may follow a newer local trade or production rebase.
 * Stock and deposits are materialized together. Never replay that interval. */
export async function depotTime(c: pg.PoolClient, body: string, player: string, at: number) {
  const { rows: [site] } = await c.query(
    `SELECT greatest((SELECT max(as_of) FROM planet_stock WHERE body_id=$1),
                     (SELECT max(as_of) FROM deposits WHERE body_id=$1)) AS latest
       FROM bodies WHERE id=$1 AND owner_id=$2 AND (config->>'annihilated') IS DISTINCT FROM 'true'`,
    [body, player],
  );
  if (!site || await worldMode(c, body) === 'sealed') return null;
  return site.latest ? Math.max(at, ms(site.latest)) : at;
}

/** Delivery and evacuation have the same beneficiary order. The trip is
 * already locked and will be deleted by the caller in this transaction. */
export async function releaseParcel(c: pg.PoolClient, t: Row, body: string, reason: string, at: number) {
  let remaining = Number(t.amount_mt) - Number(t.owed_mt);
  if (remaining && t.ship_id && t.due_at && !Number(t.owed_mt)) {
    const { rows } = await c.query(
      'SELECT player_id,amount_mt FROM bourse_restitution WHERE trip_id=$1 ORDER BY player_id', [t.id],
    );
    for (const row of rows) {
      const amount = Number(row.amount_mt);
      if (amount > remaining) throw new Error('Unfunded parcel restitution');
      await claim(c, body, row.player_id, t.resource, amount, reason, at);
      remaining -= amount;
    }
  }
  if (remaining) await claim(c, body, t.player_id, t.resource, remaining, reason, at);
}

/** A lien remains the shipper's property after sale, conquest or extinction.
 * Refunding its bond must never pay a successor or advance a sleeping clock. */
export async function refund(c: pg.PoolClient, body: string, player: string, resource: string,
  mT: number, now: number, lost?: ReadonlySet<string>) {
  if (!mT) return;
  const effective = lost?.has(body) ? null : await depotTime(c, body, player, now);
  if (effective === null) {
    await claim(c, body, player, resource, mT, 'bourse_refund', now);
  } else {
    await moveStock(c, body, { [resource]: tonnes(mT) }, effective);
  }
}

export async function refundReward(c: pg.PoolClient, t: Row, now: number, lost?: ReadonlySet<string>) {
  if (t.reward_mt) await refund(c, t.reward_body_id, t.player_id, t.reward_resource, Number(t.reward_mt), now, lost);
  if (t.reward_fuel_mt) {
    await refund(c, t.reward_body_id, t.player_id, t.reward_fuel, Number(t.reward_fuel_mt), now, lost);
  }
}

/** The shipment stays due; only its offer to a pilot ends. */
export async function clearOffer(c: pg.PoolClient, trip: string) {
  await c.query(
    `UPDATE bourse_trips SET reward_body_id=NULL,reward_resource=NULL,reward_mt=NULL,
        reward_fuel=NULL,reward_fuel_mt=NULL,
        carrier_id=NULL,reserved_ship_id=NULL,load_until=NULL WHERE id=$1`, [trip],
  );
}

interface Inventory {
  freeMt: Partial<Record<ResourceId, number>>;
  held: Record<string, number>;
  sharePct: Record<string, number>;
}

/** All supplied worlds belong to one owner and share an evaluation instant. */
export async function inventories(c: Reader, ids: string[], player: string, now: number, lock = false) {
  const result = new Map<string, Inventory>();
  if (!ids.length) return result;
  for (const [body, stock] of await readStocks(c, ids, now, lock)) {
    const freeMt: Inventory['freeMt'] = {};
    for (const [key, tons] of Object.entries(stock)) freeMt[asResource(key)] = milli(tons);
    result.set(body, { freeMt, held: {}, sharePct: {} });
  }
  const { rows } = await c.query(
    `SELECT depot_body_id,resource,sum(locked_mt+bond_mt) AS held FROM bourse_locks
     WHERE depot_body_id=ANY($1::uuid[]) AND player_id=$2 AND kind<>'withdrawal' GROUP BY depot_body_id,resource`,
    [ids, player],
  );
  for (const r of rows) result.get(r.depot_body_id)!.held[r.resource] = Number(r.held);
  const { rows: settings } = await c.query('SELECT body_id,resource,pct FROM bourse_shares WHERE body_id=ANY($1::uuid[])', [ids]);
  for (const r of settings) result.get(r.body_id)!.sharePct[r.resource] = Number(r.pct);
  return result;
}

/** The residents that the vital reserve counts, in the units of the trade rules. */
function reserveResidents(world: Row) {
  const unitsPerHead = 1_000_000;
  const children = Number(world.pop_children ?? 0), seniors = Number(world.pop_seniors ?? 0);
  const actives = Math.max(0, Number(world.population ?? 0) - children - seniors);
  const scale = (n: number) => Math.ceil(n * unitsPerHead);
  const { forged, vess } = residentsOf({ children, actives, seniors }, world.peoples);
  const group = (p: Pyramid) => ({ children: scale(p.children), actives: scale(p.actives), seniors: scale(p.seniors) });
  const population = { ...group({ children, actives, seniors }), others: { forged: group(forged), vess: group(vess) } };
  return { population, unitsPerHead };
}

/** @spec docs/BACKLOG.md#O6-72 | docs/MANUAL_PLAN.md §10.30
 * The reserves that not every world keeps: oxygen where residents breathe the
 * stock, silicon where Vess live. */
export function keptReserves(world: Row) {
  const { population, unitsPerHead } = reserveResidents(world);
  return {
    oxygen: rules.bourseVitalMinimumMt('oxygen', population, world.climate, unitsPerHead) > 0,
    silicon: Object.values(population.others.vess).some((heads) => heads > 0),
  };
}

export async function stockAt(c: Reader, world: Row, now: number, lock = false) {
  const { rows: [sleep] } = await c.query('SELECT sealed_ms FROM sleeping_worlds WHERE body_id=$1', [world.id]);
  const stock = await inventories(c, [world.id], world.owner_id, sleep ? Number(sleep.sealed_ms) : now, lock);
  const { freeMt, held, sharePct } = stock.get(world.id)!;
  const { population, unitsPerHead } = reserveResidents(world);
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
    id: row.id, playerId: row.player_id, placeId: row.body_id,
    maturityMs: row.maturity_at ? ms(row.maturity_at) : null, depot,
    base: row.base, quote: row.quote, side: row.side, baseMt: Number(row.open_mt),
    limitMicros: Number(row.price), duration: row.hours,
    placedAtMs: now - Math.floor((now - ms(row.placed_at)) * config.TIME_SCALE),
  };
}

export async function cancelRow(c: pg.PoolClient, order: Row, now: number, lost?: ReadonlySet<string>) {
  const { rowCount } = await c.query('DELETE FROM bourse_orders WHERE id=$1', [order.id]);
  if (rowCount && order.depot_body_id) {
    await refund(c, order.depot_body_id, order.player_id, giving(order),
      Number(order.locked_mt) + Number(order.bond_mt), now, lost);
  }
}

/** A suspension or catch-up can retire a full book. Only rows really
 * removed fund a refund. Keep deposits, owners and resources separate. */
export async function cancelRows(c: pg.PoolClient, orders: Row[], now: number, lost?: ReadonlySet<string>) {
  if (!orders.length) return;
  const { rows } = await c.query(
    `WITH retired AS (
       DELETE FROM bourse_orders WHERE id=ANY($1::uuid[])
       RETURNING depot_body_id,player_id,CASE side WHEN 'sell' THEN base ELSE quote END AS resource,
                 locked_mt+bond_mt AS amount
     )
     SELECT depot_body_id,player_id,resource,sum(amount)::text AS total FROM retired
       WHERE depot_body_id IS NOT NULL GROUP BY depot_body_id,player_id,resource ORDER BY 1,2,3`,
    [orders.map((order) => order.id)],
  );
  for (const r of rows) await refundTotal(c, r.depot_body_id, r.player_id, r.resource, BigInt(r.total), now, lost);
}

/** Keep group totals exact until crossing the continuous stock boundary. */
export async function refundTotal(c: pg.PoolClient, body: string, player: string, resource: string,
  left: bigint, now: number, lost?: ReadonlySet<string>) {
  const max = BigInt(Number.MAX_SAFE_INTEGER);
  while (left > 0n) {
    const part = left > max ? max : left;
    await refund(c, body, player, resource, Number(part), now, lost);
    left -= part;
  }
}

export async function titleOrders(
  c: Reader, ledger: rules.BourseLedger, at: number, player?: string,
) {
  const { rows } = await c.query(
    `SELECT * FROM bourse_orders WHERE body_id=$1 AND depot_body_id IS NULL
       AND CASE side WHEN 'sell' THEN base ELSE quote END=$2
       AND expires_at>$3 AND ($4::uuid IS NULL OR player_id=$4)
       AND maturity_at IS NOT DISTINCT FROM $5::timestamptz`,
    [ledger.placeId, ledger.resource, new Date(at), player ?? null, instant(ledger.maturityMs)],
  );
  return rows.map((r) => orderFrom(r, at));
}

export async function titleCover(c: Reader, ledger: rules.BourseLedger, player: string, at: number) {
  return rules.bourseTitleCover(ledger, player, await titleOrders(c, ledger, at, player), at);
}
