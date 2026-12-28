/** @spec docs/BACKLOG.md#O5-41 | docs/DAT.md §14.185 | docs/DESIGN_GUIDE.md §§3.3, 3.4.1 | docs/MANUAL_PLAN.md §§10.134, 10.152 | docs/SCHEMA.md §163 | docs/DAT.md §14.174 */
/** @spec docs/BACKLOG.md#O6-91 | docs/DAT.md §14.174 | docs/SCHEMA.md §157 */
import { AsyncLocalStorage } from 'node:async_hooks';
import type pg from 'pg';
import { advanceClock, devClockStops, type DevClockReading } from '@atg/shared';
import type { Config } from '../config.js';

interface ClockScope {
  pool: pg.Pool;
  db: pg.PoolClient;
  history: DevClockReading[];
  reading: DevClockReading;
}

// There is no scope, queue or connection to create on a deployment.
let scope: AsyncLocalStorage<ClockScope> | undefined;
let tails: WeakMap<pg.Pool, Promise<void>> | undefined;

export function currentClock() {
  return scope?.getStore()?.reading;
}

// Keep the fixed path as a direct system reading, including under a test
// clock. Only the first enabled operation installs the scoped reader.
// A callback registered before startup must read this binding when invoked.
export let gameNow = () => Date.now();

/** A date from the human calendar, e.g. registration, on the saved calendar. */
export function worldAtWall(wallMs: number): number {
  const segment = scope?.getStore()?.history.findLast(s => s.wallMs <= wallMs);
  return segment ? advanceClock(segment, Math.floor(wallMs)).nowMs : wallMs;
}

/** First real millisecond reaching a saved deadline, even if a stop followed it.
 * Before activation the two calendars coincide. */
export function reachedAt(nowMs: number): number {
  const segment = scope?.getStore()?.history.findLast(s => s.nowMs < nowMs && s.speed > 0);
  if (!segment) return nowMs;
  const game = BigInt(Math.ceil(nowMs) - segment.nowMs) * BigInt(segment.base) - BigInt(segment.remainder);
  return segment.wallMs + Number((game - 1n) / BigInt(segment.speed) + 1n);
}

/** Human protections run even during a stop. Dated events use their own edge. */
export function wallAt(nowMs: number): number {
  const reading = currentClock();
  if (!reading) return nowMs;
  return nowMs === reading.nowMs ? reading.wallMs : reachedAt(nowMs);
}

/** The pass can catch up many edges. A service called from a handler sees
 * its own deadline, including the first wall instant that reached it. The
 * outer horizon and the actual time of an order remain unchanged. */
export function atDeadline<T>(nowMs: number, handle: () => Promise<T>): Promise<T> {
  const active = scope?.getStore();
  if (!scope || !active) return handle();
  const reading = { ...active.reading, nowMs, wallMs: reachedAt(nowMs) };
  return scope.run({ ...active, reading }, handle);
}

/** Only an integer taken from this operation can enter a SQL expression.
 * Without a scope preserve the original statement, including its time source. */
export function calendarSql(original: 'now()' | 'statement_timestamp()' | 'clock_timestamp()' = 'now()', at?: number) {
  const reading = currentClock();
  if (!reading) return original;
  const ms = at ?? reading.nowMs;
  if (!Number.isSafeInteger(ms)) throw new RangeError('Invalid calendar instant');
  return `to_timestamp(${ms}::double precision / 1000)`;
}

async function append(db: pg.PoolClient, s: DevClockReading) {
  await db.query(
    `INSERT INTO dev_clock (revision, base, speed, wall_ms, world_ms, remainder, seen_ms)
     VALUES ($1, $2, $3, $4, $5, $6, $4)`,
    [s.revision, s.base, s.speed, s.wallMs, s.nowMs, s.remainder],
  );
}

