/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/**
 * What a short crew must not take away: the share of a research level, the crew
 * of a colony founded among ruins, the wait of a parcel at the quay and the day
 * limit that a market shows. Real services on the real tables, at the speed of
 * the run.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ALL_RESOURCE_IDS, BASE_STORAGE_ALLOWANCE_T, COLONIZER_ITEM_KEY, SERVICE_FLOOR, TECH_NODES, crewDayLimitT,
  crewNeeded, isProgramme, openingCrews, quayWaitHours, type ResourceId, type TechNodeKey,
} from '@atg/shared';
import { config } from '../../src/config.js';
import { colonizeShip } from '../../src/services/colonization.js';
import { collectExchangeClaim, exchangeTransaction, grantExchangeClaim } from '../../src/services/exchangeBase.js';
import { listMarkets } from '../../src/services/market.js';
import { planetDetail, setBuildingSettings, studyCost, unlockNode } from '../../src/services/planets.js';
import { moveShip } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { carriedTo, createTestPool, staffTestHull, stockRecord } from './helpers.js';

const POP = 5000;
/** Real milliseconds of one game hour. */
const HOUR = 3_600_000 / config.TIME_SCALE;
let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function world() {
  const s = new CombatSite(pool);
  const player = await s.player('Harbour master');
  const body = await s.planet(player);
  for (const r of ['water', 'food_1', 'oxygen', 'ore']) await s.stock(body, r, 60);
  const raise = async (key: string, level = 1) => (await s.row(
    `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
     VALUES ($1,$2,$3,'active',0,(SELECT coalesce(max(tile_index),-1)+1 FROM buildings WHERE body_id=$1)) RETURNING id`,
    [body, key, level]))!.id as string;
  const staff = (id: string, workforce: number) => setBuildingSettings(pool, player, body, id, { workforce });
  const rate = async (kind: string) => Number(((await s.row('SELECT service_rates FROM bodies WHERE id=$1', [body]))!
    .service_rates as Record<string, number>)[kind] ?? 1);
  return { s, player, body, raise, staff, rate };
}

describe('a research centre short of one person', () => {
  it('keeps the share of its levels, shown and debited alike', async () => {
    const w = await world();
    const centre = await w.raise('research_center', 3);
    await w.staff(centre, crewNeeded('research_center', 3, POP) - 1);
    const rate = await w.rate('research_center');
    expect(rate).toBeLessThan(1);
    expect(rate).toBeGreaterThan(0.9);
    const { tech } = await planetDetail(pool, w.player, w.body);
    expect(tech.researchCostFactor).toBeCloseTo(1 - 0.3 * rate, 9);

    const node = (tech.available as TechNodeKey[]).find((key) => !isProgramme(key) &&
      tech.maskAllowed.includes(key) && !tech.unlocked.includes(key) && !TECH_NODES[key].prerequisites.length &&
      Object.keys(TECH_NODES[key].unlockCost).every((r) => (ALL_RESOURCE_IDS as readonly string[]).includes(r)))!;
    const price = Object.entries(studyCost(node, tech.researchCostFactor)) as [ResourceId, number][];
    for (const [resource] of price) await w.s.stock(w.body, resource, 5000);
    const before = await Promise.all(price.map(([resource]) => stockRecord(pool, w.body, resource)));
    await unlockNode(pool, w.player, w.body, node, Date.now());
    for (const [i, [resource, tons]] of price.entries()) {
      const after = await stockRecord(pool, w.body, resource);
      expect(carriedTo(before[i]!, after) - after.amount).toBeCloseTo(tons, 1);
    }
  });
});

