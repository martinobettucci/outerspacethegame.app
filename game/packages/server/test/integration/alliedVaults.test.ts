/** @spec docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/VEHICLE_FREIGHT.md | docs/DAT.md §14.88 */
/** @verifies docs/BACKLOG.md#O3-5 | docs/DIPLOMACY.md §4 | docs/DESIGN_GUIDE.md §6 | docs/VEHICLE_FREIGHT.md | docs/DAT.md §14.88 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WAREHOUSE_L1_CAPACITY, type HullSize } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { createTestPool, staffTestHull } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool, app: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
});
afterAll(async () => { await app.close(); await pool.end(); });

async function captain(displayName: string) {
  const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    displayName, email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'diplomatic',
  } });
  const raw = made.headers['set-cookie'], cookie = (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!;
  const send = (method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers: { cookie }, ...(payload && { payload }) });
  return { id: made.json().playerId as string, send };
}

/** A guest docked at the port of a host with two warehouses. */
async function port() {
  const s = new CombatSite(pool), host = await captain('Host'), guest = await captain('Guest');
  const world = await s.planet(host.id);
  await s.building(world, 'spaceport', 3);
  const closed = await s.building(world, 'warehouse', 3), open = await s.building(world, 'warehouse');
  await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [world, guest.id]);
  await pool.query('INSERT INTO planet_facilities(body_id,parking) VALUES($1,true)', [world]);
  const accept = (room: string, extra = {}) => pool.query('UPDATE buildings SET config=$2 WHERE id=$1',
    [room, { guestParking: true, ...extra }]);
  const dock = (size: HullSize = 's') => s.ship(guest.id, 'Visitor', { category: 'cargo', size, dock: world });
  const store = (ship: string, body?: object) => guest.send('POST', `/ships/${ship}/warehouse`, body);
  const places = async () => (await guest.send('GET', `/diplomacy/brief/${world}`)).json().guestPlaces;
  const read = (id: string) => s.row('SELECT * FROM ships WHERE id=$1', [id]);
  return { s, host, guest, world, closed, open, accept, dock, store, places, read };
}

describe('a guest stores a hull at an allied world', () => {
  it('needs a room that accepts guests, even when others are empty', async () => {
    const { open, accept, dock, store, places, read } = await port();
    const ship = await dock();
    expect(await places()).toBeNull();
    const refused = await store(ship);
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect(await read(ship)).toMatchObject({ status: 'docked', warehouse_id: null });
    await accept(open);
    expect(await places()).toEqual({ s: true, m: true, l: true });
    await staffTestHull(pool, ship);
    const stored = await store(ship);
    expect(stored.statusCode).toBe(200);
    expect(stored.json().crewReleased).toBeGreaterThan(0);
    expect(await read(ship)).toMatchObject({ status: 'warehoused', warehouse_id: open, guest_parked: true });
  });

  it('never offers a display room or a room that is not active', async () => {
    const { open, accept, dock, store, places } = await port();
    const ship = await dock();
    await accept(open, { visibility: 'public' });
    expect(await places()).toBeNull();
    expect((await store(ship)).statusCode).toBeGreaterThanOrEqual(400);
    await accept(open);
    await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [open]);
    expect(await places()).toBeNull();
    expect((await store(ship)).statusCode).toBeGreaterThanOrEqual(400);
  });

  it('counts the places of the hull size and leaves the host buffer alone', async () => {
    const { s, host, world, open, accept, dock, store, places } = await port();
    await accept(open);
    for (let i = 0; i < WAREHOUSE_L1_CAPACITY.l; i++) {
      const id = await s.ship(host.id, 'Local', { category: 'cargo', size: 'l', status: 'warehoused', dock: world });
      await pool.query('UPDATE ships SET warehouse_id=$2 WHERE id=$1', [id, open]);
    }
    const large = await dock('l');
    expect(await places()).toEqual({ s: true, m: true, l: false });
    expect((await store(large)).body).toMatch(/guest hull/);
    expect((await store(await dock('m'))).statusCode).toBe(200);
  });

  it('refuses a stranger, a former ally, a world without parking and someone else’s ship', async () => {
    const { host, world, open, accept, dock, store, places, guest, read } = await port();
    await accept(open);
    const ship = await dock();
    expect((await host.send('POST', `/ships/${ship}/warehouse`)).statusCode).toBeGreaterThanOrEqual(400);
    await pool.query('UPDATE planet_facilities SET parking=false WHERE body_id=$1', [world]);
    expect(await places()).toBeNull();
    expect((await store(ship)).statusCode).toBeGreaterThanOrEqual(400);
    await pool.query('UPDATE planet_facilities SET parking=true WHERE body_id=$1', [world]);
    await pool.query('UPDATE planet_permits SET ally=false WHERE body_id=$1 AND guest_id=$2', [world, guest.id]);
    expect(await places()).toBeNull();
    expect((await store(ship)).statusCode).toBeGreaterThanOrEqual(400);
    expect(await read(ship)).toMatchObject({ status: 'docked' });
    expect((await app.inject({ method: 'POST', url: `/ships/${ship}/warehouse` })).statusCode).toBe(401);
  });

  it('lets the guest leave after the end of the alliance, with a crew and a free berth', async () => {
    const { s, world, open, accept, dock, store, guest, read } = await port();
    await accept(open);
    const ship = await dock();
    expect((await store(ship)).statusCode).toBe(200);
    await pool.query('UPDATE planet_permits SET ally=false WHERE body_id=$1', [world]);
    await pool.query("UPDATE buildings SET config='{}' WHERE id=$1", [open]);
    await staffTestHull(pool, ship);
    const left = await guest.send('POST', `/ships/${ship}/retrieve`);
    expect(left.statusCode).toBe(200);
    await s.edge('ship_retrieved', { shipId: ship });
    expect(await read(ship)).toMatchObject({ status: 'docked', warehouse_id: null });
  });
});

it('gives a parked vehicle the same room as a hull: the one that accepts guests', async () => {
  const { s, guest, world, open, accept, dock } = await port();
  const carrier = await dock('m');
  const hull = await s.ship(guest.id, 'Skiff', { category: 'cargo', size: 's', status: 'warehoused', dock: world });
  const unit = await s.unit(guest.id, world, 'turret_light');
  const freight = (vehicleId: string, kind: 'ship' | 'unit', direction: 'load' | 'unload') =>
    guest.send('POST', `/ships/${carrier}/vehicle-freight`, { bodyId: world, vehicleId, kind, direction });
  for (const [id, kind] of [[hull, 'ship'], [unit, 'unit']] as const) {
    expect((await freight(id, kind, 'load')).statusCode).toBe(200);
    // Two private rooms have space, none accepts guests.
    expect((await freight(id, kind, 'unload')).statusCode).toBeGreaterThanOrEqual(400);
  }
  await accept(open);
  for (const [id, kind, table] of [[hull, 'ship', 'ships'], [unit, 'unit', 'ground_units']] as const) {
    expect((await freight(id, kind, 'unload')).statusCode).toBe(200);
    expect((await s.row(`SELECT warehouse_id FROM ${table} WHERE id=$1`, [id]))!.warehouse_id).toBe(open);
  }
});
