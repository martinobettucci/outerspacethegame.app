/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/SCHEMA.md §145 | docs/DAT.md §14.146.1 | docs/DESIGN_SYSTEM_APP.md §14.151.1 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BUILDINGS, GENERATOR_KEYS, SKY_DAY, generatorOutput, powerDay, powerSky, refusals, worldSky,
  type GeneratorKey, type SkySource, type WeatherBulletin,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { weatherAddress } from '../../src/db/weatherProof.js';
import { planetDetail, setBuildingSettings } from '../../src/services/planets.js';
import { skySeed } from '../../src/services/weather.js';
import { processDueEvents, type GameEvent } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { createTestPool } from './helpers.js';

type Owner = { player: string; home: string; cookie: string };
type Database = pg.Pool | pg.PoolClient;
let db: pg.Pool, app: FastifyInstance;
const usual = config.TIME_SCALE;
beforeAll(async () => {
  db = await createTestPool();
  app = await buildServer({ pool: db, config });
});
afterEach(() => {
  vi.restoreAllMocks();
  (config as { TIME_SCALE: number }).TIME_SCALE = usual;
});
afterAll(async () => { await app?.close(); await db?.end(); });

async function join(email: string): Promise<Owner> {
  const signup = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { email, password: 'Daybreak-27', displayName: 'Windward', politics: 'civic' } });
  expect(signup.statusCode, signup.body).toBe(201);
  return { player: signup.json().playerId, home: signup.json().starterPlanetId,
    cookie: String([signup.headers['set-cookie']].flat()[0]).split(';')[0]! };
}

const read = (owner: Owner, url: string, viewer = owner.player) => app.inject({
  method: 'GET', url, headers: { cookie: owner.cookie, 'x-atg-viewer': viewer },
});
const build = (owner: Owner, building: GeneratorKey, tileIndex: number, lang = 'en') => app.inject({
  method: 'POST', url: '/planets/' + owner.home + '/build',
  headers: { cookie: owner.cookie, 'x-atg-language': lang }, payload: { building, tileIndex },
});
const edges = async (tx: Database, home: string) => (await tx.query<GameEvent>(
  `SELECT id::text, due_at AS "dueAt", kind, payload FROM events
    WHERE kind='sky_change' AND processed_at IS NULL AND payload->>'bodyId'=$1 ORDER BY due_at,id`, [home])).rows;
const fuel = async (tx: Database, home: string) => (await tx.query<{
  amount_t: number; rate_t_per_day: number; as_of: Date;
}>("SELECT * FROM planet_stock WHERE body_id=$1 AND resource='fuel_cells'", [home])).rows[0]!;
const pair = (sky: ReturnType<typeof powerSky>) =>
  GENERATOR_KEYS.reduce((sum, key) => sum + generatorOutput[key](1, sky), 0);

/** No other order or census falls in this interval. Follow each actual SQL
 * deadline inside a transaction, then restore exactly the same world, pending
 * events included. The ordinary worker can now take the whole interval late. */
async function punctual(home: string, source: SkySource, start: number, until: number, scale: number) {
  const tx = await db.connect();
  try {
    await tx.query('BEGIN');
    const onTime = baseHandlers(scale).sky_change!;
    let at = start, count = 0;
    for (;;) {
      const queued = await edges(tx, home);
      expect(queued).toHaveLength(1);
      const event = queued[0]!, next = event.dueAt.getTime();
      const sky = worldSky(source, at, scale);
      expect(next).toBe(Math.ceil(sky.spellEndsAt!));
      const row = await fuel(tx, home);
      expect(row.rate_t_per_day).toBeCloseTo(pair(powerSky(sky)), 9);
      if (next > until) return { count, row, next };
      expect(++count).toBeLessThan(12);
      await onTime(tx, event);
      const after = await fuel(tx, home);
      expect(after.as_of.getTime()).toBe(next);
      expect(after.amount_t - row.amount_t).toBeCloseTo(
        row.rate_t_per_day * (next - row.as_of.getTime()) * scale / 86_400_000, 10);
      at = next;
    }
  } finally { await tx.query('ROLLBACK'); tx.release(); }
}

it('migration 145 keeps the actual bills and the two unique designs in the database', async () => {
  const catalogue = (await db.query('SELECT * FROM generator_catalogue ORDER BY key')).rows;
  expect(catalogue).toEqual(GENERATOR_KEYS.map(key => {
    const def = BUILDINGS[key];
    return { key, study: def.unlockCost, level_1: def.placementCost, level_2: def.levelUpCost[0], level_3: def.levelUpCost[1] };
  }));
});

