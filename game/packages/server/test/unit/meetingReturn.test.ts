/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type pg from 'pg';
import { expect, it } from 'vitest';
import { MEETING_SHIPS } from '@atg/shared';
import { closeMeeting, collectEscorts, landCommander } from '../../src/services/meetingReturn.js';
import { meetingEvent } from '../../src/services/meetings.js';
import type { Meeting, Side } from '../../src/services/meetingState.js';

const now = 1_800_000_000_000;
const meeting = {
  id: 'm', channel_id: 'pair', phase: 'agreed', x: 10, y: 1, due_at: new Date(now), berths: 1,
  revision: 3, player_a: 'a', player_b: 'b', opens_at: new Date(now - 1000), closes_at: new Date(now + 1000), proposer: 'b',
} as Meeting;
const pilots = ['a', 'b'].map((player_id, i): Side => ({
  meeting_id: 'm', player_id, passage: 'away', home_id: 'world-' + i, home_name: 'Home', blocked: false,
  home_x: i * 20, home_y: 1, roster: [player_id + '-c', player_id + '-e'], clearance: null, seen_at: null,
}));

/** No escort survives. Both commanders have flown half the distance.
 * Record the sets written by the real event handler, including stale legs. */
function returnSite(sides: Side[]) {
  const commands = sides.map(s => ({
    id: s.roster[0], owner_id: s.player_id, hull_category: 'personal', status: 'transit', meeting_id: 'm',
    x: s.home_x, y: 1, origin_x: s.home_x, origin_y: 1, dest_x: 10, dest_y: 1, dest_body_id: null,
    departed_at: new Date(now - 1000), arrives_at: new Date(now + 1000), flight_leg: { id: s.player_id + '-out' },
  }));
  const edges: { kind: string; dueAt: string; payload: Record<string, string> }[] = [];
  const turns: { id: string; x: number; y: number; port: string; leg: { id: string } }[] = [];
  const landings: unknown[][] = [];
  const sqls: string[] = [];
  const decisions: unknown[][] = [];
  const state = { hasPort: true, eta: 0, banned: false, covered: true };
  const db = { async query(q: string | { text: string }, v: unknown[] = []) {
    const sql = typeof q === 'string' ? q : q.text;
    sqls.push(sql);
    let rows: unknown[] = [];
    if (sql.includes('FROM meetings WHERE id=')) rows = [meeting];
    if (sql.includes('FROM players WHERE id')) rows = ['a', 'b'].map(id => ({ id }));
    if (sql.includes('FROM meeting_sides s JOIN meetings')) rows = sides;
    if (sql.includes('FROM hostilities') && state.banned) rows = [{}];
    if (sql.includes('WITH scopes AS') && state.covered) rows = [{ x: 10, y: 1, radius: 25 }];
    if (sql.includes('INSERT INTO meeting_history')) decisions.push(v);
    if (sql.includes('WITH named AS')) rows = commands.map(s => ({ id: s.id, world: false }));
    if (sql.includes('SELECT * FROM ships WHERE id=ANY')) rows = commands;
    if (sql.includes('FROM bodies b') && sql.includes(' AS orbit') && state.hasPort) {
      rows = sides.map(s => ({ owner_id: s.player_id, id: s.home_id, x: s.home_x, y: 1, name: 'Port', orbit: true }));
    }
    if (sql.includes('SELECT * FROM ships WHERE id=$1') && v[4] === 'back')
      rows = [{ ...commands[0], dest_body_id: sides[0]!.home_id, dest_x: sides[0]!.home_x }];
    if (sql.includes('UPDATE ships') && sql.includes('origin_x=') && sql.includes("status='transit'") &&
        typeof v[0] === 'string' && v[0].startsWith('[')) turns.push(...JSON.parse(v[0]));
    if (sql.includes('UPDATE ships SET x=dest_x')) landings.push(v);
    if (sql.includes('INSERT INTO events')) {
      const queued = v.length === 1 ? JSON.parse(String(v[0])) : [{ dueAt: v[0], kind: v[1], payload: JSON.parse(String(v[2])) }];
      rows = queued.map((edge: typeof edges[number]) => ({ id: String(edges.push(edge)), kind: edge.kind }));
    }
    if (sql.includes('min(arrives_at)') && state.eta > 0) rows = [{ eta: new Date(state.eta) }];
    return { rows, rowCount: rows.length };
  } } as unknown as pg.PoolClient;
  return { db, sqls, edges, turns, landings, state, decisions };
}

it('turns the commanders from their real positions with a single set of reads and writes for both', async () => {
  const go = async (sides: Side[]) => {
    const site = returnSite(sides);
    await closeMeeting(site.db, meeting, sides, now, 'return', 'b');
    return site;
  };
  const one = await go(pilots.slice(0, 1));
  const two = await go(pilots);
  expect(two.sqls.length).toBe(one.sqls.length);
  expect(two.turns.map(t => [t.id, t.x, t.y, t.port])).toEqual([['a-c', 5, 1, 'world-0'], ['b-c', 15, 1, 'world-1']]);
  for (const t of two.turns) {
    const edge = two.edges.find(e => e.payload.shipId === t.id)!;
    expect(+new Date(edge.dueAt)).toBeGreaterThan(now);
    expect(edge.payload).toMatchObject({ legId: t.leg.id, meeting: 'm' });
  }
  expect(two.edges.filter(e => e.payload.collect)).toHaveLength(2);
  expect(two.sqls.filter(s => s.includes('DELETE FROM events'))).toHaveLength(1);
});

