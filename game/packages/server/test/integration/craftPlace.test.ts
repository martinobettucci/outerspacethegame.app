/** @spec docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 */
/** @verifies docs/BACKLOG.md#O1-57 | docs/DAT.md §14.230 | docs/DESIGN_SYSTEM_APP.md §14.241 | CLAUDE.md §10 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

type Sheet = { id: string; name: string; standingPort?: boolean; followShipId?: string | null };

it('tells the owner alone whether the world of a docked craft has a standing port, and which carrier holds it', async () => {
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
    const s = new CombatSite(pool);

    // Four worlds: a port, no port, a first site, and a port under upgrade.
    const open = await s.planet(owner.id), field = await s.planet(owner.id, { dx: 1 });
    const site = await s.planet(owner.id, { dx: 2 }), works = await s.planet(owner.id, { dx: 3 });
    await s.building(open, 'spaceport', 1);
    const first = await s.building(site, 'spaceport', 1), upgraded = await s.building(works, 'spaceport', 1);
    await pool.query("UPDATE buildings SET status='constructing' WHERE id=$1", [first]);
    await pool.query(`UPDATE buildings SET status='constructing',config=jsonb_set(coalesce(config,'{}'::jsonb),
      '{upgradeTo}','2') WHERE id=$1`, [upgraded]);

    const at = (name: string, dock: string) => s.ship(owner.id, name, { dock, category: 'cargo', size: 's' });
    const atDock = await at('At the dock', open), onGround = await at('In the field', field);
    const onSite = await at('By the site', site), atWorks = await at('Beside the works', works);
    const escort = await s.ship(owner.id, 'Escort', { size: 's' });
    const carrier = await s.ship(owner.id, 'Carrier', { size: 'l' });
    await pool.query('UPDATE ships SET follow_ship_id=$2 WHERE id=$1', [escort, carrier]);
    const passenger = await s.ship(owner.id, 'Passenger', { size: 's', status: 'docked' });
    await pool.query('UPDATE ships SET follow_ship_id=$2 WHERE id=$1', [passenger, carrier]);
    // A hull of another captain stands at each of the two first worlds.
    const visitor = await s.ship(guest.id, 'Visitor', { dock: open, category: 'cargo', size: 's' });
    const farVisitor = await s.ship(guest.id, 'Far visitor', { dock: field, category: 'cargo', size: 's' });

    const read = async (who: { headers: { cookie: string } }, url: '/fleet' | '/combat') => {
      const reply = await app.inject({ method: 'GET', url, headers: who.headers });
      expect(reply.statusCode).toBe(200);
      return reply.json() as { ships: Sheet[]; contacts?: Sheet[] };
    };
    const expected: [string, boolean | undefined][] = [
      [atDock, true], [onGround, false], [onSite, false], [atWorks, true],
      // Neither a hull at anchor nor a hull aboard stands on a world.
      [escort, undefined], [carrier, undefined], [passenger, undefined],
    ];
    for (const url of ['/fleet', '/combat'] as const) {
      const mine = new Map((await read(owner, url)).ships.map((ship) => [ship.id, ship]));
      for (const [id, standing] of expected) {
        expect(mine.get(id), url + ' ' + mine.get(id)?.name).toBeDefined();
        expect(mine.get(id)!.standingPort, url + ' ' + mine.get(id)!.name).toBe(standing);
      }
      expect(mine.get(escort)!.followShipId).toBe(carrier);
      expect(mine.get(passenger)!.followShipId).toBe(carrier);
      expect(mine.get(carrier)!.followShipId).toBeNull();
    }

    // The guest reads the port of their own two hulls, and nothing of the owner's.
    for (const url of ['/fleet', '/combat'] as const) {
      const theirs = new Map((await read(guest, url)).ships.map((ship) => [ship.id, ship.standingPort]));
      expect(theirs.get(visitor), url).toBe(true);
      expect(theirs.get(farVisitor), url).toBe(false);
    }
    for (const [who, visit] of [['guest', guest], ['stranger', stranger]] as const) {
      for (const url of ['/fleet', '/combat'] as const) {
        const reading = await read(visit, url);
        const ids = reading.ships.map((ship) => ship.id);
        for (const [id] of expected) expect(ids, who + ' ' + url).not.toContain(id);
        for (const contact of reading.contacts ?? []) {
          expect(contact, who + ' ' + url).not.toHaveProperty('standingPort');
          expect(contact, who + ' ' + url).not.toHaveProperty('followShipId');
        }
      }
    }
    // The contacts of the owner say no more of the guest's hull than before.
    const seen = (await read(owner, '/combat')).contacts ?? [];
    expect(seen.map((contact) => contact.id)).toContain(visitor);
    for (const contact of seen) {
      expect(contact).not.toHaveProperty('standingPort');
      expect(contact).not.toHaveProperty('followShipId');
    }
    // The exchange deck names the craft that stand at or above a port: one's own only.
    const deck = async (who: { headers: { cookie: string } }) => {
      const reply = await app.inject({ method: 'GET', url: '/exchange', headers: who.headers });
      expect(reply.statusCode).toBe(200);
      const board = reply.json() as { ports: { ships: Sheet[] }[] };
      return new Map(board.ports.flatMap((port) => port.ships).map((ship) => [ship.id, ship.standingPort]));
    };
    const mine = await deck(owner);
    for (const [id, standing] of expected.slice(0, 4)) expect(mine.get(id), '/exchange').toBe(standing);
    expect([...mine.keys()]).not.toContain(visitor);
    const theirDeck = await deck(guest);
    expect([theirDeck.get(visitor), theirDeck.get(farVisitor)]).toEqual([true, false]);
    for (const other of [theirDeck, await deck(stranger)])
      for (const [id] of expected) expect([...other.keys()]).not.toContain(id);
    const refused = await app.inject({ method: 'GET', url: '/fleet' });
    expect(refused.statusCode).toBe(401);
  } finally {
    await app.close();
  }
});
