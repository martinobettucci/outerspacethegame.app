/** @spec docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165 */
/** @verifies docs/BACKLOG.md#O3-16 | docs/EXCHANGE.md §13.2 | docs/DAT.md §14.186 | docs/SCHEMA.md §165 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import type { FastifyInstance } from 'fastify';
import {
  ALL_RESOURCE_IDS, ALL_UNIT_KEYS, COMBAT, emptyResidents, GAME_DAY_SECONDS, GEAR, headcount, HULLS, MEETING_SHIPS,
  MIN_CREW, otherPeoples, refusals, residentTotals, TABLE_GRACE_MS, TABLE_LINES, UNITS,
  type CombatHull, type HullSize, type MeetingPage, type MeetingReview, type MeetingStamp, type MeetingTerms,
  type Residents, type TableLine, type TableReading, type TableRecords, type UnitKey,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { createPool } from '../../src/db/pool.js';
import { tableOrder } from '../../src/services/exchangeTable.js';
import { CommandError } from '../../src/services/planets.js';
import { createSession } from '../../src/services/sessions.js';
import { gameNow, withGameClock } from '../../src/sim/devClock.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

type Pilot = { id: string; home: string; command: string; cargo: string; cookie: string };
type Load = { cargo?: Record<string, number>; items?: string[] };
const settings = { ...config, ATG_DEV_CLOCK: true };
const day = GAME_DAY_SECONDS * 1000 / settings.TIME_SCALE;
const { notices } = refusals;
let start: number;
class TableSite extends CombatSite { override readonly now = start; }
let pool: pg.Pool, app: FastifyInstance, site: TableSite, a: Pilot, b: Pilot, stranger: Pilot;
let channel: string, meetings: string, table: string, terms: MeetingTerms, stamp: MeetingStamp;

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: settings });
}, 60_000);
afterAll(async () => {
  await app?.close();
  if (pool) {
    await pool.query('TRUNCATE dev_clock');
    await pool.end();
  }
});

/** An account old enough to receive without a daily limit. */
async function captain(name: string, dx: number): Promise<Pilot> {
  const id = await site.player(name);
  await pool.query('UPDATE players SET created_at=$2 WHERE id=$1', [id, new Date(start - 60 * 86_400_000)]);
  const home = await site.planet(id, { dx });
  const command = await site.ship(id, name + ' command', { category: 'personal', dock: home, dx });
  const cargo = await site.ship(id, name + ' cargo', { category: 'cargo', size: 's', dock: home, dx, crew: 1 });
  const { token } = await createSession(pool, id);
  return { id, home, command, cargo, cookie: 'atg_session=' + token };
}
const get = (p: Pilot, path: string, server = app) => server.inject({ method: 'GET', url: path, headers: { cookie: p.cookie } });
const post = (p: Pilot, payload: object, path = table, server = app) =>
  server.inject({ method: 'POST', url: path, payload, headers: { cookie: p.cookie } });

// Move the saved clock, never a request parameter.
async function until(at: number) {
  await pool.query('UPDATE dev_clock SET seen_ms=$1 WHERE revision=1', [Math.ceil(at)]);
  await withGameClock(pool, settings, async () => {
    expect((await processDueEvents(pool, baseHandlers(settings.TIME_SCALE))).failed).toBe(0);
  });
}
async function decide(p: Pilot, order: object) {
  const r = await post(p, order, meetings);
  expect(r.statusCode, r.body).toBe(200);
  const { id, revision } = r.json<MeetingStamp>();
  return { id, revision };
}
async function depart(p: Pilot) {
  const ships = [p.command, p.cargo];
  const { review } = (await post(p, { terms, ships }, meetings + '/review')).json<MeetingReview>();
  const r = await post(p, { ...stamp, kind: 'depart', review }, meetings);
  expect(r.statusCode, r.body).toBe(200);
  expect(r.json().passage).toBe('away');
}

/** The two captains really sign, fly and dock. */
beforeEach(async () => {
  start = gameNow() + 120_000;
  await pool.query('TRUNCATE dev_clock, economic_observations, observation_intervals, events, npcs, ships, bodies, players CASCADE');
  await pool.query(`INSERT INTO dev_clock(revision,base,speed,wall_ms,world_ms,remainder,seen_ms)
    VALUES(1,$1,$1,$2,$2,0,$2)`, [settings.TIME_SCALE, start]);
  site = new TableSite(pool);
  a = await captain('Aria', 0);
  b = await captain('Bela', 12);
  stranger = await captain('Cyra', 500);
  for (const p of [a, b]) for (const good of ['water', 'food_1', 'food_2']) await site.stock(p.home, good, 500);
  channel = String((await site.row('INSERT INTO channels(player_a,player_b,opened_at) VALUES($1,$2,$3) RETURNING id',
    [...[a.id, b.id].sort(), new Date(start)]))!.id);
  meetings = `/channels/${channel}/meetings`;
  table = `/channels/${channel}/table`;
  terms = { x: site.x + 6, y: site.y, date: start + 2 * day, limit: MEETING_SHIPS };
  const first = await decide(a, { kind: 'propose', terms, ships: [a.command, a.cargo] });
  stamp = await decide(b, { kind: 'accept', ...first, ships: [b.command, b.cargo] });
  await depart(a);
  await depart(b);
  await until(start + day);
}, 60_000);

