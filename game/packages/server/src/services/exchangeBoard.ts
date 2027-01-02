/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @spec docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §4.2/§6/§11.4 | docs/DAT.md §14.97 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11.1–§11.5 */
/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | docs/MANUAL_PLAN.md §10.217 */
import { gameNow } from '../sim/devClock.js';
import {
  EXCHANGE_MAX_RECENT, tradableAboveFloor, type InnateOffer, type ResourceId,
  type ExchangeBoard, type ExchangeClaim, type ExchangeListing,
  type ExchangePort,
} from '@atg/shared';
import type pg from 'pg';
import { governingArchetypes } from './planets.js';
import { canBrowseFromOrbit, canUseTrade, isExcluded } from './diplomacyAccess.js';
import {
  exchangeTransaction, iso, marketModifiers, ms, readStock, shipView, type Reader,
} from './exchangeBase.js';
import { activeWarehouses, saleAssets, warehouseAssets } from './exchangeInventory.js';
import { listProposals } from './exchangeManual.js';
import { saleRates } from './fuelRates.js';
import { exchangeMarkets } from './exchangeBook.js';
import { listPositions } from './exchangePools.js';
import { openBerthSql, rateSql } from './serviceRates.js';
import { standingPortWorlds } from './diplomacyPorts.js';

type Selected = NonNullable<ExchangeBoard['selected']>;

/** A claim is an address. Only a ship on site or ownership unlocks the rest of the board. */
async function ports(c: Reader, player: string,nowMs:number): Promise<ExchangePort[]> {
  const { rows } = await c.query(
    `SELECT b.id,b.name,b.owner_id=$1 AS own FROM bodies b WHERE body_type='planet' AND (
         owner_id=$1 OR EXISTS (SELECT 1 FROM ships s WHERE s.owner_id=$1 AND
            ((s.docked_body_id=b.id AND s.status='docked') OR
             (s.hover_body_id=b.id AND s.status='hovering'))) OR
         EXISTS (SELECT 1 FROM exchange_claims q WHERE q.player_id=$1 AND q.body_id=b.id
            AND q.collected_at IS NULL) OR
         EXISTS (SELECT 1 FROM exchange_liquidity q JOIN buildings m ON m.id=q.market_id
            WHERE q.player_id=$1 AND m.body_id=b.id) OR
         EXISTS (SELECT 1 FROM exchange_bids q JOIN exchange_listings l ON l.id=q.listing_id
            WHERE q.bidder_id=$1 AND l.body_id=b.id AND l.status='open'))
       ORDER BY own DESC NULLS LAST,b.name,b.id`, [player],
  );
  const { rows: fleet } = await c.query(
    `SELECT s.*,ARRAY(SELECT people FROM npcs WHERE bound_host_type='ship' AND bound_host_id=s.id) AS crew_people,
            (SELECT ${rateSql('q','spaceport')} FROM bodies q WHERE q.id=s.docked_body_id) AS quay_rate,
            (SELECT ${openBerthSql('q','s.id')} FROM bodies q WHERE q.id=s.docked_body_id) AS quay_berth
       FROM ships s WHERE owner_id=$1 AND status IN ('docked','hovering')
       ORDER BY status,name,id`, [player],
  );
  // The deck says where each craft stands: at the dock only where a port stands.
  const standing = await standingPortWorlds(c,
    fleet.filter((s) => s.status === 'docked' && s.docked_body_id).map((s) => s.docked_body_id));
  return rows.map((r) => ({
    id: r.id, name: r.name, own: !!r.own,
    ships: fleet.filter((s) => (s.status === 'docked' ? s.docked_body_id : s.hover_body_id) === r.id)
      .map(ship=>({ ...shipView(ship,nowMs), ...(ship.status === 'docked' && { standingPort: standing.has(r.id) }) })),
  }));
}

async function claims(c: Reader, player: string): Promise<ExchangeClaim[]> {
  const { rows } = await c.query(
    `SELECT q.*,b.name,b.config->>'annihilated'='true' AS annihilated
       FROM exchange_claims q JOIN bodies b ON b.id=q.body_id
       WHERE q.player_id=$1 AND q.collected_at IS NULL ORDER BY q.created_at,q.id`, [player],
  );
  return rows.map((q) => ({
    id: q.id, bodyId: q.body_id, port: q.name, annihilated: !!q.annihilated, reason: q.reason,
    parcel: q.item_key ? { itemKey: q.item_key } : { resource: q.resource, tons: Number(q.tons) },
    placedAt: iso(q.created_at),
  }));
}

