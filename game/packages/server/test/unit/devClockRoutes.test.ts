/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
/** @verifies docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 */
import { EventEmitter } from 'node:events';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { sealedHistory } from '../../src/custody/deposit.js';
import type { ReceiptEntry } from '../../src/custody/receiptList.js';
import { loadConfig } from '../../src/config.js';
import { shieldCovers } from '../../src/services/combatRules.js';
import { presentSkies } from '../../src/services/weather.js';
import { liveSight, sightScopes } from '../../src/services/world.js';
import { evalLazy } from '../../src/sim/lazy.js';
import {
  calendarSql, currentClock, gameNow, reachedAt, setDevSpeed, wallAt, withGameClock, worldAtWall,
} from '../../src/sim/devClock.js';
import { restoreCensus } from '../../src/worker/census.js';
import { processDueEvents } from '../../src/sim/events.js';
import { censusRun } from '../../src/sim/handlers.js';

const enabled = loadConfig({ NODE_ENV: 'development', ATG_DEV_CLOCK: '1', TIME_SCALE: '60' });
// The worker creates its callbacks before it samples the clock.
const census = censusRun(60000);
const cookie = { atg_session: 'captain' };
const turn = (speed: number, revision: number) => ({
  method: 'POST' as const, url: '/dev-clock', cookies: cookie, payload: { speed, revision },
});

// Only the permission from the deployed settings enters the in-memory
// request. No listener, deployed profile, real account or database.
describe('a direct order', () => {
  for (const NODE_ENV of ['development', 'test', 'staging', 'production']) {
    it(`refuses before reading the session in ${NODE_ENV} without permission`, async () => {
      const { ATG_DEV_CLOCK } = loadConfig({
        NODE_ENV, ATG_DEV_CLOCK: NODE_ENV === 'development' ? '0' : '1',
        SESSION_SECRET: 'test-development-switch-no-credentials-4567',
        UNIVERSE_SEED: 'unit-test-never-opened',
        LUCK_PEPPER: 'unit-test-never-opened',
      });
      const { pool, sql } = memory();
      const app = await buildServer({ pool, config: { ...enabled, ATG_DEV_CLOCK } });
      try {
        expect((await app.inject(turn(3600, 1))).statusCode).toBe(403);
        expect(sql).toEqual([]);
        const me = await app.inject({ url: '/me', cookies: cookie });
        expect(me.statusCode).toBe(200);
        expect(me.json()).not.toHaveProperty('devClock');
        expect(sql).toHaveLength(3);
      } finally { await app.close(); }
    });
  }

  it('authenticates, rejects forged fields and arbitrates two simultaneous turns', async () => {
    const { pool, clock, sql } = memory();
    const app = await buildServer({ pool, config: enabled });
    try {
      expect((await app.inject({ ...turn(4, 1), cookies: {} })).statusCode).toBe(401);
      for (const payload of [
        { speed: -1, revision: 1 }, { speed: 73, revision: 1 },
        { speed: '4', revision: 1 }, { speed: 4, revision: 1, nowMs: 155 },
        { speed: 1.5, revision: 1 }, { speed: 60 },
      ]) {
        expect((await app.inject({ ...turn(4, 1), payload })).statusCode).toBe(400);
      }
      const view = await app.inject({ url: '/me', cookies: cookie });
      expect(view.headers['cache-control']).toBe('private, no-store');
      const outdated = await app.inject({ ...turn(240, 1), headers: { 'x-atg-viewer': 'another' } });
      expect(outdated.statusCode).toBe(403);
      expect(outdated.json()).toEqual({ error: 'session_changed' });
      const me = async () => (await app.inject({ url: '/me', cookies: cookie })).json();
      expect(await me()).toMatchObject({ timeScale: 60, devClock: { base: 60, speed: 60, revision: 1 } });
      const answers = await Promise.all([app.inject(turn(4, 1)), app.inject(turn(0, 1))]);
      expect(answers.map(r => r.statusCode).sort()).toEqual([200, 409]);
      const current = answers.find(r => r.statusCode === 200)!.json();
      expect((await me()).devClock).toEqual(current);
      expect(current.revision).toBe(2);
      expect(clock).toHaveLength(2);
      expect(sql.filter(s => s.includes('pg_advisory_unlock'))).toHaveLength(
        sql.filter(s => s.includes('pg_advisory_lock')).length,
      );
    } finally { await app.close(); }
  });
});

