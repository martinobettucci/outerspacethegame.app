/** @spec docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
/** @verifies docs/BACKLOG.md#O1-103 | docs/GAME_BOOK.md §4 | docs/DAT.md §14.156 | docs/SCHEMA.md §150 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { PROBE_SCAN_PC } from '@atg/shared';
import { seed } from '../../src/db/seed.js';
import { readProbeJournal } from '../../src/services/probeJournal.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it('builds and flies a demonstration probe once, with a closed reading of the launch site', async () => {
  const url = pool.options.connectionString;
  if (!url || new URL(url).pathname !== '/atg_test') throw new Error('Expected the reserved test database');
  await seed(url);
  const receipts = async () => pool.query(
    `SELECT s.id,s.owner_id,s.x,s.y,s.status,b.body_id,b.built_at,e.due_at
     FROM ships s JOIN probe_builds b ON b.probe_id=s.id
     JOIN events e ON e.payload->>'shipId'=s.id::text AND e.kind='ship_arrival' AND e.processed_at IS NOT NULL
     JOIN players p ON p.id=s.owner_id WHERE p.display_name='Sovereign Lucky'`);
  const { rows } = await receipts();
  expect(rows).toHaveLength(1);
  const s = rows[0]!;
  expect(s.status).toBe('idle');
  const book = await readProbeJournal(pool, s.owner_id, s.id);
  const home = book?.entries.find(e => e.id === s.body_id);
  expect(home?.kind).toBe('planet');
  expect(Math.hypot(s.x - home!.x, s.y - home!.y)).toBeGreaterThan(PROBE_SCAN_PC);
  expect(home!.firstSeenMs).toBeGreaterThanOrEqual(s.built_at.getTime());
  expect(home!.lastSeenMs).toBeLessThan(s.due_at.getTime());
  await seed(url);
  expect((await receipts()).rows).toEqual(rows);
}, 60_000);
