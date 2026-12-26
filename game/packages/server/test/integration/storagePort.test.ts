/** @spec docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DAT.md §14.92 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/DIPLOMACY.md §4 | docs/DAT.md §14.92 | CLAUDE.md §10, §18 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { fleet, retrieveShip } from '../../src/services/ships.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

async function session(app: Awaited<ReturnType<typeof buildServer>>) {
  const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    displayName: 'Stocker', email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'industrialist',
  } });
  const raw = made.headers['set-cookie'];
  return { owner: made.json().playerId as string, cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! };
}

it('refuses to store a hull without an active spaceport and says what to build', async () => {
  const s = new CombatSite(pool), app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const { owner, cookie } = await session(app);
    const world = await s.planet(owner);
    const hull = await s.ship(owner, 'Hauler', { category: 'cargo', size: 's', dock: world, crew: 1 });
    const store = (language: string) => app.inject({
      method: 'POST', url: `/ships/${hull}/warehouse`, headers: { cookie, 'x-atg-language': language }, payload: {},
    });
    const state = () => s.row('SELECT status FROM ships WHERE id=$1', [hull]);
    const shown = async () => (await fleet(pool, owner)).find((v) => v.id === hull)!;

    expect(await shown()).toMatchObject({ withoutPort: true });
    const refused = await store('en');
    expect(refused.statusCode).toBeGreaterThanOrEqual(400);
    expect(refused.body).toMatch(/Build a spaceport here first/);
    expect((await store('fr')).body).toMatch(/Construisez d’abord un spatioport ici/);
    expect(await state()).toEqual({ status: 'docked' });
    expect(await s.count("SELECT 1 FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1", [hull])).toBe(1);

    const quay = await s.building(world, 'spaceport');
    await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [quay]);
    expect((await store('en')).body).toMatch(/no active spaceport/);
    await pool.query("UPDATE buildings SET status='active' WHERE id=$1", [quay]);
    expect(await shown()).not.toHaveProperty('withoutPort');
    expect((await store('en')).statusCode).toBeLessThan(300);
    expect(await state()).toEqual({ status: 'warehoused' });
  } finally {
    await app.close();
  }
});

it('applies the same rule to a guest, even where the host lets allies park', async () => {
  const s = new CombatSite(pool), app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const host = await s.player('Host'), { owner: guest, cookie } = await session(app);
    const world = await s.planet(host);
    const room = await s.building(world, 'warehouse');
    await pool.query(`UPDATE buildings SET config='{"guestParking":true}' WHERE id=$1`, [room]);
    await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [world, guest]);
    await pool.query('INSERT INTO planet_facilities(body_id,parking) VALUES($1,true)', [world]);
    const hull = await s.ship(guest, 'Visitor', { category: 'cargo', size: 's', dock: world, crew: 1 });
    const store = () => app.inject({ method: 'POST', url: `/ships/${hull}/warehouse`, headers: { cookie }, payload: {} });
    expect((await store()).body).toMatch(/no active spaceport/);
    await s.building(world, 'spaceport');
    expect((await store()).statusCode).toBeLessThan(300);
  } finally {
    await app.close();
  }
});

it('lets a stored hull out onto the bare ground of a world that has no spaceport', async () => {
  const s = new CombatSite(pool), owner = await s.player(), world = await s.planet(owner);
  const hull = await s.ship(owner, 'Stuck', { category: 'cargo', size: 's', dock: world, status: 'warehoused', crew: 1 });
  await retrieveShip(pool, owner, hull, { nowMs: s.now, timeScale: config.TIME_SCALE });
  await s.edge('ship_retrieved', { shipId: hull });
  expect((await fleet(pool, owner)).find((v) => v.id === hull))
    .toMatchObject({ status: 'docked', dockedBodyId: world, withoutPort: true });
});

it('lets a guest recover a hull from a host that has lost its spaceport', async () => {
  const s = new CombatSite(pool), host = await s.player('Host'), guest = await s.player('Guest');
  const world = await s.planet(host);
  const hull = await s.ship(guest, 'Parked', { category: 'cargo', size: 's', dock: world, status: 'warehoused', crew: 1 });
  await pool.query('UPDATE ships SET guest_parked=true WHERE id=$1', [hull]);
  await retrieveShip(pool, guest, hull, { nowMs: s.now, timeScale: config.TIME_SCALE });
  await s.edge('ship_retrieved', { shipId: hull });
  expect(await s.row('SELECT status,docked_body_id FROM ships WHERE id=$1', [hull]))
    .toEqual({ status: 'docked', docked_body_id: world });
});

it('keeps a hull inside while a spaceport is being built', async () => {
  const s = new CombatSite(pool), owner = await s.player(), world = await s.planet(owner);
  const quay = await s.building(world, 'spaceport');
  await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [quay]);
  const hull = await s.ship(owner, 'Waiting', { category: 'cargo', size: 's', dock: world, status: 'warehoused', crew: 1 });
  await expect(retrieveShip(pool, owner, hull, { nowMs: s.now, timeScale: config.TIME_SCALE }))
    .rejects.toMatchObject({ code: 'not_available' });
});
