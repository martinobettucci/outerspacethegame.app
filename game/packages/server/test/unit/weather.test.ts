/** @spec docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @verifies docs/BACKLOG.md#O2-53 | docs/DAT.md §14.160 | docs/GAME_BOOK.md §4 | docs/DESIGN_SYSTEM.md §9 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/MANUAL_PLAN.md §10.141 */
/** @spec docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §14.151 | docs/DAT.md §14.146 */
/** @verifies docs/BACKLOG.md#O1-99 | docs/DESIGN_SYSTEM_APP.md §§14.145, 14.151 | docs/DAT.md §14.146 */
import type pg from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { observedSky, weatherBulletin, worldSky } from '@atg/shared';
import { bulletinFor, mayReadBulletin, presentSkies, skySeed } from '../../src/services/weather.js';

const row = { id: 'public', owner_id: 'owner', seed: 'stored-world', climate: 'cold', artificial: false } as const;
const clock = { UNIVERSE_SEED: 'private-test-universe', TIME_SCALE: 3600 };
const database = (...rows: object[]) => ({ query: vi.fn(async () => ({ rows })) }) as unknown as pg.Pool;

describe('access to the sky of a world', () => {
  it('draws on both stable seeds, independently of the public name and the luck of a new player', () => {
    const draw = skySeed(clock.UNIVERSE_SEED, row.seed);
    expect(draw).toEqual(skySeed(clock.UNIVERSE_SEED, row.seed));
    expect(draw).not.toEqual(skySeed(clock.UNIVERSE_SEED, 'another'));
    expect(draw).not.toEqual(skySeed('another-universe', row.seed));
    expect(draw).not.toContain(row.seed);
  });

  it('uses the owner on file for the bulletin, even when the world is in plain sight', async () => {
    expect(mayReadBulletin('owner', row)).toBe(true);
    expect(mayReadBulletin('observer', row)).toBe(false);
    expect(mayReadBulletin('owner', { ...row, owner_id: null })).toBe(false);
    expect(mayReadBulletin('owner', undefined)).toBe(false);
    for (const pool of [database(), database(row), database({ ...row, owner_id: null })])
      expect(await bulletinFor(pool, 'observer', row.id, clock)).toBeNull();
    const bulletin = await bulletinFor(database(row), 'owner', row.id, clock);
    expect(bulletin?.spells.at(-1)?.toMinute).toBe(1440);
    expect(JSON.stringify(bulletin)).not.toContain(row.seed);
  });

  it.each([0, 1, 2, 3])('uses only the covered weather level %i and never reads a foreign installation', async (level) => {
    const body = { ...row, weather_level: level, equipped: true };
    expect(mayReadBulletin('observer', body)).toBe(level >= 2);
    for (const owner_id of ['owner', null]) {
      const result = await bulletinFor(database({ ...body, owner_id }), 'observer', row.id, clock);
      if (level < 2) expect(result).toBeNull();
      else {
        const seed = skySeed(clock.UNIVERSE_SEED, row.seed);
        expect(result).toEqual(weatherBulletin({ ...row, seed }, result!.atMs, clock.TIME_SCALE));
        expect(result).not.toHaveProperty('power');
      }
    }
  });

  it('projects only the current frame at the server clock, at both speeds', async () => {
    for (const TIME_SCALE of [1, 3600]) {
      const config = { ...clock, TIME_SCALE };
      const frame = await presentSkies(database(row), 'observer', config, row.id);
      const seed = skySeed(clock.UNIVERSE_SEED, row.seed);
      const sky = worldSky({ ...row, seed }, frame.atMs, TIME_SCALE);
      expect(frame.skies).toEqual({ [row.id]: observedSky(sky) });
      expect((await presentSkies(database(), 'observer', config, row.id)).skies).toEqual({});
      const json = JSON.stringify(frame);
      for (const value of [seed, 'seed', row.seed, row.owner_id, clock.UNIVERSE_SEED, 'next', 'changesAt', 'daylight', 'sunMinutes', 'spells'])
        expect(json).not.toContain(value);
    }
  });
});
