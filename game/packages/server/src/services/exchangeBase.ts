/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @spec docs/BACKLOG.md#O5-28 | docs/DAT.md §14.143 */
import { currentClock, gameNow } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { followWorks } from './works.js';
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §125 | docs/DAT.md §14.106 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93, §14.90 | docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2, §8.8 | docs/GAME_BOOK.md §6, §12 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2-28 | docs/GEAR_CATALOG.md §4.1 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.2 | docs/FLIGHT.md §12 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
/** @spec docs/BACKLOG.md#O5-6f | docs/OPTIONAL_SERVICES.md §3/4/7.5/7.6 | docs/GAME_BOOK.md §7/10/16/19 | docs/DESIGN_GUIDE.md §3/8/14 | docs/SCHEMA.md §084 | docs/DAT.md §14.24/14.25 | docs/DESIGN_SYSTEM_APP.md §14.46 | docs/MANUAL_PLAN.md §10.24 */
import { notices, type Notice } from '../messages/catalogue.js';
import { checkout, retryStopped, rolledBack } from './orderTransaction.js';
import { holdCapacity } from './hold.js';
export { holdCapacity };
import {requireWorldService} from '../custody/worldAccess.js'
import { deniedDuring, type Access } from '../custody/holdPolicy.js';
import { chartInstant, WorldBusy } from '../sim/events.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §3.3b, §6, §7, §11, §18 */
import {
  containersUsedTotal, exchangeDailyMultiplier, exchangeHouseFeeBp,
  governancePrivileges, isExchangeResource,
  type AutoTradeRefusals, type AutoTradeRule, type ExchangeHull, type ExchangeShip, type ResourceBundle, type ResourceId,
  watchOf,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { shipFuelState,projectReserves } from '../sim/shipDrain.js';
import { evalLazy } from '../sim/lazy.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { assertOffSiege, recordTradeTransfer } from './combatRules.js';
import { groundItemDestination, storeItem } from './itemStorage.js';
import { cargoItemIds } from './exchangeManifest.js';
import { canUseTrade } from './diplomacyAccess.js';
import { CommandError, governingArchetypes } from './planets.js';
import { requireOpenQuay } from './quay.js';
import { postSql, quayOpensAt, rateSql } from './serviceRates.js';
import { dockedRoll, governingRoll } from './speciality.js';

export type Reader = pg.Pool | pg.PoolClient;
export type Row = pg.QueryResultRow;
export const ms = (date: Date | string) => new Date(date).getTime();
export const iso = (date: Date | string | number) => new Date(date).toISOString();

export function unavailable(message: Notice): never {
  throw new CommandError('not_available', message);
}

export function forbidden(message: Notice): never {
  throw new CommandError('forbidden', message);
}

export function missing(message: Notice): never {
  throw new CommandError('not_found', message);
}

export function insufficient(message: Notice): never {
  throw new CommandError('insufficient_resources', message);
}

/** @spec docs/BACKLOG.md#O6-74 | docs/DAT.md §14.140
 * A world held by another order is waited for here. A transaction stopped by the database
 * runs again as a whole, with the sentence of the Exchange unless the path names its own. */
export function exchangeTransaction<T>(
  pool: pg.Pool,
  operation: (c: pg.PoolClient) => Promise<T>,
  readOnly = false,
  refusal: Notice = notices.exchangeChangedCheckLatestReceipt,
): Promise<T> {
  return retryStopped(async () => {
    const { client: c, release } = await checkout(pool);
    let broken = false;
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          await c.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
          const instant = currentClock();
          if (instant && !readOnly) await chartInstant(c, instant.nowMs);
          const result = await operation(c);
          await c.query('COMMIT');
          return result;
        } catch (error) {
          const end = await rolledBack(c, error);
          broken = end.broken;
          if (broken || !(end.error instanceof WorldBusy)) throw end.error;
          if (attempt >= 2) unavailable(refusal);
          await end.error.wait(c);
        }
      }
    } finally {
      release(broken);
    }
  }, refusal);
}

