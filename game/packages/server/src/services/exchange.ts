/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { retireCounter } from './portLedger.js';
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1, 11.2, 11.7 | docs/SCHEMA.md §131 | docs/DAT.md §§14.106, 14.133 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O3-2b | docs/BACKLOG.md#O3-2c | docs/BOURSE.md §§1–6,8 | docs/EXCHANGE.md §§1,5,9 | docs/SCHEMA.md §085 | docs/DAT.md §14 | docs/MANUAL_PLAN.md §10 */
import { notices } from '../messages/catalogue.js';
import { retireBourseWorld } from '../bourse/places.js';
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { display,stored } from '../observatory/clocks.js';
import { transition,observe } from '../observatory/journal.js';
/** @spec docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
import { settleClimate } from '../services/civilEngineering.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1, §4–§6 | docs/DESIGN_GUIDE.md §6, §11.3, §11.4, §12, §18 */
import {
  AUCTION_HOURS, AUCTION_MARKET_LEVEL, clearSealedSale, exchangeDeadline, isAmmSlot,
  isExchangeResource, validExchangeQuantity, addDeposit, takeFromDeposit, type Deposit, type ResourceBundle, type ExchangeAssetKind, type ExchangeDuration,
  type ExchangeLot, type SealedBid, type ResourceId,
  readRefusal, type FuelSignature,
} from '@atg/shared';
import type pg from 'pg';
import { config } from '../config.js';
import { enqueue, type EventHandler } from '../sim/events.js';
import { rebaseShipDrain } from '../sim/shipDrain.js';
import { recomputePlanetRates } from '../sim/rebase.js';
import { freeGroundPosition } from './combatStorage.js';
import { groundItemDestination, storeItem } from './itemStorage.js';
import { assertOffSiege } from './combatRules.js';
import {
  assertTradeAccess, exchangeTransaction, forbidden, grantExchangeClaim, iso,
  lockShip, lockWorlds, missing, moveStock, ms, recordExchange, tryExchange, unavailable, writeHold,
  type Row,
} from './exchangeBase.js';
import { worldLevelCap } from './planets.js';
import {
  activeWarehouses, lockExchangeGround, releaseSaleCrew, saleAssets, transferStoredVehicle, worldLot,
} from './exchangeInventory.js';
import {
  assertSlotUnlisted, lockSlot, releaseExchangePool, slotsOf, writeSlots,
} from './exchangePools.js';
import { settleFromStock, settlePayment, type Payment } from './fuelPayment.js';
import { forgetFuelRates, saleRates } from './fuelRates.js';

// Narrow integration surface for the worker, storage, diplomacy and combat services.
export { exchangeEscrowBundles, grantExchangeClaim } from './exchangeBase.js';
export {
  assertShipUnlisted, assertUnitUnlisted, assertWarehouseClosable, canLaunchPurchase,
} from './exchangeInventory.js';
export { releaseExchangePool } from './exchangePools.js';

interface CreateSale {
  bodyId: string;
  marketId: string;
  slotIndex: number;
  kind: ExchangeAssetKind;
  assetId: string;
  resource: string;
  reserveT: number;
  bond: number;
  /** Fuel for the cells that the port lacks. */
  fuel?: FuelSignature;
  hours?: ExchangeDuration;
  confirmedName?: string;
}

interface Sale {
  listing: Row;
  port: Row;
  world?: Row;
  market?: Row;
}