it('passes the paused instant to chart triggers even on a separate development fixture order', async () => {
  const { pool, sql, tick } = memory();
  const app = await buildServer({ pool, config: { ...enabled, ATG_TEST_ENDPOINTS: true } });
  try {
    const stop = await app.inject(turn(0, 1));
    expect(stop.statusCode).toBe(200);
    tick(20000);
    const result = await app.inject({ method: 'POST', url: '/test/age-account', cookies: cookie, payload: { days: 7 } });
    expect(result.statusCode).toBe(200);
    const transaction = sql.slice(sql.indexOf('BEGIN'), sql.indexOf('COMMIT') + 1);
    expect(transaction).toEqual(['BEGIN', 'probe:' + stop.json().nowMs, expect.stringContaining('UPDATE players'), 'COMMIT']);
  } finally { await app.close(); }
});

it('keeps the radar lamp lit for one real minute at any clock speed', async () => {
  const { pool, bells, tick } = memory();
  const app = await buildServer({ pool, config: enabled });
  try {
    expect((await app.inject(turn(240, 1))).statusCode).toBe(200);
    const start = Number((await withGameClock(pool, enabled, async () => gameNow())));
    tick(90_000);
    await app.inject({ url: '/me', cookies: cookie });
    // Four times the usual speed: one real minute is four calendar minutes.
    expect(bells).toEqual([[start + 120_000, start + 360_000]]);
  } finally { await app.close(); }
});

function memory() {
  const sql: string[] = [];
  const clock: Record<string, number>[] = [];
  let wall = 1_800_000_000_000;
  let locked: object | undefined;
  const bells: number[][] = [];
  const pool = {
    query: async (s: string, values: unknown[] = []) => {
      sql.push(s);
      if (s.includes('FROM combat_reports')) {
        bells.push(values.slice(1).map(Number));
        return { rows: [] };
      }
      if (s.includes('FROM sessions')) return { rows: [{ id: '1' }] };
      if (s.includes('FROM bodies') || s.includes('UPDATE players')) return { rows: [] };
      throw Error(s);
    },
    connect: async () => Object.assign(new EventEmitter(), {
      release() { if (locked === this) throw Error('lock leaked'); },
      async query(s: string, values: number[] = []) {
        sql.push(s.includes("set_config('atg.probe_ms'") ? 'probe:' + String(values[0]) : s);
        if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(s) || s.includes('UPDATE players') || s.includes('set_config')) {
          return { rows: [] };
        }
        if (s.includes('pg_advisory_lock')) {
          if (locked) throw Error('concurrent use');
          locked = this;
        } else if (s.includes('pg_advisory_unlock')) {
          if (locked !== this) throw Error('wrong lock holder');
          locked = undefined;
        } else if (s.includes('clock_timestamp()')) {
          return { rows: [{ wall_ms: String(wall) }] };
        } else if (s.includes('FROM dev_clock')) {
          return { rows: clock.map(row => ({ ...row })) };
        } else if (s.includes('INSERT INTO dev_clock')) {
          const [revision, base, speed, wall_ms, world_ms, remainder] = values;
          clock.push({ revision, base, speed, wall_ms, world_ms, remainder, seen_ms: wall_ms } as Record<string, number>);
        } else if (s.includes('UPDATE dev_clock')) {
          clock.at(-1)!.seen_ms = values[0]!;
        } else throw Error(s);
        return { rows: [] };
      },
    }),
  } as unknown as pg.Pool;
  return { pool, sql, clock, bells, tick: (ms: number) => { wall += ms; } };
}

