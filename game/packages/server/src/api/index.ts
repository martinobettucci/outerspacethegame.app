/** @spec docs/BACKLOG.md#O6-23 | docs/OVERHAUL.md §O6.1/13/23 | docs/DAT.md §14.26 */
/** @spec All declarations and algorithms in this file implement: docs/DAT.md §2/§4/§5; docs/BACKLOG.md §P1–§P4. */
import { config } from '../config.js';
import { createPool } from '../db/pool.js';
import { buildServer } from './server.js';

const pool = createPool();
const app = await buildServer({ pool, config });

try {
  await app.listen({ port: config.API_PORT, host: process.env.ATG_PROOF === '1' ? 'localhost' : '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
