/** @spec docs/BACKLOG.md#O3-17 | docs/DAT.md §14.189 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import { expect, it } from 'vitest';
import type pg from 'pg';
import { MEETING_SHIPS, type MeetingTerms } from '@atg/shared';
import { gameNow } from '../../src/sim/devClock.js';
import { flyTogether } from '../../src/services/meetingFlight.js';
import { cleared, reviewFleet } from '../../src/services/meetingFleet.js';
import { appointments, meetingCard } from '../../src/services/meetingState.js';

const now = gameNow();
const point = { x: 1_000, y: 1_000 };
const home = { id: 'home', name: 'Quay', x: point.x - 4, y: point.y, helped: true };
const captain = (i: number) => 'captain-' + i;
const roster = (i: number, count: number) => Array.from({ length: count }, (_, n) => captain(i) + '-ship-' + n);
const terms: MeetingTerms = { ...point, date: now + 86_400_000, limit: 4 };
const result = (rows: unknown[]) => ({ rows, rowCount: rows.length });

/** Simulate row sets, never latency. Count the statements the real service
 * issues. SQL execution belongs to the separate integration measurement. */
function crowd(count: number, live: number, size: number) {
  const index = new Map<string, number>();
  const pairs = Array.from({ length: live }, (_, i) => {
    const players = [captain(i * 2), captain(i * 2 + 1)];
    for (const id of players) index.set(id, i);
    const sides = players.map((player_id, j) => ({
      meeting_id: 'meeting-' + i, player_id, roster: roster(i * 2 + j, size), home_name: 'PRIVATE ' + player_id, passage: 'away',
      seen_at: j ? null : new Date(),
    }));
    const present = sides.flatMap(side => side.roster.map((id, j) => ({
      id, owner_id: side.player_id, name: j ? 'PRIVATE' : 'Commander', hull_category: j ? 'cargo' : 'personal',
      meeting_arrived_at: new Date(now - 100),
    })));
    const m = { id: 'meeting-' + i, channel_id: 'pair-' + i, player_a: players[0], player_b: players[1],
      proposer: players[0], phase: 'agreed', berths: terms.limit, opens_at: new Date(now - 200),
      closes_at: new Date(now + 86_400_000), revision: 2, due_at: new Date(now), ...point, passage: 'away' };
    return { sides, m, present };
  });
  const calls = { list: 0, card: 0, ships: 0 };
  function query(sql: string, values: string[]) {
    if (sql.includes(' AS partner')) {
      const pair = pairs[index.get(values[0]!) ?? -1];
      return result(pair ? [{ ...pair.m, partner: 'Friend' }] : []);
    }
    // The first shield of the reader. None of these accounts is new.
    if (sql.includes('starter_primary')) return result([]);
    const i = Number(values?.[0]?.split('-')[1]);
    const entry = pairs[i];
    if (/^(BEGIN|COMMIT|ROLLBACK)/.test(sql) || sql.includes('FROM hostilities')) return result([]);
    if (sql.includes('WITH scopes AS')) return result([{ ...point, radius: 60 }]);
    if (sql.includes('FROM channels WHERE')) return result([entry!.m]);
    if (sql.includes('FROM meeting_sides')) return result(entry!.sides);
    if (sql.includes('FROM meeting_history')) return result([{ mine: true, kind: 'accept', terms, at_time: new Date(now - 200) }]);
    if (sql.includes('FROM ships')) {
      calls.ships++;
      return result(entry!.present);
    }
    throw Error('Unexpected appointment read ' + sql);
  }
  const pool = {
    query: async (sql: string, args: string[]) => { calls.list++; return query(sql, args); },
    connect: async () => ({
      on() {}, removeListener() {}, release() {},
      query: async (sql: string, args: string[]) => { calls.card++; return query(sql, args); },
    }),
  } as unknown as pg.Pool;
  return async () => {
    let cards = 0, bytes = 0, berths = 0, called = 0;
    for (let i = 0; i < count; i++) {
      const actor = captain(i);
      const list = await appointments(pool, actor);
      bytes += Buffer.byteLength(JSON.stringify(list));
      for (const item of list.appointments) {
        const card = await meetingCard(pool, actor, item.channel);
        cards++;
        const json = JSON.stringify(card);
        if (json.includes('PRIVATE ' + captain(i ^ 1) + '"') || json.includes(captain(i ^ 1) + '-ship-'))
          throw Error('Private partner data escaped');
        bytes += Buffer.byteLength(json);
        called += Number(!!card.current!.tableCall);
        berths += card.current!.presence.reduce((n, p) => n + p.count, 0);
      }
    }
    return { cards, bytes, berths, called, ...calls };
  };
}