describe('the persisted timeline', () => {
  it('keeps real protection through acceleration and counts its days through a pause', async () => {
    const { pool, tick } = memory();
    const day = 86400000;
    const run = <T>(fn: () => Promise<T>) => withGameClock(pool, enabled, fn);
    const start = await run(async () => gameNow());
    const primary = { x: 1, y: 1 };
    const shield = { createdMs: start, voided: false, primary };
    await run(() => setDevSpeed(3600, 1));
    tick(day);
    await run(async () => {
      expect(gameNow()).toBe(start + 60 * day);
      expect(shieldCovers(shield, primary, gameNow())).toBe(true);
      await setDevSpeed(0, 2);
    });
    tick(day * 15);
    await run(async () => {
      expect(gameNow()).toBe(start + 60 * day);
      expect(shieldCovers(shield, primary, gameNow())).toBe(false);
      expect(worldAtWall(start + day * 12)).toBe(gameNow());
    });
  });

  it('gives the chart, weather and stocks the same instant at a steady or changing speed', async () => {
    async function record(speeds: number[]) {
      const { pool, tick } = memory();
      const run = <T>(fn: () => Promise<T>) => withGameClock(pool, enabled, fn);
      const asOfMs = await run(async () => gameNow());
      for (const speed of speeds) {
        await run(() => setDevSpeed(speed, currentClock()!.revision));
        tick(1000);
      }
      const sky = { query: async (sql: string) => {
        expect(sql).toContain(calendarSql());
        expect(sql).not.toContain('now()');
        return { rows: [{ id: 'one', seed: 'local', climate: 'temperate', artificial: false }] };
      } } as unknown as pg.Pool;
      return run(async () => ({
        instant: gameNow(),
        sight: liveSight(),
        skies: await presentSkies(sky, 'one', enabled),
        stock: evalLazy({ amount: 1, asOfMs, ratePerDay: 86400 }, gameNow(), enabled.TIME_SCALE),
      }));
    }
    const turns = [0, 1200, 600, 0, 3600, 600, 1200, 0, 3600, 1200];
    const varied = await record(turns);
    const fixed = await record(Array(10).fill(1200));
    expect(varied).toEqual(fixed);
    expect(varied.stock).toBe(12001);
    expect(liveSight()).toBe(sightScopes);
  });
  it('resumes across pools, including downtime, a backwards wall clock and a stop', async () => {
    const { pool, tick, clock } = memory();
    const read = () => withGameClock({ ...pool } as pg.Pool, enabled, async () => currentClock()!);
    const start = await read();
    tick(17);
    await withGameClock(pool, enabled, () => setDevSpeed(1, 1));
    tick(599);
    const at = await read();
    expect(at).toMatchObject({ nowMs: start.nowMs + 26, speed: 1, revision: 2, remainder: 59 });
    tick(-123);
    expect(await read()).toEqual(at);
    await withGameClock(pool, enabled, () => setDevSpeed(0, 2));
    tick(95123);
    await withGameClock(pool, enabled, async () => {
      expect(gameNow()).toBe(at.nowMs);
      expect(wallAt(gameNow())).toBe(at.wallMs + 95000);
      expect(reachedAt(gameNow())).toBe(at.wallMs - 59);
      expect(worldAtWall(start.wallMs + 527)).toBe(start.nowMs + 25);
      expect(worldAtWall(at.wallMs + 100)).toBe(at.nowMs);
      await setDevSpeed(60, 3);
    });
    tick(1);
    expect(await read()).toMatchObject({ nowMs: at.nowMs + 1, speed: 60, revision: 4, remainder: 59 });
    expect(clock).toHaveLength(4);
    await expect(withGameClock(pool, { ...enabled, TIME_SCALE: 4 }, async () => 0)).rejects.toThrow('TIME_SCALE');
    expect(await read()).toMatchObject({ revision: 4 });
    expect(currentClock()).toBeUndefined();
  });

  it('does not reserve a client on the fixed path, and releases on failure', async () => {
    const { pool, sql } = memory();
    expect(await withGameClock(pool, { ...enabled, ATG_DEV_CLOCK: false }, async () => calendarSql())).toBe('now()');
    expect(sql).toEqual([]);
    await expect(withGameClock(pool, enabled, async () => { throw Error('refused'); })).rejects.toThrow('refused');
    await withGameClock(pool, enabled, async () => {
      const reading = currentClock();
      await withGameClock(pool, enabled, async () => expect(currentClock()).toBe(reading));
    });
    expect(sql.filter(s => s.includes('pg_advisory_unlock'))).toHaveLength(2);
  });

  it('keeps the first holder’s days on the real calendar after a fast seal and a stop', async () => {
    const { pool, tick } = memory();
    const run = <T>(fn: () => Promise<T>) => withGameClock(pool, enabled, fn);
    const start = await run(async () => gameNow());
    await run(() => setDevSpeed(3600, 1));
    tick(5000);
    await run(() => setDevSpeed(0, 2));
    const hold = 60 * 86400000;
    tick(hold);
    const at = start + 300000;
    const saved = { kind: 'ship', phase: 'released', orderedMs: start, dueMs: at,
      sealedMs: at, unlockMs: at + hold, endedMs: at + hold,
      events: [{ phase: 'sealed', atMs: at }, { phase: 'released', atMs: at + hold }],
    } as ReceiptEntry;
    expect(sealedHistory(saved)).toBe(saved);
    const view = await run(async () => sealedHistory(saved));
    const seal = start + 5000;
    expect(view).toMatchObject({ orderedMs: start, dueMs: seal, sealedMs: seal,
      unlockMs: seal + hold, endedMs: seal + hold });
    expect(view.events.map(e => e.atMs)).toEqual([seal, seal + hold]);
    expect(saved.dueMs).toBe(at);
  });

  it('uses the instant a deadline was reached for delayed and paused handlers, then restores the pass', async () => {
    const { pool, tick } = memory();
    const run = <T>(fn: () => Promise<T>) => withGameClock(pool, enabled, fn);
    const start = await run(async () => gameNow());
    await run(() => setDevSpeed(1200, 1));
    tick(1000);
    await run(() => setDevSpeed(0, 2));
    tick(5000);
    const queue = [start + 5001, start + 20000].map((at, i) => ({
      id: i + 1, kind: 'pop_daily', due_at: new Date(at), payload: {},
    }));
    const db = {
      connect: async () => ({
        release() {},
        query: async (s: string) => ({
          rows: s.includes('next_event') ? queue.splice(0, 1) : /FROM (probe|radar)_tracks/.test(s) ? [{}] : [],
        }),
      }),
    } as unknown as pg.Pool;
    const readings: number[][] = [];
    await run(async () => {
      const result = await processDueEvents(db, {
        pop_daily: async () => { readings.push([gameNow(), wallAt(gameNow())]); },
      });
      expect(result).toEqual({ processed: 2, failed: 0 });
      expect(readings).toEqual([[start + 5001, start + 251], [start + 20000, start + 1000]]);
      expect(gameNow()).toBe(start + 20000);
      expect(wallAt(gameNow())).toBe(start + 6000);
    });
  });

  it('pins census recovery, probe passages and the worker horizon to the same paused millisecond', async () => {
    const { pool, tick } = memory();
    const sql: string[] = [];
    let horizon: Date | undefined;
    let probe: number | undefined;
    const pass = {
      connect: async () => ({
        release() {},
        query: async (s: string, values: unknown[] = []) => {
          sql.push(s);
          if (s.includes('next_event')) horizon = values[0] as Date;
          if (s.includes('FROM probe_tracks')) {
            probe = values[0] as number;
            return { rows: [{}] };
          }
          return { rows: s.includes('FROM radar_tracks') ? [{}] : [] };
        },
      }),
    } as unknown as pg.Pool;
    await withGameClock(pool, enabled, () => setDevSpeed(0, 1));
    tick(5000);
    await withGameClock(pool, enabled, async () => {
      await restoreCensus(pass, 1000, new AbortController().signal);
      await processDueEvents(pass, {});
      expect(horizon?.getTime()).toBe(gameNow());
      expect(probe).toBe(gameNow());
      expect(sql.filter(s => s.includes('census_run')).every(s => s.includes(calendarSql()))).toBe(true);
    });
  });
});

it('dates the first census on a paused world even when its callback predates activation', async () => {
  const { pool, tick } = memory();
  const stamps: number[] = [];
  const c = { query: async (s: string, args: number[] = []) => {
    if (s.includes('INSERT INTO census_snapshots') || s.includes('INSERT INTO events')) stamps.push(args[0]!);
    return { rowCount: 1, rows: s.includes('RETURNING id') ? [{ id: '124' }] : [] };
  } } as unknown as pg.PoolClient;
  const nowMs = await withGameClock(pool, enabled, async () => {
    await setDevSpeed(0, 1);
    return gameNow();
  });
  tick(9999999);
  await withGameClock(pool, enabled, () => census(c, {
    id: '123', kind: 'census_run', dueAt: new Date(nowMs), payload: {},
  }));
  expect(stamps).toEqual([nowMs, nowMs + 60000]);
});
