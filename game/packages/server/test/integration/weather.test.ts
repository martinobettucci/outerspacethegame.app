/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { observedSky, weatherBulletin, worldSky, type SkySource } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { skySeed } from '../../src/services/weather.js';
import { createTestPool } from './helpers.js';

type Reader = { id: string; home: string; cookie: string };
let db: pg.Pool, app: FastifyInstance, owner: Reader, guest: Reader, distant: Reader;
let source: SkySource, stored: string, free: string, station: string;
const url = (id: string) => '/planets/' + id + '/weather';
const get = (reader: Reader, path: string, viewer = reader.id) =>
  app.inject({ method: 'GET', url: path, headers: { cookie: reader.cookie, 'x-atg-viewer': viewer } });

async function register(name: string): Promise<Reader> {
  const response = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: randomUUID() + '@test.local', password: 'Test-orbit-477', displayName: name, politics: 'industrialist' },
  });
  expect(response.statusCode).toBe(201);
  const cookie = response.headers['set-cookie'];
  return {
    id: response.json().playerId, home: response.json().starterPlanetId,
    cookie: (Array.isArray(cookie) ? cookie[0]! : cookie!).split(';')[0]!,
  };
}

beforeAll(async () => {
  db = await createTestPool();
  app = await buildServer({ pool: db, config });
  owner = await register('Sunrise');
  guest = await register('Dusk');
  distant = await register('Midnight');
  // Give the guest sight of the owner from a working telescope. No other home
  // or ship of the two observers can put an accidental second circle here.
  for (const [reader, offset] of [[guest, 150], [distant, 10_000]] as const) {
    for (const table of ['bodies', 'ships']) {
      await db.query(`UPDATE ${table} SET x=home.x+$3,y=home.y FROM bodies home
        WHERE ${table}.owner_id=$1 AND home.id=$2`, [reader.id, owner.home, offset]);
    }
  }
  await db.query(`INSERT INTO buildings(body_id,key,level,tile_index,status,workforce)
    VALUES ($1,'telescope',2,0,'active',0)`, [guest.home]);
  const { rows: [body] } = await db.query('SELECT seed,climate FROM bodies WHERE id=$1', [owner.home]);
  stored = body.seed;
  source = { id: owner.home, seed: skySeed(config.UNIVERSE_SEED, stored), climate: body.climate, artificial: false };
  const { rows } = await db.query(`INSERT INTO bodies(body_type,name,x,y,seed,climate,size,tiles,quality,owner_id,config)
    SELECT 'planet',v.name,home.x+v.dx,home.y,v.name,'temperate','m',12,'B',
           CASE WHEN v.dx=6 THEN home.owner_id END, jsonb_build_object('artificial',v.dx=6)
      FROM bodies home CROSS JOIN (VALUES ('Free',5),('Station',6)) v(name,dx)
     WHERE home.id=$1 RETURNING id,name`, [owner.home]);
  free = rows.find((r) => r.name === 'Free')!.id;
  station = rows.find((r) => r.name === 'Station')!.id;
}, 60_000);

afterAll(async () => {
  await app?.close();
  await db?.end();
});

