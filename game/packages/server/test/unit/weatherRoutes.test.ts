/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @verifies docs/BACKLOG.md#O5-30 | docs/BACKLOG.md#O5-31 | docs/DESIGN_GUIDE.md §§6.1–6.3 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { expect, it } from 'vitest';
import { observedSky, weatherBulletin, worldSky } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { skySeed } from '../../src/services/weather.js';

/** In-memory handler checks only. Database tests separately exercise actual
 * telescope coverage, title transfers and the fields of neighbouring routes. */
it.each([1, 3600])('projects current sight and refuses a private reading uniformly at ×%i', async (speed) => {
  const config = loadConfig({ TIME_SCALE: String(speed), UNIVERSE_SEED: 'mock-sky-universe' });
  const reader = randomUUID(), id = randomUUID();
  const body = { id, owner_id: randomUUID(), seed: 'test-body', climate: 'temperate', artificial: false } as const;
  const source = { ...body, seed: skySeed(config.UNIVERSE_SEED, body.seed) };
  let owner: string | null = body.owner_id, level = 0;
  const pool = {
    query: async (sql: string, values: unknown[]) => {
      if (sql.includes('FROM sessions')) return { rows: [{ id: reader }] };
      if (sql.includes('FROM sites')) return { rows: [body] };
      if (sql.includes('FROM bodies')) return { rows: values[6] === id ? [{ ...body, owner_id: owner, weather_level: level }] : [] };
      throw new Error('Unexpected query');
    },
  } as unknown as pg.Pool;
  const app = await buildServer({ pool, config });
  const auth = { cookie: 'atg_session=fixture', 'x-atg-viewer': reader };
  const path = (world: string) => '/planets/' + world + '/weather';
  const get = (url: string, headers: Record<string, string> = auth) => app.inject({ method: 'GET', url, headers });
  try {
    for (const url of [path(id), '/galaxy/sky', '/planets/' + id]) {
      const anonymous = await get(url, {});
      expect(anonymous.statusCode).toBe(401);
      expect(anonymous.headers['cache-control']).toBe('private, no-store');
      expect((await get(url, { ...auth, 'x-atg-viewer': body.owner_id })).statusCode).toBe(403);
    }
    const missing = await get(path(randomUUID()));
    expect(missing.statusCode).toBe(404);
    for (const url of [path(id), path('invalid'), path(id) + '?playerId=' + body.owner_id]) {
      const denied = await get(url);
      expect(denied.statusCode).toBe(404);
      expect(denied.headers['cache-control']).toBe('private, no-store');
      expect(denied.body).toBe(missing.body);
    }
    owner = null;
    expect((await get(path(id))).body).toBe(missing.body);
    expect((await get('/galaxy/sky?atMs=9000000000000')).statusCode).toBe(400);
    expect((await get('/galaxy/sky?timeScale=2')).statusCode).toBe(400);
    const present = await get('/galaxy/sky?bodyId=' + id);
    expect(present.statusCode).toBe(200);
    expect(present.headers['cache-control']).toBe('private, no-store');
    const { atMs, skies } = present.json();
    expect(skies).toEqual({ [id]: observedSky(worldSky(source, atMs, speed)) });
    expect(present.body).not.toMatch(/seed|daylight|changesAt|sunMinutes|spells|next/);
    level = 2;
    const remote = await get(path(id));
    expect(remote.statusCode).toBe(200);
    expect(remote.json()).toEqual(weatherBulletin(source, remote.json().atMs, speed));
    level = 1;
    expect((await get(path(id))).body).toBe(missing.body);
    owner = reader;
    const allowed = await get(path(id));
    expect(allowed.statusCode).toBe(200);
    expect(allowed.headers['cache-control']).toBe('private, no-store');
    expect(allowed.json()).toEqual(weatherBulletin(source, allowed.json().atMs, speed));
    expect(allowed.body).not.toContain(source.seed);
    owner = body.owner_id;
    expect((await get(path(id))).body).toBe(missing.body);
  } finally {
    await app.close();
  }
});
