/** @spec docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/EXCHANGE.md §13.3 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { combatStats, GAME_DAY_SECONDS } from '@atg/shared';
import { config } from '../../src/config.js';
import { meetingFix, TABLE_LOTS } from '../../src/db/meetingPair.js';
import { seed } from '../../src/db/seed.js';
import { fighters, hullRows } from '../../src/services/combatHulls.js';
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
  // The two starting ships keep the range promised by O3.15. The loaded ones are for the table.
  const starters = (roster: typeof left) => roster.ships.filter(s => s.issuedName).map(s => s.id);
  for (const roster of [left, right]) {
    expect(roster.ships.map(s => s.category).sort()).toEqual(['cargo', 'cargo', 'civil', 'combat', 'personal']);
    expect(roster.circles.length).toBeGreaterThan(0);
    expect(roster.home?.helped).toBe(true);
  }
  expect(left.ships).toHaveLength(5);
  const free = await pool.query(`SELECT owner_id FROM npcs WHERE owner_id=ANY($1) AND bound_host_type IS NULL
    AND account_bound_until IS NULL`, [[a, b]]);
  expect(free.rows.map(r => r.owner_id).sort()).toEqual([a, b].sort());
  const { rows: holds } = await pool.query(`SELECT name,cargo,item_cargo,vehicle_containers,settlers,settlers_origin_body_id
    FROM ships WHERE owner_id=ANY($1) AND issued_name IS NULL ORDER BY name`, [[a, b]]);
  expect(holds.map(h => [h.name, h.vehicle_containers, h.settlers])).toEqual(
    [['Caravan', 0, 0], ['Heron', 0, 0], ['Kestrel', 0, 0], ['Lantern', 0, 40], ['Packhorse', 1, 0], ['Sentinel', 0, 0]]);
  expect(holds[3]!.settlers_origin_body_id).toBe(left.home!.id);
  expect(holds[4]).toMatchObject({ cargo: TABLE_LOTS.host.cargo, item_cargo: TABLE_LOTS.host.items });
  // One gun on each side, able to fire once it has left its port.
  const armed = await fighters(pool, await hullRows(pool, "s.owner_id=ANY($1::uuid[]) AND s.hull_category='combat'", [[a, b]]), gameNow());
  expect(armed.map(s => [s.name, combatStats({ ...s.fit, occupied: s.occupied }).canFire]).sort()).toEqual([['Kestrel', true], ['Sentinel', true]]);
  expect((await pool.query('SELECT FROM meetings WHERE channel_id=$1', [ch])).rowCount).toBe(0);
  const bodies = (await pool.query<{ x: number; y: number; body_type: string }>('SELECT x,y,body_type FROM bodies')).rows;
  const terms = { ...meetingFix(left.home!, right.home!, bodies), limit: 2,
    date: gameNow() + Math.ceil(8 * GAME_DAY_SECONDS * 1000 / config.TIME_SCALE) };
  for (const [pilot, roster] of [[a, left], [b, right]] as const) {
    const review = await previewMeeting(pool, pilot, ch, { terms, ships: starters(roster) });
    expect(review.arrival).toBeLessThan(terms.date);
    expect(review.bills.every(s => !s.waiting && !s.storesShort && !s.fuelShort)).toBe(true);
  }
  const proposal = await meetingOrder(pool, a, ch, { kind: 'propose', terms, ships: starters(left) });
  await seed(url);
  expect(await pilots()).toEqual(first);
  expect((await listComms(pool, a)).channels).toEqual(channels);
  const accepted = await meetingOrder(pool, b, ch, { kind: 'accept', ...proposal, ships: starters(right) });
  await meetingOrder(pool, a, ch, { kind: 'withdraw', ...accepted });
}, 90_000);
