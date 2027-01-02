/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DESIGN_GUIDE.md §3.2/6 | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §9/14 | docs/DESIGN_GUIDE.md §3.2/6 | docs/DAT.md §14.88 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HullSize } from '@atg/shared';
import { lockFleets } from '../../src/services/hullLocks.js';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { destroyBuilding } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { demolishBuilding, planetDetail } from '../../src/services/planets.js';
import { buildShip, fleet, pendingShipBuilds, retrieveShip } from '../../src/services/ships.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

const hour = 3_600_000 / config.TIME_SCALE;

/** A colony with a level 3 yard, its materials and an optional port. */
async function yard(port = 0) {
  const s = new CombatSite(pool), owner = await s.player('Shipwright'), world = await s.planet(owner);
  const site = await s.building(world, 'shipyard', 3);
  const quay = port ? await s.building(world, 'spaceport', port) : '';
  const fill = async () => {
    for (const good of ['steel_l', 'steel_h', 'fuel_cells', 'silicon', 'lithium', 'crystal_temperate'])
      await s.stock(world, good, 400);
  };
  await fill();
  const order = (category: 'cargo' | 'civil' | 'combat', size: HullSize, name = 'Keel') =>
    buildShip(pool, owner, world, { category, size, name }, { timeScale: config.TIME_SCALE, nowMs: s.now });
  const steel = async () => Number((await s.row(
    "SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [world]))!.amount_t);
  const hull = (name: string) => s.row('SELECT * FROM ships WHERE owner_id=$1 AND name=$2', [owner, name]);
  const park = (size: HullSize, status = 'docked') => s.ship(owner, 'Parked', { category: 'cargo', size, status, dock: world });
  const finish = (name: string) => s.edge('ship_built', { name });
  return { s, owner, world, site, quay, order, steel, hull, park, finish, fill };
}

describe('a new hull leaves the yard only into a free berth', () => {
  it('docks at a free berth, then uses a private place once the port is full', async () => {
    const { order, finish, hull, park } = await yard(1);
    await order('cargo', 's', 'First');
    await finish('First');
    expect(await hull('First')).toMatchObject({ status: 'docked', warehouse_id: null });
    await park('s');
    await order('cargo', 's', 'Second');
    await finish('Second');
    expect(await hull('Second')).toMatchObject({ status: 'warehoused', docked_at: null, warehouse_id: null });
  });

  it('never lets a medium freighter hang on a small port', async () => {
    const { s, world, order, finish, hull } = await yard(1);
    const room = await s.building(world, 'warehouse');
    await order('cargo', 'm', 'Barge');
    await finish('Barge');
    expect(await hull('Barge')).toMatchObject({ status: 'warehoused', warehouse_id: room, guest_parked: false });
  });

  it('refuses the order before any payment when nothing can receive the hull', async () => {
    const { world, owner, order, steel, park } = await yard(1);
    for (let i = 0; i < 2; i++) { await park('s'); await park('s', 'warehoused'); }
    const before = await steel();
    await expect(order('cargo', 's')).rejects.toMatchObject({
      code: 'not_available', message: expect.stringMatching(/No free berth or private place for a size S/),
    });
    await expect(order('cargo', 'l')).rejects.toThrow(/size L/);
    expect(await steel()).toBe(before);
    expect(await pendingShipBuilds(pool, owner, world)).toEqual([]);
    expect((await planetDetail(pool, owner, world)).yardExits).toMatchObject({ s: null, l: null });
  });

  it('counts the hulls already ordered before accepting another one', async () => {
    const { owner, world, order, park, fill } = await yard();
    await park('s', 'warehoused');
    expect((await planetDetail(pool, owner, world)).yardExits).toEqual({ s: 'vault', m: 'vault', l: null });
    await order('cargo', 's', 'Last');
    await fill();
    await expect(order('cargo', 's', 'Extra')).rejects.toThrow(/No free berth/);
    expect((await planetDetail(pool, owner, world)).yardExits.s).toBeNull();
  });

  it('accepts one of two simultaneous orders for the last place', async () => {
    const { order, park, owner, world } = await yard();
    await park('s', 'warehoused');
    const results = await Promise.allSettled([order('cargo', 's', 'One'), order('cargo', 's', 'Two')]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await pendingShipBuilds(pool, owner, world)).toHaveLength(1);
  });

  it('keeps public rooms closed to an automatic delivery', async () => {
    const { s, world, order } = await yard();
    const room = await s.building(world, 'warehouse');
    await pool.query(`UPDATE buildings SET config='{"visibility":"public"}' WHERE id=$1`, [room]);
    await expect(order('cargo', 'l')).rejects.toThrow(/size L/);
    await pool.query("UPDATE buildings SET config='{}' WHERE id=$1", [room]);
    await expect(order('cargo', 'l')).resolves.toBeTruthy();
  });

  it('keeps the exceptions of the game book', async () => {
    const { s, world, order, finish, hull, park, fill } = await yard();
    for (const size of ['s', 'm'] as const) for (let i = 0; i < 2; i++) await park(size, 'warehoused');
    // The first departure of a medium colony ship needs no berth of its size.
    await order('civil', 'm', 'Ark');
    await finish('Ark');
    expect(await hull('Ark')).toMatchObject({ status: 'docked', docked_body_id: world });
    await fill();
    await order('combat', 's', 'Dart');
    await finish('Dart');
    expect(await hull('Dart')).toMatchObject({ status: 'docked' });
    // That ark does not take the small berths of a new port.
    await s.building(world, 'spaceport');
    await order('cargo', 's', 'Mule');
    await finish('Mule');
    expect(await hull('Mule')).toMatchObject({ status: 'docked' });
  });
});

it('lays a small keel at a level 2 port where three medium colony ships wait for their departure', async () => {
  const { s, owner, world, order, finish, hull, park } = await yard(2);
  for (let i = 0; i < 3; i++) await s.ship(owner, 'Ark ' + i, { category: 'civil', size: 'm', status: 'docked', dock: world });
  expect((await planetDetail(pool, owner, world)).yardExits).toMatchObject({ s: 'berth', m: 'vault' });
  for (let i = 0; i < 2; i++) await park('s', 'warehoused');
  await order('cargo', 's', 'Mule');
  await finish('Mule');
  expect(await hull('Mule')).toMatchObject({ status: 'docked' });
});

describe('a finished hull whose exit closed during the work', () => {
  it('waits in the yard, survives the loss of the yard and leaves when a place opens', async () => {
    const { s, owner, world, site, order, finish, hull, park } = await yard(1);
    await order('cargo', 'm', 'Late');
    const taken = [await park('m', 'warehoused'), await park('m', 'warehoused')];
    const first = await finish('Late');
    expect(await hull('Late')).toBeUndefined();
    const waiting = (await pendingShipBuilds(pool, owner, world))[0]!;
    expect(waiting).toMatchObject({ name: 'Late', waitingForExit: true });
    expect(+new Date(waiting.completesAt) - +first.dueAt).toBeCloseTo(hour, 0);
    await combatTransaction(pool, async (c) => { await lockFleets(c, [], [world]); await destroyBuilding(c, site, s, s.now); });
    await finish('Late');
    expect(await hull('Late')).toBeUndefined();
    await pool.query('DELETE FROM ships WHERE id=$1', [taken[0]]);
    await finish('Late');
    expect(await hull('Late')).toMatchObject({ status: 'warehoused', docked_body_id: world });
    await finish('Late').then(() => { throw new Error('delivered twice'); }, (e) => expect(String(e)).toMatch(/Missing/));
  });

  it('keeps the paid hull when its owner demolishes the yard', async () => {
    const { s, owner, world, site, order, finish, hull, park } = await yard(1);
    await order('cargo', 'm', 'Late');
    const taken = [await park('m', 'warehoused'), await park('m', 'warehoused')];
    await finish('Late');
    await demolishBuilding(pool, owner, world, site, { nowMs: s.now, timeScale: config.TIME_SCALE });
    expect(await pendingShipBuilds(pool, owner, world)).toMatchObject([{ name: 'Late', waitingForExit: true }]);
    await pool.query('DELETE FROM ships WHERE id=$1', [taken[0]]);
    await finish('Late');
    expect(await hull('Late')).toMatchObject({ status: 'warehoused' });
  });
});

describe('a stored hull redeploys only into a free berth', () => {
  it('lets a stored hull out of a world with no spaceport, and refuses a port without the size', async () => {
    const { s, owner, world, park } = await yard();
    const bare = await park('s', 'warehoused');
    const small = await park('s', 'warehoused'), medium = await park('m', 'warehoused');
    const leave = (id: string) => retrieveShip(pool, owner, id, { nowMs: s.now, timeScale: config.TIME_SCALE });
    await leave(bare);
    await s.edge('ship_retrieved', { shipId: bare });
    expect(await s.row('SELECT status FROM ships WHERE id=$1', [bare])).toEqual({ status: 'docked' });
    await s.building(world, 'spaceport');
    await expect(leave(medium)).rejects.toMatchObject({ code: 'not_available' });
    await leave(small);
    await s.edge('ship_retrieved', { shipId: small });
    expect(await s.row('SELECT status FROM ships WHERE id=$1', [small])).toEqual({ status: 'docked' });
  });

  it('waits for another berth when the port closes during the redeployment', async () => {
    const { s, owner, world, quay, park } = await yard(1);
    const ship = await park('s', 'warehoused');
    await retrieveShip(pool, owner, ship, { nowMs: s.now, timeScale: config.TIME_SCALE });
    await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [quay]);
    await s.edge('ship_retrieved', { shipId: ship });
    expect((await fleet(pool, owner)).find((v) => v.id === ship)).toMatchObject({ status: 'warehoused', waitingForBerth: true });
    await pool.query("UPDATE buildings SET status='active' WHERE id=$1", [quay]);
    await s.edge('ship_retrieved', { shipId: ship });
    const back = (await fleet(pool, owner)).find((v) => v.id === ship)!;
    expect(back).toMatchObject({ status: 'docked', dockedBodyId: world });
    expect(back).not.toHaveProperty('waitingForBerth');
  });
});

it('answers the direct request like the yard screen, in both languages', async () => {
  const s = new CombatSite(pool), app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
      displayName: 'Builder', email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'industrialist',
    } });
    const raw = made.headers['set-cookie'];
    const cookie = (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!;
    const owner = made.json().playerId as string, world = await s.planet(owner);
    await s.building(world, 'shipyard', 3);
    for (const good of ['steel_l', 'steel_h', 'fuel_cells', 'silicon', 'lithium']) await s.stock(world, good, 400);
    const post = (language: string) => app.inject({
      method: 'POST', url: `/planets/${world}/ships`, headers: { cookie, 'x-atg-language': language },
      payload: { category: 'cargo', size: 'l', name: 'Colossus' },
    });
    expect((await app.inject({ method: 'POST', url: `/planets/${world}/ships`, payload: {} })).statusCode).toBe(401);
    const refused = await post('en');
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect(refused.body).toMatch(/No free berth or private place for a size L hull/);
    expect((await post('fr')).body).toMatch(/Aucun quai libre ni place privée pour une coque L/);
    const left = await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'", [world]);
    expect(Number(left!.amount_t)).toBe(400);
    expect(await s.count("SELECT 1 FROM events WHERE kind='ship_built' AND payload->>'planetId'=$1", [world])).toBe(0);
    await s.building(world, 'warehouse');
    expect((await post('en')).statusCode).toBeLessThan(300);
  } finally {
    await app.close();
  }
});