describe('a colony founded on a world with ruins', () => {
  it('takes over the standing port and depot with the crew of their level', async () => {
    const s = new CombatSite(pool), owner = await s.player('Founder'), home = await s.planet(owner);
    await s.building(home, 'spaceport', 2);
    for (const good of ['food_1', 'water', 'oxygen']) await s.stock(home, good, 60);
    const wild = (await s.row(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles,population)
         VALUES('planet','Landfall',$1,$2,$3,'m','temperate','C',8,0) RETURNING id`, [s.x + 4, s.y, randomUUID()]))!.id as string;
    await pool.query(
      `INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
         VALUES ($1,'spaceport',1,3,'active',0),($1,'depot',2,4,'active',0)`, [wild]);
    const ship = await s.ship(owner, 'Ark', { category: 'civil', dock: home });
    await staffTestHull(pool, ship);
    await pool.query(
      `UPDATE ships SET item_cargo=$2,settlers=250,settlers_children=0,settlers_actives=250,settlers_seniors=0,
         settlers_origin_body_id=$3,survival='{"food_2":20,"water":20,"oxygen":10}' WHERE id=$1`,
      [ship, JSON.stringify([COLONIZER_ITEM_KEY]), home]);
    const flight = await moveShip(pool, owner, ship, { bodyId: wild }, { nowMs: s.now, timeScale: config.TIME_SCALE });
    await s.edge('ship_arrival', { shipId: ship });
    await colonizeShip(pool, owner, ship, { nowMs: +flight.arrivesAt + 1, timeScale: config.TIME_SCALE });
    await s.edge('colony_established', { shipId: ship });

    const { rows } = await pool.query(
      "SELECT key,level,workforce FROM buildings WHERE body_id=$1 AND key IN ('spaceport','depot') ORDER BY tile_index", [wild]);
    const [port, store] = openingCrews(['spaceport', 'depot'], 250, 250, [1, 2]);
    expect(rows).toEqual([
      { key: 'spaceport', level: 1, workforce: port },
      { key: 'depot', level: 2, workforce: store },
    ]);
    const rates = (await s.row('SELECT service_rates FROM bodies WHERE id=$1', [wild]))!.service_rates;
    expect(rates).toEqual({});
  });
});

describe('a parcel at a port without staff', () => {
  it('waits for the quay to go aboard, not to go ashore or up to orbit', async () => {
    const w = await world();
    const quay = await w.raise('spaceport');
    await w.staff(quay, 0);
    expect(await w.rate('spaceport')).toBeCloseTo(SERVICE_FLOOR, 12);
    // Tied up one real minute ahead: the wait is open at any speed of the clock.
    const at = Date.now() + 60_000;
    const hull = await w.s.ship(w.player, 'Carrier', { category: 'cargo', size: 'l', dock: w.body });
    await pool.query('UPDATE ships SET docked_at=$2 WHERE id=$1', [hull, new Date(at)]);
    await exchangeTransaction(pool, (c) =>
      grantExchangeClaim(c, w.body, w.player, { resource: 'ore', tons: 3 }, 'purchase', at));
    const claimId = (await w.s.row('SELECT id FROM exchange_claims WHERE player_id=$1', [w.player]))!.id as string;
    const collect = (nowMs: number, to: { shipId?: string; targetBodyId?: string } = { shipId: hull }) =>
      collectExchangeClaim(pool, w.player, { claimId, tons: 1, ...to }, nowMs);
    const opens = Math.ceil(at + quayWaitHours('l', await w.rate('spaceport')) * HOUR);

    await expect(collect(opens - 1)).rejects.toMatchObject({ code: 'not_available' });
    expect((await w.s.row('SELECT cargo FROM ships WHERE id=$1', [hull]))!.cargo).toEqual({});
    await expect(collect(at, { targetBodyId: w.body })).resolves.toEqual({ remaining: 2 });
    const orbit = await w.s.ship(w.player, 'Above', { category: 'cargo', size: 's', hover: w.body });
    await expect(collect(at, { shipId: orbit })).resolves.toEqual({ remaining: 1 });
    await expect(collect(opens)).resolves.toEqual({ remaining: 0 });
    expect((await w.s.row('SELECT cargo FROM ships WHERE id=$1', [hull]))!.cargo).toEqual({ ore: 1 });
  });
});

describe('the market list of a port', () => {
  it('shows the day limit that applies, the smaller of the owner and the crew', async () => {
    const w = await world();
    const market = await w.raise('market');
    await w.staff(market, 0);
    const pairWith = async (dailyLimitT: number) => {
      await pool.query('UPDATE buildings SET config=$2 WHERE id=$1', [market, JSON.stringify({ slots: [
        { give: 'ore', get: 'water', rate: 1, dailyLimitT, absoluteLimitT: 0, whitelist: [] }] })]);
      return (await listMarkets(pool, w.player, w.body, w.s.now))[0]!.slots[0]!.dailyLimitT;
    };
    const rate = await w.rate('market');
    const crew = crewDayLimitT(BASE_STORAGE_ALLOWANCE_T.m, rate)!;
    expect(await pairWith(0)).toBeCloseTo(crew, 6);
    expect(await pairWith(1_000_000)).toBeCloseTo(crew, 6);
    // The crew also slows the limit that the owner chose.
    expect(await pairWith(10)).toBeCloseTo(10 * rate, 9);
    await w.staff(market, crewNeeded('market', 1, POP));
    expect(await pairWith(0)).toBe(0);
    expect(await pairWith(10)).toBe(10);
  });
});