/** One more escort at its berth, with its crew and a full tank. */
async function escort(p: Pilot, name: string, category: CombatHull, size: HullSize, load: Load = {}) {
  const id = await site.ship(p.id, name, { category, size, dx: 6, crew: MIN_CREW[size],
    fuel: HULLS[`${category}_${size}` as keyof typeof HULLS].tankU, cargo: load.cargo });
  await pool.query('UPDATE ships SET meeting_id=$2,meeting_arrived_at=$3,item_cargo=$4 WHERE id=$1',
    [id, stamp.id, new Date(start + day), JSON.stringify(load.items ?? [])]);
  await pool.query('UPDATE meeting_sides SET roster=array_append(roster,$3) WHERE meeting_id=$1 AND player_id=$2', [stamp.id, p.id, id]);
  return id;
}
const fill = (id: string, { cargo = {}, items = [] }: Load) =>
  pool.query("UPDATE ships SET cargo=$2,item_cargo=$3,item_cargo_ids='[]' WHERE id=$1", [id, JSON.stringify(cargo), JSON.stringify(items)]);
async function stow(p: Pilot, carrier: string, key: UnitKey, level: number) {
  const id = await site.unit(p.id, p.home, key, level);
  await pool.query("UPDATE ground_units SET status='cargo',body_id=NULL,ship_id=$2 WHERE id=$1", [id, carrier]);
  return id;
}
async function pack(p: Pilot, carrier: string, category: CombatHull, size: HullSize) {
  const id = await site.ship(p.id, 'Packed ' + category, { category, size, crew: 0, dx: 6 });
  await pool.query("UPDATE ships SET status='cargo',freight_ship_id=$2,owner_id=NULL,cargo='{}' WHERE id=$1", [id, carrier]);
  return id;
}
async function free(p: Pilot, role = 'soldier') {
  const id = await site.npc(p.id, p.home, 'planet', role);
  await pool.query('UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL WHERE id=$1', [id]);
  return id;
}
async function board(id: string, people: Residents, origin: string, trades: object = {}) {
  const t = residentTotals(people);
  await pool.query(`UPDATE ships SET settlers=$2,settlers_children=$3,settlers_actives=$4,settlers_seniors=$5,
    settlers_peoples=$6,settlers_trades=$7,settlers_origin_body_id=$8 WHERE id=$1`,
  [id, headcount(t), t.children, t.actives, t.seniors, JSON.stringify(otherPeoples(people)), JSON.stringify(trades), origin]);
}
const folk = (over: Partial<Residents>): Residents => ({ ...emptyResidents(), ...over });
const ship = async (id: string) => (await site.row('SELECT * FROM ships WHERE id=$1', [id]))!;
const row = () => site.row('SELECT * FROM meeting_tables WHERE meeting_id=$1', [stamp.id]);
const seen = (p: Pilot) => p.id === [a.id, b.id].sort()[0] ? 'seen_a' : 'seen_b';
/** Presence is counted in real time. Age the sign itself. */
const vanish = (p: Pilot) => pool.query(
  `UPDATE meeting_tables SET ${seen(p)}=${seen(p)}-$1*interval '1 ms'`, [TABLE_GRACE_MS + 1]);

const ok = async (p: Pilot, order: object, server = app) => {
  const r = await post(p, order, table, server);
  expect(r.statusCode, r.body).toBe(200);
  expect(r.headers['cache-control']).toBe('private, no-store');
  return r.json<TableReading>();
};
const no = async (p: Pilot, order: object, notice: { en: string }) => {
  const r = await post(p, order);
  expect(r.statusCode, r.body).toBe(409);
  expect(r.json().message).toBe(notice.en);
};
const sit = (p: Pilot, server = app) => ok(p, { kind: 'sit' }, server);
const signed = ({ meeting, revision }: TableReading) => ({ meeting, revision });
const put = async (p: Pilot, lines: TableLine[]) => ok(p, { kind: 'offer', ...signed(await sit(p)), lines });
const agree = async (p: Pilot, server = app) => ok(p, { kind: 'agree', ...signed(await sit(p, server)) }, server);
const res = (id: string, key: string, tons: number): TableLine => ({ kind: 'resource', ship: id, key, tons });
const item = (id: string, key: string, count = 1): TableLine => ({ kind: 'item', ship: id, key, count });
async function trade(left: TableLine[], right: TableLine[]) {
  await sit(a);
  await sit(b);
  await put(a, left);
  await put(b, right);
  expect((await agree(a)).mine.agreed).toBe(true);
  const done = await agree(b);
  expect(done).toMatchObject({ mine: { agreed: false, offer: [] }, theirs: { agreed: false, offer: [] }, cancelled: null });
  expect(done.last).not.toBeNull();
  return done;
}

