/** @verifies docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
import { spawn } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { config } from '../../src/config.js';
import { enqueue, EventFailure, lockTimeline, processDueEvents } from '../../src/sim/events.js';
import { createTestPool } from './helpers.js';
import { localFixtures } from './reservation.js';

let pool: pg.Pool;
beforeAll(async () => {
  pool = await createTestPool();
});
beforeEach(async () => {
  await pool.query('DELETE FROM events');
});
afterAll(async () => {
  await pool.end();
});

async function until(condition: () => boolean | Promise<boolean>, reason: string) {
  const end = performance.now() + 15_000;
  do {
    if (await condition()) return;
    await pause(25);
  } while (performance.now() < end);
  throw new Error(reason);
}

const workers = new Set<ReturnType<typeof start>>();
function start(speed = 1) {
  const worker = spawn(process.execPath, ['--import', 'tsx', 'src/worker/index.ts'], {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'development',
      DATABASE_URL: localFixtures(config.DATABASE_URL).fixtures,
      ATG_TEST_ENDPOINTS: '0',
      TICK_MS: '60000',
      TIME_SCALE: String(speed),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let exit: number | null | undefined;
  worker.stdout.on('data', (chunk) => {
    output += chunk;
  });
  worker.stderr.on('data', (chunk) => {
    output += chunk;
  });
  worker.once('close', (code) => {
    exit = code;
  });
  const result = {
    exited: () => exit !== undefined,
    output: () => output,
    saw: (msg: string) => until(() => output.includes('"msg":"' + msg + '"'), 'No worker message ' + msg),
    signal: (signal: 'SIGINT' | 'SIGTERM' = 'SIGTERM') => worker.kill(signal),
    async stop() {
      if (!result.exited()) result.signal();
      await until(result.exited, 'Worker did not close the pool');
      workers.delete(result);
      expect(exit).toBe(0);
      expect(output.match(/"msg":"arrêt demandé"/g)).toHaveLength(1);
      expect(output.match(/"msg":"arrêt"/g)).toHaveLength(1);
      expect(output).toContain('"closed":true');
      expect(output).not.toContain('never-print');
    },
    async cleanup() {
      if (!result.exited()) {
        worker.kill('SIGTERM');
        for (let n = 0; n < 100 && !result.exited(); n++) await pause(20);
        if (!result.exited()) worker.kill('SIGKILL');
        await until(result.exited, 'Worker not reaped');
      }
    },
  };
  workers.add(result);
  return result;
}
afterEach(async () => {
  for (const worker of workers) await worker.cleanup();
  workers.clear();
});

async function held(block: (db: pg.PoolClient, heldByMe: () => Promise<number>) => Promise<void>) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // pg_stat_activity can reuse one snapshot for the duration of a
    // transaction. Inspect lock waiters, including processes started later.
    const count = async () =>
      (
        await db.query<{ n: number }>(
          `SELECT count(DISTINCT pid)::int AS n FROM pg_locks
       WHERE NOT granted AND pg_backend_pid() = ANY(pg_blocking_pids(pid))`,
        )
      ).rows[0]!.n;
    await block(db, count);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
}

it('starts exactly one census chain on simultaneous boot and interrupts both idle waits', async () => {
  const pair: ReturnType<typeof start>[] = [];
  await held(async (db, count) => {
    await lockTimeline(db);
    pair.push(start(), start());
    await until(async () => (await count()) === 2, 'The two boot transactions must both wait');
    for (const worker of pair) expect(worker.output()).not.toContain('démarrage');
  });
  for (const worker of pair) await worker.saw('démarrage');
  await until(
    async () =>
      (await pool.query(`SELECT 1 FROM events WHERE kind='census_run' AND processed_at IS NOT NULL`))
        .rowCount === 1,
    'The initial job did not run',
  );
  for (const worker of pair) await worker.stop();
  const result = await pool.query(
    `SELECT id, processed_at, due_at FROM events WHERE kind='census_run' ORDER BY id`,
  );
  expect(result.rows).toHaveLength(2);
  const [first, next] = result.rows;
  expect(first.processed_at).toBeTruthy();
  expect(next.processed_at).toBeNull();
  const observation = next.due_at.getTime() - 21_600_000;
  expect(observation).toBeGreaterThanOrEqual(first.due_at.getTime() - 1);
  expect(observation).toBeLessThanOrEqual(Date.now() + 1);
  const traces = pair.map((w) => w.output()).join('');
  expect(traces).toContain('"parentId":"' + first.id + '"');
  expect(traces).toContain('"eventId":"' + next.id + '"');
}, 35_000);

it('stays unready and leaves the queue untouched if interrupted while starting', async () => {
  const worker = start();
  await held(async (db, count) => {
    await lockTimeline(db);
    await until(async () => (await count()) === 1, 'Expected a waiting starter');
    worker.signal('SIGINT');
    await worker.saw('arrêt demandé');
    worker.signal();
  });
  await worker.stop();
  expect(worker.output()).not.toContain('démarrage');
  expect((await pool.query('SELECT 1 FROM events')).rowCount).toBe(0);
}, 30_000);

it('finishes the active batch on repeated signals and resumes the remainder on the next boot', async () => {
  await pool.query(`INSERT INTO events(due_at,kind,payload)
    SELECT now()-interval '1 second','noop','{"marker":"never-print"}'::jsonb FROM generate_series(1,101)`);
  const worker = start(3600);
  await held(async (db, count) => {
    await db.query('SELECT id FROM events ORDER BY id LIMIT 1 FOR UPDATE');
    await worker.saw('démarrage');
    await until(async () => (await count()) === 1, 'Expected a drain transaction');
    worker.signal();
    await worker.saw('arrêt demandé');
    worker.signal('SIGINT');
    await pause(60);
    expect(worker.exited()).toBe(false);
  });
  await worker.stop();
  const completed = async () =>
    (await pool.query("SELECT 1 FROM events WHERE kind='noop' AND processed_at IS NOT NULL")).rowCount;
  expect(await completed()).toBe(100);
  expect(worker.output()).toContain('"committed":100');
  const recovered = start(3600);
  await recovered.saw('démarrage');
  await until(async () => (await completed()) === 101, 'The last job was stranded');
  await recovered.stop();
  expect(
    (await pool.query("SELECT 1 FROM events WHERE kind='census_run' AND processed_at IS NULL")).rowCount,
  ).toBe(1);
}, 45_000);

it('does not echo an unknown event kind, and leaves it for a consumer that understands it', async () => {
  await pool.query("INSERT INTO events(due_at,kind,payload) VALUES(now(),'never-print','{}')");
  const worker = start();
  await worker.saw('handler manquant');
  await worker.stop();
  expect(
    (await pool.query("SELECT 1 FROM events WHERE kind='never-print' AND processed_at IS NULL")).rowCount,
  ).toBe(1);
}, 30_000);

it('reports only committed batches and retains the exact failed job for retry', async () => {
  const id = await enqueue(pool, 'noop', new Date(1));
  const failed = await enqueue(pool, 'noop', new Date(2));
  const batches: number[] = [];
  const afterCommit = (n: number) => {
    batches.push(n);
  };
  const error = await processDueEvents(
    pool,
    {
      noop: async (db, event) => {
        if (event.id !== failed) return;
        await enqueue(db, 'noop', new Date(3));
        throw new Error('never-print');
      },
    },
    { batchSize: 1, afterCommit },
  ).catch((reason) => reason);
  expect(error).toBeInstanceOf(EventFailure);
  expect(error.eventId).toBe(failed);
  expect(String(error)).not.toContain('never-print');
  expect(batches).toEqual([1]);
  const pending = await pool.query('SELECT id,processed_at FROM events ORDER BY id');
  expect(pending.rows.map((r) => [r.id, !!r.processed_at])).toEqual([
    [id, true],
    [failed, false],
  ]);
  const retry = await processDueEvents(
    pool,
    { noop: async () => {} },
    {
      afterCommit: () => {
        throw Error('unavailable');
      },
    },
  );
  expect(retry).toEqual({ processed: 1, failed: 0 });
});
