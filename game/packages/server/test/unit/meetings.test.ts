/** @spec docs/BACKLOG.md#O3-17 | docs/DAT.md §14.189 */
/** @verifies docs/BACKLOG.md#O3-17 | docs/DAT.md §14.189 */
/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 */
/** @spec docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
/** @verifies docs/BACKLOG.md#O3-15 | docs/EXCHANGE.md §13.1 | docs/GAME_BOOK.md §§4–5, 13, 21 | docs/DAT.md §14.182 | docs/SCHEMA.md §161 */
import type pg from 'pg';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MEETING_SHIPS, UNIVERSE_SIZE_PC } from '@atg/shared';
import { meetingInput, meetingQuery, registerMeetings } from '../../src/api/meetings.js';
import { available } from '../../src/services/meetingFleet.js';
import { dockedSides, meetingDocking, privatePresence, type Meeting, type Side } from '../../src/services/meetingState.js';

const now = 1_800_000_000_000;
const terms = { x: 0.5, y: 1.5, date: now, limit: 1 };
const id = randomUUID(), stamp = { id, revision: 1 };
const ships = [randomUUID(), randomUUID()];
const proposal = { kind: 'propose', terms, ships };

describe('O3.15 · orders by hand', () => {
  it('accepts a precise point, a dated appointment and distinct ship identities, never grants or roles', () => {
    expect(meetingInput.parse(proposal)).toEqual(proposal);
    for (const patch of [
      { x: -0.5 }, { y: UNIVERSE_SIZE_PC }, { x: '1' }, { y: NaN }, { x: Infinity }, { date: 1.5 },
      { date: 'tomorrow' }, { date: Number.MAX_SAFE_INTEGER }, { limit: 0 }, { limit: 1.2 },
      { limit: MEETING_SHIPS + 1 }, { coverage: true }, { radar: id }, { bodyId: id },
    ]) expect(meetingInput.safeParse({ ...proposal, terms: { ...terms, ...patch } }).success).toBe(false);
    for (const patch of [{ player: id }, { author: id }, { revision: 0 }, { kind: 'attack' },
      { ships: [] }, { ships: [...ships, ships[0]!.toUpperCase()] }, { ships: [null] },
      { ships: Array.from({ length: MEETING_SHIPS + 1 }, () => randomUUID()) },
    ]) expect(meetingInput.safeParse({ ...proposal, ...patch }).success).toBe(false);
  });

  it('binds every reply and departure to a revision and refuses a forged course or dock', () => {
    for (const command of [
      { kind: 'counter', terms, ships }, { kind: 'accept', ships }, { kind: 'decline' },
      { kind: 'depart', review: '8'.repeat(64) }, { kind: 'return' }, { kind: 'withdraw' },
    ]) {
      expect(meetingInput.parse({ ...command, ...stamp })).toEqual({ ...command, ...stamp });
      for (const patch of [{ revision: undefined }, { revision: -1 }, { id: '' }, { captain: id },
        { to: { x: 1, y: 2 } }, { home: id }, { berths: 5 }, { now: 1 }, { docked: true }])
        expect(meetingInput.safeParse({ ...command, ...stamp, ...patch }).success).toBe(false);
    }
    expect(meetingInput.safeParse({ ...stamp, kind: 'depart' }).success).toBe(false);
    expect(meetingInput.safeParse({ ...stamp, kind: 'accept', terms, ships }).success).toBe(false);
    for (const query of [{ before: '9223372036854775808' }, { before: '0' }, { captain: id }, { ship: id }])
      expect(meetingQuery.safeParse(query).success).toBe(false);
  });

  it('filters occupied, moving-as-escort and landing-party hulls, never travellers or a dry tank', () => {
    const base = { hull_category: 'cargo', hull_size: 's', members: [{ people: 'human' }], fuel: {} };
    expect(available(base, now)).toBe(true);
    for (const field of ['anchored', 'engagement_id', 'operation_id', 'line_course', 'follow_ship_id', 'ground_party',
      'claiming_target_id', 'harvesting_star_id', 'morphing_shield', 'nox_work', 'installing_item'])
      expect(available({ ...base, [field]: 1 }, now)).toBe(false);
    expect(available({ ...base, members: [] }, now)).toBe(false);
    // The exchange table needs the ships that carry people (O3.16).
    expect(available({ ...base, hull_category: 'civil', settlers: 40 }, now)).toBe(true);
  });
});