describe('O3.16 · who sits and when', () => {
  it('serves only the two captains, only while both are docked', async () => {
    expect((await app.inject({ method: 'POST', url: table, payload: { kind: 'sit' } })).statusCode).toBe(401);
    expect((await post(stranger, { kind: 'sit' })).statusCode).toBe(403);
    expect((await get(stranger, table + '/records')).statusCode).toBe(403);
    expect((await app.inject({ method: 'POST', url: table, payload: { kind: 'sit' },
      headers: { cookie: a.cookie, 'x-atg-viewer': b.id } })).statusCode).toBe(403);
    const reading = await sit(a);
    expect(reading).toMatchObject({ meeting: stamp.id, partner: 'Bela', here: false, theirs: null, until: start + 3 * day });
    await pool.query("UPDATE ships SET x=x+1 WHERE id=$1", [b.command]);
    await no(a, { kind: 'sit' }, notices.tableClosed);
    await pool.query("UPDATE ships SET x=x-1 WHERE id=$1", [b.command]);
    await sit(a);
    await pool.query('INSERT INTO hostilities(player_a,player_b) VALUES($1,$2)', [a.id, b.id].sort());
    await no(a, { kind: 'sit' }, notices.tableClosed);
    await pool.query('DELETE FROM hostilities');
    await decide(b, { kind: 'return', ...stamp });
    for (const p of [a, b]) await no(p, { kind: 'sit' }, notices.tableClosed);
    expect(await row()).toBeUndefined();
  });

  it('closes by itself with the window and keeps nothing', async () => {
    await fill(a.cargo, { cargo: { ore: 2 } });
    await sit(b);
    await put(a, [res(a.cargo, 'ore', 1)]);
    await agree(a);
    await until(start + 3 * day);
    await no(b, { kind: 'agree', meeting: stamp.id, revision: 2 }, notices.tableClosed);
    expect(await row()).toBeUndefined();
    expect((await ship(a.cargo)).cargo).toEqual({ ore: 2 });
  });

  it('hides the offers of a captain who left, and calls the absent one from the meeting', async () => {
    await fill(b.cargo, { cargo: { ore: 2 } });
    await put(b, [res(b.cargo, 'ore', 1)]);
    const call = async (p: Pilot) => (await get(p, meetings)).json<MeetingPage>().current?.tableCall;
    expect(await call(a)).toBe(true);
    expect(await call(b)).toBeUndefined();
    expect((await sit(a)).theirs?.offer).toEqual([{ kind: 'resource', key: 'ore', tons: 1 }]);
    expect(await call(a)).toBeUndefined();
    expect((await agree(a)).mine.agreed).toBe(true);
    await vanish(b);
    expect(await sit(a)).toMatchObject({ here: false, theirs: null, mine: { agreed: false }, cancelled: { reason: 'away', mine: false } });
    await no(a, { kind: 'agree', ...signed(await sit(a)) }, notices.tableAlone);
    // The offer waits without agreement for the return of its captain.
    expect((await sit(b)).mine.offer).toHaveLength(1);
    await agree(a);
    await ok(b, { kind: 'leave', ...signed(await sit(b)) });
    expect(await sit(a)).toMatchObject({ here: false, cancelled: { reason: 'away' }, mine: { agreed: false } });
  });
});

