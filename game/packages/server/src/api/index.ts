/** @spec docs/BACKLOG.md#O6-25 | docs/BACKLOG.md §P1 | docs/OVERHAUL.md §O6.25 | docs/DAT.md §14/14.28 | docs/SCHEMA.md §061 | CLAUDE.md §20 */
/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
import { config } from '../config.js';
import { createPool } from '../db/pool.js';
import { attachTermination } from '../operations/termination.js';
import { sanitizeStop } from '../operations/safeEvents.js';
import { buildServer } from './server.js';

const pool = createPool();
pool.on('error', () => console.error(JSON.stringify({ service: 'api', msg: 'pool_error' })));
let app: Awaited<ReturnType<typeof buildServer>> | undefined;
let stopping = false;
let failed = false;
let stop!: () => void;
let finished!: () => void;
const requested = new Promise<void>((resolve) => {
  stop = resolve;
});
const closed = new Promise<void>((resolve) => {
  finished = resolve;
});
const detach = attachTermination(() => {
  stopping = true;
  stop();
  return closed;
});

try {
  app = await buildServer({ pool, config });
  if (!stopping) {
    await app.listen({
      port: config.API_PORT,
      host: process.env.ATG_PROOF === '1' ? 'localhost' : '0.0.0.0',
    });
    console.log(JSON.stringify({ service: 'api', msg: 'ready' }));
    await requested;
  }
} catch {
  failed = true;
} finally {
  try {
    await app?.close();
  } catch {
    failed = true;
  }
  try {
    await pool.end();
  } catch {
    failed = true;
  }
  finished();
  detach();
  console.log(
    JSON.stringify({
      service: 'api',
      ...sanitizeStop({ reason: stopping ? 'signal' : 'fatal_error', graceful: !failed }),
    }),
  );
  if (failed) process.exitCode = 1;
}