/** Project only the caller's maximum. Even a seller cannot query the book. */
async function listings(c: Reader, quote: ReturnType<typeof saleRates>, player: string, nowMs: number, portId?: string): Promise<ExchangeListing[]> {
  const projection = `SELECT l.*,b.name AS port,b.owner_id AS current_owner,p.display_name AS seller,
      mine.max_t AS my_bid,mine.deposit AS my_deposit,
      (l.seller_id=$1 AND l.status='open' AND NOT EXISTS
        (SELECT FROM exchange_bids eb WHERE eb.listing_id=l.id)) AS withdrawable
    FROM exchange_listings l JOIN bodies b ON b.id=l.body_id JOIN players p ON p.id=l.seller_id
      LEFT JOIN exchange_bids mine ON mine.listing_id=l.id AND mine.bidder_id=$1`;
  const { rows } = portId ? await c.query(
    `${projection} JOIN buildings m ON m.id=l.market_id
       WHERE l.body_id=$2 AND l.status='open' AND m.status='active'
       ORDER BY l.ends_at,l.created_at,l.id`, [player, portId],
  ) : await c.query(
    `WITH mine AS (
        ${projection}
        WHERE l.seller_id=$1 OR l.winner_id=$1 OR mine.bidder_id IS NOT NULL
      ), recent AS (
        SELECT * FROM mine WHERE status<>'open' ORDER BY closed_at DESC,id LIMIT $2
      ) SELECT * FROM (SELECT * FROM mine WHERE status='open' UNION ALL SELECT * FROM recent) ordered
        ORDER BY (status='open') DESC,closed_at DESC,ends_at,id`, [player, EXCHANGE_MAX_RECENT],
  );
  return Promise.all(rows.map(async (row) => ({
    id: row.id, bodyId: row.body_id, port: row.port, marketId: row.market_id ?? '',
    slotIndex: row.slot_index, seller: row.seller, own: row.seller_id === player, lot: row.lot,
    resource: row.resource, reserveT: Number(row.reserve_t), endsAt: row.ends_at ? iso(row.ends_at) : null,
    myBidT: row.my_bid === null ? null : Number(row.my_bid),
    // Never publish fresh port rates to a remote bidder through their history.
    ...(row.ends_at && !row.fuel_rates && row.status === 'open' && { ratePending: true }),
    ...((row.status === 'open' && (portId || row.seller_id === player) &&
      row.current_owner === (row.port_owner_id ?? row.seller_id)) || (row.ends_at && row.fuel_rates)
      ? await quote({ id: row.body_id, owner_id: row.port_owner_id ?? row.seller_id },
        row.seller_id, row.resource, row.ends_at && row.fuel_rates)
      : {}),
    ...(row.my_deposit && { myDeposit: row.my_deposit }),
    canCancel: row.withdrawable && (!row.ends_at || ms(row.ends_at) > nowMs), status: row.status,
    closedAt: row.closed_at ? iso(row.closed_at) : null, paidT: row.paid_t === null ? null : Number(row.paid_t),
    won: row.winner_id === player, reason: row.reason,
  })));
}

async function details(
  c: pg.PoolClient, quote: ReturnType<typeof saleRates>, port: ExchangePort, player: string, nowMs: number,
): Promise<Selected> {
  const { rows: [world] } = await c.query('SELECT * FROM bodies WHERE id=$1', [port.id]);
  const canTrade = port.own || (port.ships.some((s) => s.docked) && await canUseTrade(c, port.id, player));
  const orbit = !canTrade && port.ships.some((s) => !s.docked) && await canBrowseFromOrbit(c, port.id, player);
  const stores = canTrade || orbit ? await activeWarehouses(c, port.id) : [];
  const publicWarehouse = stores.some((w) => w.public);
  const canBrowse = port.own || (publicWarehouse && (canTrade || orbit));
  const welcome = world.owner_id && (port.own ||
    (port.ships.length && !await isExcluded(c, port.id, player)));
  const powers = welcome ? await governingArchetypes(c, port.id, world.owner_id) : [];
  const merchant = powers.length > 0 && powers.every((p) => p === 'mercantile');
  const stock = canTrade || canBrowse || merchant ? await readStock(c, port.id, nowMs) : {};
  const offers: InnateOffer[] = world.config?.innateOffers ?? [];
  const hospitality = merchant ? offers.map((r) => ({
    ...r, sell: r.sell as ResourceId, want: r.want as ResourceId,
    availableT: tradableAboveFloor(stock[r.sell as ResourceId] ?? 0, r.keepFloorT),
  })) : null;
  const modifiers = canTrade ? await marketModifiers(c, port.id, world.owner_id, player)
    : { dailyMultiplier: 1, houseBp: 0 };
  const assets = port.own ? await saleAssets(c, world, player, nowMs)
    : canBrowse ? await warehouseAssets(c, world, player, nowMs) : [];
  const lots = canTrade ? await listings(c, quote, player, nowMs, port.id) : [];
  return {
    bodyId: port.id, canTrade, publicWarehouse, canBrowse, hospitality, dailyMultiplier: modifiers.dailyMultiplier,
    warehouses: stores.filter((room) => port.own || room.public).map(({ id, name, tileIndex, level, public: open }) =>
      ({ id, name, tileIndex, level, public: open })),
    stock: canBrowse ? stock : {}, assets, listings: lots,
    ...(port.own && { listingTerms: await quote({ id: port.id, owner_id: world.owner_id }, player) }),
    markets: canTrade ? await exchangeMarkets(c, player, port, stock, modifiers.houseBp, lots, nowMs) : [],
  };
}

async function knownSovereigns(c: Reader, player: string) {
  const { rows } = await c.query(
    `SELECT p.id,p.display_name FROM channels ch
       JOIN players p ON p.id=CASE WHEN ch.player_a=$1 THEN ch.player_b ELSE ch.player_a END
       WHERE ch.player_a=$1 OR ch.player_b=$1 ORDER BY p.display_name,p.id`, [player],
  );
  return rows.map((p) => ({ id: String(p.id), name: String(p.display_name) }));
}

export function exchangeBoard(
  pool: pg.Pool, player: string, bodyId?: string, nowMs = gameNow(),
): Promise<ExchangeBoard> {
  return exchangeTransaction(pool, async (c) => {
    const quote = saleRates(c);
    const places = await ports(c, player,nowMs);
    const active = bodyId ? places.find((p) => p.id === bodyId) : places[0];
    return {
      serverTime: iso(nowMs), ports: places,
      selected: active ? await details(c, quote, active, player, nowMs) : null,
      contacts: await knownSovereigns(c, player),
      proposals: await listProposals(c, player, nowMs),
      history: await listings(c, quote, player, nowMs),
      claims: await claims(c, player),
      positions: await listPositions(c, player),
    };
  }, true);
}
