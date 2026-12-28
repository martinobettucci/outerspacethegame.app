/** @spec docs/BACKLOG.md#O1-68 | docs/DAT.md §14.102 | docs/SCHEMA.md §122 */
/** @verifies docs/BACKLOG.md#O1-68 | docs/GAME_BOOK.md §12 | docs/SCHEMA.md §122 | docs/DAT.md §14.102 | docs/BROADCAST.md §7.1 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FACES_PER_LOOK, GENDERS, MIN_CREW, drawLook } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { custodyInventory, packSubject, releaseSubject } from '../../src/custody/deposit.js';
import { seedSounding } from '../../src/db/soundingProof.js';
import { processDueEvents } from '../../src/sim/events.js';
import { baseHandlers, censusRun } from '../../src/sim/handlers.js';
import { createTestPool } from './helpers.js';

const migrationPath = fileURLToPath(new URL('../../migrations/122_character_faces.sql', import.meta.url));
const config = { ...loadConfig(process.env), ATG_TEST_ENDPOINTS: true };
type Captain = { id: string; home: string; cookie: string };
type Look = { gender: string; face: number };
let pool: pg.Pool;
let app: FastifyInstance;
let captain: Captain, buyer: Captain;

const rows = async (sql: string, ...values: unknown[]) => (await pool.query(sql, values)).rows;
const row = async (sql: string, ...values: unknown[]) => (await rows(sql, ...values))[0];
const lookOf = async (id: string): Promise<Look> => (await row('SELECT gender, face FROM npcs WHERE id=$1', id)) as Look;

async function call(who: Captain, url: string, payload?: Record<string, unknown>) {
  const answer = await app.inject({
    method: payload ? 'POST' : 'GET', url, payload,
    headers: { cookie: who.cookie, origin: config.CLIENT_ORIGIN },
  });
  expect(answer.statusCode, answer.body).toBeLessThan(300);
  return answer.json();
}

async function register(name: string): Promise<Captain> {
  const answer = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { displayName: name, email: `${name}@atg.local`, password: 'Deck-issued-43', politics: 'mercantile' },
  });
  expect(answer.statusCode).toBe(201);
  const raw = answer.headers['set-cookie'];
  return {
    id: answer.json().playerId, home: answer.json().starterPlanetId,
    cookie: (Array.isArray(raw) ? raw[0] : raw)!.split(';')[0]!,
  };
}
const grant = async (who: Captain, body: Record<string, unknown> = {}): Promise<string> =>
  (await call(who, '/test/grant-npc', { role: 'engineer', rarity: 'rare', people: 'human', ...body })).npcId;

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
  captain = await register('Portraitist');
  buyer = await register('Collector');
}, 60_000);
afterAll(async () => {
  await app?.close();
  await pool?.end();
});

describe('migration 122 · characters who already exist', () => {
  const people = Array.from({ length: 180 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  const dead = randomUUID();

  /** The real file on the smallest schema it can meet, in its own namespace. */
  async function upgrade(read: (c: pg.PoolClient) => Promise<void>) {
    const schema = `migration_122_${randomUUID().replace(/-/g, '')}`;
    const c = await pool.connect();
    try {
      await c.query(`CREATE SCHEMA ${schema}`);
      await c.query(`SET search_path TO ${schema}, public`);
      await c.query(`
        CREATE TABLE npcs (id uuid PRIMARY KEY, owner_id uuid);
        CREATE TABLE exchange_listings (id int, asset_kind text, asset_id uuid, lot jsonb);
        CREATE TABLE custody_receipts (id int, kind text, subject_id uuid, label text CHECK (length(label) <= 160));`);
      await c.query('INSERT INTO npcs(id) SELECT unnest($1::uuid[])', [people]);
      await c.query(`INSERT INTO exchange_listings VALUES
        (1, 'npc', $1, '{"key":"pilot","npc":{"role":"pilot"}}'), (2, 'npc', $2, '{"key":"pilot","npc":{"role":"pilot"}}'),
        (3, 'ship', $2, '{"key":"cargo_s"}')`, [people[0], dead]);
      await c.query(`INSERT INTO custody_receipts VALUES
        (1, 'npc', $1, 'pilot · human · rare'), (2, 'npc', $2, 'pilot · vess · rare'), (3, 'ship', $2, 'Grey · Gull')`,
      [people[0], dead]);
      await c.query('BEGIN');
      await c.query(await readFile(migrationPath, 'utf8'));
      await c.query('COMMIT');
      await read(c);
    } finally {
      await c.query('ROLLBACK').catch(() => undefined);
      await c.query('RESET search_path');
      await c.query(`DROP SCHEMA ${schema} CASCADE`);
      c.release();
    }
  }
  const everyone = async (c: pg.PoolClient) => (await c.query('SELECT id, gender, face FROM npcs ORDER BY id')).rows;

  it('gives each one a look drawn from its identifier, the same each time', async () => {
    let first: unknown[] = [];
    await upgrade(async (c) => { first = await everyone(c); });
    await upgrade(async (c) => { expect(await everyone(c)).toEqual(first); });
    const looks = first as Look[];
    expect(looks).toHaveLength(people.length);
    for (const { gender, face } of looks) {
      expect(GENDERS).toContain(gender);
      expect(face).toBeGreaterThanOrEqual(1);
      expect(face).toBeLessThanOrEqual(FACES_PER_LOOK);
    }
    // Every look exists among 180 people: no gender and no face is left out.
    expect(new Set(looks.map((l) => l.gender + l.face)).size).toBe(GENDERS.length * FACES_PER_LOOK);
  });

  it('completes the stored sale cards and receipts, for the dead too, and nothing else', async () => {
    await upgrade(async (c) => {
      const [alive] = (await c.query('SELECT gender, face FROM npcs WHERE id=$1', [people[0]])).rows;
      const lots = (await c.query('SELECT lot FROM exchange_listings ORDER BY id')).rows.map((r) => r.lot);
      expect(lots[0]).toEqual({ key: 'pilot', npc: { role: 'pilot', ...alive } });
      expect(GENDERS).toContain(lots[1].npc.gender);
      expect(lots[2]).toEqual({ key: 'cargo_s' });
      const labels = (await c.query('SELECT label FROM custody_receipts ORDER BY id')).rows.map((r) => r.label);
      expect(labels).toEqual([
        `pilot · human · rare · ${alive.gender}`, `pilot · vess · rare · ${lots[1].npc.gender}`, 'Grey · Gull']);
    });
  });

  it('leaves no default behind: an insertion that forgets the look fails', async () => {
    await expect(pool.query(
      "INSERT INTO npcs(owner_id,people,role,rarity) VALUES($1,'human','pilot','common')", [captain.id],
    )).rejects.toMatchObject({ code: '23502' });
    for (const [gender, face] of [['it', 1], ['she', 0]]) await expect(pool.query(
      "INSERT INTO npcs(owner_id,people,role,rarity,gender,face) VALUES($1,'human','pilot','common',$2,$3)",
      [captain.id, gender, face],
    )).rejects.toMatchObject({ code: '23514' });
  });
});

