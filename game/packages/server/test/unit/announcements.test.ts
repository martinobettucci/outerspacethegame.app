/** @spec docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @verifies docs/BACKLOG.md#O3-14 | docs/EXCHANGE.md §13 | docs/DAT.md §14.179 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.203 */
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { ANNOUNCEMENT_PAGE } from '@atg/shared';
import { announcementInput, announcementQuery } from '../../src/api/announcements.js';
import { readAnnouncements } from '../../src/services/announcements.js';
import { distanceFactor } from '../../src/services/announcementReach.js';
import { transmissions } from '../../src/services/comms.js';
import { config } from '../../src/config.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';

const draft = { kind: 'looking', good: 'ore', amount: 0.125, days: 3 };
describe('requests without a port', () => {
  it('only accepts catalogue terms and a relative lifetime', () => {
    expect(announcementInput.parse(draft)).toEqual(draft);
    for (const patch of [
      { good: 'goldfish' }, { good: 'tank_antiair:1' }, { days: undefined }, { days: 8 }, { amount: 0 },
      { days: '7' }, { expiresAt: 'tomorrow' }, { author: 'another' }, { x: 5 }, { bodyId: 'world' }, { text: 'call me' },
    ]) expect(announcementInput.safeParse({ ...draft, ...patch }).success).toBe(false);
  });
  it('combines only the public filters and cannot ask for a bearing', () => {
    expect(announcementQuery.parse({ family: 'resource', good: 'ore', mine: 'true', known: 'true', reachable: 'true' }))
      .toEqual({ family: 'resource', good: 'ore', mine: true, known: true, reachable: true });
    for (const query of [
      { good: 'constructor' }, { family: 'fleet' }, { x: '1' }, { position: 'true' }, { distance: '1' },
      { before: '9223372036854775808' }, { limit: '10000' }, { peer: 'any' }, { known: 'near' },
    ]) expect(announcementQuery.safeParse(query).success).toBe(false);
  });
});

const day = gameDaysToRealMs(1, config.TIME_SCALE);
const now = Math.ceil(5000 * day);
const pair = (a: string, b: string) => [a, b].sort().join('/');
const captain = (i: number) => 'player-' + i;
const probe = (owner_id: string, n: number) => ({
  id: owner_id + '-' + n, owner_id, status: 'idle', hull_category: 'probe', hull_size: null,
  x: 500 + n, y: 700, accessories: [], members: [], fuel: { cold: 70 },
});

/** In-memory query results, no database timing. The service still selects a
 * bounded page, evaluates the real ships and serialises the public answers.
 * The database suite separately exercises the SQL and concurrent claims. */
function crowd(count: number, shipsPerCaptain: number) {
  const ships = Array.from({ length: count }, (_, n) =>
    Array.from({ length: shipsPerCaptain }, (_, i) => probe(captain(n), i))).flat();
  const notices = Array.from({ length: 4 * count }, (_, n) => ({
    ...draft, id: 'notice-' + n, seq: String(4 * count - n), author_id: captain(n % count),
    author: 'Captain ' + (n % count), expires_at: new Date(now + 7 * 86400000),
    tag: null, faction: null, x: -1, y: 8, world: 'private', distance: 4,
  }));
  const cache = new Map<string, { day: number; reachable: boolean }>();
  const costs = { queries: 0, claims: 0, shipReads: 0, maxOwners: 0 };
  const hails: { to_player: string; target_kind: string }[] = [];
  function answer(sql: string, args: unknown[]) {
    costs.queries++;
    const [reader, peers, date] = args as [string, string[], number];
    if (sql.includes('count(*)') && sql.includes('market_announcements')) return [{ open: 4 }];
    if (sql.includes('FROM market_announcements')) {
      const cursor = args[2];
      return notices.filter(n => !cursor || Number(n.seq) < Number(cursor)).slice(0, ANNOUNCEMENT_PAGE + 1);
    }
    if (sql.includes('INSERT INTO announcement_reach')) {
      return peers.flatMap(peer => {
        const key = pair(reader, peer);
        if ((cache.get(key)?.day ?? -1) >= date) return [];
        cache.set(key, { day: date, reachable: false });
        costs.claims++;
        return [{ peer }];
      });
    }
    if (sql.includes('UPDATE announcement_reach')) {
      for (const peer of peers) cache.get(pair(reader, peer))!.reachable = true;
      return [];
    }
    if (sql.includes('FROM announcement_reach'))
      return peers.filter(peer => cache.get(pair(reader, peer))?.reachable).map(peer => ({ peer }));
    if (sql.includes('FROM ships s LEFT JOIN players')) {
      const owners = Array.isArray(reader) ? reader : [reader];
      costs.maxOwners = Math.max(costs.maxOwners, owners.length);
      costs.shipReads++;
      return ships.filter(s => owners.includes(s.owner_id));
    }
    if (sql.includes('FROM pings WHERE from_player')) return hails;
    if (sql.includes('fleet_members') || sql.includes('FROM bodies') || sql.includes('JOIN bodies')) return [];
    throw new Error('Unexpected query ' + sql);
  }
  const db = { query: async (sql: string, args: unknown[] = []) => ({ rows: answer(sql, args) }) } as unknown as pg.PoolClient;
  return { db, costs, cache, notices, ships, hails };
}

