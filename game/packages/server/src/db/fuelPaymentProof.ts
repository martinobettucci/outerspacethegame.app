/** @spec docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.3, 11.7 | docs/DAT.md §14.106 | docs/MANUAL_PLAN.md §10.106 */
/** The port of the commerce career, opened for the proof of payment in fuel.
 * Prices, hospitality, the public warehouse and the sale go through the ordinary
 * orders of the owner. No fuel rate is set here: the owner does it on screen.
 * The gate alone is inserted. Its yard and its cost have their own career. */
import type pg from 'pg';
import { config } from '../config.js';
import { factionOrder, proposeFaction } from '../services/diplomacyFactions.js';
import { offerReport } from '../services/diplomacyCharts.js';
import { exchangeBoard } from '../services/exchangeBoard.js';
import { amendMarket } from '../services/exchangePools.js';
import { createSale } from '../services/exchange.js';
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
  await pool.query(
    `INSERT INTO channels(player_a,player_b) SELECT LEAST($1::uuid,p),GREATEST($1::uuid,p) FROM unnest($2::uuid[]) p`, [host.id, peers]);
  await pool.query("UPDATE buildings SET key='faction_hq',recipe=NULL WHERE body_id=$1 AND key='smelter'", [host.body]);
  await pool.query(
    `INSERT INTO planet_stock(body_id,resource,amount_t,rate_t_per_day,as_of) VALUES($1,'fuel_cold',100,0,now())
     ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=100`, [host.body]);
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