describe('O3.16 · every good, to and fro', () => {
  const total = async (key: string) => Number((await site.row(
    'SELECT coalesce(sum((cargo->>$1)::float8),0) AS n FROM ships', [key]))!.n);

  it('moves every resource and conserves each of them', async () => {
    const from = [await escort(a, 'One', 'cargo', 'l'), await escort(a, 'Two', 'cargo', 'l'), await escort(a, 'Three', 'cargo', 'l')];
    const to = [await escort(b, 'Four', 'cargo', 'l'), await escort(b, 'Five', 'cargo', 'l'), await escort(b, 'Six', 'cargo', 'l')];
    expect(ALL_RESOURCE_IDS.length).toBeLessThanOrEqual(72);
    const lines = ALL_RESOURCE_IDS.map((key, i) => res(from[i % 3]!, key, 0.75));
    for (const [i, id] of from.entries())
      await fill(id, { cargo: Object.fromEntries(ALL_RESOURCE_IDS.filter((_, n) => n % 3 === i).map(k => [k, 1])) });
    await trade(lines, []);
    const held: Record<string, number> = {};
    for (const id of [...to, b.cargo]) for (const [k, t] of Object.entries((await ship(id)).cargo as Record<string, number>)) held[k] = (held[k] ?? 0) + t;
    for (const key of ALL_RESOURCE_IDS) {
      expect(held[key], key).toBeCloseTo(0.75, 9);
      expect(await total(key), key).toBeCloseTo(1, 9);
    }
  }, 60_000);

  it('moves every freight item, accessory, ship part and schema, one identity each', async () => {
    const from = [await escort(a, 'One', 'cargo', 'l'), await escort(a, 'Two', 'cargo', 'l')];
    const to = [await escort(b, 'Three', 'cargo', 'l'), await escort(b, 'Four', 'cargo', 'l')];
    const keys = Object.keys(GEAR);
    for (let n = 0; n < keys.length; n += 48) {
      const chunk = keys.slice(n, n + 48);
      for (const id of [...from, ...to, b.cargo]) await fill(id, {});
      for (const [i, id] of from.entries()) await fill(id, { items: chunk.slice(24 * i, 24 * i + 24) });
      const mark = randomUUID();
      await pool.query('UPDATE ships SET item_cargo_ids=$2 WHERE id=$1', [from[0], JSON.stringify([mark])]);
      await trade(chunk.map((key, i) => item(from[i < 24 ? 0 : 1]!, key)), []);
      const got = await Promise.all([...to, b.cargo].map(ship));
      expect(got.flatMap(s => s.item_cargo).sort()).toEqual([...chunk].sort());
      const at = got.flatMap(s => (s.item_cargo as string[]).map((key, i) => ({ key, id: s.item_cargo_ids[i] ?? null })));
      expect(at.find(x => x.id === mark)?.key).toBe(chunk[0]);
      for (const id of from) expect((await ship(id)).item_cargo).toEqual([]);
    }
  }, 60_000);

  it('moves every ground unit and packed vehicle with its condition and its containers', async () => {
    const from = [await escort(a, 'One', 'cargo', 'l'), await escort(a, 'Two', 'cargo', 'l'), await escort(a, 'Three', 'cargo', 'l')];
    const to = [await escort(b, 'Four', 'cargo', 'l'), await escort(b, 'Five', 'cargo', 'l'), await escort(b, 'Six', 'cargo', 'l')];
    const holds = [b.cargo, ...to];
    const units: string[] = [], hulls: string[] = [], lines: TableLine[] = [];
    let n = 0;
    const next = () => from[n++ % 3]!;
    for (const key of ALL_UNIT_KEYS) for (let level = 1; level <= UNITS[key].levels; level++) {
      const carrier = next(), id = await stow(a, carrier, key, level);
      units.push(id);
      lines.push({ kind: 'unit', ship: carrier, id });
    }
    await pool.query('UPDATE ground_units SET hp=7 WHERE id=$1', [units[0]]);
    for (const [category, size] of [['cargo', 's'], ['cargo', 'm'], ['cargo', 'l'], ['civil', 's'], ['civil', 'm'],
      ['civil', 'l'], ['combat', 's'], ['combat', 'm']] as const) {
      const carrier = next(), id = await pack(a, carrier, category, size);
      hulls.push(id);
      lines.push({ kind: 'hull', ship: carrier, id });
    }
    await trade(lines, []);
    const deck = (await pool.query('SELECT owner_id,ship_id,status,hp,id FROM ground_units WHERE id=ANY($1)', [units])).rows;
    expect(deck.every(u => u.owner_id === b.id && holds.includes(u.ship_id) && u.status === 'cargo')).toBe(true);
    expect(Number(deck.find(u => u.id === units[0])?.hp)).toBe(7);
    const berths = (await pool.query('SELECT owner_id,freight_ship_id,status FROM ships WHERE id=ANY($1)', [hulls])).rows;
    expect(berths.every(h => h.owner_id === null && holds.includes(h.freight_ship_id) && h.status === 'cargo')).toBe(true);
    for (const id of from) expect((await ship(id)).vehicle_containers).toBe(0);
    const { rows: [meter] } = await pool.query('SELECT sum(vehicle_containers)::int AS n, max(vehicle_containers) AS most FROM ships WHERE id=ANY($1)', [holds]);
    const size = { s: 1, m: 2, l: 4 } as const;
    expect(meter.n).toBe(ALL_UNIT_KEYS.reduce((sum, k) => sum + UNITS[k].levels * size[UNITS[k].size], 0) + 17);
    expect(meter.most).toBeLessThanOrEqual(24);
  }, 60_000);

  it('moves people with their ages and trades, and a character with nothing lost', async () => {
    const boat = await escort(a, 'Boat', 'civil', 'm'), ferry = await escort(b, 'Ferry', 'civil', 's');
    await escort(b, 'Stores', 'cargo', 'm', { cargo: { food_1: 1, water: 1, oxygen: 1 } });
    const crowd = folk({ human: { children: 4, actives: 20, seniors: 3 }, vess: { children: 0, actives: 6, seniors: 0 },
      forged: { children: 0, actives: 2, seniors: 0 } });
    await board(boat, crowd, a.home, { active: { engineer: 8, medic: 2 } });
    const who = await free(a, 'scientist');
    const group = folk({ human: { children: 2, actives: 10, seniors: 1 }, vess: { children: 0, actives: 3, seniors: 0 },
      forged: { children: 0, actives: 1, seniors: 0 } });
    const before = await site.row('SELECT * FROM npcs WHERE id=$1', [who]);
    const done = await trade([{ kind: 'people', ship: boat, people: group }, { kind: 'character', id: who }], []);
    const [left, got] = [await ship(boat), await ship(ferry)];
    expect(left).toMatchObject({ settlers: 18, settlers_children: 2, settlers_actives: 14, settlers_seniors: 2, settlers_origin_body_id: a.home });
    expect(got).toMatchObject({ settlers: 17, settlers_children: 2, settlers_actives: 14, settlers_seniors: 1,
      settlers_origin_body_id: a.home, settlers_peoples: { vess: group.vess, forged: group.forged } });
    const skilled = (s: pg.QueryResultRow, k: string) => Number(s.settlers_trades.active?.[k] ?? 0);
    expect(skilled(left, 'engineer') + skilled(got, 'engineer')).toBe(8);
    expect(skilled(left, 'medic') + skilled(got, 'medic')).toBe(2);
    expect(skilled(got, 'engineer')).toBeGreaterThan(0);
    expect(await site.row('SELECT * FROM npcs WHERE id=$1', [who])).toEqual({ ...before, owner_id: b.id });
    expect(done.characters.map(c => c.good.line)).toContainEqual({ kind: 'character', id: who });
    // The rest follows, and the empty hull forgets where they came from.
    await trade([{ kind: 'people', ship: boat, people: folk({ human: { children: 2, actives: 10, seniors: 2 },
      vess: { children: 0, actives: 3, seniors: 0 }, forged: { children: 0, actives: 1, seniors: 0 } }) }], []);
    expect(await ship(boat)).toMatchObject({ settlers: 0, settlers_origin_body_id: null, settlers_trades: {}, settlers_peoples: {} });
    expect((await ship(ferry)).settlers).toBe(35);
  });

  it('keeps an equal private record for both captains and ends the initial protection of both', async () => {
    await pool.query('UPDATE players SET created_at=$2 WHERE id=ANY($1)', [[a.id, b.id], new Date(start)]);
    await fill(a.cargo, { cargo: { ore: 2 }, items: ['armor_l2'] });
    await fill(b.cargo, { cargo: { water: 1.5 } });
    const news = () => site.count('SELECT FROM news_events', []);
    const before = await news();
    const done = await trade([res(a.cargo, 'ore', 1.25), item(a.cargo, 'armor_l2')], [res(b.cargo, 'water', 1.5)]);
    const given = [{ kind: 'resource', key: 'ore', tons: 1.25 }, { kind: 'item', key: 'armor_l2', count: 1 }];
    const water = [{ kind: 'resource', key: 'water', tons: 1.5 }];
    expect(done.last).toMatchObject({ given: water, received: given });
    const page = async (p: Pilot) => (await get(p, table + '/records')).json<TableRecords>();
    const mine = await page(a), theirs = await page(b);
    expect(mine.before).toBeNull();
    expect(mine.records).toHaveLength(1);
    expect(mine.records[0]).toMatchObject({ given, received: water });
    expect(theirs.records[0]).toMatchObject({ given: water, received: given, givenValue: mine.records[0]!.receivedValue });
    const talk = (await get(b, `/channels/${channel}/messages`)).body;
    expect(talk).toContain('"given":[{');
    for (const hidden of [a.cargo, b.cargo, a.home, b.home, a.id]) expect(talk).not.toContain(hidden);
    const { rows } = await pool.query('SELECT shield_voided_at FROM players WHERE id=ANY($1)', [[a.id, b.id]]);
    expect(rows.every(r => r.shield_voided_at !== null)).toBe(true);
    // Nothing public.
    expect(await news()).toBe(before);
  });
});

