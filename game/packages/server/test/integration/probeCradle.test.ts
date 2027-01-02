/** @verifies docs/BACKLOG.md#O2-50 | docs/DAT.md §14.139 | docs/SCHEMA.md §135 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CRUSADER, PROBE } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { notices } from '../../src/messages/catalogue.js';
import { config } from '../../src/config.js';
import { destroyShip } from '../../src/services/combatDamage.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
let captain: Person;
let stranger: Person;

interface Person { id: string; cookie: string }
async function join(displayName: string): Promise<Person> {
  const email = `${randomUUID()}@test.local`;
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName, email, password: 'testing-new-account-321', politics: 'industrialist' } });
  expect(reply.statusCode, reply.body).toBe(201);
  const header = reply.headers['set-cookie'];
  const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
  const { rows: [row] } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
  return { id: row.id, cookie };
}

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
  captain = await join('Aurora');
  stranger = await join('Mistral');
});
afterAll(async () => {
  await app.close();
  await pool.end();
});

async function post(who: Person | null, url: string, payload: object = {}) {
  const reply = await app.inject({ method: 'POST', url, headers: who ? { cookie: who.cookie } : {}, payload });
  return { status: reply.statusCode, body: reply.json() };
}
async function ready(part = 'probe_cradle') {
  const s = new CombatSite(pool);
  const id = await s.ship(captain.id, 'Ark', { size: 'l' });
  await pool.query(`UPDATE ships SET accessories=$2, crusader_infra=$3,
    crusader_stock='{"ore":400,"silicon":300,"fuel_cold":200}' WHERE id=$1`,
    [id, JSON.stringify([part]), CRUSADER.infra]);
  const build = () => post(captain, `/ships/${id}/probes`, { level: 1 });
  const made = await build();
  expect(made.status).toBe(200);
  const probeId = made.body.probeId;
  const url = `/ships/${id}/cradle`;
  const load = { action: 'load', probeId, carrierId: id };
  const launch = { action: 'launch', probeId, destination: { x: s.x + 20, y: s.y } };
  const read = () => s.row('SELECT * FROM ships WHERE id=$1', [id]);
  return { s, id, probeId, build, read, url, load, launch };
}

describe('probe cradle', () => {
  it('takes a finished probe and flies once from a new stop after all starts are spent', async () => {
    const { s, id, probeId, build, url, load, launch, read } = await ready();
    for (let i = 1; i < PROBE.startsPerDay.crusader; i++) expect((await build()).status).toBe(200);
    expect((await post(captain, url, load)).status).toBe(200);
    expect((await build()).status).toBe(409);
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [probeId])).toBeUndefined();
    await pool.query('UPDATE ships SET x=x+500 WHERE id=$1', [id]);
    expect((await post(captain, url, launch)).status).toBe(409);
    expect((await read())!.cradled_probes).toHaveLength(1);
    launch.destination.x += 500;
    const answers = await Promise.all([post(captain, url, launch), post(captain, url, launch)]);
    expect(answers.map(a => a.status).sort()).toEqual([200, 409]);
    expect(await s.count(`SELECT 1 FROM events WHERE kind='ship_arrival' AND payload->>'shipId'=$1`, [probeId])).toBe(1);
    expect(await s.count('SELECT 1 FROM probe_builds WHERE ship_id=$1', [id])).toBe(PROBE.startsPerDay.crusader);
    expect((await read())!.cradled_probes).toEqual([]);
  });

  it('loads and unloads at a world, keeping level, damage and fuel', async () => {
    const s = new CombatSite(pool);
    const world = await s.planet(captain.id);
    const id = await s.ship(captain.id, 'Hauler', { category: 'cargo', hover: world });
    const probeId = await s.ship(captain.id, 'Scout', { category: 'probe', hp: 32, fuel: 12, hover: world });
    await pool.query(`UPDATE ships SET accessories='["probe_cradle"]' WHERE id=$1`, [id]);
    const url = `/ships/${id}/cradle`;
    const order = { action: 'load', probeId };
    expect((await post(captain, url, order)).status).toBe(409);
    await s.building(world, 'probe_pad');
    expect((await post(captain, url, order)).status).toBe(200);
    expect((await post(captain, url, { ...order, action: 'unload' })).status).toBe(200);
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [probeId])).toMatchObject({
      status: 'hovering', hover_body_id: world, hull_hp: 32, fuel: { cold: 12 }, name: 'Scout',
    });
  });

  it('checks the captain, the part, the site, the probe, the stop and each place', async () => {
    const { s, id, url, load, launch, build } = await ready('cargo_netting');
    for (const order of [load, launch, { ...load, action: 'unload' }]) {
      expect((await post(null, url, order)).status).toBe(401);
      expect((await post(stranger, url, order)).status).toBe(403);
      expect((await post(captain, `/ships/${randomUUID()}/cradle`, order)).status).toBe(404);
      expect((await post(captain, url, order)).status).toBe(409);
    }
    expect((await post(captain, url, { action: 'launch' })).status).toBe(400);
    await pool.query(`UPDATE ships SET accessories='["probe_cradle_enhanced"]' WHERE id=$1`, [id]);
    const foreign = await s.ship(stranger.id, 'Other', { category: 'probe' });
    expect((await post(captain, url, { ...load, probeId: foreign })).status).toBe(403);
    expect((await post(captain, url, { ...load, probeId: randomUUID() })).status).toBe(404);
    expect((await post(captain, url, { ...load, probeId: id })).status).toBe(409);
    expect((await post(captain, url, launch)).status).toBe(409);
    await pool.query('UPDATE ships SET x=x+1 WHERE id=$1', [id]);
    expect((await post(captain, url, load)).status).toBe(409);
    await pool.query('UPDATE ships SET x=x-1 WHERE id=$1', [id]);
    expect((await post(captain, url, load)).status).toBe(200);
    const second = (await build()).body.probeId;
    expect((await post(captain, url, { ...load, probeId: second })).status).toBe(200);
    expect((await post(captain, url, { ...load, probeId: (await build()).body.probeId })).status).toBe(409);
    const home = await s.planet(captain.id);
    await pool.query(`UPDATE ships SET status='hovering', hover_body_id=$2 WHERE id=$1`, [id, home]);
    const removal = await post(captain, `/ships/${id}/uninstall`, { itemKey: 'probe_cradle_enhanced' });
    expect(removal).toMatchObject({ status: 409, body: { message: notices.cradleUnload.en } });
    await pool.query(`UPDATE ships SET status='warehoused', docked_body_id=$2, hover_body_id=NULL WHERE id=$1`, [id, home]);
    expect((await post(captain, url, launch)).status).toBe(409);
  });

  it('keeps the load but refuses orders inside a carrier, then serves its flying pad', async () => {
    const { s, id, probeId, load } = await ready();
    const guest = await s.ship(captain.id, 'Tender', { category: 'civil', size: 's' });
    const url = `/ships/${guest}/cradle`;
    await pool.query(`UPDATE ships SET accessories='["probe_cradle"]' WHERE id=$1`, [guest]);
    expect((await post(captain, url, { ...load, carrierId: randomUUID() })).status).toBe(404);
    expect((await post(captain, url, { ...load, carrierId: guest })).status).toBe(409);
    expect((await post(captain, url, load)).status).toBe(200);
    await pool.query(`UPDATE ships SET status='docked', follow_ship_id=$2 WHERE id=$1`, [guest, id]);
    const unload = { ...load, action: 'unload' };
    expect((await post(captain, url, unload)).status).toBe(409);
    await pool.query(`UPDATE ships SET status='idle', follow_ship_id=NULL WHERE id=$1`, [guest]);
    expect((await post(captain, url, unload)).status).toBe(200);
    expect(await s.row('SELECT * FROM ships WHERE id=$1', [probeId])).toMatchObject({
      status: 'idle', x: s.x, y: s.y, probe_level: 1,
    });
    expect((await post(captain, url, unload)).status).toBe(409);
  });

  it.each(['sale', 'removal', 'loss'])('does not leave a live probe after %s', async cause => {
    const { s, id, probeId, url, load, read } = await ready();
    expect((await post(captain, url, load)).status).toBe(200);
    if (cause === 'loss') {
      const ship = (await read())!;
      await combatTransaction(pool, c => destroyShip(c, ship, { x: s.x, y: s.y }, Date.now()));
      expect(await read()).toBeUndefined();
    } else {
      if (cause === 'sale') await pool.query('UPDATE ships SET owner_id=$2 WHERE id=$1', [id, stranger.id]);
      else await pool.query(`UPDATE ships SET accessories='[]' WHERE id=$1`, [id]);
      expect((await read())!.cradled_probes).toEqual([]);
    }
    expect(await s.count('SELECT 1 FROM ships WHERE id=$1', [probeId])).toBe(0);
  });
});