describe('the four ways a character is created', () => {
  it('draws the first pilot from the universe and the player', async () => {
    const pilot = await row("SELECT id FROM npcs WHERE owner_id=$1 AND role='pilot'", captain.id);
    const look = await lookOf(pilot.id);
    expect(GENDERS).toContain(look.gender);
    const { npcs } = await call(captain, '/npcs');
    expect(npcs).toEqual([expect.objectContaining({ id: pilot.id, ...look })]);
  });

  it('draws a recruit from the pod, and answers with the look', async () => {
    await row("UPDATE players SET created_at = created_at - interval '46 days' WHERE id=$1", captain.id);
    await row(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'ore',2000,now())
      ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=2000, as_of=now()`, captain.home);
    await row("INSERT INTO events(due_at,kind,payload) VALUES(now()-interval '1 second','census_run','{}')");
    await processDueEvents(pool, { ...baseHandlers(), census_run: censusRun(3_600_000) });
    for (const n of [1, 2]) {
      const { npc } = await call(captain, '/pods/open', { planetId: captain.home, resource: 'ore' });
      const look = drawLook(config.UNIVERSE_SEED, `pod:${captain.id}:${n}`);
      expect(npc).toMatchObject(look);
      expect(await lookOf(npc.id)).toEqual(look);
      expect((await call(captain, '/npcs')).npcs).toContainEqual(expect.objectContaining({ id: npc.id, ...look }));
    }
  });

  it('draws a granted character, or takes the look the test asks for', async () => {
    const drawn = await lookOf(await grant(captain));
    expect(GENDERS).toContain(drawn.gender);
    expect(await lookOf(await grant(captain, { gender: 'androgynous', face: 2 }))).toEqual({ gender: 'androgynous', face: 2 });
  });

  it('draws each member of the sounding crew apart', async () => {
    await seedSounding(pool);
    const crew = await rows(`SELECT n.owner_id, gender, face FROM npcs n JOIN ships s ON s.id=n.bound_host_id
      JOIN players p ON p.id=n.owner_id WHERE p.email='sounding-242@atg.local' AND s.name='Long Ear'`);
    expect(crew).toHaveLength(MIN_CREW.m);
    // The key names the captain, new at each run, so three looks may be alike.
    // Each member still holds the draw of their own place in the crew.
    const own = Array.from({ length: MIN_CREW.m },
      (_, i) => drawLook(config.UNIVERSE_SEED, `sounding:${crew[0].owner_id}:${i}`));
    const sorted = (looks: Look[]) => looks.map((look) => look.gender + look.face).sort();
    expect(sorted(crew as Look[])).toEqual(sorted(own));
  });
});

describe('a look for life', () => {
  it('refuses any change of gender or face, and lets the rest move', async () => {
    const id = await grant(captain, { gender: 'he', face: 3 });
    for (const change of ["gender='she'", 'face=1'])
      await expect(pool.query(`UPDATE npcs SET ${change} WHERE id=$1`, [id])).rejects.toThrow(/look/);
    await pool.query('UPDATE npcs SET owner_id=$2, gender=gender, face=face WHERE id=$1', [id, buyer.id]);
    expect(await lookOf(id)).toEqual({ gender: 'he', face: 3 });
  });

  it('shows the governor with the same look to the owner, on the world and in the news', async () => {
    const id = await grant(captain, { gender: 'she', face: 2, role: 'scientist' });
    await call(captain, `/planets/${captain.home}/governors`, { npcId: id });
    const { governance } = await call(captain, `/planets/${captain.home}`);
    expect(governance.governors).toEqual([expect.objectContaining({ id, gender: 'she', face: 2 })]);
    const news = await call(captain, '/news');
    expect(news.items).toContainEqual(expect.objectContaining({ kind: 'governor', role: 'scientist', gender: 'she', face: 2 }));
    expect(JSON.stringify((await call(buyer, '/news')).items)).not.toContain('scientist');
  });

  it('keeps the look through the reserve, its receipt and a delivery to somebody else', async () => {
    const id = await grant(captain, { gender: 'androgynous', face: 3 });
    // The reserve asks for an old account, and the delivery for a sealed one.
    await pool.query("UPDATE players SET created_at = now() - interval '170 days' WHERE id=ANY($1::uuid[])", [[captain.id, buyer.id]]);
    const at = Date.now() - 65 * 86_400_000;
    const held = async (who: Captain, time = at) =>
      (await custodyInventory(pool, who.id, who.home, time)).reserves.find((r) => r.id === id);
    expect(await held(captain)).toMatchObject({
      label: 'engineer · human · rare · androgynous', person: { gender: 'androgynous', face: 3 } });
    const packed = await packSubject(pool, captain.id,
      { hostId: captain.id, kind: 'npc', subjectId: id, requestId: randomUUID() }, { at, scale: 3600 });
    await processDueEvents(pool, baseHandlers(), { nowMs: packed.dueMs });
    const { revision, unlockMs } = (await held(captain, packed.dueMs))!.receipt!;
    await pool.query(`UPDATE ships SET docked_body_id=$2, status='docked' WHERE owner_id=$1 AND hull_category='cargo'`,
      [buyer.id, captain.home]);
    await releaseSubject(pool, captain.id, { receiptId: packed.id, revision, recipientId: buyer.id }, { at: unlockMs! });
    expect(await row('SELECT owner_id, gender, face FROM npcs WHERE id=$1', id))
      .toEqual({ owner_id: buyer.id, gender: 'androgynous', face: 3 });
    expect((await call(buyer, '/npcs')).npcs).toContainEqual(
      expect.objectContaining({ id, gender: 'androgynous', face: 3 }));
  });
});
