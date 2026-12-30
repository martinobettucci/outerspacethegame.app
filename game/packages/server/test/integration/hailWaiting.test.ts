/** @spec docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 | docs/DIPLOMACY.md §1 */
/** @verifies docs/BACKLOG.md#O1-119 | docs/DESIGN_SYSTEM_APP.md §14.214 | docs/DAT.md §14.207 */
/** Each reading that feeds a hail says whether one awaits, and never more than
 * its screen names. Two objects of one captain, one of them hailed. */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import type { AnnouncementPage, CombatBoard, PortBrief } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { postAnnouncement } from '../../src/services/announcements.js';
import { createSession } from '../../src/services/sessions.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let server: FastifyInstance;
beforeAll(async () => {
  pool = await createTestPool();
  server = await buildServer({ pool, config });
});
afterAll(async () => { await server.close(); await pool.end(); });

async function captain(site: CombatSite, name: string) {
  const id = await site.player(name);
  const cookie = 'atg_session=' + (await createSession(pool, id)).token;
  const post = (url: string, payload: object = {}) =>
    server.inject({ method: 'POST', url, headers: { cookie }, payload });
  const get = async <T>(url: string) => {
    const response = await server.inject({ method: 'GET', url, headers: { cookie } });
    expect(response.statusCode, url).toBe(200);
    return response.json<T>();
  };
  return {
    id, get,
    async hail(target: 'planet' | 'ship' | 'faction' | 'announcement', what: string) {
      const response = await post('/diplomacy/orders', { kind: 'hail', target, id: what });
      return { status: response.statusCode, id: response.json().id as string };
    },
    answer: async (ping: string) => expect((await post('/pings/' + ping + '/pingback')).statusCode).toBe(200),
    dismiss: async (ping: string) =>
      expect((await post('/diplomacy/orders', { kind: 'dismiss', id: ping })).statusCode).toBe(200),
  };
}

it('marks every announcement of the hailed author, and no other, until the reply or the dismissal', async () => {
  const site = new CombatSite(pool);
  const caller = await captain(site, 'Caller');
  const author = await captain(site, 'Author');
  const other = await captain(site, 'Other');
  const terms = { kind: 'looking', good: 'fuel_cells', amount: 0.125, days: 1 } as const;
  const first = await postAnnouncement(pool, author.id, terms);
  const second = await postAnnouncement(pool, author.id, { ...terms, amount: 0.25 });
  const third = await postAnnouncement(pool, other.id, terms);
  const marks = async (reader: Awaited<ReturnType<typeof captain>>) => {
    const page = await reader.get<AnnouncementPage>('/exchange/announcements');
    return Object.fromEntries([first, second, third].map(({ id }) =>
      [id, page.entries.find(entry => entry.id === id)!.hailAwaits ?? false]));
  };
  const open = { [first.id]: false, [second.id]: false, [third.id]: false };
  const awaiting = { [first.id]: true, [second.id]: true, [third.id]: false };
  expect(await marks(caller)).toEqual(open);

  for (const end of ['answer', 'dismiss'] as const) {
    const sent = await caller.hail('announcement', first.id);
    expect(sent.status).toBe(200);
    expect(await marks(caller)).toEqual(awaiting);
    // The server keeps its refusal, and the mark concerns its sender alone.
    expect((await caller.hail('announcement', second.id)).status).toBe(409);
    expect(await marks(author)).toEqual(open);
    expect(await marks(other)).toEqual(open);
    await author[end](sent.id);
    expect(await marks(caller)).toEqual(open);
  }
});

it('marks every ship contact of the hailed captain, whose name the board shows', async () => {
  const site = new CombatSite(pool);
  const caller = await captain(site, 'Watcher');
  const owner = await captain(site, 'Owner');
  const other = await captain(site, 'Stranger');
  await site.building(await site.planet(caller.id), 'telescope', 3);
  const ships = [
    await site.ship(owner.id, 'Hailed', { category: 'probe', dx: 4 }),
    await site.ship(owner.id, 'Sister', { category: 'probe', dx: 6 }),
    await site.ship(other.id, 'Apart', { category: 'probe', dx: 8 }),
  ];
  const marks = async () => {
    const board = await caller.get<CombatBoard>('/combat');
    return ships.map(id => board.contacts.find(contact => contact.id === id)!.hailAwaits ?? false);
  };
  expect(await marks()).toEqual([false, false, false]);

  for (const end of ['answer', 'dismiss'] as const) {
    const sent = await caller.hail('ship', ships[0]!);
    expect(sent.status).toBe(200);
    expect(await marks()).toEqual([true, true, false]);
    await owner[end](sent.id);
    expect(await marks()).toEqual([false, false, false]);
  }
});

it('tells the card of a world what its screen names, and nothing about an unnamed founder', async () => {
  const site = new CombatSite(pool);
  const caller = await captain(site, 'Visitor');
  const founder = await captain(site, 'Founder');
  const member = await captain(site, 'Member');
  await site.building(await site.planet(caller.id, { dx: 5 }), 'telescope', 3);
  const seat = await site.planet(founder.id, { dx: 10 });
  const home = await site.planet(member.id);
  const farm = await site.planet(member.id, { dx: 15 });
  const faction = randomUUID(), tag = site.x.toString(36).slice(-4).toUpperCase() + 'H';
  await pool.query(
    `INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter,minted_at)
     VALUES($1,$2,$3,$4,$5,'dawn','Open docks',now())`, [faction, founder.id, seat, 'Harbours ' + tag, tag],
  );
  await pool.query("INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'member')",
    [faction, founder.id, member.id]);
  const card = async (body: string) => (await caller.get<PortBrief>('/diplomacy/brief/' + body)).hail;
  const cards = async () => ({ seat: await card(seat), home: await card(home), farm: await card(farm) });
  const open = { world: 'open', faction: false };
  const waiting = { world: 'waiting', faction: false };
  expect(await cards()).toEqual({ seat: open, home: open, farm: open });

  // The owner of a world is named: every world of that captain says it.
  let sent = await caller.hail('planet', home);
  expect(await cards()).toEqual({ seat: open, home: waiting, farm: waiting });
  await member.answer(sent.id);
  expect(await cards()).toEqual({ seat: open, home: open, farm: open });

  // A hail to the founder as a captain says nothing on the banner of a member.
  sent = await caller.hail('planet', seat);
  expect(await cards()).toEqual({ seat: waiting, home: open, farm: open });
  await founder.dismiss(sent.id);

  // The faction is the hailed object: every one of its banners says it. On the
  // founder's own world the banner says it for the planet key too.
  for (const end of ['answer', 'dismiss'] as const) {
    sent = await caller.hail('faction', farm);
    expect(sent.status).toBe(200);
    const flag = { world: 'open', faction: true };
    expect(await cards()).toEqual({ seat: { world: 'said', faction: true }, home: flag, farm: flag });
    await founder[end](sent.id);
    expect(await cards()).toEqual({ seat: open, home: open, farm: open });
  }
});
