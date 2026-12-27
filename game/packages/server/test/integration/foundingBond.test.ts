/** @spec docs/BACKLOG.md §O3.6 | docs/EXCHANGE.md §7 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §19/§23 */
/** @spec docs/BACKLOG.md#O2-37 | docs/GAME_BOOK.md §19 */
/** The expedition that settles the world again carries its founding supplies. */
/** @verifies docs/BACKLOG.md §O3.6 | docs/EXCHANGE.md §7 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §19/§23 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { COLONY_SEED_STOCK } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { colonizeShip } from '../../src/services/colonization.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { createSale } from '../../src/services/exchange.js';
import { saleAssets } from '../../src/services/exchangeInventory.js';
import { createSession } from '../../src/services/sessions.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool, staffTestHull } from './helpers.js';

const DAY = 86_400_000;
let pool: pg.Pool;
let server: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config });
});
afterAll(async () => { await server.close(); await pool.end(); });

/** The founder is thirty real days old: the account shield is over and the
 * bond of the first world still has fifteen days to run. */
async function site() {
  const s = new CombatSite(pool);
  const founder = await s.player('Founder'), rival = await s.player('Rival');
  const world = await s.planet(founder, { starter: true });
  const seat = await s.planet(founder, { dx: 40 });
  await pool.query('UPDATE players SET created_at=$2 WHERE id=ANY($1::uuid[])', [[founder, rival], new Date(s.now - 30 * DAY)]);
  // The database gave the world its full bond. Move that date back with the account.
  const bond = await s.row(
    "UPDATE bodies SET account_bound_until=account_bound_until-interval '30 days' WHERE id=$1 RETURNING account_bound_until",
    [world],
  );
  const released = bond!.account_bound_until.getTime() as number;
  const market = await s.building(seat, 'market', 1);
  await s.stock(seat, 'fuel_cells', 500);
  const camp = await s.planet(rival, { dx: -60 });
  await s.npc(rival, camp);
  await s.building(camp, 'military_district', 2);
  const raider = await s.ship(rival, 'Claimant', { hover: world });
  const session = async (id: string) => 'atg_session=' + (await createSession(pool, id)).token;
  return { s, founder, rival, world, seat, market, raider, released,
    cookies: { founder: await session(founder), rival: await session(rival) } };
}
type Site = Awaited<ReturnType<typeof site>>;

async function terms({ founder, world, seat, market }: Site, nowMs: number) {
  const [asset] = await combatTransaction(pool, async (c) => {
    const { rows } = await c.query('SELECT * FROM bodies WHERE id=$1', [seat]);
    return (await saleAssets(c, rows[0], founder, nowMs)).filter((a) => a.id === world);
  });
  return { bodyId: seat, marketId: market, slotIndex: 0, assetId: world, kind: 'planet' as const,
    resource: 'ore' as const, reserveT: 1, bond: asset!.bond, confirmedName: 'Frosthaven' };
}

async function send(cookie: string, url: string, payload: object) {
  const response = await server.inject({ method: 'POST', url, headers: { cookie }, payload });
  return { status: response.statusCode, ...response.json() } as { status: number; error?: string; message?: string };
}

/** Both transfers, asked for by their own accounts over HTTP. */
async function expectBothRefused(place: Site) {
  const { s, cookies, world, raider, founder } = place;
  const sale = await send(cookies.founder, '/exchange/list', await terms(place, s.now));
  expect(sale).toMatchObject({ status: 409, error: 'not_available' });
  expect(sale.message).toMatch(/original starter binding/);
  const landing = await send(cookies.rival, '/combat/orders', { action: 'occupy', shipId: raider, bodyId: world });
  expect(landing).toMatchObject({ status: 409, error: 'not_available' });
  expect(landing.message).toMatch(/original starter binding/);
  expect(await s.count('SELECT 1 FROM exchange_listings WHERE asset_id=$1', [world])).toBe(0);
  expect(await s.count('SELECT 1 FROM combat_operations WHERE body_id=$1', [world])).toBe(0);
  expect(await s.count('SELECT 1 FROM hostilities WHERE $1 IN (player_a,player_b)', [founder])).toBe(0);
}

async function ark(s: CombatSite, owner: string, world: string) {
  const row = await s.row(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,hover_body_id,settlers,settlers_actives,
        item_cargo,item_cargo_ids,survival,fuel,founding_supplies)
       SELECT $1,'civil','l','Return',x,y,'hovering',id,237,237,'["colonizer"]',$3,
        '{"food_2":20,"water":20,"oxygen":20}','{"cold":20}',$4 FROM bodies WHERE id=$2 RETURNING id`,
    [owner, world, JSON.stringify([randomUUID()]), COLONY_SEED_STOCK],
  );
  await staffTestHull(pool, row!.id);
  return row!.id as string;
}

it('refuses the sale and the occupation of a bound founding world by direct request', async () => {
  await expectBothRefused(await site());
});

it('keeps the bond when the founder settles the lost world again, until its first date', async () => {
  const place = await site();
  const { s, founder, rival, world, released, raider } = place;
  await combatTransaction(pool, (c) => extinguishPlanet(c, {
    bodyId: world, pyramid: { children: 0, actives: 0, seniors: 0 },
  }, s.now - 20 * DAY));
  const stranger = await ark(s, rival, world);
  const landing = s.now - 18 * DAY;
  await expect(colonizeShip(pool, rival, stranger, { nowMs: landing, timeScale: config.TIME_SCALE }))
    .rejects.toMatchObject({ code: 'forbidden' });
  const { completesAt } = await colonizeShip(pool, founder, await ark(s, founder, world), {
    nowMs: landing, timeScale: config.TIME_SCALE,
  });
  await s.edge('colony_established', { bodyId: world });
  const settled = await s.row('SELECT * FROM bodies WHERE id=$1', [world]);
  expect(settled).toMatchObject({ owner_id: founder, is_starter: true, starter_owner_id: founder });
  expect(settled!.colonized_at).toEqual(completesAt);
  expect(settled!.account_bound_until).toEqual(new Date(released));

  // The new colony's own fourteen-day grace is over. Only the bond is left.
  await expectBothRefused(place);

  const later = released + 1;
  await expect(createSale(pool, founder, await terms(place, released - 1), released - 1))
    .rejects.toMatchObject({ code: 'not_available' });
  const listing = await createSale(pool, founder, await terms(place, later), later);
  expect(await s.count("SELECT 1 FROM exchange_listings WHERE id=$1 AND status='open'", [listing.id])).toBe(1);
  await s.order(rival, { action: 'occupy', shipId: raider, bodyId: world }, later);
  expect(await s.row('SELECT kind,owner_id,defender_id FROM combat_operations WHERE body_id=$1', [world]))
    .toEqual({ kind: 'occupy', owner_id: rival, defender_id: founder });
});