describe('O3.16 · one agreement on one revision', () => {
  beforeEach(async () => {
    await fill(a.cargo, { cargo: { ore: 2 } });
    await fill(b.cargo, { cargo: { water: 2 } });
    await sit(a);
    await put(b, [res(b.cargo, 'water', 1)]);
    await put(a, [res(a.cargo, 'ore', 1)]);
  });
  const untouched = async () => {
    expect((await ship(a.cargo)).cargo).toEqual({ ore: 2 });
    expect((await ship(b.cargo)).cargo).toEqual({ water: 2 });
    expect((await get(a, table + '/records')).json<TableRecords>().records).toEqual([]);
  };

  it('drops the agreements when an offer changes and refuses the revision that a captain no longer reads', async () => {
    const old = await agree(b);
    expect((await sit(a)).theirs?.agreed).toBe(true);
    // The same offer again is not a change.
    expect((await put(a, [res(a.cargo, 'ore', 1)])).theirs?.agreed).toBe(true);
    expect(await put(a, [res(a.cargo, 'ore', 0.5)])).toMatchObject({ theirs: { agreed: false }, cancelled: { reason: 'offer', mine: true } });
    expect(await sit(b)).toMatchObject({ mine: { agreed: false }, cancelled: { reason: 'offer', mine: false } });
    for (const kind of ['agree', 'retract'] as const) await no(b, { kind, ...signed(old) }, notices.tableChanged);
    await no(b, { kind: 'offer', ...signed(old), lines: [] }, notices.tableChanged);
    await no(b, { kind: 'agree', meeting: randomUUID(), revision: (await sit(b)).revision }, notices.tableChanged);
    await untouched();
    const back = await agree(b);
    expect((await ok(b, { kind: 'retract', ...signed(back) })).mine.agreed).toBe(false);
    await agree(a);
    await untouched();
  });

  it('cuts a line to what is left in the hold and drops the agreements', async () => {
    await agree(b);
    await pool.query(`UPDATE ships SET cargo='{"ore":0.4}' WHERE id=$1`, [a.cargo]);
    expect(await sit(b)).toMatchObject({ mine: { agreed: false }, cancelled: { reason: 'cargo', mine: false },
      theirs: { offer: [{ kind: 'resource', key: 'ore', tons: 0.4 }] } });
    await agree(b);
    await pool.query(`UPDATE ships SET cargo='{}' WHERE id=$1`, [a.cargo]);
    await no(a, { kind: 'agree', meeting: stamp.id, revision: (await row())!.revision }, notices.tableChanged);
    expect((await sit(b)).theirs?.offer).toEqual([]);
    expect((await ship(b.cargo)).cargo).toEqual({ water: 2 });
  });

  it('drops the agreements when a ship leaves or arrives, with or without goods on the table', async () => {
    const spare = await escort(a, 'Spare', 'cargo', 's');
    await agree(b);
    const course = await post(a, { x: terms.x + 2, y: terms.y }, '/ships/' + spare + '/move');
    expect(course.statusCode, course.body).toBe(200);
    expect(await sit(b)).toMatchObject({ mine: { agreed: false }, cancelled: { reason: 'ship' } });
    await agree(b);
    await escort(a, 'Late', 'cargo', 's');
    expect(await sit(b)).toMatchObject({ mine: { agreed: false }, cancelled: { reason: 'ship' } });
    await agree(b);
    expect((await post(a, { x: terms.x + 3, y: terms.y }, '/ships/' + a.cargo + '/move')).statusCode).toBe(200);
    expect(await sit(b)).toMatchObject({ mine: { agreed: false }, theirs: { offer: [] }, cancelled: { reason: 'ship', mine: false } });
    await no(a, { kind: 'offer', ...signed(await sit(a)), lines: [res(a.cargo, 'ore', 1)] }, notices.tableGoods);
  });

  it('passes the goods once when both agree at the same instant, and once for two identical orders', async () => {
    const { meeting, revision } = await sit(a);
    await sit(b);
    const order = { kind: 'agree' as const, meeting, revision };
    // Independent transactions inside one reading of the calendar, so the HTTP clock does not queue them.
    const results = await withGameClock(pool, settings, () =>
      Promise.allSettled([a, b, a, b].map(p => tableOrder(pool, p.id, channel, order))));
    for (const r of results) if (r.status === 'rejected') expect(r.reason).toBeInstanceOf(CommandError);
    expect(results.filter(r => r.status === 'fulfilled').length).toBeGreaterThanOrEqual(2);
    expect((await get(a, table + '/records')).json<TableRecords>().records).toHaveLength(1);
    const [left, right] = [await ship(a.cargo), await ship(b.cargo)];
    expect(left.cargo).toEqual({ ore: 1, water: 1 });
    expect(right.cargo).toEqual({ ore: 1, water: 1 });
    // An old key cannot pay twice.
    await no(a, order, notices.tableChanged);
  });

  it('keeps offers and the first agreement through a restart of the server', async () => {
    await agree(b);
    const restarted = createPool(pool.options.connectionString!);
    const other = await buildServer({ pool: restarted, config: settings });
    try {
      expect((await sit(a, other)).theirs?.agreed).toBe(true);
      expect((await agree(a, other)).last).toMatchObject({ given: [{ key: 'ore' }], received: [{ key: 'water' }] });
    } finally {
      await other.close();
      await restarted.end();
    }
    expect((await ship(b.cargo)).cargo).toEqual({ ore: 1, water: 1 });
  });

  it('never spends a good twice against another order on the same hold', async () => {
    await agree(b);
    const order = { kind: 'agree', ...signed(await sit(a)) };
    const [r] = await Promise.all([post(a, order),
      pool.query(`UPDATE ships SET cargo=cargo-'ore' WHERE id=$1`, [a.cargo])]);
    const ore = Number((await site.row("SELECT coalesce(sum((cargo->>'ore')::float8),0) AS n FROM ships", []))!.n);
    // Either the hold emptied first and nothing passed, or one tonne passed and the rest left.
    expect([r.statusCode, ore]).toEqual(r.statusCode === 200 ? [200, 1] : [409, 0]);
  });

  it('gives nothing for nothing', async () => {
    await put(a, []);
    await put(b, []);
    await no(a, { kind: 'agree', ...signed(await sit(a)) }, notices.tableEmpty);
  });
});

