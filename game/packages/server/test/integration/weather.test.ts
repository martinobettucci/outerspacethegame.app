/** @spec docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @verifies docs/BACKLOG.md#O1-104 | docs/ANIMATION.md §26 | docs/DAT.md §14.176 | docs/DESIGN_SYSTEM.md §§7–9 | docs/DESIGN_SYSTEM_APP.md §14.177 | docs/MANUAL_PLAN.md §10.154 */
/** @spec docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @verifies docs/BACKLOG.md#O1-96 | docs/AUDIO_PLAN.md §8.4 | docs/DAT.md §14.161 | docs/DESIGN_SYSTEM_APP.md §14.145 | docs/MANUAL_PLAN.md §10.125 */
/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
import { groundChoices } from '../../src/db/groundChoices.js';
import { SOUND_VISITS, soundAddress } from '../../src/db/soundWeather.js';
import { presentSkies } from '../../src/services/weather.js';
import { vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SERVICE_FLOOR, telescopeRangePc, observedSky, weatherBulletin, worldSky, type SkySource } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { setBuildingSettings } from '../../src/services/planets.js';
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
  // Integer coordinates make the exact rim reproducible.
  await db.query('UPDATE bodies SET x=round(x), y=round(y) WHERE id=$1', [owner.home]);
  // Give the guest sight of the owner from an active but unstaffed telescope. No other home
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
  it('serves the same traces on all the prepared coasts, including a return and lost sight', async () => {
    const at = Date.UTC(2026, 11, 28, 12), speed = config.TIME_SCALE;
    const cases = groundChoices(config.UNIVERSE_SEED, at, speed);
    // Stand just inside the guest telescope. Keep all chart permissions
    // intact and leave the other tests' worlds, clocks and economies alone.
    const { rows } = await db.query(
      `INSERT INTO bodies(body_type,name,x,y,seed,climate,size,tiles,quality)
       SELECT 'planet',v.name,home.x+2,home.y,v.seed,v.climate,'m',
         CASE WHEN v.climate='poison' THEN 0 ELSE 10 END,'B'
       FROM bodies home CROSS JOIN jsonb_to_recordset($2::jsonb) AS v(name text,seed text,climate text)
       WHERE home.id=$1 RETURNING id,name,seed,climate`,
      [owner.home, JSON.stringify(cases.map(({ climate, weather, email }) => ({
        climate, name: climate + '-' + weather, seed: config.UNIVERSE_SEED + ':wild:' + email + ':0',
      })))],
    );
    const ids = rows.map(b => b.id);
    const clock = vi.spyOn(Date, 'now').mockReturnValue(at);
    try {
      expect(rows).toHaveLength(cases.length);
      const host = await presentSkies(db, owner.id, config);
      const visitor = await presentSkies(db, guest.id, config);
      const out = await presentSkies(db, distant.id, config);
      // Only move the new test sites. Neither observer has sight here.
      await db.query('UPDATE bodies SET x=x+20000 WHERE id=ANY($1::uuid[])', [ids]);
      const away = await presentSkies(db, guest.id, config);
      for (const id of ids) expect(away.skies[id]).toBeUndefined();
      await db.query('UPDATE bodies SET x=x-20000 WHERE id=ANY($1::uuid[])', [ids]);
      const later = at + 75 * 60_000 / speed;
      clock.mockReturnValue(later);
      const after = await presentSkies(db, guest.id, config);
      for (const { id, seed, climate, name } of rows) {
        const world = { id, climate, artificial: false, seed: skySeed(config.UNIVERSE_SEED, seed) };
        const before = observedSky(worldSky(world, at, speed));
        expect(climate + '-' + before.weather).toBe(name);
        expect(host.skies[id]).toEqual(before);
        expect(visitor.skies[id]).toEqual(before);
        expect(out.skies[id]).toBeUndefined();
        expect(Object.keys(before.ground).sort()).toEqual(['ice', 'roost', 'sand', 'snow', 'wet']);
        expect(JSON.stringify(visitor.skies[id])).not.toMatch(/seed|[Nn]ext|changesAt|spellEndsAt|daylight|forecast/);
        expect(after.skies[id]).toEqual(observedSky(worldSky(world, later, speed)));
        expect((await presentSkies(db, owner.id, config, id)).skies).toEqual({ [id]: after.skies[id] });
      }
      const deck = await presentSkies(db, owner.id, config, station);
      expect(deck.skies[station]!.ground).toEqual({ snow: 0, sand: 0, ice: 0, wet: 0, roost: 0 });
    } finally {
      clock.mockRestore();
      await db.query('DELETE FROM bodies WHERE id=ANY($1::uuid[])', [ids]);
    }
  }, 60_000);

  it('gives the mixer the prepared day, dusk and storm without a forecast or private seed', async () => {
    const at = Date.UTC(2026, 11, 28, 12);
    for (const scene of SOUND_VISITS) {
      const email = soundAddress(config.UNIVERSE_SEED, scene, at, config.TIME_SCALE);
      const response = await app.inject({
        method: 'POST', url: '/auth/register',
        payload: { email, password: 'Test-orbit-477', displayName: 'Listen ' + scene, politics: 'civic' },
      });
      expect(response.statusCode).toBe(201);
      const { playerId, starterPlanetId: id } = response.json();
      const seed = skySeed(config.UNIVERSE_SEED, config.UNIVERSE_SEED + ':starter:' + email);
      const expected = observedSky(worldSky({ id, seed, climate: 'temperate', artificial: false }, at, config.TIME_SCALE));
      const clock = vi.spyOn(Date, 'now').mockReturnValue(at);
      try {
        const frame = await presentSkies(db, playerId, config, id);
        expect(frame.skies).toEqual({ [id]: expected });
        expect(frame.skies[id]?.parts[0]?.weather).toBe(scene === 'storm' ? 'thunderstorm' : 'clear');
      } finally {
        clock.mockRestore();
      }
    }
  }, 60000);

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

  it('refuses an unstaffed telescope, a stranger, a free world and a missing world alike', async () => {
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

describe('weather through a telescope at the configured clock speed', () => {
  let scope: string;
  const place = (distance: number, rates = {}) => db.query(
    `UPDATE bodies b SET x=target.x+$3, y=target.y, service_rates=$4
       FROM bodies target WHERE b.id=$1 AND target.id=$2`, [guest.home, owner.home, distance, rates]);
  const chart = async (viewer: Reader) => {
    const reply = await get(viewer, '/galaxy');
    expect(reply.statusCode).toBe(200);
    return reply.json().bodies.find((b: { id: string }) => b.id === owner.home);
  };
  const denied = async (viewer: Reader) => {
    const missing = await get(viewer, url(randomUUID()));
    const reply = await get(viewer, url(owner.home) + '?playerId=' + owner.id);
    expect(reply.statusCode).toBe(404);
    expect(reply.headers['cache-control']).toBe('private, no-store');
    expect(reply.body).toBe(missing.body);
  };
  const read = async (viewer: Reader) => {
    expect((await chart(viewer))?.weatherAccess).toBe('open');
    const reply = await get(viewer, url(owner.home));
    expect(reply.statusCode).toBe(200);
    expect(reply.headers['cache-control']).toBe('private, no-store');
    expect(reply.json()).toEqual(weatherBulletin(source, reply.json().atMs, config.TIME_SCALE));
  };

  beforeEach(async () => {
    const { rows: [site] } = await db.query(
      "UPDATE buildings SET workforce=20 WHERE body_id=$1 AND key='telescope' RETURNING id", [guest.home]);
    scope = site.id;
    await place(150);
  });
  afterEach(async () => {
    await db.query("UPDATE buildings SET level=2,status='active',run_pct=100,abandoned_at=NULL,workforce=0 WHERE id=$1", [scope]);
    await place(150);
  });

  it('offers the next level at one, opens at two and three and keeps both machines private', async () => {
    await db.query(`INSERT INTO buildings(body_id,key,tile_index,status)
      VALUES ($1,'solar_field',0,'active'),($1,'wind_turbine',1,'active')`, [owner.home]);
    try {
      expect((await get(owner, url(owner.home))).json().power.sites).toHaveLength(2);
      await db.query('UPDATE buildings SET level=1 WHERE id=$1', [scope]);
      expect((await chart(guest)).weatherAccess).toBe('upgrade');
      await denied(guest);
      for (const level of [2, 3]) {
        await db.query('UPDATE buildings SET level=$2 WHERE id=$1', [scope, level]);
        await read(guest);
        expect((await get(guest, url(free))).statusCode).toBe(200);
        expect((await get(guest, url(station))).json().now.weather).toBe('none');
      }
      await denied(distant);
    } finally {
      await db.query("DELETE FROM buildings WHERE body_id=$1 AND key IN ('solar_field','wind_turbine')", [owner.home]);
    }
  });

  it('includes the rim, follows crew and post, and cannot combine range with another instrument', async () => {
    await place(telescopeRangePc(2));
    await read(guest);
    await place(telescopeRangePc(2) + 0.01);
    await denied(guest);
    await place(telescopeRangePc(2, 0.5) + 1, { telescope: 0.5 });
    await denied(guest);
    await place(telescopeRangePc(2, 0.5) + 1, { telescope: 0.5, posts: { sight: 0.1 } });
    await read(guest);
    await place(30, { telescope: SERVICE_FLOOR, posts: { sight: 0.1 } });
    await denied(guest);
    await place(30);
    await read(guest);
    await setBuildingSettings(db, guest.id, guest.home, scope, { workforce: 0 });
    expect(await chart(guest)).toBeDefined();
    await denied(guest);
  });

  it.each(['constructing', 'demolishing', 'abandoned', 'stopped'])('rejects a %s site even inside local sight', async state => {
    await place(30);
    await read(guest);
    if (state === 'stopped') await setBuildingSettings(db, guest.id, guest.home, scope, { runPct: 0 });
    else if (state === 'abandoned') await db.query('UPDATE buildings SET abandoned_at=now() WHERE id=$1', [scope]);
    else await db.query('UPDATE buildings SET status=$2 WHERE id=$1', [scope, state]);
    expect(await chart(guest)).not.toHaveProperty('weatherAccess');
    await denied(guest);
  });

  it('checks a shared instrument on every request even when the planet itself stays shared', async () => {
    await db.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind)
      VALUES($1,$2,$3,'planet')`, [owner.id, distant.id, owner.home]);
    try {
      await denied(distant);
      await db.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind,telescope_id)
        VALUES($1,$2,$3,'telescope',$4)`, [guest.id, distant.id, guest.home, scope]);
      await read(distant);
      await db.query('UPDATE buildings SET workforce=0 WHERE id=$1', [scope]);
      await denied(distant);
      await db.query('UPDATE buildings SET workforce=20 WHERE id=$1', [scope]);
      await read(distant);
      await db.query('DELETE FROM planet_shares WHERE guest_id=$1 AND telescope_id=$2', [distant.id, scope]);
      expect(await chart(distant)).toMatchObject({ shared: true });
      await denied(distant);
    } finally {
      await db.query('DELETE FROM planet_shares WHERE guest_id=$1 AND body_id IN ($2,$3)', [distant.id, owner.home, guest.home]);
    }
  });

  it.each(['probe', 'cargo'])('does not pair a nearby %s with a distant telescope', async category => {
    await place(telescopeRangePc(2) + 1);
    const { rows: [ship] } = await db.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,probe_level)
       SELECT $1,$2,CASE WHEN $2='cargo' THEN 's' END,'Watch',x,y,'idle',CASE WHEN $2='probe' THEN 2 ELSE 1 END
       FROM bodies WHERE id=$3 RETURNING id`, [guest.id, category, owner.home]);
    try {
      const match = await chart(guest);
      expect(match).toBeDefined();
      expect(match).not.toHaveProperty('weatherAccess');
      await denied(guest);
    } finally {
      await db.query('DELETE FROM ships WHERE id=$1', [ship.id]);
    }
  });
});