it('ignores a stale return leg and leaves the commander over a guarded home', async () => {
  const pilot: Side = { ...pilots[0]!, passage: 'returning' };
  const site = returnSite([pilot]);
  await landCommander(site.db, pilot, now, 'out');
  expect(site.landings).toEqual([]);
  await landCommander(site.db, pilot, now, 'back');
  expect(site.landings[0]).toEqual(['a-c', 'hovering', null, 'world-0', new Date(now)]);
  expect(site.sqls.some(q => q.includes('recompute'))).toBe(false);
});

it('never requeues a lost or stale escort on a millisecond loop', async () => {
  const site = returnSite(pilots);
  site.state.hasPort = false;
  const collect = () => collectEscorts(site.db, { ...meeting, phase: 'ended' }, pilots[0]!, now);
  site.state.eta = now;
  await collect();
  expect(site.edges).toEqual([]);
  site.state.eta = now + 800;
  await collect();
  expect(site.edges[0]?.payload).toMatchObject({ meeting: 'm', collect: 'a' });
});

it('turns the free escorts together at their actual fix and settles only the flown share', async () => {
  async function recall(count: number) {
    const pilot = pilots[0]!;
    const party = Array.from({ length: count }, (_, n) => ({
      id: 'hull-' + n, owner_id: 'a', hull_category: 'cargo', hull_size: 's', members: [{ people: 'human' }],
      status: 'transit', meeting_id: 'm', x: 0, y: 1, origin_x: 0, origin_y: 1, dest_x: 10, dest_y: 1,
      departed_at: new Date(now - 1000), arrives_at: new Date(now + 1000), hazard_as_of: new Date(now - 1000),
      flight_leg: { id: 'old-' + n, draws: [{ grade: 'cold', units: 10 }],
        scoop: { grade: 'cold', credited: 4, limit: 50, arcs: [{ from: 0.5, to: 1, units: 4 }] } },
      line_course: { wave: 'one', from: { x: 0, y: 1 }, to: { x: 10, y: 1 }, served: [], known: [] },
      fuel: { cold: 44 }, survival: { food_2: 100, water: 100, oxygen: 20 },
      engine_type: 'cold', accessories: [], cargo: {}, fuel_order: [],
    }));
    let queries = 0, returned = 0;
    const c = { async query(q: string | { text: string }, v: unknown[] = []) {
      queries++;
      const sql = typeof q === 'string' ? q : q.text;
      let rows: unknown[] = [];
      if (sql.includes('WITH named AS')) rows = party.map(s => ({ id: s.id, world: false }));
      if (sql.includes('INSERT INTO economic_observations')) rows = v[2] as string[];
      if (sql.includes(' AS orbit')) rows = [{ owner_id: 'a', id: 'home', x: 0, y: 1, name: 'Port' }];
      if (sql.includes('FROM ships s LEFT JOIN players') && sql.includes('fleet_members')
          && sql.includes("s.status='transit'")) rows = party;
      if (sql.includes("UPDATE ships s SET status='transit'")) {
        expect(v.slice(1, 6)).toEqual([5, 1, 0, 1, 'home']);
        const writes = JSON.parse(String(v[0]));
        for (const w of writes) {
          expect(w.payment.id).not.toMatch(/^old-/);
          expect(w.payment.draws[0].units).toBeGreaterThan(0);
          // 50 initially, half of 10 burnt, none of 4 yet collected.
          expect(w.fuel.cold + w.payment.draws[0].units).toBeCloseTo(45, 8);
        }
        returned += writes.length;
        rows = writes;
      }
      if (sql.includes('INSERT INTO events')) {
        const batch = JSON.parse(String(v[0])) as { kind: string; payload: { legId: string } }[];
        rows = batch.map((e, i) => ({ kind: e.kind, id: String(i + 1), leg: e.payload.legId }));
      }
      return { rows, rowCount: rows.length };
    } } as unknown as pg.PoolClient;
    await collectEscorts(c, { ...meeting, phase: 'ended' },
      { ...pilot, roster: [pilot.roster[0]!, ...party.map(s => s.id)] }, now);
    expect(returned).toBe(count);
    return queries;
  }
  expect(await recall(1)).toBe(await recall(MEETING_SHIPS - 1));
});

it.each(['expiry', 'guard', 'sight', 'ban', 'incomplete'])(
  'reads the saved date and closes without the second ship after restart on %s', async why => {
    const sides: Side[] = [pilots[0]!, { ...pilots[1]!, passage: 'ready', blocked: why === 'guard' }];
    const site = returnSite(why === 'incomplete' ? sides.slice(0, 1) : sides);
    site.state.banned = why === 'ban';
    site.state.covered = why !== 'sight';
    const dueAt = why === 'expiry' ? meeting.closes_at : new Date(now);
    const replay = (revision: number) => meetingEvent(site.db, {
      id: '18', dueAt, kind: 'meeting', payload: { meeting: 'm', revision, check: true },
    });
    await replay(meeting.revision - 1);
    expect(site.turns).toEqual([]);
    expect(site.decisions).toEqual([]);
    await replay(meeting.revision);
    expect(site.turns.map(t => t.id)).toEqual(['a-c']);
    expect(site.decisions).toEqual([['m', 'pair', null, why === 'expiry' ? 'expire' : 'end',
      { x: 10, y: 1, date: now, limit: 1 }, dueAt]]);
    expect(site.edges.filter(e => e.payload.landing)).toHaveLength(1);
  },
);
