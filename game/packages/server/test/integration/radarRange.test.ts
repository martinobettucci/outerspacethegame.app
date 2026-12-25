/** @verifies docs/BACKLOG.md#O1-65 | docs/GAME_BOOK.md §4 | docs/COMBAT.md §15 | docs/DAT.md §14.81 | docs/DESIGN_SYSTEM_APP.md §14.97 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hullRadar, radarRunning } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { instruments } from '../../src/services/fleetRadar.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

/** The ring that the chart draws comes from the fleet reading and the shared
 * rule alone. Here it meets what the server really lets this captain see. */
let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterAll(async () => { await app.close(); await pool.end(); });

async function captain() {
  const reply = await app.inject({ method: 'POST', url: '/auth/register', payload: {
    email: `${randomUUID()}@test.local`, password: 'motdepasse-solide-9', displayName: 'Lookout', politics: 'industrialist',
  } });
  const raw = reply.headers['set-cookie'];
  const headers = { cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]! };
  return { id: reply.json().playerId as string, read: async (url: string) => (await app.inject({ url, headers })).json() };
}
type Hull = { id: string; hullCategory: string; probeLevel: number; accessories: string[]; status: string; followShipId: string | null };
const ring = async (c: Awaited<ReturnType<typeof captain>>, id: string) => {
  const ship = ((await c.read('/fleet')).ships as Hull[]).find((s) => s.id === id)!;
  return radarRunning(ship.status, ship.followShipId) ? hullRadar(ship).radiusPc : 0;
};

describe('the drawn radar is the granted one', () => {
  it.each([
    ['personal', 'personal', 'x=x', 20],
    ['plain hauler', 'cargo', 'x=x', 20],
    ['mirror', 'cargo', `accessories='["signal_mirror"]'`, 60],
    ['enhanced mirror', 'cargo', `accessories='["signal_mirror_enhanced"]'`, 100],
    ['first probe', 'probe', 'probe_level=1', 60],
    ['telescope probe', 'probe', 'probe_level=2', 260],
    ['tanker probe', 'probe', 'probe_level=3', 260],
  ] as const)('%s', async (_, category, fit, expected) => {
    const c = await captain(), s = new CombatSite(pool);
    const id = await s.ship(c.id, 'Eye', { category, size: 's', crew: 1 });
    await pool.query(`UPDATE ships SET ${fit} WHERE id=$1`, [id]);
    const radius = await ring(c, id);
    expect(radius).toBe(expected);
    const at = async (name: string, dx: number) => pool.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,size,climate,quality,tiles) VALUES ('planet',$1,$2,$3,$4,'m','temperate','A',12)`,
      [name, s.x + dx, s.y, randomUUID()]);
    await at('Inside', radius - 0.5);
    await at('Outside', radius + 0.5);
    const names = ((await c.read('/galaxy')).bodies as { name: string }[]).map((b) => b.name);
    expect(names).toContain('Inside');
    expect(names).not.toContain('Outside');
    const scope = (await instruments(pool, c.id, s.now)).find((i) => i.vessel?.id === id)!;
    expect(scope.radius).toBe(radius);
  });

  it('turns with the hull in flight, and off aboard a carrier', async () => {
    const c = await captain(), s = new CombatSite(pool);
    const id = await s.ship(c.id, 'Runner', { category: 'cargo', size: 's', crew: 1 });
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+100,dest_y=y,departed_at=$2,arrives_at=$3 WHERE id=$1`,
      [id, new Date(s.now), new Date(s.now + 100_000)]);
    expect(await ring(c, id)).toBe(20);
    const half = (await instruments(pool, c.id, s.now + 50_000)).find((i) => i.vessel?.id === id)!;
    expect(half).toMatchObject({ radius: 20, y: s.y });
    expect(half.x).toBeCloseTo(s.x + 50, 3);

    const carrier = await s.ship(c.id, 'Carrier', { category: 'combat', size: 'l' });
    const stowed = await s.ship(c.id, 'Stowed', { category: 'cargo', size: 's', crew: 1, status: 'docked' });
    await pool.query('UPDATE ships SET follow_ship_id=$2 WHERE id=$1', [stowed, carrier]);
    expect(await ring(c, stowed)).toBe(0);
    expect((await instruments(pool, c.id, s.now)).map((i) => i.vessel?.id)).not.toContain(stowed);
  });
});
