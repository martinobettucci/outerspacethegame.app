/** @spec docs/BACKLOG.md#O6-17 | docs/OBSERVATORY.md §1–4 | docs/SCHEMA.md §079 | docs/BALANCE_LOG.md M1–M12 | docs/DESIGN_GUIDE.md §19 | docs/DAT.md §14.15 */
import { config } from '../config.js';
import { createPool } from './pool.js';
import { evidence } from '../observatory/journal.js';
import { boundary, encodeReport, measure } from '../observatory/report.js';

const url = new URL(config.DATABASE_URL);
if (
  !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
  url.protocol !== 'postgres:' ||
  url.search ||
  url.hash ||
  url.port !== '55432' ||
  !/^\/atg_dev_proof_[a-z0-9_]+$/.test(url.pathname) ||
  config.ATG_TEST_ENDPOINTS
)
  throw Error('Expected a local development demonstration database without test endpoints.');
const args = process.argv.slice(2);
const pool = createPool();
try {
  const c = await pool.connect();
  try {
    await c.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await c.query('SET LOCAL statement_timeout = 30000');
    const now = Date.now();
    const data = await evidence(c, now);
    await c.query('COMMIT');
    if (args.length > 2) throw Error('Use all, census or two UTC millisecond bounds');
    const { from, until } =
      args.length === 2
        ? { from: Number(args[0]), until: Number(args[1]) }
        : boundary(data, now, args[0] ?? 'all');
    if (until > now) throw Error('A campaign cannot use a future boundary');
    console.log(encodeReport(measure(data, from, until, config.TIME_SCALE)));
  } catch (err) {
    await c.query('ROLLBACK');
    throw err;
  } finally {
    c.release();
  }
} finally {
  await pool.end();
}
