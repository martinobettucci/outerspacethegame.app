/** @verifies docs/BACKLOG.md#O4-19 | docs/COMBAT.md §§4, 26 | docs/DESIGN_GUIDE.md §10.1 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 */
/** Installed units reach the owner of the world by the ordinary planet request, and nobody else. */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { HULLS, UNITS, unitStats, type UnitKey } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { garrisonWorld } from '../../src/services/combatIntel.js';
import { planetDetail } from '../../src/services/planets.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let app: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: 'ground-' + run } });
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function captain(name: string) {
  const email = name.toLowerCase() + '-' + run + '@test.local';
  const reply = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email, password: 'motdepasse-solide-9', displayName: name, politics: 'militarist' },
  });
  expect(reply.statusCode).toBe(201);
  const { rows } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
  return {
    id: rows[0].id as string,
    cookie: String([reply.headers['set-cookie']].flat()[0]).split(';')[0]!,
    world: reply.json().starterPlanetId as string,
  };
}

it('sends every deployed model without a tile, leaves the reserves out and refuses a stranger', async () => {
  const owner = await captain('Host'), stranger = await captain('Rival');
  const read = (cookie?: string) =>
    app.inject({ method: 'GET', url: '/planets/' + owner.world, headers: cookie ? { cookie } : {} });
  const before = (await read(owner.cookie)).json();
  expect(before.groundUnits).toEqual([]);
  const put = async (key: UnitKey, level: number, status: string, powered = false) =>
    (await pool.query(
      'INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,powered) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
      [owner.world, owner.id, key, level, unitStats(key, level).hp, status, powered],
    )).rows[0].id as string;
  const expected = [];
  for (const key of Object.keys(UNITS) as UnitKey[])
    expected.push({ id: await put(key, 1, 'installed', key !== 'cannon'), key, level: 1, powered: key !== 'cannon' });
  // A unit on its way out or held for a guest keeps its place until it leaves.
  expected.push({ id: await put('tank_ground', 2, 'returning', true), key: 'tank_ground', level: 2, powered: true });
  expected.push({ id: await put('tank_ground', 3, 'impounded'), key: 'tank_ground', level: 3, powered: false });
  await put('turret_light', 1, 'stored');
  await put('turret_light', 1, 'installing');
  const reply = await read(owner.cookie);
  expect(reply.statusCode).toBe(200);
  expect(reply.json().groundUnits).toEqual(expected.sort((a, b) => (a.id < b.id ? -1 : 1)));
  expect(reply.json().buildings).toEqual(before.buildings);
  const refused = await read(stranger.cookie);
  expect(refused.statusCode).toBe(403);
  expect(refused.body).not.toContain('groundUnits');
  expect((await read()).statusCode).toBe(401);
});

it('keeps the power of a unit on a sealed world, which still returns fire', async () => {
  const site = new CombatSite(pool), owner = await site.player(), raider = await site.player();
  const bodyId = await site.planet(owner);
  await site.building(bodyId, 'depot');
  const turret = await site.unit(owner, bodyId, 'turret_light', 1, true);
  const dark = await site.unit(owner, bodyId, 'cannon');
  await pool.query("UPDATE ground_units SET status='installed' WHERE id=$1", [dark]);
  await pool.query(
    `INSERT INTO custody_receipts(universe,owner_id,request_id,kind,subject_id,host_id,
        label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
      SELECT universe,$1,gen_random_uuid(),'world',$2,$2,'Port','sealed',0,1,1,1,5184000001
        FROM observation_origin`, [owner, bodyId]);
  const seen = await planetDetail(pool, owner, bodyId);
  expect(seen.hibernation?.mode).toBe('sealed');
  const power = (units: readonly { id: string; powered: boolean }[]) =>
    Object.fromEntries(units.map((u) => [u.id, u.powered]));
  expect(power(seen.groundUnits)).toEqual({ [turret]: true, [dark]: false });
  expect(power((await garrisonWorld(pool, owner, bodyId)).units)).toEqual(power(seen.groundUnits));
  const warship = await site.ship(raider, 'Hammer', { hover: bodyId, size: 'l' });
  await site.order(raider, { action: 'raid', bodyId, shipIds: [warship] });
  await site.nextRound(warship);
  expect((await site.row('SELECT hull_hp FROM ships WHERE id=$1', [warship]))?.hull_hp)
    .toBe(HULLS.combat_l.armorHp - unitStats('turret_light', 1).attack);
});