describe('O3.16 · what stays with its owner', () => {
  it('refuses forged, foreign, repeated and reserved goods, and tells only their owner why', async () => {
    const deck = await escort(a, 'Deck', 'cargo', 'l', { cargo: { ore: 3 }, items: ['armor_l2'] });
    const boat = await escort(a, 'Boat', 'civil', 's');
    const [sold, kept] = [await stow(a, deck, 'turret_light', 1), await stow(a, deck, 'turret_light', 2)];
    await pool.query(`INSERT INTO exchange_listings(body_id,slot_index,seller_id,asset_kind,asset_id,lot,resource,
      reserve_t,bond_cells,created_at,ends_at) VALUES($1,0,$2,'unit',$3,'{}','ore',1,1,$4,$5)`,
    [a.home, a.id, sold, new Date(start), new Date(start + 9 * day)]);
    const seal = (kind: string, id: string) => pool.query(`INSERT INTO custody_receipts(universe,owner_id,request_id,kind,
      subject_id,host_id,label,phase,ordered_ms,due_ms,revision,sealed_ms,unlock_ms)
      SELECT universe,$1,gen_random_uuid(),$2,$3,$4,'Sealed','sealed',0,1,1,1,5184000001 FROM observation_origin`, [a.id, kind, id, a.home]);
    await seal('unit', kept);
    const sealed = await free(a), bound = await free(a), governor = await site.npc(a.id, a.home, 'planet', 'diplomat');
    await seal('npc', sealed);
    await pool.query('UPDATE npcs SET account_bound_until=$2 WHERE id=$1', [bound, new Date(start + 90 * 86_400_000)]);
    const lab = await site.building(a.home, 'lab');
    const posted = await site.npc(a.id, lab, 'building', 'scientist');
    const crew = String((await site.row("SELECT id FROM npcs WHERE bound_host_id=$1", [deck]))!.id);
    await board(boat, folk({ human: { children: 0, actives: 5, seniors: 0 } }), a.home);
    await pool.query(`UPDATE ships SET founding_supplies='{}' WHERE id=$1`, [boat]);
    await pool.query(`UPDATE ships SET accessories='["cargo_netting"]' WHERE id=$1`, [deck]);
    await fill(b.cargo, { cargo: { water: 2 } });
    const theirs = await free(b);
    await sit(b);
    const { stock, characters } = await sit(a);
    const bars = Object.fromEntries(characters.map(c => [(c.good.line as { id: string }).id, c.bar]));
    expect(bars).toMatchObject({ [sealed]: 'custody', [bound]: 'bound', [governor]: 'governor', [posted]: 'post', [crew]: 'crew' });
    const reasons = (id: string) => stock.find(s => s.ship.id === id)!.kept.map(k => k.bar);
    expect(reasons(deck).sort()).toEqual(['custody', 'mounted', 'sale']);
    expect(reasons(boat)).toEqual(['founding']);
    expect(JSON.stringify(await sit(b))).not.toMatch(/Deck|Boat|"custody"|"founding"/);
    const one = { human: { children: 0, actives: 1, seniors: 0 } };
    const bad: TableLine[][] = [
      [{ kind: 'unit', ship: deck, id: sold }], [{ kind: 'unit', ship: deck, id: kept }],
      ...[sealed, bound, governor, posted, crew, theirs].map((id): TableLine[] => [{ kind: 'character', id }]),
      [{ kind: 'people', ship: boat, people: folk(one) }], [item(deck, 'cargo_netting')],
      [{ kind: 'hull', ship: deck, id: boat }], [{ kind: 'hull', ship: a.cargo, id: a.cargo }],
      [res(b.cargo, 'water', 1)], [res(deck, 'ore', 3.001)], [res(deck, 'ore', 2), res(deck, 'ore', 2)],
      [res(deck, 'unknown', 1)], [item(deck, 'armor_l2', 2)], [res(randomUUID(), 'ore', 1)],
    ];
    for (const lines of bad) await no(a, { kind: 'offer', ...signed(await sit(a)), lines }, notices.tableGoods);
    expect((await sit(a)).mine.offer).toEqual([]);
  });
});