/** The seller pays a nonrefundable, census-priced bond. Movables enter custody immediately. */
export function createSale(pool: pg.Pool, seller: string, input: CreateSale, nowMs = gameNow()) {
  return exchangeTransaction(pool, async (c) => {
    if (!isExchangeResource(input.resource) || !validExchangeQuantity(input.reserveT)) {
      unavailable(notices.choosePaymentResourcePositivePrice);
    }
    const timed = input.hours !== undefined;
    if (timed && !AUCTION_HOURS.includes(input.hours!)) unavailable(notices.chooseAuctionDuration);
    await lockExchangeGround(c, {
      bodyId: input.bodyId, accounts: true, display: ['item', 'ship', 'unit'].includes(input.kind),
      soldWorld: input.kind === 'planet' ? input.assetId : undefined,
    });
    const worlds = await lockWorlds(c, input.kind === 'planet'
      ? [input.bodyId, input.assetId] : [input.bodyId]);
    const port = worlds.get(input.bodyId)!;
    if (port.owner_id !== seller) forbidden(notices.listThroughMarketOwn);
    await assertOffSiege(c, port.id);
    const { market, slot } = await lockSlot(c, input);
    if (slot) unavailable(notices.slotAlreadyHoldsTradingPair);
    if (timed && market.level < AUCTION_MARKET_LEVEL) unavailable(await worldLevelCap(c, port.id, 'market') < AUCTION_MARKET_LEVEL
      ? notices.sealedBiddingBeyondWorld : notices.upgradeMarketOpenSealedBidding);
    await assertSlotUnlisted(c, market.id, input.slotIndex);
    const [asset] = await saleAssets(c, port, seller, nowMs, input);
    if (!asset) unavailable(notices.selectedAssetNoLongerAvailable);
    if (asset.blocked) forbidden(readRefusal(asset.blockedDetail) ?? notices.selectedAssetNoLongerAvailable);
    if (asset.relistAt) unavailable(notices.reopensAt(asset.relistAt));
    if (input.kind === 'planet' && input.confirmedName !== asset.name) {
      unavailable(notices.typeExactWorldNameListing);
    }
    if (input.bond !== asset.bond) unavailable(notices.censusBondChanged);
    await settleFromStock(c, {
      bodyId: port.id, payer: seller, resource: 'fuel_cells', dueT: asset.bond, nowMs,
      fuel: input.fuel, channel: 'bond', lacking: notices.portInsufficientStockOrder,
    });
    const { bond, blocked: _blocked, blockedDetail: _detail, relistAt: _relist, issuedName: _issued, ...lot } = asset;
    if (lot.kind === 'item') {
      const { rowCount } = await c.query(
        'DELETE FROM available_planet_items WHERE id=$1 AND body_id=$2 AND warehouse_id=$3',
        [lot.id, port.id, lot.warehouseId],
      );
      if (!rowCount) unavailable(notices.objectLeftDisplay);
    } else if (lot.kind === 'ship') {
      await releaseSaleCrew(c, lot.id, seller, nowMs);
      lot.crew = 0;
    } else if (lot.kind === 'npc') {
      const { rowCount } = await c.query(
        'UPDATE npcs SET owner_id=NULL WHERE id=$1 AND owner_id=$2 AND bound_host_type IS NULL',
        [lot.id, seller],
      );
      if (!rowCount) unavailable(notices.characterAlreadyTakenPost);
    }
    return recordSale(c, { id: port.id, owner_id: port.owner_id }, seller, lot,
      { marketId: market.id, slotIndex: input.slotIndex, resource: input.resource,
        reserveT: input.reserveT, hours: input.hours, bond }, nowMs);
  });
}

/** Storage for a lot already in custody, after checking the slot, title and
 * bond. The listing order takes its seller from the authenticated captain.
 * No request supplies the identity of either party or the rate. */
