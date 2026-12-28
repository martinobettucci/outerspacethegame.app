/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 | docs/SCHEMA.md §160 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { EXCHANGE_HOUR_MS } from '@atg/shared';
import { DEMO_ACCOUNTS, seed } from '../../src/db/seed.js';
import { listAnnouncements, withdrawAnnouncement } from '../../src/services/announcements.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('seeds each demo notice once and respects both withdrawal and expiry on another run', async () => {
  const url = pool.options.connectionString;
  if (!url || new URL(url).pathname !== '/atg_test') throw new Error('Expected the reserved test database');
  await seed(url);
  const { rows } = await pool.query(
    `SELECT p.email,a.* FROM market_announcements a JOIN players p ON p.id=a.author_id ORDER BY p.email`,
  );
  expect(rows).toHaveLength(2);
  const [demo, neighbor] = rows;
  expect(demo).toMatchObject({ email: DEMO_ACCOUNTS[0].email, kind: 'looking', good: 'fuel_cells', amount: 0.125 });
  expect(neighbor).toMatchObject({ email: DEMO_ACCOUNTS[1].email, kind: 'offering', good: 'water', amount: 2 });
  expect(rows.map(r => r.expires_at - r.created_at)).toEqual([3, 7].map(n => n * 24 * EXCHANGE_HOUR_MS));
  const board = () => listAnnouncements(pool, demo!.author_id, {});
  expect((await board()).entries.map(e => e.id)).toEqual([neighbor!.id, demo!.id]);
  await withdrawAnnouncement(pool, demo!.author_id, demo!.id);
  await pool.query(`UPDATE market_announcements SET created_at=now()-interval '169 hours',
    expires_at=now()-interval '1 hour' WHERE id=$1`, [neighbor!.id]);
  await seed(url);
  expect((await board()).entries).toEqual([]);
}, 60_000);