it('reads 500 calendars and both sides of 200 live meetings with one set of hulls per open card', async () => {
  const run = crowd(500, 200, 8);
  const started = performance.now();
  const totals = await run();
  const ms = performance.now() - started;
  expect(totals).toMatchObject({ cards: 400, list: 500, ships: 400, berths: 3200 });
  // The two sides say who sits at the table: no more statements. Only the absent captain is called.
  expect(totals).toMatchObject({ called: 200 });
  expect(totals.card).toBeLessThanOrEqual(400 * 10);
  console.info('O3.15 in-memory calendars and cards', JSON.stringify({ ...totals, ms: +ms.toFixed(2) }));
  const full = await crowd(500, 200, MEETING_SHIPS)();
  expect(full.card).toBe(totals.card);
  expect(full.ships).toBe(totals.ships);
});

async function flight(size: number) {
  const ids = roster(0, size);
  const party = ids.map((id, i) => ({
    id, x: home.x, y: home.y, hull_category: i ? 'cargo' : 'personal', hull_size: i ? 's' : null,
    members: i ? [{ people: 'human' }] : [], status: 'docked', docked_body_id: home.id,
    owner_id: captain(0), accessories: [], survival: { food_2: 100, water: 100, oxygen: 20 },
    fuel: { cold: 50 }, engine_type: i ? 'cold' : null, cargo: {}, fuel_order: [],
  }));
  let calls = 0;
  let updates = 0, crew = 0, arrivals = 0;
  const c = { query: async (sql: string, values: unknown[] = []) => {
    calls++;
    if (sql.includes(' AS helped FROM ships')) return result([home]);
    if (sql.includes('FROM ships s LEFT JOIN players') && sql.includes('fleet_members')) return result(party);
    if (sql.includes('UPDATE ships s SET status=')) {
      const writes: { fuel: { cold: number }; watch: unknown }[] = JSON.parse(String(values[0]));
      updates += writes.length;
      for (const w of writes) if (w.watch) {
        expect(w.fuel.cold).toBeLessThan(50);
        crew++;
      }
      return result(writes);
    }
    if (sql.includes('INSERT INTO events')) {
      const batch = JSON.parse(String(values[0])) as { kind: string; payload: { legId: string } }[];
      arrivals += batch.filter(e => e.kind === 'ship_arrival').length;
      return result(batch.map((e, i) => ({ kind: e.kind, id: String(i + 1), leg: e.payload.legId })));
    }
    if (sql.includes('INSERT INTO economic_observations')) return result(values[2] as string[]);
    if (sql.includes('FROM bodies') || sql.includes('FROM ships') || sql.includes('DELETE FROM events')
        || sql.includes('FROM fleet_expeditions') || sql.includes('FROM junk_fields')) return result([]);
    throw new Error('Unexpected flight read ' + sql);
  } } as unknown as pg.PoolClient;
  const { route } = await reviewFleet(c, captain(0), { terms, ships: ids }, now);
  const review = calls;
  // A return uses the same wing writer without the independent world rebase.
  await flyTogether(c, 'passage', route, home, true);
  expect({ updates, crew, arrivals }).toEqual({ updates: size, crew: size - 1, arrivals: size });
  return { review, write: calls - review };
}

it('keeps the query count constant from two to sixty-four ships including combat, supplies and the ledger', async () => {
  const cost = await flight(2);
  expect(await flight(MEETING_SHIPS)).toEqual(cost);
  console.info('O3.15 wing statements before world rebase', JSON.stringify(cost));
});

it('releases a signed wait on supply, never on a new risk or changed equipment', async () => {
  const ids = ['captain', 'wing'];
  const command = { id: ids[0], x: home.x, y: home.y, hull_category: 'personal', members: [], fuel: {}, cargo: {} };
  const escort = { ...command, id: ids[1], hull_category: 'cargo', hull_size: 's', engine_type: 'cold',
    members: [{ people: 'human' }], survival: { food_2: 100, water: 100 }, fuel: { cold: 0 }, accessories: [] as string[] };
  const c = { query: async (sql: string) => {
    if (sql.includes(' AS helped FROM ships')) return result([home]);
    if (sql.includes('FROM ships s LEFT JOIN players') && sql.includes('fleet_members')) return result([command, escort]);
    return result([]);
  } } as unknown as pg.PoolClient;
  const read = () => reviewFleet(c, 'pilot', { terms, ships: ids }, now);
  const old = await read();
  expect(old.review.bills[1]).toMatchObject({ waiting: true, storesShort: false });
  escort.fuel.cold = 60;
  const fresh = await read();
  expect(fresh.review.bills[1]?.waiting).toBe(false);
  expect(fresh.review.review).not.toBe(old.review.review);
  expect(cleared(old.clearance, fresh.clearance)).toBe(true);
  expect(cleared(null, fresh.clearance)).toBe(false);
  escort.survival.water = 0;
  expect(cleared(old.clearance, (await read()).clearance)).toBe(false);
  escort.survival.water = 100;
  escort.accessories.push('signal_mirror');
  const changed = await read();
  expect(changed.review.review).not.toBe(fresh.review.review);
  expect(cleared(old.clearance, changed.clearance)).toBe(false);
});