async function sample(db: pg.PoolClient, base: number, start = true) {
  const { rows } = await db.query(
    'SELECT revision, base, speed, wall_ms, world_ms, remainder, seen_ms FROM dev_clock ORDER BY revision',
  );
  const history: DevClockReading[] = rows.map(r => ({
    revision: Number(r.revision), base: Number(r.base), speed: Number(r.speed),
    wallMs: Number(r.wall_ms), nowMs: Number(r.world_ms), remainder: Number(r.remainder),
  }));
  const last = history.at(-1);
  if (last && last.base !== base) throw new Error(`TIME_SCALE — cette sauvegarde exige ${last.base}.`);
  const { rows: [stamp] } = await db.query(
    'SELECT floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint AS wall_ms',
  );
  const wallMs = Number(stamp.wall_ms);
  if (!last) {
    const reading = { revision: 1, base, speed: base, wallMs, nowMs: wallMs, remainder: 0 };
    if (start) await append(db, reading);
    return { history: start ? [reading] : [], reading };
  }
  const seen = Number(rows.at(-1).seen_ms);
  const reading = advanceClock(last, Math.max(wallMs, seen));
  if (seen < wallMs) {
    await db.query('UPDATE dev_clock SET seen_ms = $1 WHERE revision = $2', [wallMs, last.revision]);
  }
  return { history, reading };
}

function inClock<T>(clock: ClockScope, work: () => Promise<T>) {
  if (!scope) {
    scope = new AsyncLocalStorage<ClockScope>();
    gameNow = () => currentClock()?.nowMs ?? Date.now();
  }
  return scope.run(clock, work);
}

// @spec docs/BACKLOG.md#O5-41 | docs/SCHEMA.md §163 | docs/DAT.md §§14.174, 14.185
/** A migration already holds the clock lock. Share its transaction and
 * the saved calendar with every service, without starting a new dial. */
export async function withSavedClock<T>(
  pool: pg.Pool, db: pg.PoolClient, base: number, work: (nowMs: number) => Promise<T>,
) {
  const clock = await sample(db, base, false);
  const settle = () => work(clock.reading.nowMs);
  return clock.history.length ? inClock({ pool, db, ...clock }, settle) : settle();
}

/** A turn is a single autocommitted write, after authentication and validation.
 * Only the caller holding the database clock can append. */
export async function setDevSpeed(speed: number, revision: number) {
  const active = scope?.getStore();
  if (!active) throw new Error('No development clock');
  const { reading, db } = active;
  if (!devClockStops(reading.base).includes(speed)) return 'invalid';
  if (revision !== reading.revision) return 'stale';
  if (speed === reading.speed) return reading;
  const next = { ...reading, speed, revision: revision + 1 };
  await append(db, next);
  active.history.push(next);
  active.reading = next;
  return next;
}

/** Serialize locally before borrowing a connection. A burst of reads must
 * leave room for the holder's own game transactions. The session lock covers
 * the complete request or pass, across its ordinary commits and rollbacks. */
export function withGameClock<T>(
  pool: pg.Pool, config: Pick<Config, 'ATG_DEV_CLOCK' | 'TIME_SCALE'>, work: () => Promise<T>,
): Promise<T> {
  if (!config.ATG_DEV_CLOCK || scope?.getStore()?.pool === pool) return work();
  tails ??= new WeakMap();
  const previous = tails.get(pool) ?? Promise.resolve();
  const result = previous.then(async () => {
    const db = await pool.connect();
    let broken = true;
    const lost = () => { broken = true; };
    db.on('error', lost);
    try {
      await db.query('SELECT pg_advisory_lock(727091)');
      broken = false;
      const clock = await sample(db, config.TIME_SCALE);
      return await inClock({ pool, db, ...clock }, work);
    } finally {
      if (!broken) {
        try {
          await db.query('SELECT pg_advisory_unlock(727091)');
        } catch { broken = true; }
      }
      db.removeListener('error', lost);
      db.release(broken);
    }
  });
  tails.set(pool, result.then(() => {}, () => {}));
  return result;
}