describe('private weather and visible skies', () => {
  it('uses the instant of each response even when the game clock runs fast', async () => {
    const reply = await get(owner, url(owner.home));
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['cache-control']).toBe('private, no-store');
    const b = reply.json();
    expect(b).toEqual(weatherBulletin(source, b.atMs, config.TIME_SCALE));
    expect(b.spells.at(-1).toMinute).toBe(1440);
    expect(reply.body).not.toContain(stored);
    expect(reply.body).not.toContain(source.seed);
    const airless = await get(owner, url(station));
    expect(airless.json().now.weather).toBe('none');
    expect(airless.json().spells).toEqual([{ fromMinute: 0, toMinute: 1440, weather: 'none' }]);
    expect(airless.json().daylight.sunMinutes).toBeGreaterThanOrEqual(144);
  });

  it('serves a current picture in sight, gives no sight at a distance and accepts no clock from the reader', async () => {
    for (const reader of [owner, guest]) {
      const current = await get(reader, '/galaxy/sky?bodyId=' + owner.home);
      expect(current.statusCode).toBe(200);
      expect(current.headers['cache-control']).toBe('private, no-store');
      const { atMs, skies } = current.json();
      expect(skies).toEqual({ [owner.home]: observedSky(worldSky(source, atMs, config.TIME_SCALE)) });
      expect((await get(reader, '/galaxy/sky')).json().skies[owner.home]).toBeTruthy();
      expect((await get(reader, '/galaxy/sky?atMs=9000000000000')).statusCode).toBe(400);
    }
    for (const id of [owner.home, randomUUID()])
      expect((await get(distant, '/galaxy/sky?bodyId=' + id)).json().skies).toEqual({});
    expect((await get(distant, '/galaxy/sky')).json().skies[owner.home]).toBeUndefined();
  });

  it('refuses a telescope, a stranger, a free world and a missing world alike', async () => {
    for (const reader of [guest, distant]) {
      const missing = await get(reader, url(randomUUID()));
      expect(missing.statusCode).toBe(404);
      for (const id of [owner.home, free, station, 'invalid']) {
        const denied = await get(reader, url(id) + '?playerId=' + owner.id);
        expect(denied.statusCode).toBe(404);
        expect(denied.headers['cache-control']).toBe('private, no-store');
        expect(denied.body).toBe(missing.body);
      }
    }
    for (const path of [url(owner.home), '/galaxy/sky']) {
      expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
      expect((await get(owner, path, guest.id)).statusCode).toBe(403);
    }
  });

  it('keeps the seeds and future readings out of other replies, including deep sight', async () => {
    const chart = await get(guest, '/galaxy');
    expect(chart.json().bodies.some((b: { id: string }) => b.id === owner.home)).toBe(true);
    for (const [reader, path] of [
      [owner, '/planets/' + owner.home], [owner, '/combat/world/' + owner.home],
      [owner, '/bodies/' + owner.home + '/intel'], [guest, '/bodies/' + owner.home + '/intel'],
      [guest, '/galaxy'], [guest, '/galaxy/sky'], [guest, '/combat'], [guest, '/me'],
    ] as const) {
      const response = await get(reader, path);
      expect(response.statusCode, path).toBe(200);
      expect(response.body, path).not.toContain(source.seed);
      expect(response.body, path).not.toContain(stored);
      expect(response.body, path).not.toMatch(/"(?:seed|skySeed|daylight|dawnMinute|sunsetMinute|sunMinutes|spells|bulletin|nextWeather|changesAt)"\s*:/);
    }
  });

  it('shows the ground to its active garrison only during the fight and never gives it the forecast', async () => {
    const visible = async () => (await get(distant, '/galaxy/sky?bodyId=' + owner.home)).json().skies[owner.home];
    const { rows: [gun] } = await db.query(`INSERT INTO ground_units(body_id,owner_id,unit_key,level,hp,status,powered)
      VALUES ($1,$2,'tank_ground',1,250,'installed',true) RETURNING id`, [owner.home, distant.id]);
    expect(await visible()).toBeUndefined();
    const { rows: [fight] } = await db.query(`INSERT INTO combat_engagements(body_id,initiator_id,defender_id,mode,started_at,next_at)
      VALUES ($1,$2,$3,'raid',now(),now()+interval '1 hour') RETURNING id`, [owner.home, guest.id, owner.id]);
    try {
      expect(await visible()).toHaveProperty('sun');
      expect((await get(distant, url(owner.home))).statusCode).toBe(404);
      await db.query('UPDATE ground_units SET powered=false WHERE id=$1', [gun.id]);
      expect(await visible()).toBeUndefined();
      await db.query('UPDATE ground_units SET powered=true WHERE id=$1', [gun.id]);
    } finally {
      await db.query('DELETE FROM combat_engagements WHERE id=$1', [fight.id]);
      await db.query('DELETE FROM ground_units WHERE id=$1', [gun.id]);
    }
    expect(await visible()).toBeUndefined();
  });

  it('does not draw a sky over an annihilated world', async () => {
    const sky = '/galaxy/sky?bodyId=' + free;
    expect((await get(owner, sky)).json().skies[free]).toHaveProperty('sun');
    await db.query(`UPDATE bodies SET config=config || '{"annihilated":true}' WHERE id=$1`, [free]);
    try {
      expect((await get(owner, sky)).json().skies).toEqual({});
    } finally {
      await db.query("UPDATE bodies SET config=config-'annihilated' WHERE id=$1", [free]);
    }
  });

  it('follows a change of title without changing the daylight', async () => {
    const original = (await get(owner, url(station))).json();
    await db.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [station, guest.id]);
    try {
      expect((await get(owner, url(station))).statusCode).toBe(404);
      expect((await get(guest, url(station))).json().daylight).toEqual(original.daylight);
    } finally {
      await db.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [station, owner.id]);
    }
  });
});