describe('O3.16 · it must fit', () => {
  const short = async (left: TableLine[], right: TableLine[] = []) => {
    await sit(a);
    await sit(b);
    await put(a, left);
    await put(b, right);
    const reading = await sit(a);
    if (Object.keys(reading.theirs!.short).length)
      await no(a, { kind: 'agree', ...signed(reading) }, notices.tableShort);
    return reading;
  };

  it('counts tonnes, vehicles and seats in the docked ships of the receiver', async () => {
    const deck = await escort(a, 'Deck', 'cargo', 'l', { cargo: { ore: 15 } });
    const boat = await escort(a, 'Boat', 'civil', 'm');
    await board(boat, folk({ forged: { children: 0, actives: 210, seniors: 0 } }), a.home);
    const tank = await stow(a, deck, 'tank_combined', 1);
    // Three containers aboard the cargo ship of the other captain.
    expect((await short([res(deck, 'ore', 15)])).theirs?.short).toEqual({ tons: 12 });
    expect((await short([{ kind: 'unit', ship: deck, id: tank }])).theirs?.short).toEqual({ vehicles: 1 });
    const all: TableLine[] = [{ kind: 'people', ship: boat, people: folk({ forged: { children: 0, actives: 203, seniors: 0 } }) }];
    expect((await short(all)).theirs?.short).toEqual({ berths: 203 });
    const ferry = await escort(b, 'Ferry', 'civil', 's');
    expect((await short(all)).theirs?.short).toEqual({ berths: 3 });
    await board(ferry, folk({ forged: { children: 0, actives: 1, seniors: 0 } }), b.home);
    expect((await short(all)).theirs?.short).toEqual({ berths: 203 });
    expect((await sit(b)).mine.short).toEqual({ berths: 203 });
  });

  it('asks water, meals and air for living passengers, and takes those given with them', async () => {
    const boat = await escort(a, 'Boat', 'civil', 'm');
    await fill(a.cargo, { cargo: { water: 1, food_1: 1, oxygen: 1 } });
    await escort(b, 'Ferry', 'civil', 's');
    const group = folk({ human: { children: 0, actives: 40, seniors: 0 } });
    await board(boat, group, a.home);
    const line: TableLine = { kind: 'people', ship: boat, people: group };
    expect(Object.keys((await short([line])).theirs!.short).sort()).toEqual(['food', 'oxygen', 'water']);
    const fed = await short([line, res(a.cargo, 'water', 1), res(a.cargo, 'food_1', 1), res(a.cargo, 'oxygen', 1)]);
    expect(fed.theirs?.short).toEqual({});
  });

  it('swaps two full holds, since what leaves makes room first', async () => {
    await fill(a.cargo, { cargo: { ore: 3 } });
    await fill(b.cargo, { cargo: { water: 3 } });
    await trade([res(a.cargo, 'ore', 3)], [res(b.cargo, 'water', 3)]);
    expect((await ship(a.cargo)).cargo).toEqual({ water: 3 });
    expect((await ship(b.cargo)).cargo).toEqual({ ore: 3 });
  });

  it('warns a captain left without fuel or stores for the way home and lets them agree', async () => {
    await fill(a.cargo, { cargo: { ore: 1 } });
    await sit(b);
    expect((await put(a, [res(a.cargo, 'ore', 1)])).wayHome).toEqual({ fuel: [], supplies: [] });
    await pool.query(`UPDATE ships SET fuel='{"cold":0}',survival='{}' WHERE id=$1`, [a.cargo]);
    const { wayHome } = await sit(a);
    expect(wayHome).toEqual({ fuel: [a.cargo], supplies: [a.cargo] });
    expect((await sit(b)).wayHome).toEqual({ fuel: [], supplies: [] });
    await agree(a);
    expect((await agree(b)).last).not.toBeNull();
  });

  it('holds a new account to its daily tonnage and lets the giver know the excess', async () => {
    await pool.query('UPDATE players SET created_at=$2 WHERE id=$1', [b.id, new Date(start)]);
    const over = COMBAT.receiptLimitT + 4;
    const holds: string[] = [], room: string[] = [];
    for (let i = 0; i < Math.ceil(over / 24); i++) {
      holds.push(await escort(a, 'Hold ' + i, 'cargo', 'l', { cargo: { ore: Math.min(24, over - 24 * i) } }));
      room.push(await escort(b, 'Room ' + i, 'cargo', 'l'));
    }
    const lines = holds.map((id, i) => res(id, 'ore', Math.min(24, over - 24 * i)));
    expect((await short(lines)).theirs?.short).toEqual({ allowance: 4 });
    await trade([...lines.slice(0, -1), res(holds.at(-1)!, 'ore', over - 24 * (holds.length - 1) - 4)], []);
    expect((await short([res(holds.at(-1)!, 'ore', 1)])).theirs?.short).toEqual({ allowance: 1 });
  }, 60_000);
});

