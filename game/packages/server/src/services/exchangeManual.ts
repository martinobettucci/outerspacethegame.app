/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O5-29 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.164 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/SCHEMA.md §131 | docs/DAT.md §14.133 */
/** @spec docs/BACKLOG.md#O1-52 | docs/BACKLOG.md#O1-62 | docs/DAT.md §14.93 */
/** @spec docs/BACKLOG.md#O1-51 | docs/DAT.md §14.76 | docs/DESIGN_SYSTEM_APP.md §14.85 | docs/MANUAL_PLAN.md §5 */
/** @spec docs/BACKLOG.md#O1-41 | docs/OVERHAUL.md §O1.41 | docs/DAT.md §14.33 | docs/DESIGN_SYSTEM_APP.md §14.55 | docs/MANUAL_PLAN.md §10.33 */
/** @spec docs/BACKLOG.md#O5-6c | docs/OPTIONAL_SERVICES.md §3/4/6/7 | docs/GAME_BOOK.md §9/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082/083 | docs/DAT.md §14.21/14.22 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.42 | docs/MANUAL_PLAN.md §10.21 */
import { gameNow, wallAt } from '../sim/devClock.js';
import { settleStore } from './shipWorks.js';
import { notices } from '../messages/catalogue.js';
import {display} from '../observatory/clocks.js';
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { bargain } from '../observatory/business.js';
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§2/§4.1 | docs/GAME_BOOK.md §9 | docs/DESIGN_GUIDE.md §6 */
import {
  EXCHANGE_MAX_RECENT, GEAR, MANUAL_OFFER_DAILY_MAX, canOpenOffer,
  isExchangeResource, offerExpiresAtMs, validExchangeQuantity, type ResourceId,
  type ExchangeParcel, type ExchangeProposal, type FuelSignature, type ResourceBundle,
} from '@atg/shared';
import type pg from 'pg';
import { assertOffSiege } from './combatRules.js';
import { canBrowseFromOrbit, canUseTrade } from './diplomacyAccess.js';
import {
  assertTradeAccess, changeCargo, exchangeTransaction, forbidden, insufficient, iso, lockWorlds,
  missing, moveStock, ms, putGear, readStock, recordExchange, unavailable, writeHold,
  type Reader, type Row,
} from './exchangeBase.js';
import { cargoItemIds } from './exchangeManifest.js';
import { activeWarehouses, lockExchangeGround, transferStoredVehicle, warehouseAssets } from './exchangeInventory.js';
import { settlePayment, signFuel, type Payment, type Tender } from './fuelPayment.js';

interface Proposal {
  bodyId: string;
  shipId?: string;
  get: ExchangeParcel;
  give: ExchangeParcel;
  /** Fuel that may replace a missing part of what the proposer gives. */
  fuel?: FuelSignature;
}

interface Reply {
  id: string;
  revision: number;
  action: 'accept' | 'decline' | 'cancel' | 'counter';
  give?: ExchangeParcel;
  getTons?: number;
  /** Signed by the proposer when he accepts a counter. */
  fuel?: FuelSignature;
}

const identity = (parcel: ExchangeParcel) =>
  parcel.kind === 'resource' ? parcel.key : `${parcel.kind}:${parcel.id ?? parcel.key}`;
const amount = (parcel: ExchangeParcel) => parcel.kind === 'resource' ? parcel.tons : 1;
const weight = (parcel: ExchangeParcel) => parcel.kind === 'resource' ? parcel.tons : 0;
const typed = (parcel: ExchangeParcel) => parcel.kind === 'resource' ? null : JSON.stringify(parcel);

function terms(row: Row): { get: ExchangeParcel; give: ExchangeParcel } {
  return {
    get: row.get_asset ?? { kind: 'resource', key: row.get_resource, tons: Number(row.get_t) },
    give: row.give_asset ?? { kind: 'resource', key: row.give_resource, tons: Number(row.give_t) },
  };
}