export async function recordSale(
  c: pg.PoolClient, port: { id: string; owner_id: string }, seller: string, lot: ExchangeLot,
  terms: { marketId: string; slotIndex: number; resource: ResourceId; reserveT: number;
    hours?: ExchangeDuration; bond: number }, nowMs: number,
) {
  const { marketId, slotIndex, resource, reserveT, hours, bond } = terms;
  const ends = hours ? new Date(exchangeDeadline(nowMs, hours, config.TIME_SCALE)) : null;
  const rates = ends ? (await saleRates(c)(port, seller, resource)).fuelRates : null;
  const { rows: [listing] } = await c.query(
    `INSERT INTO exchange_listings(body_id,market_id,slot_index,seller_id,warehouse_id,asset_kind,
      asset_id,lot,resource,reserve_t,bond_cells,created_at,ends_at,fuel_rates,port_owner_id)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [port.id, marketId, slotIndex, seller, lot.warehouseId ?? null, lot.kind, lot.id,
      JSON.stringify(lot), resource, reserveT, bond, new Date(nowMs), ends, rates, port.owner_id],
  );
  await transition(c, 'escrow', listing.id, nowMs, { active: true, kind: lot.kind, asset: lot.id });
  if (lot.kind === 'item') await display(c, port.id, nowMs);
  if (ends) await enqueue(c, 'exchange_close', ends, { listingId: listing.id });
  return { id: String(listing.id), bond, endsAt: ends ? iso(ends) : null };
}

/** Read the immutable location first, then lock worlds, hulls, market and listing. */
async function lockSale(c: pg.PoolClient, id: string, payer?: string): Promise<Sale | undefined> {
  const { rows: [where] } = await c.query(
    "SELECT * FROM exchange_listings WHERE id=$1 AND status='open'", [id],
  );
  if (!where) return;
  const planet = where.asset_kind === 'planet';
  await lockExchangeGround(c, {
    bodyId: where.body_id, payer, soldWorld: planet ? where.asset_id : undefined,
    soldHull: where.asset_kind === 'ship' ? where.asset_id : undefined,
  });
  const worlds = await lockWorlds(c, planet ? [where.body_id, where.asset_id] : [where.body_id]);
  const { rows: [market] } = await c.query(
    "SELECT * FROM buildings WHERE body_id=$1 AND id=$2 AND key='market' FOR UPDATE",
    [where.body_id, where.market_id],
  );
  const { rows: [listing] } = await c.query(
    "SELECT * FROM exchange_listings WHERE id=$1 AND status='open' FOR UPDATE", [id],
  );
  if (!listing) return;
  return { listing, market, port: worlds.get(where.body_id)!, world: planet ? worlds.get(where.asset_id) : undefined };
}

function listingRates(c: pg.PoolClient, { listing }: Sale) {
  return saleRates(c)({ id: listing.body_id, owner_id: listing.port_owner_id ?? listing.seller_id },
    listing.seller_id, listing.resource, listing.ends_at && listing.fuel_rates);
}

async function liveSale(c: pg.PoolClient, sale: Sale) {
  const { listing, port, market } = sale;
  if (!port.owner_id || port.owner_id !== (listing.port_owner_id ?? listing.seller_id) || !market || market.status !== 'active' ||
      market.level <= listing.slot_index || slotsOf(market)[listing.slot_index]) {
    unavailable(notices.marketNoLongerSettleListing);
  }
  if (['item','ship','unit'].includes(listing.asset_kind)) {
    const rooms = await activeWarehouses(c, port.id);
    if (!rooms.some((room) => room.id === listing.warehouse_id && room.public)) {
      unavailable(notices.displayedLotNoLongerAvailable);
    }
  }
  await assertOffSiege(c, port.id);
}

/** A bid with what was handed over for it. A bid older than the fuel holds its
 * whole maximum in the asked good. */
type HeldBid = SealedBid & { deposit: Deposit[] };

const held = (listing: Row, row: Row): Deposit[] =>
  row.deposit ?? [{ resource: listing.resource, tons: Number(row.max_t) }];

async function readBids(c: pg.PoolClient, listing: Row): Promise<HeldBid[]> {
  const { rows } = await c.query(
    'SELECT * FROM exchange_bids WHERE listing_id=$1 ORDER BY bidder_id FOR UPDATE', [listing.id],
  );
  return rows.map((r) => ({
    playerId: r.bidder_id, maxT: Number(r.max_t), placedAtMs: ms(r.placed_at), deposit: held(listing, r),
  }));
}

/** Gives a bidder back what is theirs, good by good and fuel by fuel. */
async function refund(
  c: pg.PoolClient, listing: Row, playerId: string, parcels: ResourceBundle, nowMs: number,
) {
  for (const [resource, tons] of Object.entries(parcels)) {
    await grantExchangeClaim(c, listing.body_id, playerId, { resource, tons }, 'refund', nowMs);
  }
}

const whole = (deposit: Deposit[]) => Object.fromEntries(deposit.map((p) => [p.resource, p.tons])) as ResourceBundle;

async function finishSale(c:pg.PoolClient,listing:Row,at:number,
    outcome:'sold'|'withdrawn'|'unsold'|'void', paid:number|null,beforePlunder=false) {
   await transition(c,'escrow',listing.id,at,{active:false,kind:listing.asset_kind,asset:listing.asset_id,outcome,beforePlunder})
   if(listing.asset_kind==='item')await display(c,listing.body_id,at)
   if(outcome==='sold'){
      await observe(c,'settlement',listing.id,at,{kind:listing.asset_kind,method:listing.ends_at?'auction':'fixed',paid,resource:listing.resource})
   }
   if(listing.ends_at){
     const bids=await readBids(c,listing)
     await observe(c,'auction',listing.id,at,{outcome,reserve:Number(listing.reserve_t),paid,resource:listing.resource,bidders:bids.length})
   }
}

async function returnListing(
  c: pg.PoolClient, listing: Row, status: 'void' | 'withdrawn' | 'unsold', reason: string, nowMs: number,
  worldChange?: { plunder?: boolean },
) {
  const { rowCount } = await c.query(
    `UPDATE exchange_listings SET status=$2,closed_at=$3,reason=$4
       WHERE id=$1 AND status='open'`, [listing.id, status, new Date(nowMs), reason],
  );
  if (!rowCount) return;
  const lot: ExchangeLot = listing.lot;
  if (lot.kind === 'item' && listing.port_owner_id && listing.port_owner_id !== listing.seller_id) {
    // Returning another seller's gear to the host's warehouse would give it away.
    await grantExchangeClaim(c, listing.body_id, listing.seller_id,
      { itemKey: lot.key, itemId: lot.id }, status, nowMs);
  } else if (lot.kind === 'item') {
    // Withdrawing a listing by hand restores the seller's chosen display.
    // Local physical property must stay on site for plunder, transfer
    // or destruction even if the private reserve has since filled up.
    const place = status === 'withdrawn' ? { id: listing.warehouse_id }
      : (await groundItemDestination(c, listing.body_id)).place;
    if (place || worldChange) {
      await storeItem(c, listing.body_id, lot.key, place?.id ?? null, lot.id);
    } else {
      await grantExchangeClaim(c, listing.body_id, listing.seller_id,
        { itemKey: lot.key, itemId: lot.id }, status, nowMs);
    }
  } else if ((lot.kind === 'ship' || lot.kind === 'unit') && status !== 'withdrawn') {
    // These vehicles already occupy a place. Keep displaced property in
    // the private reserve on overflow. It counts against future arrivals.
    const place = lot.size && await freeGroundPosition(c, listing.body_id, lot.size);
    await c.query(lot.kind === 'ship'
      ? "UPDATE ships SET warehouse_id=$2 WHERE id=$1 AND owner_id=$3 AND docked_body_id=$4 AND status='warehoused'"
      : "UPDATE ground_units SET warehouse_id=$2 WHERE id=$1 AND owner_id=$3 AND body_id=$4 AND status='stored'",
      [lot.id, place?.id ?? null, listing.seller_id, listing.body_id]);
    if (lot.kind === 'ship') await stored(c, nowMs, { vessel: lot.id });
  } else if (lot.kind === 'npc') {
    await c.query('UPDATE npcs SET owner_id=$2 WHERE id=$1 AND owner_id IS NULL', [lot.id, listing.seller_id]);
  }
  await finishSale(c, listing, nowMs, status, null, worldChange?.plunder);
  for (const bid of await readBids(c, listing)) await refund(c, listing, bid.playerId, whole(bid.deposit), nowMs);
}

export function withdrawSale(pool: pg.Pool, seller: string, listingId: string, nowMs = gameNow()) {
  return exchangeTransaction(pool, async (c) => {
    const sale = await lockSale(c, listingId);
    if (!sale || sale.listing.seller_id !== seller) missing(notices.noActiveListingName);
    const { listing } = sale;
    if (listing.ends_at && ms(listing.ends_at) <= nowMs) unavailable(notices.saleClosing);
    if ((await readBids(c, listing)).length) unavailable(notices.sealedBidCommittedSale);
    await returnListing(c, listing, 'withdrawn', 'Withdrawn by the seller.', nowMs);
    return { ok: true };
  });
}

/** A transfer must not let yesterday's owner govern the new port or cancel a provider lien. */
async function clearPortInstructions(c: pg.PoolClient, bodyId: string, nextOwner?: string) {
  await c.query("UPDATE bodies SET config=config-'innateOffers' WHERE id=$1", [bodyId]);
  await forgetFuelRates(c, bodyId);
  await c.query(
    `UPDATE buildings SET config=config-'visibility' WHERE body_id=$1 AND key='warehouse'`, [bodyId],
  );
  const { rows } = await c.query(
    "SELECT * FROM buildings WHERE body_id=$1 AND key='market' ORDER BY id FOR UPDATE", [bodyId],
  );
  for (const market of rows) {
    const slots = slotsOf(market).map((slot) => {
      if (!isAmmSlot(slot)) return null;
      // Preserve pool balances, withdraw old access grants. Only a new owner may reopen them.
      return { ...slot, whitelist: nextOwner ? [nextOwner] : [] };
    });
    await writeSlots(c, market.id, slots);
    await c.query('UPDATE exchange_slot_policy SET visitor_lp=false WHERE market_id=$1', [market.id]);
  }
}

/** Called inside the combat, extinction or supernova transaction, before changing ownership. */
export async function voidExchangeAtPlanet(
  c: pg.PoolClient, bodyId: string, nowMs: number,
  options: { annihilated?: boolean; nextOwner?: string; plunder?:boolean; blast?: ReadonlySet<string> } = {},
) {
  await retireCounter(c, bodyId, nowMs);
  await retireBourseWorld(c, bodyId, nowMs, options.annihilated, options.blast);
  const { rows } = await c.query(
    `SELECT * FROM exchange_listings WHERE status='open' AND
       (body_id=$1 OR (asset_kind='planet' AND asset_id=$1)) ORDER BY id FOR UPDATE`, [bodyId],
  );
  for (const row of rows) {
    await returnListing(c, row, 'void', 'The world changed hands or was lost.', nowMs,
      row.body_id === bodyId ? options : undefined);
  }
  await c.query(
    `UPDATE manual_offers SET status='cancelled',resolved_at=$2
     WHERE body_id=$1 AND status='open'`, [bodyId, new Date(nowMs)],
  );
  if (options.annihilated) {
    const { rows: markets } = await c.query(
      "SELECT id FROM buildings WHERE body_id=$1 AND key='market' ORDER BY id FOR UPDATE", [bodyId],
    );
    for (const market of markets) await releaseExchangePool(c, market.id, nowMs);
  }
  await clearPortInstructions(c, bodyId, options.nextOwner);
}

export async function voidExchangeBuilding(c: pg.PoolClient, buildingId: string, nowMs: number) {
  const { rows } = await c.query(
    `SELECT * FROM exchange_listings WHERE status='open' AND (warehouse_id=$1 OR market_id=$1)
     ORDER BY id FOR UPDATE`, [buildingId],
  );
  for (const row of rows) await returnListing(c, row, 'void', 'The market or warehouse closed.', nowMs);
  await releaseExchangePool(c, buildingId, nowMs);
}

/** Compare named fields, since JSONB can reorder object keys between listing and settlement. */
async function transferWorld(c: pg.PoolClient, sale: Sale, buyer: string, nowMs: number) {
  const { listing, world } = sale;
  if (!world || world.owner_id !== listing.seller_id) unavailable(notices.worldChangedHands);
  await settleClimate(c, world.id, nowMs);
  const actual = await worldLot(c, world, listing.seller_id, nowMs, true);
  const expected: ExchangeLot = listing.lot;
  const fields = ['tiles', 'deposits', 'governors', 'temporary', 'allowed', 'denied', 'permanentAllowed'] as const;
  if (world.name !== expected.name || fields.some((key) =>
    JSON.stringify(actual.planet?.[key]) !== JSON.stringify(expected.planet?.[key]))) {
    unavailable(notices.disclosedGovernanceOrSurveyChanged);
  }
  // The purchased listing has already closed, so it cannot be refunded by this pass.
  await voidExchangeAtPlanet(c, world.id, nowMs, { nextOwner: buyer });
  await c.query(
    // The change of title transfers building holders (§143).
    `UPDATE npcs SET owner_id=$2 WHERE owner_id=$3 AND bound_host_type='planet' AND bound_host_id=$1`,
    [world.id, buyer, listing.seller_id],
  );
  await c.query(
    `UPDATE ground_units SET owner_id=$2,posture='respond',priority='focus'
     WHERE body_id=$1 AND owner_id=$3 AND status IN ('stored','installed','installing','returning')`,
    [world.id, buyer, listing.seller_id],
  );
  // A ship remains personal property. The former owner must be able to retrieve it.
  await c.query(
    `UPDATE ships SET guest_parked=true
       WHERE docked_body_id=$1 AND status='warehoused' AND owner_id=$2`,
    [world.id, listing.seller_id],
  );
  await c.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [world.id, buyer]);
  // Recomputing a world only visits the new owner's ships. Settle the
  // departing account's supplied loiter before starting its private burn.
  const { rows: displaced } = await c.query(
    `SELECT * FROM ships WHERE hover_body_id=$1 AND owner_id=$2 AND status='hovering'
       ORDER BY id FOR UPDATE`, [world.id, listing.seller_id],
  );
  for (const ship of displaced) await rebaseShipDrain(c, ship, nowMs, 'tank');
  await stored(c,nowMs,{world:world.id})
  await recomputePlanetRates(c, world.id, nowMs);
}

/** One winning title, one proceeds parcel, one refund per unused balance. */
async function settle(
  c: pg.PoolClient, sale: Sale, buyer: string, priceT: number, nowMs: number, paid?: Payment,
) {
  const { listing, port } = sale;
  const lot: ExchangeLot = listing.lot;
  if (buyer === listing.seller_id) forbidden(notices.cannotBuyOwnProperty);
  await liveSale(c, sale);
  await recordExchange(c, buyer, listing.seller_id, paid?.receivedT ?? priceT, 0, nowMs);
  const { rowCount } = await c.query(
    `UPDATE exchange_listings SET status='sold',closed_at=$2,winner_id=$3,paid_t=$4
       WHERE id=$1 AND status='open'`, [listing.id, new Date(nowMs), buyer, priceT],
  );
  if (!rowCount) unavailable(notices.saleAlreadyClosed);
  switch (lot.kind) {
    case 'item':
      await grantExchangeClaim(c, port.id, buyer, { itemKey: lot.key, itemId: lot.id }, 'purchase', nowMs);
      break;
    case 'npc': {
      const { rowCount: assigned } = await c.query(
        `UPDATE npcs SET owner_id=$2 WHERE id=$1 AND owner_id IS NULL AND bound_host_type IS NULL
           AND (account_bound_until IS NULL OR account_bound_until <= $3)`, [lot.id, buyer, new Date(wallAt(nowMs))],
      );
      if (!assigned) unavailable(notices.characterCustodyChanged);
      break;
    }
    case 'ship':
    case 'unit':
      await transferStoredVehicle(c, port.id, lot.kind, lot.id, listing.seller_id, buyer, nowMs);
      break;
    case 'planet':
      await transferWorld(c, sale, buyer, nowMs);
      break;
  }
  await finishSale(c,listing,nowMs,'sold',priceT)
  for (const [resource, tons] of Object.entries(paid?.received ?? { [listing.resource]: priceT })) {
    await grantExchangeClaim(c, port.id, listing.seller_id, { resource, tons }, 'proceeds', nowMs);
  }
}

export function buyOrBid(
  pool: pg.Pool, buyer: string,
  input: { listingId: string; shipId: string; action: 'buy' | 'bid'; amountT: number; fuel?: FuelSignature },
  clock?: number,
) {
  return exchangeTransaction(pool, async (c) => {
    if (!validExchangeQuantity(input.amountT)) unavailable(notices.chooseValidPrice);
    const sale = await lockSale(c, input.listingId, input.shipId);
    if (!sale) missing(notices.saleAlreadyClosedHere);
    const { listing } = sale;
    if (listing.seller_id === buyer) forbidden(notices.cannotBuyOwnProperty);
    const auction = !!listing.ends_at;
    if (auction !== (input.action === 'bid')) unavailable(notices.checkTypeSale);
    if (auction ? input.amountT < Number(listing.reserve_t) : input.amountT !== Number(listing.reserve_t)) {
      unavailable(notices.checkCurrentAskingPrice);
    }
    await liveSale(c, sale);
    const ship = await lockShip(c, listing.body_id, buyer, input.shipId);
    await assertTradeAccess(c, listing.body_id, buyer);
    const { rows: [previous] } = await c.query(
      'SELECT max_t,deposit FROM exchange_bids WHERE listing_id=$1 AND bidder_id=$2 FOR UPDATE',
      [listing.id, buyer],
    );
    const nowMs=clock??gameNow();
    await settleStore(c, ship, nowMs);
    if (auction && ms(listing.ends_at) <= nowMs) unavailable(notices.biddingPeriodEnded);
    const extra = input.amountT - Number(previous?.max_t ?? 0);
    if (extra <= 0) unavailable(notices.newMaximumExceedCurrentBid);
    // A sealed sale keeps the rates of its opening. One that opened before they
    // were kept takes those of the first deposit that needs them.
    const rates = input.fuel ? (await listingRates(c, sale)).fuelRates : undefined;
    const paid = await settlePayment(c, {
      ship, bodyId: listing.body_id, resource: listing.resource, dueT: extra, nowMs, rates,
      tender: { fuel: input.fuel }, channel: auction ? 'bid' : 'sale',
    });
    await writeHold(c, ship, nowMs);
    const result = { debitT: extra - paid.replacedT,
      ...(paid.fuel && { paidFuel: { resource: paid.fuel.resource, tons: paid.fuel.tons } }) };
    if (auction) {
      if (paid.fuel && !listing.fuel_rates) {
        await c.query('UPDATE exchange_listings SET fuel_rates=$2 WHERE id=$1', [listing.id, rates]);
      }
      const deposit = addDeposit(previous ? held(listing, previous) : [], paid.received);
      await c.query(
        `INSERT INTO exchange_bids(listing_id,bidder_id,max_t,placed_at,deposit) VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(listing_id,bidder_id) DO UPDATE SET max_t=EXCLUDED.max_t,placed_at=EXCLUDED.placed_at,
           deposit=EXCLUDED.deposit`,
        [listing.id, buyer, input.amountT, new Date(nowMs), JSON.stringify(deposit)],
      );
      return { status: 'sealed', ...result };
    }
    await settle(c, sale, buyer, input.amountT, nowMs, paid);
    return { status: 'sold', ...result };
  });
}

export const onExchangeClose: EventHandler = async (c, event) => {
  const id = String(event.payload.listingId ?? '');
  if (!id) return;
  const sale = await lockSale(c, id);
  const nowMs = event.dueAt.getTime();
  if (!sale || !sale.listing.ends_at || ms(sale.listing.ends_at) > nowMs) return;
  const { listing } = sale;
  const bids = await readBids(c, listing);
  const { winnerId, priceT } = clearSealedSale(Number(listing.reserve_t), bids);
  if (!winnerId) {
    await returnListing(c, listing, 'unsold', 'No qualifying bid.', nowMs);
    return;
  }
  const winner = bids.find((b) => b.playerId === winnerId)!;
  const { taken, left } = takeFromDeposit(winner.deposit, priceT, listing.resource, (await listingRates(c, sale)).fuelRates);
  const receivedT = Object.values(taken).reduce((sum, tons) => sum + tons, 0);
  // Stale title, siege and a new-account cap can all invalidate a delayed delivery.
  const result = await tryExchange(c, () => settle(c, sale, winnerId, priceT, nowMs,
    { received: taken, receivedT, replacedT: 0 }));
  if (!result.ok) {
    await returnListing(c, listing, 'void', 'The settlement conditions no longer hold.', nowMs);
    return;
  }
  for (const bid of bids) {
    await refund(c, listing, bid.playerId, bid === winner ? left : whole(bid.deposit), nowMs);
  }
};