/** World before market and cargo. Planet deals may touch two worlds. */
export async function lockWorlds(
  c: pg.PoolClient, ids: string[], service: Access = 'newMarket', onBusy?: (id: string) => never,
): Promise<Map<string, Row>> {
  const { rows } = await c.query(
    `SELECT * FROM bodies WHERE id = ANY($1::uuid[]) AND body_type='planet'
     ORDER BY id FOR UPDATE ${onBusy ? 'SKIP LOCKED' : ''}`, [ids],
  );
  const worlds = new Map(rows.map((row) => [row.id as string, row]));
  if (worlds.size !== new Set(ids).size) {
    if (onBusy) onBusy(ids.find((id) => !worlds.has(id))!);
    missing(notices.unknownTradingPost);
  }
  // The policy tightens monotonically. A service open even while sealed
  // needs no per-world custody lookups after the worlds have been locked.
  if (deniedDuring('sealed', service)) {
    for (const w of rows) await requireWorldService(c, w.id, service, true);
  }
  return worlds;
}

export async function ownWorld(c: pg.PoolClient, bodyId: string, playerId: string,service:Access='newMarket'): Promise<Row> {
  const world = (await lockWorlds(c, [bodyId],service)).get(bodyId)!;
  if (world.owner_id !== playerId) forbidden(notices.ownerManagePort);
  return world;
}

export async function assertTradeAccess(c: Reader, bodyId: string, playerId: string) {
  if (!(await canUseTrade(c, bodyId, playerId))) {
    forbidden(notices.requestTradeAccessPortOwner);
  }
}

/** Charge only the two real participants. A route's intermediate leg stays in the market. */
export async function recordExchange(
  c: pg.PoolClient, visitorId: string, hostId: string, gaveT: number, gotT: number, nowMs: number,
) {
  if (!hostId) unavailable(notices.portNoLongerOccupied);
  if (visitorId === hostId) return;
  const transfers = [
    { from: visitorId, to: hostId, tons: gaveT },
    { from: hostId, to: visitorId, tons: gotT },
  ].sort((a, b) => a.to.localeCompare(b.to));
  for (const { from, to, tons } of transfers) await recordTradeTransfer(c, from, to, tons, nowMs);
}

/** Refusing an unattended order must not roll back unrelated events in the tick batch. */
export async function tryExchange<T>(
  c: pg.PoolClient, operation: () => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; error: CommandError }> {
  await c.query('SAVEPOINT exchange_settle');
  try {
    const value = await operation();
    await c.query('RELEASE SAVEPOINT exchange_settle');
    return { ok: true, value };
  } catch (error) {
    await c.query('ROLLBACK TO SAVEPOINT exchange_settle');
    await c.query('RELEASE SAVEPOINT exchange_settle');
    if (error instanceof CommandError) return { ok: false, error };
    throw error;
  }
}

export function hullView(ship: Row): ExchangeHull {
  return {
    hullCategory: ship.hull_category, hullSize: ship.hull_size, engineType: ship.engine_type ?? null,
    probeLevel: Number(ship.probe_level ?? 1), upgrades: ship.upgrades ?? {}, accessories: ship.accessories ?? [],
  };
}

/** Last reasons of the orders in force. A reason outlives neither its order nor its captain. */
export function autoTradeRefusals(ship: Row): AutoTradeRefusals {
  const active = new Set((ship.auto_trade ?? []).map((rule: AutoTradeRule) => rule.resource));
  return Object.fromEntries(Object.entries((ship.auto_trade_refusal ?? {}) as AutoTradeRefusals)
    .filter(([resource]) => active.has(resource)));
}

/** `quay_rate` and `quay_berth` come with the board only: the other readers do not show the quay. */
export function shipView(ship: Row,nowMs=gameNow()): ExchangeShip {
  const opensAt = quayOpensAt(ship, ship.quay_rate ?? 1, nowMs);
  return {
    id: ship.id,
    name: ship.name, hull: hullView(ship),
    ...(ship.issued_name && { issuedName: ship.issued_name }),
    key: `${ship.hull_category}_${ship.hull_size}`,
    docked: ship.status === 'docked',
    ...(opensAt !== null && { quayOpensAt: new Date(opensAt).toISOString() }),
    autoTrade: ship.auto_trade ?? [],
    fuelLimits: ship.fuel_limits ?? {},
    autoTradeRefusals: autoTradeRefusals(ship),
    tankFuel: shipFuelState(ship).type,
    reserves:projectReserves(ship,watchOf(ship.crew_people??[]),nowMs),
    cargo: ship.cargo ?? {},
    items: ship.item_cargo ?? [],
    capacity: holdCapacity(ship),
    occupied: containersUsedTotal(ship.cargo ?? {}, ship.item_cargo, ship.vehicle_containers),
  };
}