function checkTerms(get: ExchangeParcel, give: ExchangeParcel) {
  if (give.kind !== 'resource' && (give.kind !== 'item' || give.id !== undefined)) {
    unavailable(notices.offerCargoOrPiecePortable);
  }
  if (get.kind !== 'resource' && !get.id) unavailable(notices.chooseSpecificObjectPublicReserve);
  for (const p of [give, get]) {
    if (p.kind === 'resource' && (!isExchangeResource(p.key) || !validExchangeQuantity(p.tons))) {
      unavailable(notices.chooseValidResourcePositiveQuantity);
    }
    if (p.kind === 'item' && !Object.hasOwn(GEAR, p.key)) unavailable(notices.unknownGear);
  }
  if (get.kind === give.kind && get.key === give.key) unavailable(notices.chooseTwoDifferentGoods);
}

/** Public stock is a physical quantity. Never project the underlying production rates. */
export function browsePublicStock(pool: pg.Pool, viewer: string, bodyId: string, nowMs: number) {
  return exchangeTransaction(pool, async (c) => {
    const { rows: [world] } = await c.query(
      "SELECT owner_id FROM bodies WHERE id=$1 AND body_type='planet'", [bodyId],
    );
    if (!world) missing(notices.unknownWorld);
    if (!world.owner_id) unavailable(notices.noTradingPostWorld);
    const own = world.owner_id === viewer;
    const visible = (await activeWarehouses(c, bodyId)).some((w) => w.public);
    if (!own) {
      const { rows } = await c.query(
        `SELECT status FROM ships WHERE owner_id=$1 AND
          ((status='docked' AND docked_body_id=$2) OR (status='hovering' AND hover_body_id=$2))`,
        [viewer, bodyId],
      );
      const inside = rows.some((r) => r.status === 'docked') && await canUseTrade(c, bodyId, viewer);
      const above = rows.some((r) => r.status === 'hovering') && await canBrowseFromOrbit(c, bodyId, viewer);
      if (!inside && !above) forbidden(notices.dockHereOrRequestAllied);
      if (!visible) unavailable(notices.ownerKeptTheseWarehousesPrivate);
    }
    const stock = Object.entries(await readStock(c, bodyId, nowMs))
      .map(([resource, tonnes]) => ({ resource, amountT: Math.floor(tonnes * 10) / 10 }))
      .filter((entry) => entry.amountT > 0)
      .sort((a, b) => a.resource.localeCompare(b.resource));
    return { public: visible, stock };
  }, true);
}

async function displayedRequest(
  c: pg.PoolClient, world: Row, buyer: string, get: ExchangeParcel, nowMs: number,
): Promise<ExchangeParcel> {
  if (get.kind === 'resource') return get;
  const assets = await warehouseAssets(c, world, buyer, nowMs, true);
  const asset = assets.find((a) => a.kind === get.kind && a.id === get.id && a.key === get.key);
  if (!asset) unavailable(notices.requestedObjectNoLongerPublic);
  return get.kind === 'item' ? { kind: 'item', key: asset.key, id: asset.id }
    : { kind: get.kind, key: asset.key, name: asset.name, id: asset.id };
}

async function publicPort(c: Reader, world: Row, buyer: string) {
  await assertTradeAccess(c, world.id, buyer);
  if (!(await activeWarehouses(c, world.id)).some((w) => w.public)) {
    unavailable(notices.noPublicWarehousePort);
  }
}