const migration = (back = false) => readFile(new URL('../../migrations/' +
  (back ? 'return/' : '') + '165_exchange_table.sql', import.meta.url), 'utf8');
it('reverses and reapplies 165 without losing the conversation', async () => {
  await fill(a.cargo, { cargo: { ore: 2 } });
  await trade([res(a.cargo, 'ore', 1)], []);
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const count = async () => (await c.query('SELECT FROM messages WHERE channel_id=$1', [channel])).rowCount;
    const before = await count();
    await c.query(await migration(true));
    expect((await c.query("SELECT to_regclass('meeting_tables') AS name")).rows[0].name).toBeNull();
    expect((await c.query("SELECT FROM schema_migrations WHERE name='165_exchange_table.sql'")).rowCount).toBe(0);
    expect(await count()).toBe(before);
    await c.query(await migration());
    expect((await c.query('SELECT FROM meeting_tables')).rowCount).toBe(0);
  } finally { await c.query('ROLLBACK'); c.release(); }
});

it('reads and settles 64 ships on each side and 200 lines in a fixed number of statements', async () => {
  const measure = async (run: () => Promise<unknown>) => {
    let queries = 0;
    const connect = pool.connect.bind(pool) as (done?: unknown) => Promise<pg.PoolClient>;
    const spied = new Map<pg.PoolClient, pg.PoolClient['query']>();
    // pool.query passes a callback. Only the session is read that way.
    (pool as { connect: unknown }).connect = async (done?: unknown) => {
      if (done) return connect(done);
      const c = await connect();
      if (!spied.has(c)) {
        const query = c.query;
        spied.set(c, query);
        (c as { query: unknown }).query = (...args: unknown[]) => { queries++; return (query as (...a: unknown[]) => unknown).apply(c, args); };
      }
      return c;
    };
    const began = performance.now();
    try { await run(); } finally {
      (pool as { connect: unknown }).connect = connect;
      for (const [c, query] of spied) (c as { query: unknown }).query = query;
    }
    return { queries, ms: Math.round((performance.now() - began) * 10) / 10 };
  };
  await fill(a.cargo, { cargo: { ore: 1 } });
  await fill(b.cargo, { cargo: { water: 1 } });
  await sit(a);
  await sit(b);
  await put(a, [res(a.cargo, 'ore', 1)]);
  const small = await measure(() => sit(a));
  await agree(a);
  const seal = { kind: 'agree', ...signed(await sit(b)) };
  const smallSeal = await measure(() => ok(b, seal));

  const goods = ['ore', 'water', 'steel_l', 'fuel_cells'] as const;
  const load = { cargo: Object.fromEntries(goods.map(k => [k, 2])) };
  const fleets: string[][] = [];
  for (const p of [a, b]) {
    const ids: string[] = [];
    for (let i = 2; i < MEETING_SHIPS; i++) ids.push(await escort(p, `Hull ${i}`, 'cargo', 'l', load));
    fleets.push(ids);
  }
  const lines = fleets.map(ids => ids.flatMap(id => goods.map(k => res(id, k, 1.5))).slice(0, TABLE_LINES));
  expect(lines.map(l => l.length)).toEqual([TABLE_LINES, TABLE_LINES]);
  await put(a, lines[0]!);
  await put(b, lines[1]!);
  const read = await measure(() => sit(a));
  const bytes = JSON.stringify(await sit(a)).length;
  await agree(a);
  const order = { kind: 'agree', ...signed(await sit(b)) };
  const settle = await measure(() => ok(b, order));
  console.info('O3.16 PostgreSQL 2×64 ships / 2×200 lines', JSON.stringify({ small, smallSeal, read, settle, bytes }));
  // No statement for a ship, a unit or a line.
  expect(read.queries).toBeLessThanOrEqual(small.queries + 2);
  expect(settle.queries).toBeLessThanOrEqual(smallSeal.queries + 4);
}, 120_000);