export async function lockShip(
  c: pg.PoolClient, bodyId: string, playerId: string, shipId: string, allowOrbit = false,
): Promise<Row> {
  const { rows: [ship] } = await c.query('SELECT * FROM ships WHERE id=$1 FOR UPDATE', [shipId]);
  if (!ship || ship.owner_id !== playerId) forbidden(notices.chooseOneOwnVessels);
  if (!((ship.status === 'docked' && ship.docked_body_id === bodyId) ||
      (allowOrbit && ship.status === 'hovering' && ship.hover_body_id === bodyId))) {
    unavailable(allowOrbit ? notices.bringVesselPickupWorld : notices.dockDesignatedShipHereFirst);
  }
  return ship;
}

export function changeCargo(ship: Row, resource: string, delta: number): void {
  if (!isExchangeResource(resource) || !Number.isFinite(delta)) unavailable(notices.invalidCargo);
  const available = Number(ship.cargo?.[resource] ?? 0);
  const next = available + delta;
  if (next < 0) insufficient(notices.selectedHoldCannotCoverPayment);
  if (!Number.isFinite(next) || (delta !== 0 && next === available)) unavailable(notices.chooseDifferentAmount);
  ship.cargo = { ...ship.cargo, [resource]: next };
  if (next === 0) delete ship.cargo[resource];
}

/** Check the final pack, so paying out of the hold can free a box for the purchase. */
export async function writeHold(c: pg.PoolClient, ship: Row, at: number): Promise<void> {
  const { occupied, capacity } = shipView(ship);
  if (occupied > capacity) unavailable(notices.tradeSpace(occupied, capacity));
  await c.query(
    'UPDATE ships SET cargo=$2, item_cargo=$3, item_cargo_ids=$4 WHERE id=$1',
    [ship.id, JSON.stringify(ship.cargo ?? {}), JSON.stringify(ship.item_cargo ?? []),
      JSON.stringify(cargoItemIds(ship))],
  );
  await settleStore(c, ship, at);
}

export async function readStocks(c: Reader, bodyIds: string[], nowMs: number, lock = false) {
  const { rows } = await c.query(
    `SELECT body_id,resource,amount_t,rate_t_per_day,as_of FROM planet_stock
     WHERE body_id=ANY($1::uuid[]) ORDER BY body_id,resource ${lock ? 'FOR UPDATE' : ''}`, [bodyIds],
  );
  const byWorld = new Map<string, ResourceBundle>(bodyIds.map((id) => [id, {}]));
  for (const row of rows) {
    const id = String(row.resource);
    if (!isExchangeResource(id)) continue;
    byWorld.get(row.body_id)![id] = evalLazy({
      amount: Number(row.amount_t), ratePerDay: Number(row.rate_t_per_day), asOfMs: ms(row.as_of),
    }, nowMs, config.TIME_SCALE, { min: 0 });
  }
  return byWorld;
}

export async function readStock(c: Reader, bodyId: string, nowMs: number, lock = false): Promise<ResourceBundle> {
  const id = bodyId.toLowerCase();
  return (await readStocks(c, [id], nowMs, lock)).get(id)!;
}

export async function moveStock(
  c: pg.PoolClient, bodyId: string, delta: ResourceBundle, nowMs: number,
): Promise<void> {
  await followWorks(c, bodyId, nowMs);
  await postStock(c, bodyId, delta, nowMs);
  await recomputePlanetRates(c, bodyId, nowMs);
}

/** Inside an existing rebase, or several movements followed by one rebase
 * under the same world lock. No recursive computation of the port. */