describe('a hail that awaits a reply', () => {
  it('marks only the notices of the captain who has not answered', async () => {
    const { db, hails } = crowd(2, 1);
    const marked = async () => (await readAnnouncements(db, captain(1), {}, now)).entries
      .filter(entry => entry.hailAwaits).map(entry => entry.author);
    expect(await marked()).toEqual([]);
    hails.push({ to_player: captain(0), target_kind: 'announcement' });
    expect(new Set(await marked())).toEqual(new Set(['Captain 0']));
  });
});

describe('one answer per pair', () => {
  it('keeps a small, symmetric, pair-specific distance error', () => {
    const factors = Array.from({ length: 200 }, (_, i) => distanceFactor('A', captain(i)));
    expect(factors.every((f, i) => f >= 0.95 && f <= 1.05 && f === distanceFactor(captain(i), 'A'))).toBe(true);
    expect(new Set(factors).size).toBeGreaterThan(190);
  });
  it('returns one answer to 1,000 reads as the reader moves, including reverse and duplicate notices', async () => {
    const { db, costs, ships, cache } = crowd(2, 1);
    const answers = new Set<boolean>();
    for (let i = 0; i < 1000; i++) {
      ships[0]!.x = i ? 10000 + i : 500;
      const page = await readAnnouncements(db, captain(0), { reachable: true }, now + Math.floor(day * i / 1001));
      answers.add(page.entries.length === 4 && page.entries.every(n => n.author === 'Captain 1'));
    }
    expect([...answers]).toEqual([true]);
    const reverse = await readAnnouncements(db, captain(1), { reachable: true }, now + day - 1);
    expect(reverse.entries.map(n => n.author)).toEqual(Array(4).fill('Captain 0'));
    expect([costs.claims, costs.shipReads, cache.size]).toEqual([1, 1, 1]);
    expect((await readAnnouncements(db, captain(0), { reachable: true }, now + day)).entries).toEqual([]);
    ships[0]!.x = 500;
    expect((await readAnnouncements(db, captain(1), { reachable: true }, now + day + 1)).entries).toEqual([]);
    expect([costs.claims, costs.shipReads, cache.size]).toEqual([2, 2, 1]);
  });
  it('feeds travellers without counting them as officers at the controls', async () => {
    const { db, ships } = crowd(2, 1);
    const shuttle = Object.assign(ships[0]!, {
      hull_category: 'cargo', hull_size: 's', engine_type: 'cold',
      survival: { food_2: 60, water: 60, oxygen: 10 },
      ground_party: { aboard: { people: { human: 1, forged: 0, vess: 0 } } },
    });
    const check = (d: number) => readAnnouncements(db, captain(0), { reachable: true }, now + d * day);
    expect((await check(0)).entries).toHaveLength(0);
    Object.assign(shuttle, { members: [{ people: 'human' }] });
    expect((await check(1)).entries).toHaveLength(4);
    Object.assign(shuttle, { survival: {} });
    expect((await check(2)).entries).toHaveLength(0);
    // The only pilot needs cells. A passenger with a full ration cannot relieve them.
    Object.assign(shuttle, { members: [{ people: 'forged' }],
      survival: { food_2: 60, water: 60, oxygen: 10, cells: 0.000001 } });
    expect((await check(3)).entries).toHaveLength(0);
    Object.assign(shuttle, { survival: { food_2: 60, water: 60, oxygen: 10, cells: 1 } });
    expect((await check(4)).entries).toHaveLength(4);
  });
  it('counts foreign hulls like the scope when the reader has no world', async () => {
    const { db } = crowd(2, 1);
    // No owned world, only the reader's own probe and another captain's contact.
    const page = await readAnnouncements(db, captain(0), { known: true }, now);
    expect(page.entries.map(n => n.author)).toEqual(Array(4).fill('Captain 1'));
  });
  it('reads current sight even after the daily estimate was saved', async () => {
    const { db, ships, costs } = crowd(2, 1);
    const known = () => readAnnouncements(db, captain(0), { known: true, reachable: true }, now);
    expect((await known()).entries).toHaveLength(4);
    ships[1]!.x += 200;
    expect((await known()).entries).toHaveLength(0);
    expect(costs.claims).toBe(1);
  });
  it('computes only the pairs still on the page after sight, with bounded cold and warm reads', async () => {
    const { db, costs, ships, cache } = crowd(500, 6);
    for (const ship of ships) if (ship.owner_id === captain(0)) ship.x += 2000;
    const reader = captain(499);
    const combined = () => readAnnouncements(db, reader, { known: true, reachable: true }, now);
    const first = await combined();
    expect(first.entries).toHaveLength(ANNOUNCEMENT_PAGE - 1);
    expect(first.before).toBeDefined();
    expect(costs.claims).toBe(ANNOUNCEMENT_PAGE - 1);
    expect(cache.has(pair(reader, captain(0)))).toBe(false);
    expect(cache.has(pair(reader, captain(ANNOUNCEMENT_PAGE)))).toBe(false);
    const cold = costs.queries;
    // One of these, per page and whatever its size, reads the hails awaiting a reply.
    expect(cold).toBeLessThanOrEqual(14);
    expect(await combined()).toEqual(first);
    expect(costs.queries - cold).toBeLessThanOrEqual(9);
    expect(costs.claims).toBe(ANNOUNCEMENT_PAGE - 1);
  });
  it('guards a full page and all pages of 2,000 notices, 500 captains and 3,000 ships', async () => {
    const { db, ships, notices, costs } = crowd(500, 6);
    expect([notices.length, ships.length]).toEqual([2000, 3000]);
    const plain = await readAnnouncements(db, captain(499), {}, now);
    expect(costs.shipReads).toBe(0);
    expect(Object.keys(plain.entries[0]!).sort()).toEqual(
      ['amount', 'author', 'expiresAt', 'faction', 'good', 'id', 'kind', 'own']);
    const start = performance.now();
    const seen = new Set<string>();
    let before: string | undefined, pages = 0, maxQueries = 0, first = 0;
    do {
      const queries = costs.queries;
      const page = await readAnnouncements(db, captain(499), { reachable: true, before }, now);
      if (!pages) {
        first = performance.now() - start;
        expect(costs.claims).toBe(ANNOUNCEMENT_PAGE);
      }
      maxQueries = Math.max(maxQueries, costs.queries - queries);
      before = page.before;
      for (const entry of page.entries) seen.add(entry.id);
      if (++pages > 100) throw new Error('Cursor did not advance');
    } while (before);
    const elapsed = performance.now() - start;
    console.info('Announcement service, in-memory rows', { first, elapsed, maxQueries, pages, ...costs });
    expect([pages, seen.size, costs.claims]).toEqual([100, 1996, 499]);
    expect(costs.maxOwners).toBeLessThanOrEqual(ANNOUNCEMENT_PAGE + 1);
    expect(maxQueries).toBeLessThanOrEqual(11);
    expect(elapsed).toBeLessThan(4000);
  });
});

it('quotes a structured notice and leaves ordinary lines alone', () => {
  const quote = { author: 'Aurora', kind: 'looking', good: 'ore', amount: 0.125, expiresAt: new Date(now).toISOString() };
  const message = { author_name: 'Bridge', mine: true, created_at: new Date(now) };
  const lines = transmissions([
    { ...message, id: 2, body: 'Hello' },
    { ...message, id: 1, body: 'Quote', announcement: quote },
  ]);
  expect(lines[0]?.announcement).toEqual(quote);
  expect(lines[1]).not.toHaveProperty('announcement');
});
