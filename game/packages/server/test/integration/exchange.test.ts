/** @spec docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @verifies docs/BACKLOG.md#O5-51 | docs/DAT.md §14.229 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @spec docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @verifies docs/BACKLOG.md#O5-36 | docs/DAT.md §14.157 | docs/DESIGN_GUIDE.md §4.1 */
/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @spec docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/SCHEMA.md §147 | docs/MANUAL_PLAN.md §10.134 */
/** @verifies docs/BACKLOG.md#O5-34 | docs/DAT.md §14.153 | docs/DESIGN_GUIDE.md §§3.3, 6.0 | docs/SCHEMA.md §147 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/GAME_BOOK.md §10/§12 | docs/DAT.md §14.98 | docs/SCHEMA.md §120 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @verifies docs/BACKLOG.md#O3-3 | docs/EXCHANGE.md §2/3/7/8 | docs/DESIGN_GUIDE.md §3.5/6 | docs/MANUAL_PLAN.md §5 */
/** @verifies docs/BACKLOG.md#O5-6d | docs/OPTIONAL_SERVICES.md §3/4/7.4 | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6/14 | docs/SCHEMA.md §082 | docs/DAT.md §14.23 | docs/EXCHANGE.md §3–5 | docs/DESIGN_SYSTEM_APP.md §14.43 | docs/MANUAL_PLAN.md §10.22 */
/** @verifies docs/BACKLOG.md#O5-6a | docs/GAME_BOOK.md §9/16/18 | docs/DESIGN_GUIDE.md §14 | docs/OPTIONAL_SERVICES.md §6 | docs/DAT.md §14.20 | docs/DESIGN_SYSTEM_APP.md §14.41 | docs/MANUAL_PLAN.md §10.20 */
/** @verifies docs/BACKLOG.md#O2-20 | docs/FLIGHT.md §18 | docs/GAME_BOOK.md §21/§22 | docs/ANIMATION.md §5 | docs/DESIGN_SYSTEM_APP.md §14.35 | docs/DAT.md §14.17 | docs/MANUAL_PLAN.md §10.14 | docs/AUDIO_PLAN.md §10 */
import { assignBuildingPost } from '../../src/services/buildingPosts.js';
import {starfallReports} from '../../src/services/stellarReports.js';
/** @verifies docs/BACKLOG.md#O2-18 | docs/FLIGHT.md §16 | docs/GAME_BOOK.md §16/§21/§22 | docs/EXCHANGE.md §4–6 | docs/OBSERVATORY.md §4 | docs/MANUAL_PLAN.md §10.12 */
/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
/** @verifies docs/BACKLOG.md#O5 | docs/CIVIL_ENGINEERING.md §4 | docs/DAT.md §14.9 | docs/DESIGN_SYSTEM_APP.md §14.24 | docs/MANUAL_PLAN.md §10.2 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3/§5/§9–10 | docs/COMBAT.md §9 | docs/DESIGN_SYSTEM_APP.md §14.13 | docs/MANUAL_PLAN.md §5/§6 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §9 | docs/DESIGN_GUIDE.md §18 | docs/MANUAL_PLAN.md §6 */
/** @spec docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§6 | docs/DESIGN_GUIDE.md §6, §11, §18
 * @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §1–§7 | docs/DESIGN_GUIDE.md §6, §11.1–§11.5, §12, §18 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { commandWork, placeBuilding } from '../../src/services/planets.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  AUCTION_HOURS, REPRICE_MIN_INTERVAL_MS, FREE_GROUND_BUFFER, PREFABRICATION, planetItemCapacity, type ExchangeAsset, type ExchangeClaim,
} from '@atg/shared';
import { popDaily, starSupernova, itemInstalled, itemUninstalled } from '../../src/sim/handlers.js';
import { installGear, loadItemCargo, unloadItemCargo, uninstallGear } from '../../src/services/gear.js';
import { buildServer } from '../../src/api/server.js';
import { orderTrades } from '../../src/services/mixedColony.js';
import { planetDetail } from '../../src/services/planets.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { config, loadConfig } from '../../src/config.js';
import {
  assertShipUnlisted, assertUnitUnlisted, assertWarehouseClosable, buyOrBid, canLaunchPurchase,
  createSale, exchangeEscrowBundles, grantExchangeClaim, onExchangeClose, voidExchangeAtPlanet,
  voidExchangeBuilding, withdrawSale,
} from '../../src/services/exchange.js';
import { collectExchangeClaim, exchangeTransaction } from '../../src/services/exchangeBase.js';
import { exchangeBoard } from '../../src/services/exchangeBoard.js';
import { assignDisplay } from '../../src/services/exchangeInventory.js';
import { answerProposal, postProposal } from '../../src/services/exchangeManual.js';
import { amendMarket, changeLiquidity } from '../../src/services/exchangePools.js';
import { executeSwap } from '../../src/services/exchangeSwap.js';
import { setAutoTrade } from '../../src/services/hoverTrade.js';
import { createManualOffer, respondManualOffer } from '../../src/services/manual.js';
import { executeTrade, seedAmmPool, setInnateOffers, setMarketSlot } from '../../src/services/market.js';
import { createTestPool, staffServices } from './helpers.js';

type Pilot = { id: string; home: string; ship: string; cookie: string };
let pool: pg.Pool;
let server: FastifyInstance;
let owner: Pilot, first: Pilot, second: Pilot;
let port: string, market: string, store: string, dock: string;
const run = randomUUID().slice(0, 8);
const baseTerms = { dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] as string[] };
const fixed = { give: 'ore', get: 'carbon', rate: 1, ...baseTerms } as const;

async function row(sql: string, params: unknown[] = []) {
  return (await pool.query(sql, params)).rows[0];
}

async function setup(name: string): Promise<Pilot> {
  const result = await server.inject({
    method: 'POST', url: '/auth/register',
    payload: { displayName: name, email: `${name}-${run}@test.local`, password: randomUUID(), politics: 'mercantile' },
  });
  expect(result.statusCode).toBe(201);
  const { playerId, starterPlanetId } = result.json();
  const header = result.headers['set-cookie'];
  const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
  const ship = await row(
    "SELECT id FROM ships WHERE owner_id=$1 AND hull_category='cargo' ORDER BY hull_size DESC LIMIT 1", [playerId],
  );
  return { id: playerId, home: starterPlanetId, ship: ship.id, cookie };
}

async function manifest(pilot: Pilot, cargo: Record<string, number>, items: string[] = []) {
  await pool.query(
    `UPDATE ships SET status='docked',docked_body_id=$2,docked_at=now(),hover_body_id=NULL,
                     cargo=$3,item_cargo=$4,item_cargo_ids='[]' WHERE id=$1`,
    [pilot.ship, port, JSON.stringify(cargo), JSON.stringify(items)],
  );
}

function board(pilot: Pilot) { return exchangeBoard(pool, pilot.id, port); }
function location(slotIndex = 0) { return { marketId: market, bodyId: port, slotIndex }; }
async function item(key = 'claim_rig', warehouse: string | null = store) {
  return (await row('INSERT INTO planet_items(body_id,item_key,warehouse_id) VALUES($1,$2,$3) RETURNING id',
    [port, key, warehouse])).id as string;
}
async function asset(id: string): Promise<ExchangeAsset> {
  const current = (await board(owner)).selected?.assets.find((a) => a.id === id);
  expect(current).toBeDefined();
  return current!;
}
async function sale(id: string, timed = false, slotIndex = 0) {
  const lot = await asset(id);
  return createSale(pool, owner.id, {
    ...location(slotIndex), assetId: id, kind: lot.kind, bond: lot.bond, confirmedName: lot.name,
    reserveT: 0.5, resource: 'ore', hours: timed ? AUCTION_HOURS[0] : undefined,
  });
}
function bid(pilot: Pilot, listingId: string, amountT: number) {
  return buyOrBid(pool, pilot.id, { listingId, shipId: pilot.ship, action: 'bid', amountT });
}
function buy(pilot: Pilot, listingId: string) {
  return buyOrBid(pool, pilot.id, { listingId, shipId: pilot.ship, action: 'buy', amountT: 0.5 });
}
async function close(listingId: string, offset = 0) {
  const event = await row("SELECT * FROM events WHERE kind='exchange_close' AND payload->>'listingId'=$1", [listingId]);
  expect(event).toBeDefined();
  await exchangeTransaction(pool, (client) => onExchangeClose(client, {
    id: String(event.id), dueAt: new Date(event.due_at.getTime() + offset),
    kind: 'exchange_close', payload: event.payload,
  }));
}
const stock = async (id: string, key: string) =>
  Number((await row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [id, key]))?.amount_t);
const localClaims = async (p: Pilot): Promise<ExchangeClaim[]> =>
  (await board(p)).claims.filter((q) => q.bodyId === port);
const escrowOre = async () => (await exchangeEscrowBundles(pool))
  .reduce((n, bundle) => n + (bundle.ore ?? 0), 0);

beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: `exchange-${run}` } });
  owner = await setup('Harbor');
  first = await setup('Voyager');
  second = await setup('Carrier');
});

beforeEach(async () => {
  // Technical fixture. All player actions below run through the production commands.
  const town = await row(
    `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,owner_id,population,
                        pop_as_of,colonized_at,free_colonizer_granted)
       SELECT 'planet',$1,x+1,y,$2,'m','temperate','B',12,$3,100,now(),now(),true
         FROM bodies WHERE id=$4 RETURNING id,name`,
    [`Harbor ${randomUUID().slice(0, 6)}`, randomUUID(), owner.id, owner.home],
  );
  port = town.id;
  dock = town.name;
  market = (await row(
    `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
     VALUES($1,'market',3,0,'active',0) RETURNING id`, [port],
  )).id;
  store = (await row(
    `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce,config)
     VALUES($1,'warehouse',1,1,'active',0,'{"visibility":"public"}') RETURNING id`, [port],
  )).id;
  await staffServices(pool, port);
  await pool.query(
    `INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
       VALUES($1,'fuel_cells',1000,now()),($1,'carbon',200,now()),($1,'ore',200,now())`, [port],
  );
  await manifest(first, { ore: 3 });
  await manifest(second, { ore: 3 });
});

afterAll(async () => { await server.close(); await pool.end(); });

describe('Authentication, disclosure and manual exchanges', () => {
  it('authenticates before parsing, rejects forged identity and never reveals remote holdings', async () => {
    for (const url of ['/exchange','/exchange/allowance', '/exchange/purchase']) {
      const result = await server.inject({ method: url.endsWith('purchase') ? 'POST' : 'GET', url });
      expect(result.statusCode).toBe(401);
    }
    const result = await server.inject({
      method: 'POST', url: '/exchange/list', headers: { cookie: first.cookie },
      payload: { ...location(), sellerId: owner.id, assetId: await item(), kind: 'item',
        resource: 'ore', reserveT: 0.5, bond: 1 },
    });
    expect(result.statusCode).toBe(400);
    const privateQuote=await server.inject({method:'GET',url:'/exchange/allowance',headers:{cookie:first.cookie}});
    expect(privateQuote.statusCode).toBe(200);
    expect(privateQuote.headers['cache-control']).toContain('no-store');
    expect(privateQuote.json()).toEqual({protected:true,remainingT:expect.any(Number),utcDay:expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/)});
    expect((await server.inject({method:'GET',url:'/exchange/allowance?playerId='+owner.id,headers:{cookie:first.cookie}})).statusCode).toBe(400);
    const remote = await server.inject({
      method: 'GET', url: `/exchange?bodyId=${owner.home}`, headers: { cookie: first.cookie },
    });
    expect(remote.statusCode).toBe(200);
    expect(remote.json().selected).toBeNull();
    expect(remote.json().ports.some((p: { id: string }) => p.id === owner.home)).toBe(false);
  });

  it('keeps loose gear private, unlocks browsing from shared allied orbit and still requires a dock to post', async () => {
    const id = await item('claim_rig', null);
    expect((await board(first)).selected?.assets).toHaveLength(0);
    const move = { bodyId: port, kind: 'item' as const, assetId: id, warehouseId: store };
    await expect(assignDisplay(pool, first.id, move)).rejects.toMatchObject({ code: 'forbidden' });
    await assignDisplay(pool, owner.id, move);
    expect((await board(first)).selected?.assets[0]?.id).toBe(id);
    await pool.query(
      "UPDATE ships SET status='hovering',hover_body_id=$2,docked_body_id=NULL WHERE id=$1", [first.ship, port],
    );
    expect((await board(first)).selected?.stock).toEqual({});
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [port, first.id]);
    expect((await board(first)).selected?.canBrowse).toBe(false);
    await pool.query("INSERT INTO planet_shares(giver_id,guest_id,body_id,kind) VALUES($1,$2,$3,'planet')",
      [owner.id, first.id, port]);
    expect((await board(first)).selected).toMatchObject({ canBrowse: true, canTrade: false });
    await expect(postProposal(pool, first.id, {
      bodyId: port, shipId: first.ship, get: { kind: 'item', key: 'claim_rig', id },
      give: { kind: 'resource', key: 'ore', tons: 1 },
    })).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('requires explicit acceptance of a revised price, preserves expiry and moves just one displayed item', async () => {
    const id = await item();
    const other = await item();
    const request = {
      bodyId: port, shipId: first.ship, get: { kind: 'item' as const, key: 'claim_rig', id },
      give: { kind: 'resource' as const, key: 'ore', tons: 0.5 },
    };
    const proposal = await postProposal(pool, first.id, request);
    await expect(postProposal(pool, first.id, request)).rejects.toMatchObject({ code: 'not_available' });
    const answer = { id: proposal.id, revision: 0, action: 'accept' as const };
    await expect(answerProposal(pool, first.id, answer)).rejects.toMatchObject({ code: 'forbidden' });
    await answerProposal(pool, owner.id, {
      ...answer, action: 'counter', give: { ...request.give, tons: 1 },
    });
    await expect(answerProposal(pool, owner.id, answer)).rejects.toMatchObject({ code: 'not_available' });
    await expect(respondManualOffer(pool, owner.id, proposal.id, 'accept')).rejects.toMatchObject({ code: 'not_available' });
    const revised = (await board(first)).proposals.find((p) => p.id === proposal.id)!;
    expect(revised).toMatchObject({ counter: true, revision: 1, expiresAt: proposal.expires_at.toISOString() });
    await answerProposal(pool, first.id, { ...answer, revision: 1 });
    expect(await row('SELECT cargo,item_cargo FROM ships WHERE id=$1', [first.ship]))
      .toEqual({ cargo: { ore: 2 }, item_cargo: ['claim_rig'] });
    expect(await stock(port, 'ore')).toBeCloseTo(201);
    expect((await board(first)).selected?.assets.map((a) => a.id)).toEqual([other]);
  });

  it('checks both physical parcels again and preserves the offer across failed attempts', async () => {
    const id = await item('harvest_rig');
    await manifest(first, { ore: 2 }, ['junk_collector']);
    const proposal = await postProposal(pool, first.id, {
      bodyId: port, shipId: first.ship, get: { kind: 'item', id, key: 'harvest_rig' },
      give: { kind: 'item', key: 'junk_collector' },
    });
    const accept = () => answerProposal(pool, owner.id, { id: proposal.id, revision: 0, action: 'accept' });
    await manifest(first, { ore: 2 });
    await expect(accept()).rejects.toMatchObject({ code: 'insufficient_resources' });
    await manifest(first, { ore: 2 }, ['junk_collector']);
    await assignDisplay(pool, owner.id, { bodyId: port, kind: 'item', assetId: id, warehouseId: null });
    await expect(accept()).rejects.toMatchObject({ code: 'not_available' });
    await assignDisplay(pool, owner.id, { bodyId: port, kind: 'item', assetId: id, warehouseId: store });
    await accept();
    expect((await row('SELECT item_cargo FROM ships WHERE id=$1', [first.ship])).item_cargo).toEqual(['harvest_rig']);
    expect(await row('SELECT item_key,warehouse_id FROM planet_items WHERE body_id=$1', [port]))
      .toMatchObject({ item_key: 'junk_collector', warehouse_id: null });
  });

  it('publishes the ship’s current automatic orders only to its owner and supports disarming', async () => {
    const rule = { resource: 'carbon' as const, belowT: 1, buyT: 0.25 };
    const ownHold = async () => (await board(first)).ports.find((p) => p.id === port)?.ships.find((s) => s.id === first.ship);
    await expect(setAutoTrade(pool, owner.id, first.ship, [rule])).rejects.toMatchObject({ code: 'forbidden' });
    await setAutoTrade(pool, first.id, first.ship, [rule]);
    expect((await ownHold())?.autoTrade).toEqual([rule]);
    expect((await board(owner)).ports.flatMap((p) => p.ships)).not.toContainEqual(expect.objectContaining({ id: first.ship }));
    await expect(setAutoTrade(pool, first.id, first.ship, [rule, rule])).rejects.toMatchObject({ code: 'not_available' });
    expect((await ownHold())?.autoTrade).toEqual([rule]);
    await setAutoTrade(pool, first.id, first.ship, []);
    expect((await ownHold())?.autoTrade).toEqual([]);
  });

  it('shares quotas with the original dock form and rejects expired terms', async () => {
    const form = await createManualOffer(pool, first.id, port, {
      giveResource: 'ore', giveTons: 1, getResource: 'carbon', getTons: 1,
    });
    await expect(postProposal(pool, first.id, {
      bodyId: port, shipId: first.ship, get: { kind: 'resource', key: 'carbon', tons: 0.5 },
      give: { kind: 'resource', key: 'ore', tons: 0.2 },
    })).rejects.toMatchObject({ code: 'not_available' });
    await expect(answerProposal(pool, owner.id, {
      id: form.id, revision: 0, action: 'accept',
    }, Date.parse(form.expiresAt))).rejects.toMatchObject({ code: 'not_available' });
    expect((await row('SELECT status FROM manual_offers WHERE id=$1', [form.id])).status).toBe('expired');
  });
});

describe('Public sales, sealed custody and title transfer', () => {
  it('charges only a current bond, excludes parallel slot writers and enforces a per-asset cooldown', async () => {
    const id = await item();
    const lot = await asset(id);
    const input = {
      ...location(), kind: 'item' as const, assetId: id, resource: 'ore', reserveT: 1, bond: lot.bond,
    };
    const before = await stock(port, 'fuel_cells');
    await expect(createSale(pool, owner.id, { ...input, bond: lot.bond + 1 }))
      .rejects.toMatchObject({ code: 'not_available' });
    expect(await stock(port, 'fuel_cells')).toBe(before);
    const listing = await createSale(pool, owner.id, input);
    expect(await stock(port, 'fuel_cells')).toBeCloseTo(before - lot.bond, 5);
    await expect(setMarketSlot(pool, owner.id, port, market, 0, fixed)).rejects.toMatchObject({ code: 'not_available' });
    await expect(assertWarehouseClosable(pool, store)).rejects.toMatchObject({ code: 'not_available' });
    await expect(buy(owner, listing.id)).rejects.toMatchObject({ code: 'forbidden' });
    await withdrawSale(pool, owner.id, listing.id);
    expect((await asset(id)).relistAt).toBeTruthy();
    await expect(createSale(pool, owner.id, input)).rejects.toMatchObject({ code: 'not_available' });
    expect(await stock(port, 'fuel_cells')).toBeCloseTo(before - lot.bond, 5);
    expect(await row('SELECT id,warehouse_id FROM planet_items WHERE id=$1', [id])).toMatchObject({ warehouse_id: store });
  });

  it('returns an unbid hull, vehicle and item to a private room, keeping their identities', async () => {
    const room = await row(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
       VALUES($1,'warehouse',1,2,'active',0) RETURNING id`, [port],
    );
    const unit = await row(
      `INSERT INTO ground_units(body_id,owner_id,warehouse_id,unit_key,level,hp,status)
       VALUES($1,$2,$3,'turret_light',1,100,'stored') RETURNING id`, [port, owner.id, store],
    );
    const hull = await row(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,warehouse_id)
       SELECT $1,'cargo','s','Reed',x,y,'warehoused',id,$3 FROM bodies WHERE id=$2 RETURNING id`,
      [owner.id, port, store],
    );
    const ids = [await item(), unit.id, hull.id];
    for (const id of ids) {
      const offer = await sale(id, true);
      await close(offer.id);
      expect(await asset(id)).toMatchObject({ warehouseId: room.id, public: false });
    }
    // The berth journal follows the hull, as it does for a move by hand.
    const berth = await row("SELECT current_state FROM observation_intervals WHERE stream='storage' AND subject=$1", [hull.id]);
    expect(berth?.current_state).toMatchObject({ active: true, room: room.id });
    expect((await board(first)).selected?.assets).toEqual([]);
  });

  it('keeps unsold gear in personal pickup when only displays have room', async () => {
    await pool.query(
      `INSERT INTO planet_items(body_id,item_key)
       SELECT $1,'junk_collector' FROM generate_series(1,$2)`, [port, FREE_GROUND_BUFFER.items],
    );
    const original = await item();
    const listing = await sale(original, true);
    await close(listing.id);
    expect(await row('SELECT id FROM planet_items WHERE id=$1', [original])).toBeUndefined();
    const [parcel] = await localClaims(owner);
    expect(parcel).toMatchObject({ reason: 'unsold', parcel: { itemKey: 'claim_rig' } });
    expect((await board(first)).selected?.assets).toEqual([]);
    await expect(collectExchangeClaim(pool, owner.id, { claimId: parcel!.id })).rejects.toMatchObject({ code: 'not_available' });
    await pool.query("UPDATE buildings SET config='{}' WHERE id=$1", [store]);
    await collectExchangeClaim(pool, owner.id, { claimId: parcel!.id });
    expect(await asset(original)).toMatchObject({ warehouseId: store, public: false });
  });

  it('awards a simultaneous purchase once and keeps purchased gear safe until a physical pickup fits', async () => {
    const listing = await sale(await item());
    const results = await Promise.allSettled([buy(first, listing.id), buy(second, listing.id)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const winner = results[0]!.status === 'fulfilled' ? first : second;
    const loser = winner === first ? second : first;
    expect((await row('SELECT cargo FROM ships WHERE id=$1', [loser.ship])).cargo).toEqual({ ore: 3 });
    const [parcel] = await localClaims(winner);
    expect(parcel?.parcel).toEqual({ itemKey: 'claim_rig' });
    await expect(collectExchangeClaim(pool, loser.id, { claimId: parcel!.id, shipId: loser.ship }))
      .rejects.toMatchObject({ code: 'not_found' });
    await expect(collectExchangeClaim(pool, winner.id, { claimId: parcel!.id, shipId: winner.ship }))
      .rejects.toMatchObject({ code: 'not_available' });
    expect(await localClaims(winner)).toHaveLength(1);
    await manifest(winner, { ore: 2 });
    await collectExchangeClaim(pool, winner.id, { claimId: parcel!.id, shipId: winner.ship });
    expect((await row('SELECT item_cargo FROM ships WHERE id=$1', [winner.ship])).item_cargo).toEqual(['claim_rig']);
    await expect(collectExchangeClaim(pool, winner.id, { claimId: parcel!.id, shipId: winner.ship }))
      .rejects.toMatchObject({ code: 'not_found' });
    expect(await localClaims(owner)).toMatchObject([{ reason: 'proceeds', parcel: { resource: 'ore', tons: 0.5 } }]);
  });

  it('keeps bids private, charges only a raise, closes once, and conserves deposits across partial refunds', async () => {
    const baseline = await escrowOre();
    const listing = await sale(await item(), true);
    await bid(first, listing.id, 0.8);
    await expect(bid(first, listing.id, 0.7)).rejects.toMatchObject({ code: 'not_available' });
    expect(await bid(first, listing.id, 2)).toMatchObject({ debitT: 1.2 });
    expect((await row('SELECT cargo FROM ships WHERE id=$1', [first.ship])).cargo.ore).toBeCloseTo(1);
    expect((await board(owner)).selected?.listings[0]).toMatchObject({ myBidT: null, canCancel: false });
    expect((await board(second)).selected?.listings[0]?.myBidT).toBeNull();
    expect((await board(first)).selected?.listings[0]?.myBidT).toBe(2);
    await expect(withdrawSale(pool, owner.id, listing.id)).rejects.toMatchObject({ code: 'not_available' });
    await bid(second, listing.id, 1);
    expect(await escrowOre()).toBeCloseTo(baseline + 3);
    await close(listing.id, -1);
    expect((await board(first)).selected?.listings).toHaveLength(1);
    await close(listing.id);
    await close(listing.id);
    const sellerClaims = await localClaims(owner);
    expect(sellerClaims).toMatchObject([{ reason: 'proceeds', parcel: { resource: 'ore', tons: 1.05 } }]);
    expect(await localClaims(first)).toHaveLength(2);
    expect((await board(first)).history.find((l) => l.id === listing.id))
      .toMatchObject({ status: 'sold', won: true, paidT: 1.05, myBidT: 2 });
    expect(await escrowOre()).toBeCloseTo(baseline + 3);
    const [refund] = await localClaims(second);
    expect(refund).toMatchObject({ reason: 'refund', parcel: { resource: 'ore', tons: 1 } });
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES($1,$2,true)', [port, second.id]);
    await pool.query("UPDATE ships SET status='hovering',hover_body_id=$2,docked_body_id=NULL WHERE id=$1",
      [second.ship, port]);
    expect(await collectExchangeClaim(pool, second.id, {
      claimId: refund!.id, shipId: second.ship, tons: 0.25,
    })).toEqual({ remaining: 0.75 });
    expect(await escrowOre()).toBeCloseTo(baseline + 2.75);
    expect(await localClaims(second)).toMatchObject([{ parcel: { tons: 0.75 } }]);
    await collectExchangeClaim(pool, owner.id, { claimId: sellerClaims[0]!.id });
    expect(await stock(port, 'ore')).toBeCloseTo(201.05);
  });

  it('refunds a prohibited close and releases every outbound item before plunder, even under replay', async () => {
    const id = await item();
    const listing = await sale(id, true);
    await bid(first, listing.id, 1);
    const due = new Date(listing.endsAt!).toISOString().slice(0, 10);
    const previous = await row('SELECT tons FROM combat_receipts WHERE player_id=$1 AND utc_day=$2', [owner.id, due]);
    try {
      await pool.query(
        `INSERT INTO combat_receipts(player_id,utc_day,tons) VALUES($1,$2,100)
         ON CONFLICT(player_id,utc_day) DO UPDATE SET tons=100`, [owner.id, due],
      );
      await close(listing.id);
    } finally {
      if (previous) await pool.query('UPDATE combat_receipts SET tons=$3 WHERE player_id=$1 AND utc_day=$2',
        [owner.id, due, previous.tons]);
      else await pool.query('DELETE FROM combat_receipts WHERE player_id=$1 AND utc_day=$2', [owner.id, due]);
    }
    expect(await localClaims(first)).toMatchObject([{ reason: 'refund', parcel: { tons: 1 } }]);
    expect(await row('SELECT * FROM planet_items WHERE id=$1', [id])).toMatchObject({ warehouse_id: null });
    expect((await board(first)).selected?.assets.map(a => a.id)).not.toContain(id);
    const next = await item('junk_collector');
    const another = await sale(next, true);
    await bid(second, another.id, 1.5);
    await exchangeTransaction(pool, async (client) => {
      await voidExchangeAtPlanet(client, port, Date.now(), { nextOwner: second.id });
      const { rows } = await client.query('SELECT id FROM planet_items WHERE body_id=$1', [port]);
      expect(rows.map((r) => r.id).sort()).toEqual([id, next].sort());
    });
    await close(another.id);
    expect(await localClaims(second)).toMatchObject([{ reason: 'refund', parcel: { tons: 1.5 } }]);
    expect(await localClaims(owner)).toHaveLength(0);
  });

  it('returns an unbid lot on expiry and keeps bound or occupied characters out of escrow', async () => {
    const person = await row(
      `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,account_bound_until)
       VALUES('she',1,$1,'scientist','human','rare',now()+interval '1 day') RETURNING id`, [owner.id],
    );
    expect((await asset(person.id)).blocked).toBeTruthy();
    await expect(sale(person.id)).rejects.toMatchObject({ code: 'forbidden' });
    await pool.query('UPDATE npcs SET account_bound_until=NULL WHERE id=$1', [person.id]);
    const listing = await sale(person.id, true);
    expect((await row('SELECT owner_id FROM npcs WHERE id=$1', [person.id])).owner_id).toBeNull();
    await expect(assignBuildingPost(pool, owner.id, port, store, person.id)).rejects.toMatchObject({ code: 'not_found' });
    await close(listing.id);
    expect((await row('SELECT owner_id FROM npcs WHERE id=$1', [person.id])).owner_id).toBe(owner.id);
    expect((await board(owner)).history.find((l) => l.id === listing.id)?.status).toBe('unsold');
    await pool.query("UPDATE npcs SET bound_host_type='planet',bound_host_id=$2 WHERE id=$1", [person.id, port]);
    expect((await board(owner)).selected?.assets.some((a) => a.id === person.id)).toBe(false);
  });

  it('shows the gender and the face of a character on its card and delivers the same person', async () => {
    const person = await row(
      `INSERT INTO npcs(gender,face,owner_id,role,people,rarity)
       VALUES('androgynous',3,$1,'soldier','forged','epic') RETURNING id`, [owner.id],
    );
    const look = { gender: 'androgynous', face: 3 };
    expect((await asset(person.id)).npc).toMatchObject(look);
    const listing = await sale(person.id);
    expect((await board(first)).selected?.listings.find((l) => l.id === listing.id)?.lot.npc).toMatchObject(look);
    await buy(first, listing.id);
    expect(await row('SELECT owner_id,gender,face FROM npcs WHERE id=$1', [person.id])).toEqual({ owner_id: first.id, ...look });
  });

  it('releases eligible crew and keeps purchased hulls and units at the actual port', async () => {
    const ship = await row(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,warehouse_id)
       SELECT $1,'cargo','s','Copper Gull',x,y,'warehoused',$2,$3 FROM bodies WHERE id=$2 RETURNING id`,
      [owner.id, port, store],
    );
    const pilot = await row(
      `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,bound_host_type,bound_host_id,account_bound_until)
       VALUES('she',1,$1,'pilot','human','common','ship',$2,now()+interval '2 days') RETURNING id`, [owner.id, ship.id],
    );
    await expect(sale(ship.id)).rejects.toMatchObject({ code: 'forbidden' });
    await pool.query('UPDATE npcs SET account_bound_until=NULL WHERE id=$1', [pilot.id]);
    const listing = await sale(ship.id);
    expect(await row('SELECT owner_id,bound_host_id FROM npcs WHERE id=$1', [pilot.id]))
      .toEqual({ owner_id: owner.id, bound_host_id: null });
    await expect(assertShipUnlisted(pool, ship.id)).rejects.toMatchObject({ code: 'not_available' });
    await buy(first, listing.id);
    expect(await row('SELECT owner_id,status,docked_body_id FROM ships WHERE id=$1', [ship.id]))
      .toEqual({ owner_id: first.id, status: 'warehoused', docked_body_id: port });
    expect(await canLaunchPurchase(pool, ship.id, first.id, port)).toBe(true);
    const unit = await row(
      `INSERT INTO ground_units(owner_id,body_id,warehouse_id,unit_key,level,hp)
       VALUES($1,$2,$3,'turret_light',1,100) RETURNING id`, [owner.id, port, store],
    );
    const auction = await sale(unit.id, true);
    await expect(assertUnitUnlisted(pool, unit.id)).rejects.toMatchObject({ code: 'not_available' });
    await bid(second, auction.id, 1);
    await close(auction.id);
    expect(await row('SELECT owner_id,status,body_id FROM ground_units WHERE id=$1', [unit.id]))
      .toEqual({ owner_id: second.id, status: 'stored', body_id: port });
    expect(await canLaunchPurchase(pool, unit.id, second.id, port, 'unit')).toBe(true);
  });

  it.each([-1,0,1])('checks climate rights when selling a planet at expiry plus %i ms',async offset=>{
    const {id:building}=await row(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
      VALUES($1,'terraformer',1,2,'active',0) RETURNING id`,[port])
    const due=new Date(Date.now()+60000)
    await pool.query(`INSERT INTO terraform_cycles(body_id,building_id,owner_id,grade,started_at,due_at)
       VALUES($1,$2,$3,'B',now(),$4)`,[port,building,owner.id,due])
    const listing=await sale(port)
    await buyOrBid(pool,first.id,{listingId:listing.id,shipId:first.ship,action:'buy',amountT:.5},due.getTime()+offset)
    expect(await row('SELECT owner_id,quality,terraformed_at FROM bodies WHERE id=$1',[port]))
      .toEqual({owner_id:first.id,quality:offset<0?'B':'A',terraformed_at:offset<0?null:due})
    expect((await pool.query('SELECT FROM terraform_cycles WHERE body_id=$1',[port])).rows).toHaveLength(0)
  })
  it.each([1, 3600])('transfers suspended works and reserved crews to the buyer at ×%i', async timeScale => {
    const deployed = config.TIME_SCALE;
    try {
      config.TIME_SCALE = timeScale;
      await pool.query('UPDATE bodies SET population=2000 WHERE id=$1', [port]);
      await staffServices(pool, port);
      await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'depot') ON CONFLICT DO NOTHING", [port]);
      const open = async (tile: number) => {
        const { buildingId } = await placeBuilding(pool, owner.id, port, 'depot', tile, { timeScale, workers: 4 });
        return (await row('SELECT id FROM works WHERE building_id=$1', [buildingId])).id;
      };
      const a = await open(8), b = await open(9);
      await commandWork(pool, owner.id, port, a, { action: 'suspend' });
      const saved = await row('SELECT done_ms,state,workers FROM works WHERE id=$1', [a]);
      const offer = await sale(port);
      const disclosure = (await board(first)).selected?.listings.find(item => item.id === offer.id)?.lot.planet;
      expect(disclosure).toBeDefined();
      for (const key of PREFABRICATION) expect(JSON.stringify(disclosure)).not.toContain(key);
      await buy(first, offer.id);
      expect(await row('SELECT done_ms,state,workers FROM works WHERE id=$1', [a])).toEqual(saved);
      // The new owner keeps the suspension, not the crew of the seller (O5.42).
      expect(await row('SELECT requested_workers FROM works WHERE id=$1', [a])).toEqual({ requested_workers: 0 });
      expect(await row('SELECT workers FROM works WHERE id=$1', [b])).toEqual({ workers: 4 });
      await expect(commandWork(pool, owner.id, port, a, { action: 'resume' })).rejects.toMatchObject({ code: 'forbidden' });
      expect(await commandWork(pool, first.id, port, b, { action: 'workers', workers: 0 })).toMatchObject({ workers: 0 });
      expect(await commandWork(pool, first.id, port, a, { action: 'resume' })).toMatchObject({ state: 'running', workers: 0 });
    } finally { config.TIME_SCALE = deployed; }
  });

  it.each([1, 3600])('sells the world with its Autonomous Generic Mine and last instant change at ×%i', async speed => {
    const deployed = config.TIME_SCALE;
    try {
      config.TIME_SCALE = speed;
      const mine = await row(`INSERT INTO buildings(body_id,key,level,status,recipe,tile_index,run_pct,config)
        VALUES($1,'mine',3,'active','generic_mine',8,60,'{"investedPaid":{"ore":128,"carbon":24,"silicon":24}}')
        RETURNING id`, [port]);
      const used = Date.now();
      await pool.query(`UPDATE bodies SET config=config || jsonb_build_object('lastInstantRetoolMs',$2::bigint)
        WHERE id=$1`, [port, used]);
      await buy(first, (await sale(port)).id);
      expect(await row(`SELECT w.owner_id, w.config AS world, b.recipe, b.level, b.run_pct, b.workforce, b.config FROM buildings b
        JOIN bodies w ON w.id=b.body_id WHERE b.id=$1`, [mine.id])).toMatchObject({
        owner_id: first.id, world: { lastInstantRetoolMs: used }, recipe: 'generic_mine', level: 3, run_pct: 60, workforce: 0,
        config: { investedPaid: { ore: 128, carbon: 24, silicon: 24 } },
      });
    } finally { config.TIME_SCALE = deployed; }
  });

  it('transfers qualified specialists on a sale and ends the seller’s class and its flow', async () => {
    await pool.query(`INSERT INTO buildings(body_id,key,level,status,tile_index,workforce)
      VALUES($1,'residential',1,'active',8,0)`, [port]);
    await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
      VALUES($1,'water',20,now()), ($1,'food_2',20,now())`, [port]);
    await pool.query(`UPDATE bodies SET trades='{"active":{"engineer":3}}' WHERE id=$1`, [port]);
    const target = { civilian: 0, engineer: 100, medic: 0, official: 0, soldier: 0 };
    await orderTrades(pool, owner.id, port, target);
    await exchangeTransaction(pool, c => popDaily(c, { kind: 'pop_daily', payload: { bodyId: port },
      id: '0', dueAt: new Date() } as never));
    const before = await planetDetail(pool, owner.id, port);
    expect(before.peoples.trades.active!.engineer).toBeGreaterThan(0);
    expect(before.peoples.trades.training!.engineer).toBeGreaterThan(0);
    expect(before.ledger.food_2!.used.some(line => line.source.kind === 'training')).toBe(true);
    await buy(first, (await sale(port)).id);
    const sold = await planetDetail(pool, first.id, port);
    expect(sold.peoples.trades.active).toEqual(before.peoples.trades.active);
    expect(sold.peoples.trades.training).toBeUndefined();
    expect(sold.peoples.trades.target).toBeUndefined();
    expect(sold.ledger.food_2!.used.some(line => line.source.kind === 'training')).toBe(false);
    expect((await row('SELECT config FROM bodies WHERE id=$1', [port])).config?.school).toBeUndefined();
    await expect(orderTrades(pool, owner.id, port, target)).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('requires the world name, blocks starter sales, discloses the mask and transfers governors with population', async () => {
    const person = await row(
      `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,bound_host_type,bound_host_id)
       VALUES('she',1,$1,'merchant','human','epic','planet',$2) RETURNING id`, [owner.id, port],
    );
    await pool.query("INSERT INTO deposits(body_id,resource,initial_t,amount_t) VALUES($1,'carbon',200,100)", [port]);
    const peoples = { forged: { children: 0, actives: 20, seniors: 5 }, vess: { children: 0, actives: 30, seniors: 0 } };
    await pool.query('UPDATE bodies SET pop_seniors=10,peoples=$2,chassis_order=9 WHERE id=$1', [port, peoples]);
    // A farm goes with the world, each of its lines as the seller left it.
    const lines = [{ recipe: 'food_2', on: false }, { recipe: 'food_1', on: true }];
    const farm = await row(`INSERT INTO buildings(body_id,key,level,status,recipe,lines,tile_index)
      VALUES($1,'farm',2,'active','food_2',$2,9) RETURNING id`, [port, JSON.stringify(lines)]);
    const keeper = await row(`INSERT INTO npcs(gender,face,owner_id,role,people,rarity)
      VALUES('he',2,$1,'scientist','human','rare') RETURNING id`, [owner.id]);
    await assignBuildingPost(pool, owner.id, port, farm.id, keeper.id);
    await pool.query("UPDATE npcs SET account_bound_until=now()+interval '1 day' WHERE id=$1", [keeper.id]);
    expect((await asset(port)).blocked).toBeTruthy();
    await pool.query('UPDATE npcs SET account_bound_until=NULL WHERE id=$1', [keeper.id]);
    const lot = await asset(port);
    expect(lot.planet?.deposits).toEqual(['carbon']);
    expect(lot.planet?.governors).toEqual(['mercantile']);
    expect(lot.planet?.allowed.length).toBeGreaterThan(0);
    await expect(sale(owner.home)).rejects.toMatchObject({ code: 'not_available' });
    await expect(createSale(pool, owner.id, {
      ...location(), kind: 'planet', assetId: port, resource: 'ore', reserveT: 0.5,
      bond: lot.bond, confirmedName: dock.slice(1),
    })).rejects.toMatchObject({ code: 'not_available' });
    await setMarketSlot(pool, owner.id, port, market, 1, fixed);
    const listing = await sale(port);
    expect((await board(first)).selected?.listings[0]?.lot.planet).toEqual(lot.planet);
    // The old owner is still in orbit, drawing fuel from the world.
    await pool.query(
      `UPDATE ships SET status='hovering',docked_body_id=NULL,docked_at=NULL,
        hover_body_id=$2,fuel_rate_u_per_day=0 WHERE id=$1`, [owner.ship, port],
    );
    await buy(first, listing.id);
    const orbit = await row('SELECT owner_id,hover_body_id,fuel_rate_u_per_day FROM ships WHERE id=$1', [owner.ship]);
    expect(orbit).toMatchObject({ owner_id: owner.id, hover_body_id: port });
    expect(Number(orbit.fuel_rate_u_per_day)).toBeLessThan(0);
    expect(await row('SELECT owner_id,population,free_colonizer_granted FROM bodies WHERE id=$1', [port]))
      .toEqual({ owner_id: first.id, population: 100, free_colonizer_granted: true });
    expect(await row('SELECT recipe,lines FROM buildings WHERE id=$1', [farm.id])).toEqual({ recipe: 'food_2', lines });
    // The residents are the same people. The orders of the seller are gone.
    expect(await row('SELECT peoples,chassis_order FROM bodies WHERE id=$1', [port])).toEqual({ peoples, chassis_order: 0 });
    expect((await row('SELECT owner_id FROM npcs WHERE id=$1', [person.id])).owner_id).toBe(first.id);
    expect(await row('SELECT owner_id,building_id FROM npcs WHERE id=$1', [keeper.id]))
      .toEqual({ owner_id: first.id, building_id: farm.id });
    expect((await board(first)).selected?.markets[0]?.slots[1]).toBeNull();
    expect((await board(first)).selected?.publicWarehouse).toBe(false);
    expect(await localClaims(owner)).toMatchObject([{ reason: 'proceeds' }]);
  });

  it('voids a poisoned planet at close even if a different governor is installed legally', async () => {
    const listing = await sale(port, true);
    await bid(first, listing.id, 1);
    await pool.query(
      `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,bound_host_type,bound_host_id)
       VALUES('she',1,$1,'merchant','human','rare','planet',$2)`, [owner.id, port],
    );
    await close(listing.id);
    expect((await row('SELECT owner_id FROM bodies WHERE id=$1', [port])).owner_id).toBe(owner.id);
    expect(await localClaims(first)).toMatchObject([{ reason: 'refund', parcel: { tons: 1 } }]);
    expect(await localClaims(owner)).toHaveLength(0);
  });
});

describe('Orders, volume authority, matching liquidity and recovery', () => {
  it('requires the named hospitality payment and product under the port lock', async () => {
    await pool.query(
      `INSERT INTO npcs(gender,face,owner_id,role,people,rarity,bound_host_type,bound_host_id)
       VALUES('she',1,$1,'merchant','human','rare','planet',$2)`, [owner.id, port],
    );
    await pool.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,as_of)
       VALUES($1,'water',30,now()), ($1,'oxygen',30,now())`, [port],
    );
    const terms = { sell: 'water', want: 'ore', price: 1, keepFloorT: 25 } as const;
    await setInnateOffers(pool, owner.id, port, [terms]);
    const old = (await board(first)).selected?.hospitality?.[0];
    expect(old?.sell).toBe('water');
    const order = { bodyId: port, shipId: first.ship, offerIndex: 0, buyT: 1 };
    const quote = { sell: 'water', want: 'ore', maxT: 1 };
    const send = (payload: unknown) => server.inject({
      method: 'POST', url: '/exchange/supply', headers: { cookie: first.cookie }, payload: payload as object,
    });
    expect((await send(order)).statusCode).toBe(400);
    for (const offered of [{ ...terms, sell: 'oxygen' as const }, { ...terms, price: 2 },
      { ...terms, want: 'carbon' as const }]) {
      await setInnateOffers(pool, owner.id, port, [offered]);
      const refused = await send({ ...order, expected: quote });
      expect(refused.statusCode).toBeGreaterThanOrEqual(400);
      expect(refused.statusCode).toBeLessThan(500);
      expect(refused.json().message).toContain('price or pair');
      expect((await row('SELECT cargo FROM ships WHERE id=$1', [first.ship])).cargo).toEqual({ ore: 3 });
    }
    await setInnateOffers(pool, owner.id, port, [terms]);
    const allowance=async()=>(await server.inject({method:'GET',url:'/exchange/allowance',headers:{cookie:first.cookie}})).json();
    const before=await allowance();
    const allowed = await send({ ...order, expected: quote });
    const after=await allowance();
    expect(after.protected).toBe(false);
    if(before.utcDay===after.utcDay)expect(after.remainingT).toBeCloseTo(before.remainingT-1,8);
    expect(allowed.statusCode).toBe(200);
    expect(allowed.json()).toMatchObject({ boughtT: 1, paidT: 1, paidResource: 'ore' });
    expect((await row('SELECT cargo FROM ships WHERE id=$1', [first.ship])).cargo).toEqual({ ore: 2, water: 1 });
  });

  it('rejects stale proportional quotes and keeps visitor balances retrievable after departure', async () => {
    await seedAmmPool(pool, owner.id, port, market, 0,
      { ...baseTerms, x: 'ore', y: 'carbon', depositX: 10, depositY: 10 });
    await amendMarket(pool, owner.id, { ...location(), action: 'terms', acceptsVisitors: true, terms: baseTerms });
    await manifest(first, { ore: 1, carbon: 1 });
    const add = { ...location(), action: 'add' as const, tonsX: 1, shipId: first.ship };
    const expected = { x: 'ore', y: 'carbon', maxY: 1 };
    await expect(changeLiquidity(pool, first.id, { ...add, expected: { ...expected, maxY: 0.9 } }))
      .rejects.toMatchObject({ code: 'not_available' });
    await expect(changeLiquidity(pool, first.id, { ...add, expected: { ...expected, y: 'gold' } }))
      .rejects.toMatchObject({ code: 'not_available' });
    expect((await row('SELECT cargo FROM ships WHERE id=$1', [first.ship])).cargo).toEqual({ ore: 1, carbon: 1 });
    await changeLiquidity(pool, first.id, { ...add, expected });
    await pool.query('UPDATE ships SET docked_body_id=$2 WHERE id=$1', [first.ship, first.home]);
    const remote = (await board(first)).selected;
    expect(remote).toMatchObject({ canTrade: false, stock: {}, assets: [], markets: [], listings: [] });
    const withdrawal = { ...location(), action: 'remove' as const, pct: 100 };
    await expect(changeLiquidity(pool, first.id, { ...withdrawal,
      expected: { x: 'ore', y: 'carbon', minX: 1.5, minY: 1 },
    })).rejects.toMatchObject({ code: 'not_available' });
    expect(await localClaims(first)).toHaveLength(0);
    await changeLiquidity(pool, first.id, { ...withdrawal, expected: { x: 'ore', y: 'carbon', minX: 1, minY: 1 } });
    expect(await localClaims(first)).toHaveLength(2);
  });

  it('prevents a pair change through a slot reset and refuses a stale quote without touching either balance', async () => {
    const time = Date.now();
    await setMarketSlot(pool, owner.id, port, market, 0, fixed, { nowMs: time });
    await amendMarket(pool, owner.id, { ...location(), action: 'close' });
    await expect(setMarketSlot(pool, owner.id, port, market, 0,
      { ...fixed, get: 'fuel_cells' }, { nowMs: time + 1 })).rejects.toMatchObject({ code: 'not_available' });
    await setMarketSlot(pool, owner.id, port, market, 0,
      { ...fixed, rate: 0.5 }, { nowMs: time + REPRICE_MIN_INTERVAL_MS });
    await expect(executeSwap(pool, first.id, {
      action: 'fixed', slotIndex: 0, marketId: market, shipId: first.ship, giveT: 1,
      expected: { give: 'ore', get: 'carbon', minimumT: 1 },
    })).rejects.toMatchObject({ code: 'not_available' });
    expect(await stock(port, 'ore')).toBe(200);
    expect((await row('SELECT cargo FROM ships WHERE id=$1', [first.ship])).cargo).toEqual({ ore: 3 });
  });

  /** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §3 | docs/OVERHAUL.md §O6.2 */
  it('restores daily throughput after one game day and leaves the lifetime counter intact', async () => {
    const now = Date.now();
    // A day needs enough residents for the crews: nobody works twice (DESIGN_GUIDE §3.4.1).
    await pool.query('UPDATE bodies SET population=1000 WHERE id=$1', [port]);
    await staffServices(pool, port);
    const day = Math.ceil(gameDaysToRealMs(1, config.TIME_SCALE));
    await setMarketSlot(pool, owner.id, port, market, 0,
      { ...fixed, dailyLimitT: 1, absoluteLimitT: 2 }, { nowMs: now });
    const input = {
      action: 'fixed' as const, slotIndex: 0, marketId: market, shipId: first.ship, giveT: 1,
      expected: { give: 'ore', get: 'carbon', minimumT: 1 },
    };
    await executeSwap(pool, first.id, input, now);
    await expect(executeSwap(pool, first.id, input, now + Math.floor(day / 2)))
      .rejects.toMatchObject({ code: 'not_available' });
    await executeSwap(pool, first.id, input, now + day + 1);
    const later = (await exchangeBoard(pool, first.id, port, now + day * 2 + 2)).selected!;
    expect(later.markets[0]?.slots[0]).toMatchObject({ dailyT: 0, lifetimeT: 2 });
    await expect(executeSwap(pool, first.id, input, now + day * 2 + 2))
      .rejects.toMatchObject({ code: 'not_available' });
  });

  it('enforces access and receives the district multiplier only on the daily cap', async () => {
    await pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
       VALUES($1,'commerce_district',2,2,'active',0),($1,'casino',1,3,'active',0)`, [port],
    );
    await setMarketSlot(pool, owner.id, port, market, 0, {
      ...fixed, dailyLimitT: 1, absoluteLimitT: 1.5, whitelist: [first.id],
    });
    const visitor = (await board(second)).selected!;
    expect(visitor.dailyMultiplier).toBe(2);
    expect(visitor.markets[0]?.slots[0]).toMatchObject({ available: false, whitelist: [], stockT: null });
    expect((await board(first)).selected?.markets[0]?.slots[0]).toMatchObject({
      available: true, whitelist: [], stockT: expect.any(Number)
    });
    await expect(executeTrade(pool, second.id, market, 0, second.ship, 1)).rejects.toMatchObject({ code: 'forbidden' });
    await manifest(first, { ore: 1.5 });
    await executeTrade(pool, first.id, market, 0, first.ship, 1.5);
    await manifest(first, { ore: 1 });
    await expect(executeTrade(pool, first.id, market, 0, first.ship, 0.1))
      .rejects.toMatchObject({ code: 'not_available' });
    await seedAmmPool(pool, owner.id, port, market, 1, {
      ...baseTerms, x: 'ore', y: 'carbon', depositX: 10, depositY: 10,
    });
    expect((await board(first)).selected?.markets[0]?.slots[1]).toMatchObject({ houseBp: 26.25 });
  });

  it('charges containers for packed units and partial tonnes and honours an installed cargo net', async () => {
    await manifest(first, { ore: 2 });
    const unit = await row(
      `INSERT INTO ground_units(owner_id,ship_id,unit_key,level,hp,status)
       VALUES($1,$2,'turret_light',1,100,'cargo') RETURNING id`, [first.id, first.ship],
    );
    try {
      await setMarketSlot(pool, owner.id, port, market, 0, fixed);
      await expect(executeTrade(pool, first.id, market, 0, first.ship, 0.5)).rejects.toMatchObject({ code: 'not_available' });
      await pool.query(`UPDATE ships SET accessories='["cargo_netting"]' WHERE id=$1`, [first.ship]);
      await executeTrade(pool, first.id, market, 0, first.ship, 0.5);
      expect((await row('SELECT cargo FROM ships WHERE id=$1', [first.ship])).cargo).toEqual({ ore: 1.5, carbon: 0.5 });
    } finally {
      await pool.query('DELETE FROM ground_units WHERE id=$1', [unit.id]);
      await pool.query("UPDATE ships SET accessories='[]' WHERE id=$1", [first.ship]);
    }
  });

  it('preserves a visitor lien through a title transfer and permits exit after a landing ban', async () => {
    await seedAmmPool(pool, owner.id, port, market, 0, {
      ...baseTerms, x: 'ore', y: 'carbon', depositX: 10, depositY: 10,
    });
    await manifest(first, { ore: 1, carbon: 1 });
    const add = { ...location(), action: 'add' as const, tonsX: 1, shipId: first.ship };
    await expect(changeLiquidity(pool, first.id, add)).rejects.toMatchObject({ code: 'forbidden' });
    await amendMarket(pool, owner.id, { ...location(), action: 'terms', acceptsVisitors: true, terms: baseTerms });
    await changeLiquidity(pool, first.id, add);
    expect((await board(first)).positions.find((p) => p.bodyId === port)?.share).toBeCloseTo(1 / 11);
    const listing = await sale(port, false, 1);
    await buy(second, listing.id);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,banned) VALUES($1,$2,true)', [port, first.id]);
    await expect(changeLiquidity(pool, second.id, { ...location(), action: 'remove', pct: 100 }))
      .rejects.toMatchObject({ code: 'forbidden' });
    await changeLiquidity(pool, first.id, { ...location(), action: 'remove', pct: 100 });
    const claims = await localClaims(first);
    expect(claims).toHaveLength(2);
    expect(claims).toEqual(expect.arrayContaining([
      expect.objectContaining({ reason: 'liquidity', parcel: { resource: 'ore', tons: 1 } }),
      expect.objectContaining({ reason: 'liquidity', parcel: { resource: 'carbon', tons: 1 } }),
    ]));
    expect((await board(first)).positions.some((p) => p.bodyId === port)).toBe(false);
    await exchangeTransaction(pool, (client) => voidExchangeBuilding(client, market, Date.now()));
    expect((await localClaims(owner)).filter((q) => q.reason === 'market_closed')).toHaveLength(2);
  });

  it('collects a parcel away from its port only after annihilation, only on an owned world', async () => {
    await exchangeTransaction(pool, (client) =>
      grantExchangeClaim(client, port, first.id, { resource: 'ore', tons: 0.5 }, 'plunder', Date.now()));
    const [parcel] = await localClaims(first);
    const collect = (targetBodyId: string) => collectExchangeClaim(pool, first.id, { claimId: parcel!.id, targetBodyId });
    await expect(collect(first.home)).rejects.toMatchObject({ code: 'forbidden' });
    await exchangeTransaction(pool, async (client) => {
      await voidExchangeAtPlanet(client, port, Date.now(), { annihilated: true });
      await client.query(`UPDATE bodies SET owner_id=NULL,config='{"annihilated":true}' WHERE id=$1`, [port]);
    });
    await expect(collect(owner.home)).rejects.toMatchObject({ code: 'forbidden' });
    const before = await stock(first.home, 'ore');
    await collect(first.home);
    expect(await stock(first.home, 'ore')).toBeCloseTo(before + 0.5, 2);
    expect(await localClaims(first)).toHaveLength(0);
  });
});

/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/§6 | docs/SCHEMA.md §071_exchange_manifest | docs/MASTER_PLAN.md §W6 */
describe('The relisting interval follows a physical item', () => {
  const passenger = async (shipId: string) => row(
    'SELECT item_cargo, item_cargo_ids, accessory_ids FROM ships WHERE id=$1', [shipId],
  );
  const show = (assetId: string) => assignDisplay(pool, owner.id,
    { bodyId: port, warehouseId: store, assetId, kind: 'item' });

  it('permits a recovery into the last private ground place without a warehouse and protects the overflow', async () => {
    await pool.query('DELETE FROM buildings WHERE id=$1', [store]);
    await pool.query(
      `INSERT INTO planet_items(body_id,item_key)
       SELECT $1,'junk_collector' FROM generate_series(1,$2)`, [port, FREE_GROUND_BUFFER.items - 1],
    );
    for (const itemKey of ['claim_rig', 'harvest_rig']) {
      await exchangeTransaction(pool, (c) =>
        grantExchangeClaim(c, port, owner.id, { itemKey, itemId: randomUUID() }, 'plunder', Date.now()));
    }
    const [available, waiting] = await localClaims(owner);
    await collectExchangeClaim(pool, owner.id, { claimId: available!.id });
    await expect(collectExchangeClaim(pool, owner.id, { claimId: waiting!.id }))
      .rejects.toMatchObject({ code: 'not_available' });
    expect((await localClaims(owner)).map((c) => c.id)).toEqual([waiting!.id]);
    const loose = (await board(owner)).selected!.assets.filter((a) => a.kind === 'item');
    expect(loose).toHaveLength(FREE_GROUND_BUFFER.items);
    expect(loose.every((a) => !a.public)).toBe(true);
    expect((await board(first)).selected?.assets).toHaveLength(0);
  });

  it('reserves the final place for manufacturing while a recovered item waits safely in Claims', async () => {
    await pool.query("UPDATE buildings SET config='{}' WHERE id=$1", [store]);
    await pool.query(
      `INSERT INTO planet_items(body_id,item_key,warehouse_id)
       SELECT $1,'junk_collector',CASE WHEN i < $3 THEN NULL ELSE $4::uuid END
       FROM generate_series(1,$2) i`, [port, planetItemCapacity([1]) - 1, FREE_GROUND_BUFFER.items, store],
    );
    const job = await row(
      `INSERT INTO events(kind,due_at,payload) VALUES('item_fabricated',now()+interval '1 hour',
          jsonb_build_object('bodyId',$1::uuid,'itemKey','claim_rig')) RETURNING id`, [port],
    );
    const itemId = randomUUID();
    await exchangeTransaction(pool, (c) =>
      grantExchangeClaim(c, port, owner.id, { itemKey: 'harvest_rig', itemId }, 'plunder', Date.now()));
    const collect = async () => collectExchangeClaim(pool, owner.id, { claimId: (await localClaims(owner))[0]!.id });
    await expect(collect()).rejects.toMatchObject({ code: 'not_available' });
    expect(await localClaims(owner)).toHaveLength(1);
    // Cancel the test reservation. The same personal parcel now fits.
    await pool.query('DELETE FROM events WHERE id=$1', [job.id]);
    await collect();
    expect(await localClaims(owner)).toHaveLength(0);
    expect(await row('SELECT id,item_key FROM planet_items WHERE id=$1', [itemId]))
      .toEqual({ id: itemId, item_key: 'harvest_rig' });
  });

  it('distinguishes identical copies on loading and unloading, even after a withdrawn listing', async () => {
    await manifest(owner, {});
    const original = await item();
    const listing = await sale(original);
    await withdrawSale(pool, owner.id, listing.id);
    const locked = (await asset(original)).relistAt;
    expect(locked).toBeTruthy();
    await loadItemCargo(pool, owner.id, owner.ship, 'claim_rig');
    const duplicate = await item();
    await loadItemCargo(pool, owner.id, owner.ship, 'claim_rig');
    expect((await passenger(owner.ship)).item_cargo_ids).toEqual([original, duplicate]);
    await unloadItemCargo(pool, owner.id, owner.ship, 'claim_rig');
    expect((await passenger(owner.ship)).item_cargo_ids).toEqual([duplicate]);
    await show(original);
    expect((await asset(original)).relistAt).toBe(locked);
    await expect(sale(original)).rejects.toMatchObject({ code: 'not_available' });
    await unloadItemCargo(pool, owner.id, owner.ship, 'claim_rig');
    await show(duplicate);
    expect((await asset(duplicate)).relistAt).toBeNull();
    expect((await sale(duplicate)).id).toBeTruthy();
    expect((await passenger(owner.ship)).item_cargo_ids).toEqual([]);
  });

  it.each(['junk_collector','plan_mine'])('preserves both IDs on an item-for-item barter after a buy-now pickup and a failed pickup of %s', async (sold) => {
    const original = await item(sold);
    const next = await item('claim_rig');
    const saleId = (await sale(original)).id;
    await buy(first, saleId);
    const claim = (await localClaims(first))[0]!;
    const pick = () => collectExchangeClaim(pool, first.id, { claimId: claim.id, shipId: first.ship });
    await expect(pick()).rejects.toMatchObject({ code: 'not_available' });
    expect((await passenger(first.ship)).item_cargo_ids).toEqual([]);
    await manifest(first, { ore: 2 });
    await pick();
    expect(await passenger(first.ship)).toMatchObject({ item_cargo: [sold], item_cargo_ids: [original] });
    const deck = (await board(first)).ports.find((p) => p.id === port)!;
    expect(JSON.stringify(deck.ships)).not.toContain(original);
    const proposal = await postProposal(pool, first.id, {
      bodyId: port, shipId: first.ship,
      get: { kind: 'item', id: next, key: 'claim_rig' }, give: { kind: 'item', key: sold },
    });
    await answerProposal(pool, owner.id, { id: proposal.id, revision: 0, action: 'accept' });
    expect(await passenger(first.ship)).toMatchObject({ item_cargo: ['claim_rig'], item_cargo_ids: [next] });
    expect(await row('SELECT id,warehouse_id FROM planet_items WHERE body_id=$1', [port]))
      .toEqual({ id: original, warehouse_id: null });
    await show(original);
    await expect(sale(original)).rejects.toMatchObject({ code: 'not_available' });
  });

  it('keeps Crusader-born copies in FIFO order and returns the original fitted copy at both workshops', async () => {
    const key = 'cargo_netting';
    const original = await item(key);
    const ship = (await row(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,
                         fuel,engine_type,accessories,cargo)
       SELECT $1,'cargo','s','Skiff',x,y,'docked',id,'{"cold":30}','cold','[]','{}' FROM bodies
       WHERE id=$2 RETURNING id`, [owner.id, port],
    )).id as string;
    const host = (await row(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,engine_type,crusader_stock,
                         crusader_infra,crusader_items,cargo)
       SELECT $1,'combat','l','Carrier',x,y,'idle','{"cold":400}','cold','{"steel_l":400}',
              '{"residential":3}', '{"cargo_netting":1}', '{}' FROM bodies WHERE id=$2 RETURNING id`,
      [owner.id, port],
    )).id as string;
    await loadItemCargo(pool, owner.id, ship, key);
    await pool.query('UPDATE ships SET docked_body_id=NULL,follow_ship_id=$2 WHERE id=$1', [ship, host]);
    await unloadItemCargo(pool, owner.id, ship, key);
    expect((await row('SELECT crusader_item_ids FROM ships WHERE id=$1', [host])).crusader_item_ids)
      .toEqual({ [key]: [null, original] });
    await loadItemCargo(pool, owner.id, ship, key);
    expect((await passenger(ship)).item_cargo_ids).toEqual([null]);

    const finish = async (kind: 'item_installed' | 'item_uninstalled', dueAt: Date) => {
      const queued = await row(
        `SELECT id,payload FROM events WHERE kind=$1 AND payload->>'shipId'=$2 AND due_at=$3`, [kind, ship, dueAt],
      );
      const handler = kind === 'item_installed' ? itemInstalled : itemUninstalled;
      await exchangeTransaction(pool, (c) => handler(c, { id: queued.id, payload: queued.payload, kind, dueAt }));
    };
    const roundTrip = async (nowMs: number) => {
      const fitted = await installGear(pool, owner.id, ship, key, { nowMs });
      await finish('item_installed', fitted.completesAt);
      expect((await passenger(ship)).accessory_ids).toEqual({ [key]: original });
      const removed = await uninstallGear(pool, owner.id, ship, key, { nowMs: fitted.completesAt.getTime() });
      await finish('item_uninstalled', removed.completesAt);
      expect((await passenger(ship)).accessory_ids).toEqual({});
      return removed.completesAt.getTime();
    };
    const firstRefit = await roundTrip(Date.now());
    await loadItemCargo(pool, owner.id, ship, key);
    expect((await passenger(ship)).item_cargo_ids).toEqual([null, original]);
    expect((await row('SELECT crusader_item_ids FROM ships WHERE id=$1', [host])).crusader_item_ids).toEqual({});
    // Queue the old anonymous copy at the carrier so the next world refit
    // has exactly one local copy to consume.
    await unloadItemCargo(pool, owner.id, ship, key);
    await pool.query('UPDATE ships SET docked_body_id=$2,follow_ship_id=NULL WHERE id=$1', [ship, port]);
    await unloadItemCargo(pool, owner.id, ship, key);
    await pool.query("UPDATE ships SET status='warehoused' WHERE id=$1", [ship]);
    await pool.query("INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'steel_l',10,now())", [port]);
    await roundTrip(firstRefit + 1);
    expect(await row('SELECT id,item_key FROM planet_items WHERE body_id=$1', [port]))
      .toEqual({ id: original, item_key: key });
  });
});

describe('Physical stores inside a supernova',()=>{
 it('uses the host position, returns bids, consumes the displayed article and leaves neutral claims intact on replay',async()=>{
   const before=await row("SELECT x,y FROM bodies WHERE id=$1",[owner.home])
   // The existing fixture ports share coordinates, move just this one.
   const x=Number(before.x), y=Number(before.y)
   await pool.query('UPDATE bodies SET x=$2,y=$3 WHERE id=$1',[port,x,y+39])
   const {id:star}=await row(`INSERT INTO bodies(body_type,name,x,y,seed,star_class,star_fuel_type,
    star_fuel_stock,star_fuel_initial,star_fuel_rate_u_per_day,star_fuel_as_of,r_nova)
    VALUES('star',$1,$2,$3,$4,'s','gas',0,2000,-1,now(),40) RETURNING id`,['Faint '+run,x,y+40,randomUUID()])
   const inner=x+40-5e-10
   expect(inner-x).toBeLessThan(40)
   const rim=await row(`INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles)
    VALUES ('planet',$1,$2,$3,$4,'s','cold','E',8) RETURNING id`,['Edge '+run,inner,y+40,randomUUID()])
   const exposed=await row(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status)
    VALUES ($1,'cargo','s','Inside',$2,$3,'idle') RETURNING id`,[first.id,inner,y+40])
   const outside=await row(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status)
    VALUES ($1,'cargo','s','Boundary',$2,$3,'idle') RETURNING id`,[first.id,x+40,y+40])
   const guest=await row(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,
    warehouse_id,guest_parked,accessories,upgrades,item_cargo) VALUES
    ($1,'cargo','s','Gull',$2,$3,'warehoused',$4,$5,true,'["harvest_rig"]','{"weapon":2}','["claim_rig"]') RETURNING id`,[second.id,x-12,y,port,store])
   const safe=await row(`INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id)
    VALUES($1,'cargo','s','Ice',$2,$3,'warehoused',$4) RETURNING id`,[owner.id,x,y+39,owner.home])
   await pool.query("INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true) ON CONFLICT(body_id,guest_id) DO UPDATE SET ally=true",[port,second.id])
   const avatar=await row("UPDATE ships SET status='docked',docked_body_id=$2,hover_body_id=NULL,x=$3,y=$4 WHERE owner_id=$1 AND hull_category='personal' RETURNING id",[owner.id,port,x,y+39])
   const people=await pool.query(`INSERT INTO npcs(gender,face,owner_id,role,people,rarity,bound_host_type,bound_host_id)
    VALUES('she',1,$1,'pilot','human','common','ship',$2),('he',2,$3,'engineer','vess','rare','building',$4) RETURNING id`,[second.id,guest.id,owner.id,store])
   const spare=await item('weapon_l2'),held=await item('claim_rig')
   const settled=await sale(spare)
   await buy(first,settled.id)
   const {id:listingId}=await sale(held,true,1)
   await bid(second,listingId,1)
   // A full reserve cannot turn displayed property into neutral rescue cargo.
   await pool.query(
     `INSERT INTO planet_items(body_id,item_key)
      SELECT $1,'junk_collector' FROM generate_series(1,$2)`, [port, FREE_GROUND_BUFFER.items],
   )
   const parcel=await row("SELECT id FROM exchange_claims WHERE body_id=$1 AND item_id=$2 AND player_id=$3",[port,spare,first.id])
   expect(parcel.id).toBeTruthy()
   const at=new Date()
   const fire=()=>exchangeTransaction(pool,c=>starSupernova(c,{kind:'star_supernova',id:randomUUID(),payload:{bodyId:star},dueAt:at}))
   await fire()
   await fire()
   expect((await starfallReports(pool,second.id)).filter(i=>i===star)).toHaveLength(1)
   const damage=await row("SELECT detail FROM combat_reports WHERE player_id=$1 AND kind='hazard' AND incident_id=$2",[second.id,star])
   expect(damage.detail).toContain('2 ships lost')
   expect(damage.detail).not.toContain('1 world')
   expect((await row("SELECT detail FROM combat_reports WHERE player_id=$1 AND incident_id=$2",[owner.id,star])).detail).toContain('1 world lost')
   expect(await row('SELECT id FROM ships WHERE id=$1',[guest.id])).toBeUndefined()
   expect((await row('SELECT config FROM bodies WHERE id=$1',[rim.id])).config.annihilated).toBe(true)
   expect(await row('SELECT id FROM ships WHERE id=$1',[exposed.id])).toBeUndefined()
   expect(await row('SELECT id FROM ships WHERE id=$1',[outside.id])).toBeTruthy()
   expect(await row('SELECT docked_body_id FROM ships WHERE id=$1',[safe.id])).toMatchObject({docked_body_id:owner.home})
   expect(await row('SELECT status,docked_body_id FROM ships WHERE id=$1',[avatar.id])).toMatchObject({status:'idle',docked_body_id:null})
   expect(await row('SELECT id FROM npcs WHERE id=ANY($1::uuid[])',[people.rows.map(p=>p.id)])).toBeUndefined()
   expect((await row("SELECT evidence FROM economic_observations WHERE stream='personnel' AND source_key=$1",
     ['death:' + people.rows[1]!.id])).evidence).toEqual({ kind: 'death', cause: 'nova' })
   expect(await row('SELECT id FROM planet_items WHERE body_id=$1',[port])).toBeUndefined()
   expect((await row("SELECT evidence FROM economic_observations WHERE stream='settlement' AND source_key=$1",[settled.id])).evidence)
     .toEqual({kind:'item',method:'fixed',paid:0.5,resource:'ore'})
   expect(await row("SELECT source_key FROM economic_observations WHERE stream='auction' AND source_key=$1",[settled.id])).toBeUndefined()
   expect((await row('SELECT config FROM bodies WHERE id=$1',[port])).config.annihilated).toBe(true)
   expect(await row('SELECT id FROM exchange_claims WHERE item_id=$1',[held])).toBeUndefined()
   expect((await row('SELECT owner_id FROM bodies WHERE id=$1',[owner.home])).owner_id).toBe(owner.id)
   expect(await row("SELECT status FROM exchange_listings WHERE id=$1",[listingId])).toMatchObject({status:'void'})
   const tickets=await pool.query("SELECT tons FROM exchange_claims WHERE body_id=$1 AND player_id=$2 AND reason='refund'",[port,second.id])
   expect(tickets.rows).toEqual([{tons:1}])
   await collectExchangeClaim(pool,first.id,{claimId:parcel.id,targetBodyId:first.home})
   expect(await row('SELECT body_id FROM planet_items WHERE id=$1',[spare])).toMatchObject({body_id:first.home})
   const losses=await pool.query("SELECT evidence->>'key' AS gear FROM economic_observations WHERE stream='gear' AND source_key LIKE $1 ORDER BY gear",['destroyed:hull:'+guest.id+':%'])
   expect(losses.rows.map(r=>r.gear)).toEqual(['claim_rig','harvest_rig','weapon_l2'])
   expect(await row("SELECT evidence->>'cause' AS cause FROM economic_observations WHERE stream='gear' AND source_key=$1",['destroyed:planet:'+held])).toMatchObject({cause:'nova'})
   expect(await row("SELECT evidence->>'outcome' AS outcome FROM economic_observations WHERE stream='auction' AND source_key=$1",[listingId])).toMatchObject({outcome:'void'})
 })
})