describe.each([1, 3600])('sky rates at ×%i', scale => {
  it.each([10, 90])('keeps the same fuel on time and late with %i percent daylight', async percent => {
    (config as { TIME_SCALE: number }).TIME_SCALE = scale;
    const start = Date.now(), hour = 3_600_000 / scale;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    const email = weatherAddress(config.UNIVERSE_SEED, percent, start, scale, 'power-' + scale);
    const owner = await join(email), guest = await join(randomUUID() + '@test.local');
    const { home, player } = owner, route = '/planets/' + home;
    const { rows: [body] } = await db.query('SELECT seed,climate FROM bodies WHERE id=$1', [home]);
    const source: SkySource = { id: home, seed: skySeed(config.UNIVERSE_SEED, body.seed), climate: body.climate, artificial: false };
    const sky = worldSky(source, start, scale);
    expect(sky.daylight.sunMinutes).toBe(SKY_DAY.minutes * percent / 100);
    expect(sky.sun.height > 0).toBe(percent === 90);
    expect(await edges(db, home)).toEqual([]);
    const hand = (await read(owner, route)).json().power;
    for (const key of GENERATOR_KEYS)
      expect(hand.preview[key].now).toBeCloseTo(generatorOutput[key](1, powerSky(sky)), 8);
    expect(JSON.stringify(hand)).not.toMatch(/fromMinute|toMinute|spells/);

    const ids: string[] = [];
    let done = start;
    for (const [tile, key] of GENERATOR_KEYS.entries()) {
      const placed = await build(owner, key, tile);
      expect(placed.statusCode, placed.body).toBe(200);
      done = Math.max(done, Date.parse(placed.json().completesAt));
      ids.push(placed.json().buildingId);
      const again = await build(owner, key, 3);
      expect(again.statusCode).toBe(409);
      expect(again.json().error).toBe('max_instances');
      await expect(db.query(
        "INSERT INTO buildings(body_id,key,tile_index,status) VALUES($1,$2,3,'active')", [home, key],
      )).rejects.toMatchObject({ code: '23505', constraint: 'buildings_one_generator_of_each_kind' });
      await expect(db.query('UPDATE buildings SET workforce=1 WHERE id=$1', [placed.json().buildingId]))
        .rejects.toMatchObject({ code: '23514', constraint: 'generator_site' });
    }
    expect(await edges(db, home)).toEqual([]);
    expect(done).toBeGreaterThan(start);
    const settle = async (at: number) => {
      clock.mockReturnValue(at);
      const result = await processDueEvents(db, baseHandlers(scale), { nowMs: at, batchSize: 64 });
      expect(result.failed).toBe(0);
    };
    await settle(done);
    const detail = await planetDetail(db, player, home, done);
    expect(detail.power.sites).toHaveLength(2);
    const lines = detail.ledger.fuel_cells!.made;
    for (const site of detail.power.sites) {
      expect(site.stop).toBeNull();
      expect(detail.buildings.find(b => b.id === site.buildingId)).toMatchObject({
        status: 'active', level: 1, workforce: 0, recipe: null,
      });
      const line = lines.find(l => l.source.kind === 'building' && l.source.id === site.buildingId);
      expect(line!.tPerDay).toBeCloseTo(site.reading.now, 8);
    }
    const bulletin = await read(owner, route + '/weather');
    expect(bulletin.statusCode).toBe(200);
    expect(bulletin.headers['cache-control']).toBe('private, no-store');
    const current: WeatherBulletin = bulletin.json();
    expect(current.power!.day).toEqual(powerDay(source, current.atMs, scale));
    expect(current.power!.sites.map(s => s.key).sort()).toEqual([...GENERATOR_KEYS].sort());
    expect(bulletin.body).not.toContain(source.seed);
    expect(bulletin.body).not.toContain(body.seed);
    for (const url of [route, route + '/weather']) {
      const foreign = await read(guest, url + '?playerId=' + player);
      expect(foreign.statusCode).toBe(url === route ? 403 : 404);
      expect(foreign.headers['cache-control']).toBe('private, no-store');
      expect(foreign.body).not.toMatch(/power|windSpeed|sunMinutes|sky_change|solar_field|wind_turbine/);
      expect((await read(guest, url, player)).statusCode).toBe(403);
    }
    expect((await read(guest, '/galaxy/sky?bodyId=' + home)).body)
      .not.toMatch(/power|sunMinutes|spellWind|spellEndsAt|windSpeed/);

    const until = done + 16 * hour;
    expect(until).toBeLessThan(start + 24 * hour);
    const before = await fuel(db, home);
    const expected = await punctual(home, source, done, until, scale);
    expect(expected.count).toBeGreaterThanOrEqual(2);
    expect(await fuel(db, home)).toEqual(before);
    await settle(until);
    const late = await fuel(db, home);
    expect(late).toEqual(expected.row);
    expect((await edges(db, home)).map(e => e.dueAt.getTime())).toEqual([expected.next]);
    const earned = late.amount_t + late.rate_t_per_day * (until - late.as_of.getTime()) / (24 * hour) - before.amount_t;
    const forecast = current.power!.day.reduce((sum, p) =>
      sum + pair(p) * Math.max(0, Math.min(960, p.toMinute) - p.fromMinute) / SKY_DAY.minutes, 0);
    expect(earned).toBeCloseTo(forecast, 4);

    await expect(setBuildingSettings(db, player, home, ids[0]!, { runPct: 50 }, until))
      .rejects.toMatchObject({ code: 'workforce_invalid' });
    for (const id of ids) await setBuildingSettings(db, player, home, id, { runPct: 0 }, until);
    expect(await edges(db, home)).toHaveLength(0);
    expect((await fuel(db, home)).rate_t_per_day).toBe(0);
    await setBuildingSettings(db, player, home, ids[0]!, { runPct: 100 }, until);
    expect(await edges(db, home)).toHaveLength(1);
    expect(await edges(db, guest.home)).toHaveLength(0);
  }, 90_000);

  it('refuses even a known turbine on a world without weather, in both languages', async () => {
    (config as { TIME_SCALE: number }).TIME_SCALE = scale;
    const owner = await join(randomUUID() + '@test.local');
    await db.query(`UPDATE bodies SET config=config || '{"artificial":true}' WHERE id=$1`, [owner.home]);
    for (const lang of ['en', 'fr'] as const) {
      const refusal = await build(owner, 'wind_turbine', 0, lang);
      expect(refusal.statusCode).toBe(409);
      expect(refusal.json()).toMatchObject({ error: 'unbuildable', message: refusals.notices.turbineNeedsWind[lang] });
    }
    expect((await build(owner, 'solar_field', 0)).statusCode).toBe(200);
    expect((await edges(db, owner.home))).toHaveLength(0);
  });
});
