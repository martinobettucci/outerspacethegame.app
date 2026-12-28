/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/SCHEMA.md §152 */
/** @spec docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @verifies docs/BACKLOG.md#O3-13 | docs/EXCHANGE.md §§11.5, 12 | docs/DAT.md §14.158 */
/** @spec docs/BACKLOG.md#O3-12 | docs/EXCHANGE.md §11.7 | docs/DAT.md §§14.133, 14.134 | docs/SCHEMA.md §142 */
/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.7 | docs/DAT.md §14.106 | docs/MANUAL_PLAN.md §10.106 */
/** The port of the commerce career, opened for the proof of payment in fuel.
 * Prices, hospitality, the public warehouse and the sale go through the ordinary
 * orders of the owner. No fuel rate is set here: the owner does it on screen.
 * The gate alone is inserted. Its yard and its cost have their own career. */
import type pg from 'pg';
import { HULLS } from '@atg/shared';
import { config } from '../config.js';
import { optionCommand } from '../bourse/options.js';
import { placeOrder } from '../bourse/orders.js';
import { setPlace } from '../bourse/places.js';
import { factionOrder, proposeFaction } from '../services/diplomacyFactions.js';
import { offerReport } from '../services/diplomacyCharts.js';
import { exchangeBoard } from '../services/exchangeBoard.js';
import { amendMarket } from '../services/exchangePools.js';
import { randomUUID } from 'node:crypto';
import { createSale, recordSale } from '../services/exchange.js';
import { exchangeTransaction } from '../services/exchangeBase.js';
import { setFuelRates } from '../services/fuelRates.js';
import { setInnateOffers, setMarketSlot } from '../services/market.js';
import { setBuildingSettings } from '../services/planets.js';
import { registerPlayer } from '../services/players.js';
import { LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

const pair = { give: 'ore', get: 'carbon', rate: 0.5, dailyLimitT: 0, absoluteLimitT: 0, whitelist: [] as string[] } as const;

export async function openFuelPort(pool: pg.Pool) {
  const { rows } = await pool.query(
    `SELECT h.id AS host, b.id AS body FROM players h JOIN bodies b ON b.owner_id=h.id
      WHERE h.email='exchange-176@atg.local'`);
  const [port] = rows;
  if (rows.length !== 1) throw Error('Prepare the commerce career first.');
  const site = (await exchangeBoard(pool, port.host, port.body)).selected;
  const market = site?.markets.find((m) => m.slots.length > 1);
  const store = site?.warehouses[0];
  const kit = site?.assets.find((a) => a.key === 'hull_patch_kit');
  if (!market || !store || !kit) throw Error('The port has no free market, warehouse or object to sell.');
  await setMarketSlot(pool, port.host, port.body, market.id, 0, pair);
  await setInnateOffers(pool, port.host, port.body, [{ sell: 'water', want: 'ore', price: 2, keepFloorT: 10 }]);
  await setBuildingSettings(pool, port.host, port.body, store.id, { visibility: 'public' });
  await createSale(pool, port.host, {
    bodyId: port.body, marketId: market.id, slotIndex: 1, assetId: kit.id, kind: 'item',
    resource: 'ore', reserveT: 3, bond: kit.bond,
  });
  // An owner of either end pays no toll, so the far end belongs to a third Sovereign.
  const far = await registerPlayer(pool, {
    email: 'gate-41@atg.local', displayName: 'Farhold', password: LOCAL_CAREER_PASSWORD,
    politics: 'civic', universeSeed: config.UNIVERSE_SEED, luckPepper: config.LUCK_PEPPER,
  });
  await pool.query(
    `INSERT INTO stargates(a_body_id,b_body_id,owner_id,status,toll_resource,toll_amount)
     VALUES($1,$2,$3,'active','ore',4)`, [port.body, far.spawn.starterPlanetId, port.host]);
  console.log(JSON.stringify({ port: port.body, pair, sale: kit.key }));
}

/** The hauler arrives almost empty. The captain has filled it before buying. */
async function fullTank(pool: pg.Pool, captain: string) {
  await pool.query(
    `UPDATE ships SET fuel=jsonb_build_object('hot',$2::numeric)
      WHERE owner_id=$1 AND hull_category='cargo' AND hull_size='s'`, [captain, HULLS.cargo_s.tankU]);
}

/** A full tank and a known price. Only the captain playing the journey
 * changes the ship, writes an order or signs a payment. */
export async function openFuelLimits(pool: pg.Pool) {
  await openFuelPort(pool);
  const { rows: [port] } = await pool.query(
    `SELECT h.id AS host, b.id AS body, v.id AS captain FROM players h
       JOIN bodies b ON b.owner_id=h.id JOIN players v ON v.email='freight-87@atg.local'
      WHERE h.email='exchange-176@atg.local'`);
  await fullTank(pool, port.captain);
  await setFuelRates(pool, port.host, port.body, { resource: 'ore', rates: { fuel_hot: 0.25 } });
}

/**
 * The same port on the Exchange, for the last payments of O3.8: a sealed sale
 * in place of the pair, a resting order and two rights written by the owner,
 * and the captain already owing one delivery and holding one right. Ordinary
 * orders write the financial contracts. The sealed lot is already in custody
 * for the owner of the far gate. The captain's home stock and tank are set: a little
 * carbon, the fuel of two stars and a filled tank, which have their own careers.
 * @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §11.7 | docs/DAT.md §14.133 | docs/MANUAL_PLAN.md §10.115
 */
export async function openFuelExchange(pool: pg.Pool) {
  await openFuelPort(pool);
  const seats = Object.fromEntries((await pool.query(
    `SELECT p.email,p.id,b.id AS body FROM players p JOIN bodies b ON b.owner_id=p.id
      WHERE p.email IN ('exchange-176@atg.local','freight-87@atg.local')`)).rows.map((r) => [r.email.split('-')[0], r]));
  const host = seats.exchange, captain = seats.freight;
  const site = (await exchangeBoard(pool, host.id, host.body)).selected!;
  const market = site.markets.find((m) => m.slots.length > 1)!;
  const winch = site.assets.find((a) => a.key === 'kedge_winch')!;
  await amendMarket(pool, host.id, { bodyId: host.body, marketId: market.id, slotIndex: 0, action: 'close' });
  // A separate winch in custody for the third captain. The host can set
  // a low rate for its own kit but cannot price the winch with that rate.
  const { rows: [seller] } = await pool.query("SELECT id FROM players WHERE email='gate-41@atg.local'");
  await setFuelRates(pool, host.id, host.body, { resource: 'ore', rates: { fuel_hot: 0.001 } });
  await exchangeTransaction(pool, (c) => recordSale(c, { id: host.body, owner_id: host.id }, seller.id,
    { kind: 'item', id: randomUUID(), key: winch.key, name: winch.name, warehouseId: winch.warehouseId },
    { marketId: market.id, slotIndex: 0, resource: 'ore', reserveT: 4, bond: winch.bond, hours: 72 }, Date.now()));
  await fullTank(pool, captain.id);
  // Four purchases, each short by up to one tonne, with bonds and the depot share.
  for (const [resource, tons] of [['carbon', 0.6], ['fuel_cold', 400], ['fuel_hot', 400]] as const) {
    await pool.query(
      `INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of) VALUES($1,$2,$3,0,now())
       ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,rate_t_per_day=0,as_of=now()`,
      [captain.body, resource, tons]);
  }
  await setPlace(pool, host.id, host.body, true);
  const home = (bodyId: string) => ({ kind: 'world' as const, bodyId });
  const order = { bodyId: host.body, price: 1_000_000, mT: 100 };
  await placeOrder(pool, host.id, { ...order, give: 'ore', get: 'carbon', mT: 5000, hours: 168, depot: home(host.body) });
  const owed = await placeOrder(pool, captain.id, {
    ...order, give: 'carbon', get: 'ore', hours: 0, depot: home(captain.body),
  });
  const right = async (premiumMt: number, strike: number) => optionCommand(pool, host.id, {
    action: 'write', bodyId: host.body, kind: 'put', base: 'carbon', quote: 'ore', mT: 1000, strike, days: 7,
    premium: { resource: 'carbon', mT: premiumMt }, depot: home(host.body),
  }, true);
  const held = await right(50, 2_000_000);
  if (!held.ok) throw Error('The first right was refused: ' + held.refusal);
  const bought = await optionCommand(pool, captain.id, {
    action: 'buy', bodyId: host.body, optionId: held.optionId!, revision: held.revision!, depot: home(captain.body),
  }, true);
  const offered = await right(1000, 3_000_000);
  if (!owed.receipt.ok || !bought.ok || !offered.ok) throw Error('The Exchange did not take the preparation.');
  console.log(JSON.stringify({ port: host.body, home: captain.body }));
}

/**
 * The same port, ready for the three payments of its council: a charter signed
 * by its founders, an object to sell with a free slot, and a scan report
 * offered to the captain at the berth. Ordinary orders write all of them. The
 * channels, the headquarters and the cold fuel of the stock are inserted: each
 * has its own career.
 */
export async function openFuelCouncil(pool: pg.Pool) {
  await openFuelPort(pool);
  const seats = Object.fromEntries((await pool.query(
    `SELECT p.email,p.id,b.id AS body FROM players p JOIN bodies b ON b.owner_id=p.id
      WHERE p.email IN ('exchange-176@atg.local','freight-87@atg.local','gate-41@atg.local')`)).rows.map((r) => [r.email.split('-')[0], r]));
  const host = seats.exchange, peers = [seats.freight.id, seats.gate.id] as string[];
  await fullTank(pool, seats.freight.id);
  await pool.query(
    `INSERT INTO channels(player_a,player_b) SELECT LEAST($1::uuid,p),GREATEST($1::uuid,p) FROM unnest($2::uuid[]) p`, [host.id, peers]);
  await pool.query("UPDATE buildings SET key='faction_hq',recipe=NULL WHERE body_id=$1 AND key='smelter'", [host.body]);
  await pool.query(
    `INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of) VALUES($1,'fuel_cold',12000,0,now())
     ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=excluded.amount_t`, [host.body]);
  const { id } = await proposeFaction(pool, host.id, host.body, {
    name: 'Harbour League', tag: 'HARB', crest: 'orbit', charter: 'Safe berths for every crew.',
  });
  for (const peer of peers) {
    await factionOrder(pool, host.id, id, 'invite', peer);
    await factionOrder(pool, peer, id, 'accept', undefined, 'draft');
  }
  const market = (await exchangeBoard(pool, host.id, host.body)).selected!.markets[0]!;
  await amendMarket(pool, host.id, { bodyId: host.body, marketId: market.id, slotIndex: 0, action: 'close' });
  await offerReport(pool, host.id, seats.freight.id, host.body, { portId: host.body, resource: 'ore', tons: 4 });
}