describe('O3.15 · the private berth list', () => {
  const m = { phase: 'agreed', opens_at: new Date(now), closes_at: new Date(now + 100), berths: 2 } as Meeting;
  const sides = [{ player_id: 'a', roster: ['a0','a1','a2'], passage: 'away' },
    { player_id: 'b', roster: ['b0','b1'], passage: 'away' }] as Side[];
  const hull = (id: string, owner_id = id[0]!) => ({
    id, owner_id, name: 'Ship ' + id, issued_name: null, meeting_arrived_at: new Date(now - 4),
    hull_category: id.endsWith('0') ? 'personal' : 'cargo',
  });
  const here = ['a2','b1','a0','a1','b0'].map(s => hull(s));
  it('recomputes presence after loss, transfer and departure of an escort, without giving out ship identities', () => {
    const [a,b] = dockedSides(m, sides, here, now);
    expect(a?.berths.map(h => h.id)).toEqual(['a0','a1']);
    expect(privatePresence(b!, 'a')).toEqual({
      commander: { name: 'Ship b0' }, mine: false, count: 2, since: now, until: now + 100,
    });
    const lost = here.filter(h => h.id !== 'a1' && h.id !== 'b0');
    expect(dockedSides(m, sides, [...lost, hull('a1','b')], now).map(s => s.berths.map(h => h.id)))
      .toEqual([['a0']]);
    expect(dockedSides(m, sides, here, now + 100)).toEqual([]);
    expect(dockedSides({ ...m, phase: 'offered' }, sides, here, now)).toEqual([]);
    expect(dockedSides({ ...m, phase: 'ended' }, sides, here, now)).toEqual([]);
  });
});

it('withholds berths at once on loss of the proposing radar, a new obstruction or a home in custody', async () => {
  const m = { id, phase: 'agreed', player_a: 'a', player_b: 'b', proposer: 'b', opens_at: new Date(now - 10),
    closes_at: new Date(now + 100), berths: 1, x: 10, y: 1 } as Meeting;
  const sides = ['a','b'].map(player_id => ({ meeting_id: id, player_id, passage: 'away', roster: [player_id + '0'] })) as Side[];
  const seen: { x: number; y: number; radius: number | null }[] = [{ x: 10, y: 1, radius: 25 }];
  let sky = seen, reads = 0;
  const c = { query: async (sql: string, values: unknown[]) => {
    if (sql.includes('FROM hostilities')) return { rows: [], rowCount: 0 };
    if (sql.includes('WITH scopes AS')) {
      expect(values[0]).toBe('b');
      expect(values[5]).toBe(true);
      expect(values[6]).toEqual(new Date(now));
      return { rows: sky };
    }
    if (sql.includes('FROM ships')) {
      reads++;
      return { rows: [{ id: 'a0', owner_id: 'a', name: 'Aria', hull_category: 'personal', meeting_arrived_at: new Date(now) }] };
    }
    throw Error(sql);
  } } as unknown as pg.PoolClient;
  expect(await meetingDocking(c, m, now, sides.slice(0, 1))).toEqual([]);
  expect(await meetingDocking(c, m, now, [sides[0]!, sides[0]!])).toEqual([]);
  expect(await meetingDocking(c, m, now, [sides[0]!, { ...sides[1]!, meeting_id: 'old' }])).toEqual([]);
  expect(await meetingDocking(c, m, now, [sides[0]!, { ...sides[1]!, player_id: 'c' }])).toEqual([]);
  expect(await meetingDocking(c, m, now, sides)).toHaveLength(1);
  sky = [];
  expect(await meetingDocking(c, m, now, sides)).toEqual([]);
  sky = [...seen, { x: 10.1, y: 1.1, radius: null }];
  expect(await meetingDocking(c, m, now, sides)).toEqual([]);
  sky = seen;
  sides[0]!.blocked = true;
  expect(await meetingDocking(c, m, now, sides)).toEqual([]);
  expect(reads).toBe(1);
});

it('rejects a stale viewer before any of the six handlers can read a private fleet or issue an order', async () => {
  type Route = (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  const routes: Route[] = [];
  const add = (_url: string, handler: Route) => routes.push(handler);
  registerMeetings({ get: add, post: add } as unknown as FastifyInstance, {} as pg.Pool,
    async () => ({ id }), async () => { throw Error('A stale viewer reached the service'); });
  expect(routes).toHaveLength(6);
  for (const route of routes) {
    let code = 200, cache = '';
    const reply = {
      header(_name: string, value: string) { cache = value; return this; },
      status(value: number) { code = value; return this; },
      send(value: unknown) { return value; },
    };
    const req = { headers: { 'x-atg-viewer': randomUUID() }, params: { id }, query: {}, body: proposal };
    expect(await route(req as unknown as FastifyRequest, reply as unknown as FastifyReply))
      .toEqual({ error: 'session_changed' });
    expect(code).toBe(403);
    expect(cache).toContain('no-store');
  }
});