export function postProposal(
  pool: pg.Pool, buyer: string, input: Proposal, nowMs = gameNow(), legacy = false,
) {
  return exchangeTransaction(pool, async (c) => {
    checkTerms(input.get, input.give);
    // The old form selects the first docked ship only after the world is held.
    await lockExchangeGround(c, { bodyId: input.bodyId, payer: input.shipId,
      display: input.get.kind !== 'resource', accounts: !input.shipId });
    const world = (await lockWorlds(c, [input.bodyId])).get(input.bodyId)!;
    if (!world.owner_id || buyer === world.owner_id) unavailable(notices.visitAnotherSovereignProposeExchange);
    if (!legacy && !input.shipId) unavailable(notices.selectDockedVessel);
    const { rows: [ship] } = await c.query(
      `SELECT * FROM ships WHERE owner_id=$1 AND status='docked' AND docked_body_id=$2
         AND ($3::uuid IS NULL OR id=$3) ORDER BY created_at,id LIMIT 1 FOR UPDATE`,
      [buyer, world.id, input.shipId ?? null],
    );
    if (!ship) forbidden(notices.dockChosenVesselSendingProposal);
    await publicPort(c, world, buyer);
    const get = await displayedRequest(c, world, buyer, input.get, nowMs);
    const give = input.give;
    if (give.kind === 'item' && !ship.item_cargo?.includes(give.key)) {
      insufficient(notices.loadItemProposingExchange);
    }
    if (input.fuel && give.kind !== 'resource') unavailable(notices.invalidCargo);
    // Serialize the rolling creation limit across different ports and both entry points.
    await c.query('SELECT id FROM players WHERE id=$1 FOR UPDATE', [buyer]);
    await c.query(
      `UPDATE manual_offers SET status='expired',resolved_at=$2
       WHERE buyer_id=$1 AND status='open' AND expires_at <= $2`, [buyer, new Date(wallAt(nowMs))],
    );
    const { rows: [usage] } = await c.query(
      `SELECT count(*) FILTER (WHERE status='open' AND body_id=$2 AND get_resource=$3)::int AS active,
              count(*) FILTER (WHERE created_at>$4::timestamptz-interval '24 hours')::int AS recent
         FROM manual_offers WHERE buyer_id=$1`,
      [buyer, world.id, identity(get), new Date(wallAt(nowMs))],
    );
    const limits={ openForItem: usage.active, createdLast24h: usage.recent };
    const refusal = canOpenOffer(limits);
    if (refusal) unavailable(legacy ? refusal : usage.active
      ? notices.alreadyOpenProposalObjectPort
      : notices.dailyProposals(MANUAL_OFFER_DAILY_MAX));
    // The owner answers without the captain: the signature keeps today's rate.
    const fuel = input.fuel && give.kind === 'resource' ? await signFuel(c, {
      ship, bodyId: world.id, resource: give.key, dueT: give.tons, nowMs, fuel: input.fuel,
      buying: get.kind === 'resource' ? get.key : undefined,
      delivery: get.kind === 'resource' ? { resource: get.key as ResourceId, tons: get.tons } : { gear: get.kind === 'item' },
    }) : null;
    const { rows: [row] } = await c.query(
      `INSERT INTO manual_offers
       (body_id,buyer_id,seller_id,ship_id,get_resource,get_t,get_asset,give_resource,give_t,
        give_asset,created_at,expires_at,fuel)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [world.id, buyer, world.owner_id, ship.id, identity(get), amount(get), typed(get),
        identity(give), amount(give), typed(give), new Date(wallAt(nowMs)), new Date(offerExpiresAtMs(wallAt(nowMs))), fuel],
    );
    return row;
  });
}

/** Neither parcel is held in escrow. Resolve the whole pack or leave the proposal open. */
async function settleProposal(
  c: pg.PoolClient, world: Row, offer: Row, nowMs: number, legacy: boolean, signed?: FuelSignature,
) {
  const { rows: [ship] } = await c.query(
    'SELECT * FROM ships WHERE id=$1 FOR UPDATE', [offer.ship_id],
  );
  if (!ship || ship.owner_id !== offer.buyer_id || ship.status !== 'docked' ||
      ship.docked_body_id !== world.id) {
    unavailable(legacy ? notices.buyerShipNoLongerDocked : notices.namedShipLeftDock);
  }
  await settleStore(c, ship, nowMs);
  await publicPort(c, world, offer.buyer_id);
  await assertOffSiege(c, world.id);
  const { get, give } = terms(offer);
  checkTerms(get, give);
  await displayedRequest(c, world, offer.buyer_id, get, nowMs);
  const delta: ResourceBundle = {};
  const ids = cargoItemIds(ship);
  let offeredId: string | null = null;
  let paid: Payment | undefined;
  if (give.kind === 'resource') {
    const tender: Tender = signed ? { fuel: signed }
      : offer.fuel ? {
        signed: offer.fuel, refusal: notices.signedFuelShort,
      } : {};
    paid = await settlePayment(c, {
      ship, bodyId: world.id, resource: give.key, dueT: give.tons, nowMs, tender, channel: 'manual',
      buying: get.kind === 'resource' ? get.key : undefined,
      delivery: get.kind === 'resource' ? { resource: get.key as ResourceId, tons: get.tons } : { gear: get.kind === 'item' },
    });
    Object.assign(delta, paid.received);
  } else {
    if (signed) unavailable(notices.invalidCargo);
    const gear: string[] = [...(ship.item_cargo ?? [])];
    const index = gear.indexOf(give.key);
    if (index < 0) insufficient(notices.offeredGearNoLongerAboard);
    offeredId = ids.splice(index, 1)[0] ?? null;
    gear.splice(index, 1);
    ship.item_cargo = gear;
  }
  if (get.kind === 'resource') {
    changeCargo(ship, get.key, get.tons);
    delta[get.key as ResourceId] = (delta[get.key as ResourceId] ?? 0) - get.tons;
  } else if (get.kind === 'item') {
    const { rowCount } = await c.query(
      'DELETE FROM available_planet_items WHERE id=$1 AND body_id=$2 AND item_key=$3', [get.id, world.id, get.key],
    );
    if (!rowCount) unavailable(notices.displayedGearNoLongerHere);
    await display(c,world.id,nowMs)
    ids.push(get.id ?? null);
    ship.item_cargo = [...(ship.item_cargo ?? []), get.key];
  } else {
    await transferStoredVehicle(c, world.id, get.kind, get.id, world.owner_id, offer.buyer_id, nowMs);
  }
  ship.item_cargo_ids = ids;
  if (give.kind === 'item') await putGear(c, world.id, give.key, offeredId ?? undefined);
  // Check supply before final packing. A missing resource is distinct from a full hold.
  if (Object.keys(delta).length) await moveStock(c, world.id, delta, nowMs);
  await writeHold(c, ship, nowMs);
  await recordExchange(c, offer.buyer_id, world.owner_id, paid?.receivedT ?? weight(give), weight(get), nowMs);
  if (paid?.fuel) await c.query('UPDATE manual_offers SET paid=$2 WHERE id=$1', [offer.id, paid.received]);
  const {rows:[sale]} = await c.query(
    `INSERT INTO trades(market_building_id,body_id,trader,slot_index,gave_resource,gave_t,
                         got_resource,got_t,created_at)
     VALUES(NULL,$1,$2,-2,$3,$4,$5,$6,$7) RETURNING id`,
    [world.id, offer.buyer_id, identity(give), amount(give), identity(get), amount(get), new Date(nowMs)],
  );
    await bargain(c,nowMs,{id:String(sale.id),trader:offer.buyer_id,owner:world.owner_id,world:world.id,ship:ship.id,channel:'manual',
   give:identity(give),take:identity(get),given:amount(give),taken:amount(get),fee:0});
}

export async function answerProposal(
  pool: pg.Pool, player: string, input: Reply, nowMs = gameNow(), legacy = false,
): Promise<{ status: string }> {
  const result = await exchangeTransaction(pool, async (c) => {
    const { rows: [location] } = await c.query('SELECT body_id,ship_id,get_asset FROM manual_offers WHERE id=$1', [input.id]);
    if (!location) missing(notices.noProposalFound);
    // A counter can change quantities and the payment, never the requested asset or hull.
    await lockExchangeGround(c, {
      bodyId: location.body_id, payer: location.ship_id, display: !!location.get_asset,
      accounts: input.action === 'accept',
    });
    const world = (await lockWorlds(c, [location.body_id])).get(location.body_id)!;
    const { rows: [offer] } = await c.query('SELECT * FROM manual_offers WHERE id=$1 FOR UPDATE', [input.id]);
    if (!offer) missing(notices.noProposalFound);
    const visitor = player === offer.buyer_id;
    const owner = player === world.owner_id && player === offer.seller_id;
    if (!visitor && !owner) forbidden(notices.twoPartiesMayAnswerProposal);
    if (legacy && (offer.get_asset || offer.give_asset || offer.revision || offer.fuel)) {
      unavailable(notices.reviewFullTermsMarketResponding);
    }
    if (offer.status !== 'open' || offer.revision !== input.revision) {
      unavailable(notices.termsChangedRefreshProposal);
    }
    if (ms(offer.expires_at) <= wallAt(nowMs)) {
      await c.query(
        "UPDATE manual_offers SET status='expired',resolved_at=$2 WHERE id=$1", [input.id, new Date(wallAt(nowMs))],
      );
      return { status: 'expired' };
    }
    // Only the proposer signs for fuel, and only for the terms he accepts.
    if (input.fuel && !(visitor && offer.revision && input.action === 'accept')) {
      unavailable(notices.invalidCargo);
    }
    if (input.action === 'cancel') {
      if (!(visitor || (owner && offer.revision > 0))) forbidden(notices.proposerWithdrawOffer);
    } else {
      if (offer.seller_id !== world.owner_id) unavailable(notices.worldChangedHands);
      if (offer.revision ? !visitor : !owner) forbidden(notices.waitPartnerRespond);
      if (input.action === 'counter') {
        if (!owner || offer.revision) forbidden(notices.ownerReviseInitialProposal);
        const prior = terms(offer);
        const give = input.give ?? prior.give;
        const get = prior.get.kind === 'resource' && input.getTons !== undefined
          ? { ...prior.get, tons: input.getTons } : prior.get;
        checkTerms(get, give);
        if (identity(give) === identity(prior.give) && amount(give) === amount(prior.give) &&
            amount(get) === amount(prior.get)) unavailable(notices.changeTermsCounter);
        await publicPort(c, world, offer.buyer_id);
        await displayedRequest(c, world, offer.buyer_id, get, nowMs);
        await c.query(
          `UPDATE manual_offers SET revision=revision+1,get_t=$2,give_resource=$3,give_t=$4,
             give_asset=$5,fuel=NULL WHERE id=$1`,
          [input.id, amount(get), identity(give), amount(give), typed(give)],
        );
        return { status: 'open' };
      }
      if (input.action === 'accept') await settleProposal(c, world, offer, nowMs, legacy, input.fuel);
    }
    const status = input.action === 'cancel' ? 'cancelled'
      : input.action === 'accept' ? 'accepted' : 'declined';
    await c.query(
      'UPDATE manual_offers SET status=$2,resolved_at=$3 WHERE id=$1', [input.id, status, new Date(wallAt(nowMs))],
    );
    return { status };
  });
  if (result.status === 'expired') unavailable(notices.proposalExpired);
  return result;
}

export async function listProposals(c: Reader, player: string, nowMs: number): Promise<ExchangeProposal[]> {
  const { rows } = await c.query(
    `WITH visible AS (
       SELECT o.*,b.name AS port,s.name AS ship,
         CASE WHEN s.owner_id=$1 THEN s.issued_name END AS issued_name,
         CASE WHEN o.buyer_id=$1 THEN seller.display_name ELSE buyer.display_name END AS partner,
         CASE WHEN o.status='open' AND o.expires_at<=$2 THEN 'expired' ELSE o.status END AS state
       FROM manual_offers o JOIN bodies b ON b.id=o.body_id JOIN ships s ON s.id=o.ship_id
       JOIN players seller ON seller.id=o.seller_id JOIN players buyer ON buyer.id=o.buyer_id
       WHERE o.buyer_id=$1 OR o.seller_id=$1
     ), recent AS (
       SELECT * FROM visible WHERE state<>'open' ORDER BY created_at DESC,id LIMIT $3
     ) SELECT * FROM (
        SELECT * FROM visible WHERE state='open' UNION ALL SELECT * FROM recent
     ) ordered ORDER BY (state='open') DESC,created_at DESC,id`, [player, new Date(wallAt(nowMs)), EXCHANGE_MAX_RECENT],
  );
  return rows.map((row) => ({
    id: row.id, bodyId: row.body_id, port: row.port, shipId: row.ship_id, ship: row.ship,
    ...(row.issued_name && { issuedName: row.issued_name }),
    partner: row.partner, ...terms(row), visitor: row.buyer_id === player, counter: row.revision > 0,
    revision: row.revision, expiresAt: iso(row.expires_at), status: row.state,
    // The most signed would tell the owner what the hold carries.
    ...(row.fuel && { fuel: {
      resource: row.fuel.resource, rate: row.fuel.rate,
      ...(row.buyer_id === player && { maxT: row.fuel.maxT }),
    } }),
    ...(row.paid && { paid: row.paid }),
  }));
}
