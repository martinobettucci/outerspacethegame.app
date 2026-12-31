/** @spec docs/BACKLOG.md#O1-123 | docs/DAT.md §§14.154, 14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
/** @verifies docs/BACKLOG.md#O1-123 | docs/DAT.md §§14.154, 14.227 | docs/DESIGN_SYSTEM_APP.md §14.238 */
import { BUILDINGS, WORK_CREWS } from '@atg/shared';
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

it('sends the inside of a building site, its crew, its goods and its stop to its owner alone', async () => {
  const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  try {
    const join = async (displayName: string) => {
      const made = await app.inject({ method: 'POST', url: '/auth/register', payload: {
        displayName, email: randomUUID() + '@test.local', password: 'testing-new-account-321', politics: 'industrialist',
      } });
      const raw = made.headers['set-cookie'];
      return { id: made.json().playerId as string, headers: { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! } };
    };
    const owner = await join('Keeper'), guest = await join('Docked guest'), stranger = await join('Stranger');
    const s = new CombatSite(pool), world = await s.planet(owner.id), crew = WORK_CREWS[0];
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'depot') ON CONFLICT DO NOTHING", [world]);
    const price = BUILDINGS.depot.placementCost as Record<string, number>;
    for (const [good, tons] of Object.entries(price)) await s.stock(world, good, tons * 3);
    await s.ship(guest.id, 'Visitor', { dock: world, category: 'cargo', size: 's' });

    // The works are ordered with their crew, then stopped at once: from there no clock moves a reading, at any speed.
    const placed = await app.inject({ method: 'POST', url: `/planets/${world}/build`, headers: owner.headers,
      payload: { building: 'depot', tileIndex: 3, workers: crew } });
    expect(placed.statusCode, placed.body).toBe(200);
    const site = placed.json().buildingId as string, url = '/planets/' + world;
    // The hour of the reading itself is left out: it is the only fact that moves on a stopped site.
    const read = async () => {
      const found = (await app.inject({ method: 'GET', url, headers: owner.headers })).json().buildings.find((b: { id: string }) => b.id === site);
      const { asOf, ...works } = found.works;
      expect(asOf).toEqual(expect.any(String));
      return { ...found, works };
    };
    const running = await read();
    expect(running).toMatchObject({ key: 'depot', status: 'constructing', works: { kind: 'build', state: 'running', workers: crew } });
    const order = (action: string, headers: Record<string, string>, payload?: object) => app.inject({
      method: 'POST', url: `${url}/works/${running.works.id}/${action}`, headers, ...(payload && { payload }) });
    expect((await order('suspend', owner.headers)).statusCode).toBe(200);

    // What the picture is drawn from: the works built, the goods taken, the crew, and why it is still.
    const seen = await read();
    expect(seen).toMatchObject({ status: 'constructing', recipe: null, works: { kind: 'build', state: 'suspended', requestedWorkers: crew } });
    expect(Object.keys(seen.works.price).sort()).toEqual(Object.keys(price).sort());
    for (const good of Object.keys(price)) expect(seen.works.taken[good] ?? 0, good).toBeLessThanOrEqual(seen.works.price[good]);
    expect(await read()).toEqual(seen);

    // The guest at the dock sees no more of it than a stranger, and nobody else can give it an order.
    for (const [who, headers] of [['guest', guest.headers], ['stranger', stranger.headers], ['nobody', {}]] as [string, Record<string, string>][]) {
      const asked = [
        await app.inject({ method: 'GET', url, headers }),
        await order('suspend', headers), await order('resume', headers), await order('abandon', headers), await order('workers', headers, { workers: 1 }),
      ];
      for (const res of asked) {
        expect(res.statusCode, who).toBeGreaterThanOrEqual(401);
        expect(res.statusCode, who).toBeLessThan(500);
        for (const word of [site, 'depot', 'constructing', 'requestedWorkers', '"taken"', 'waitingFor']) expect(res.body, who).not.toContain(word);
      }
    }
    expect((await read()).works).toEqual(seen.works);

    // Its owner sends the crew back, and the site lives again.
    expect((await order('resume', owner.headers)).statusCode).toBe(200);
    expect((await read()).works).toMatchObject({ state: 'running', workers: crew });
  } finally {
    await app.close();
  }
});
