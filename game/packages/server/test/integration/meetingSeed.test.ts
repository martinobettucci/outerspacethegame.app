/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { GAME_DAY_SECONDS } from '@atg/shared';
import { config } from '../../src/config.js';
import { meetingFix } from '../../src/db/meetingPair.js';
import { seed } from '../../src/db/seed.js';
import { listComms } from '../../src/services/comms.js';
import { meetingOrder, previewMeeting, readRoster } from '../../src/services/meetings.js';
import { gameNow } from '../../src/sim/devClock.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool?.end(); });

it('keeps a second pair able to leave by an answered channel, with no manufactured order', async () => {
  const url = pool.options.connectionString;
  if (!url || new URL(url).pathname !== '/atg_test') throw new Error('Expected the reserved test database');
  await seed(url);
  const pilots = async () => (await pool.query(
    "SELECT id,email FROM players WHERE email='horizon@atg.local' OR email ~ '^meridian-[0-9]+@atg[.]local$' ORDER BY email",
  )).rows;
  const first = await pilots();
  expect(first).toHaveLength(2);
  const [a, b] = first.map(row => String(row.id)) as [string, string];
  const channels = (await listComms(pool, a)).channels;
  expect(channels).toHaveLength(1);
  const ch = channels[0]!.id;
  expect((await listComms(pool, b)).channels[0]?.id).toBe(ch);
  const left = await readRoster(pool, a, ch);
  const right = await readRoster(pool, b, ch);
  for (const roster of [left, right]) {
    expect(roster.ships.map(s => s.category)).toEqual(['personal', 'cargo']);
    expect(roster.circles.length).toBeGreaterThan(0);
    expect(roster.home?.helped).toBe(true);
  }
  expect((await pool.query('SELECT FROM meetings WHERE channel_id=$1', [ch])).rowCount).toBe(0);
  const bodies = (await pool.query<{ x: number; y: number; body_type: string }>('SELECT x,y,body_type FROM bodies')).rows;
  const terms = { ...meetingFix(left.home!, right.home!, bodies), limit: 2,
    date: gameNow() + Math.ceil(8 * GAME_DAY_SECONDS * 1000 / config.TIME_SCALE) };
  for (const [pilot, roster] of [[a, left], [b, right]] as const) {
    const review = await previewMeeting(pool, pilot, ch, { terms, ships: roster.ships.map(s => s.id) });
    expect(review.arrival).toBeLessThan(terms.date);
    expect(review.bills.every(s => !s.waiting && !s.storesShort && !s.fuelShort)).toBe(true);
  }
  const proposal = await meetingOrder(pool, a, ch, { kind: 'propose', terms, ships: left.ships.map(s => s.id) });
  await seed(url);
  expect(await pilots()).toEqual(first);
  expect((await listComms(pool, a)).channels).toEqual(channels);
  const accepted = await meetingOrder(pool, b, ch, { kind: 'accept', ...proposal, ships: right.ships.map(s => s.id) });
  await meetingOrder(pool, a, ch, { kind: 'withdraw', ...accepted });
}, 90_000);