export async function postStock(
  c: pg.PoolClient, bodyId: string, delta: ResourceBundle, nowMs: number, creditOwner?: string,
): Promise<void> {
  const stock = await readStock(c, bodyId, nowMs, true);
  for (const [resource, tonnes] of Object.entries(delta)) {
    if (!isExchangeResource(resource) || !Number.isFinite(tonnes)) unavailable(notices.invalidAmount);
    const before = stock[resource] ?? 0;
    const after = before + tonnes;
    if (after < 0) insufficient(notices.portInsufficientStockOrder);
    // A very short interval can earn less than the next representable
    // stock balance. Keep it as a separate parcel, never block an exit.
    if (creditOwner && tonnes > 0 && after === before) {
      await grantExchangeClaim(c, bodyId, creditOwner, { resource, tons: tonnes }, 'port_earning', nowMs);
      continue;
    }
    if (!Number.isFinite(after) || (tonnes !== 0 && after === before)) unavailable(notices.chooseDifferentAmount);
    await c.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES ($1,$2,$3,$4)
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=EXCLUDED.amount_t,as_of=EXCLUDED.as_of`,
      [bodyId, resource, after, new Date(nowMs)],
    );
  }
}

/** Manual offers and pickups use the same private space as other incoming gear. */
export async function putGear(
  c: pg.PoolClient, bodyId: string, key: string, id?: string,
): Promise<void> {
  await assertOffSiege(c, bodyId);
  const { place } = await groundItemDestination(c, bodyId);
  if (!place) unavailable(notices.itemStorageFull);
  await storeItem(c, bodyId, key, place.id, id);
}

/** The house fee is the one that this trader pays: a merchant in office raises
 * it for the world, a merchant aboard at the dock lowers it for the captain. */
export async function marketModifiers(c: Reader, bodyId: string, ownerId: string, trader: string) {
  const { rows: [districts] } = await c.query(
    `SELECT COALESCE(max(level) FILTER (WHERE key='casino'),0) AS casino,
            COALESCE(max(level) FILTER (WHERE key='commerce_district'),0) AS commerce,
            (SELECT ${postSql('b','fee')} FROM bodies b WHERE b.id=$1) AS fee,
            (SELECT ${postSql('b','limits')} FROM bodies b WHERE b.id=$1) AS limits,
            (SELECT ${rateSql('b','commerce_district')} FROM bodies b WHERE b.id=$1) AS commerce_rate,
            (SELECT ${rateSql('b','market')} FROM bodies b WHERE b.id=$1) AS market_rate
     FROM buildings WHERE body_id=$1 AND status='active' AND key IN ('casino','commerce_district')`,
    [bodyId],
  );
  const powers = governancePrivileges(await governingArchetypes(c, bodyId, ownerId));
  return {
    dailyMultiplier: exchangeDailyMultiplier(powers.mercantileLimit,
      Number(districts.commerce) * (districts.commerce_rate ?? 1)) * (districts.market_rate ?? 1)
      * (1 + (districts.limits ?? 0)),
    houseBp: exchangeHouseFeeBp(Number(districts.casino),
      Math.max(districts.fee ?? 0, await governingRoll(c, 'merchant', bodyId)), await dockedRoll(c, 'merchant', bodyId, trader)),
  };
}

export const ESCROW_BUNDLES_SQL=`SELECT resource,sum(tons) AS amount FROM (
       SELECT resource, tons FROM exchange_claims WHERE collected_at IS NULL AND resource IS NOT NULL
       UNION ALL
       SELECT l.resource, b.max_t FROM exchange_bids b JOIN exchange_listings l ON l.id=b.listing_id
       WHERE l.status='open' AND b.deposit IS NULL
       UNION ALL
       SELECT d->>'resource', (d->>'tons')::double precision
       FROM exchange_bids b JOIN exchange_listings l ON l.id=b.listing_id
         CROSS JOIN LATERAL jsonb_array_elements(b.deposit) d
       WHERE l.status='open'
       UNION ALL
       SELECT resource,amount_mt::double precision / 1000 FROM bourse_escrow
     ) AS custody GROUP BY resource`;
export async function exchangeEscrowBundles(c: Reader): Promise<ResourceBundle[]> {
  const { rows } = await c.query(ESCROW_BUNDLES_SQL);
  return rows.map((row) => ({ [row.resource]: Number(row.amount) }));
}

export async function censusTotals(c: Reader): Promise<ResourceBundle> {
  const { rows: [snapshot] } = await c.query(
    'SELECT totals FROM census_snapshots ORDER BY taken_at DESC,id DESC LIMIT 1',
  );
  const stock: ResourceBundle = {};
  for (const [key, bucket] of Object.entries(snapshot?.totals ?? {})) {
    if (isExchangeResource(key)) stock[key] = Number((bucket as { totalT?: number }).totalT ?? 0);
  }
  return stock;
}

export async function grantExchangeClaim(
  c: pg.PoolClient, bodyId: string, playerId: string,
  parcel: { resource: string; tons: number } | { itemKey: string; itemId?: string },
  reason: string, nowMs: number,
): Promise<void> {
  if ('tons' in parcel) {
    if (!isExchangeResource(parcel.resource) || !Number.isFinite(parcel.tons) || parcel.tons <= 0) {
      unavailable(notices.invalidCollectionParcel);
    }
    await c.query(
      `INSERT INTO exchange_claims(body_id,player_id,reason,resource,tons,created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [bodyId, playerId, reason, parcel.resource, parcel.tons, new Date(nowMs)],
    );
  } else {
    await c.query(
      `INSERT INTO exchange_claims(body_id,player_id,reason,item_key,item_id,created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [bodyId, playerId, reason, parcel.itemKey, parcel.itemId ?? null, new Date(nowMs)],
    );
  }
}

export function collectExchangeClaim(
  pool: pg.Pool, playerId: string,
  input: { claimId: string; shipId?: string; targetBodyId?: string; tons?: number },
  nowMs = gameNow(),
) {
  return exchangeTransaction(pool, async (c) => {
    const { rows: [location] } = await c.query(
      'SELECT body_id FROM exchange_claims WHERE id=$1 AND player_id=$2 AND collected_at IS NULL',
      [input.claimId, playerId],
    );
    if (!location) missing(notices.parcelNoLongerAwaitingCollection);
    const target = input.targetBodyId ?? location.body_id;
    const worlds = await lockWorlds(c, [location.body_id, target]);
    const source = worlds.get(location.body_id)!;
    if (target !== location.body_id && !source.config?.annihilated) {
      forbidden(notices.collectParcelOriginalPort);
    }
    const { rows: [claim] } = await c.query(
      'SELECT * FROM exchange_claims WHERE id=$1 AND player_id=$2 AND collected_at IS NULL FOR UPDATE',
      [input.claimId, playerId],
    );
    if (!claim) missing(notices.parcelNoLongerAwaitingCollection);
    const quantity = input.tons ?? Number(claim.tons);
    if (claim.resource && (!Number.isFinite(quantity) || quantity <= 0 || quantity > Number(claim.tons))) {
      unavailable(notices.choosePositiveAmountWithinParcel);
    }
    if (claim.item_key && input.tons !== undefined) unavailable(notices.pieceGearCollectedWhole);
    if (input.shipId) {
      if (target !== source.id || source.config?.annihilated) unavailable(notices.selectSurvivingHomePort);
      const vessel = await lockShip(c, source.id, playerId, input.shipId, true);
      // @spec docs/BACKLOG.md#O5-23. A parcel loaded at a berth waits like freight.
      await requireOpenQuay(c, vessel, nowMs);
      await settleStore(c, vessel, nowMs);
      if (claim.item_key) {
        vessel.item_cargo_ids = [...cargoItemIds(vessel), claim.item_id ?? null];
        vessel.item_cargo = [...(vessel.item_cargo ?? []), claim.item_key];
      } else changeCargo(vessel, claim.resource, quantity);
      await writeHold(c, vessel, nowMs);
    } else {
      if (worlds.get(target)?.owner_id !== playerId) forbidden(notices.useVesselCollectPort);
      if (claim.item_key) await putGear(c, target, claim.item_key, claim.item_id ?? undefined);
      else await moveStock(c, target, { [claim.resource]: quantity }, nowMs);
    }
    const remaining = claim.item_key ? 0 : Number(claim.tons) - quantity;
    if (remaining > 0) {
      if (remaining === Number(claim.tons)) unavailable(notices.chooseLargerAmount);
      await c.query('UPDATE exchange_claims SET tons=$2 WHERE id=$1', [claim.id, remaining]);
    } else {
      await c.query('UPDATE exchange_claims SET collected_at=$2 WHERE id=$1', [claim.id, new Date(nowMs)]);
    }
    return { remaining };
  });
}
