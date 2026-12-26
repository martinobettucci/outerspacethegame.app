/** @spec docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 */
/** @verifies docs/BACKLOG.md#O1-58 | docs/GAME_BOOK.md §§9, 14 | docs/DAT.md §14.96 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { setBuildingSettings } from '../../src/services/planets.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('sends the inside of a port and of a private warehouse to its owner alone', async () => {
  const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const join = async (displayName: string) => {
      const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
        displayName, email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'militarist',
      } });
      const raw = made.headers['set-cookie'];
      return { id: made.json().playerId as string, headers: { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! } };
    };
    const owner = await join('Keeper'), guest = await join('Docked guest'), stranger = await join('Stranger');
    const s = new CombatSite(pool), world = await s.planet(owner.id);
    const port = await s.building(world, 'spaceport', 3), store = await s.building(world, 'warehouse', 2);
    await setBuildingSettings(pool, owner.id, world, store, { visibility: 'private' }, s.now);
    const berthed = await s.ship(owner.id, 'Quiet Berth', { dock: world, category: 'cargo', size: 's' });
    const kept = await s.ship(owner.id, 'Hidden Hull', { dock: world, category: 'civil', size: 'm', status: 'warehoused' });
    const unit = await s.unit(owner.id, world, 'tank_ground', 2);
    await pool.query("INSERT INTO planet_items(body_id,item_key) VALUES($1,'armor_l3')", [world]);
    await s.ship(guest.id, 'Visitor', { dock: world, category: 'cargo', size: 's' });

    // Everything that a room is built from.
    const readings = ['', '/items', '/vehicles'].map((part) => '/planets/' + world + part);
    const secrets = [berthed, kept, unit, port, store, 'Quiet Berth', 'Hidden Hull', 'tank_ground', 'armor_l3', 'visibility', 'privateFree'];
    const own = await Promise.all(readings.map((url) => app.inject({ method: 'GET', url, headers: owner.headers })));
    expect(own.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const seen = own.map((r) => r.body).join();
    for (const word of [kept, unit, port, store, 'Hidden Hull', 'tank_ground', 'armor_l3', 'visibility', 'privateFree'])
      expect(seen, word).toContain(word);

    // The guest at the dock has no more rights on the inside than a stranger.
    for (const [who, headers] of [['guest', guest.headers], ['stranger', stranger.headers], ['nobody', {}]] as const) {
      for (const url of readings) {
        const res = await app.inject({ method: 'GET', url, headers });
        expect(res.statusCode, who + ' ' + url).toBeGreaterThanOrEqual(401);
        expect(res.statusCode, who + ' ' + url).toBeLessThan(500);
        for (const word of secrets) expect(res.body, who + ' ' + url).not.toContain(word);
      }
      const fleet = await app.inject({ method: 'GET', url: '/fleet', headers });
      for (const word of [berthed, kept, 'Quiet Berth', 'Hidden Hull']) expect(fleet.body, who).not.toContain(word);
    }
  } finally {
    await app.close();
  }
});
