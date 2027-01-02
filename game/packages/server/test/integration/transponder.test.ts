/** @verifies docs/BACKLOG.md#O2-50 | docs/GEAR_CATALOG.md §1 | docs/DIPLOMACY.md §4 | docs/SCHEMA.md §132 | docs/DAT.md §14.135 */
/**
 * Who sees a transponder, proved by direct requests with real accounts and
 * sessions. Ships, channels and factions are SQL test fixtures; the
 * switch, the reading, the war and the ban go through the public routes.
 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TransponderBeacon } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { loadConfig } from '../../src/config.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

const run = randomUUID().slice(0, 8);
let pool: pg.Pool;
let app: FastifyInstance;
let site: CombatSite;

interface Account { id: string; cookie: string; starter: string }
let captain: Account, friend: Account, officer: Account, member: Account, stranger: Account;

async function register(name: string): Promise<Account> {
  const res = await app.inject({
    method: 'POST', url: '/auth/register',
    payload: { email: `tr-${name}-${run}@test.local`, password: 'motdepasse-solide-9', displayName: name, politics: 'militarist' },
  });
  expect(res.statusCode).toBe(201);
  const header = res.headers['set-cookie'];
  const cookie = (Array.isArray(header) ? header[0] : header)!.split(';')[0]!;
  const me = await app.inject({ method: 'GET', url: '/me', headers: { cookie } });
  return { id: me.json().player.id, cookie, starter: res.json().starterPlanetId };
}

const post = (who: Account | null, url: string, payload: Record<string, unknown>) =>
  app.inject({ method: 'POST', url, payload, headers: who ? { cookie: who.cookie } : {} });
const turn = (who: Account | null, ship: string, on: boolean) => post(who, `/ships/${ship}/transponder`, { on });

async function seen(who: Account, ship: string): Promise<TransponderBeacon | undefined> {
  const res = await app.inject({ method: 'GET', url: '/galaxy', headers: { cookie: who.cookie } });
  expect(res.statusCode).toBe(200);
  return (res.json().beacons as TransponderBeacon[]).find((beacon) => beacon.id === ship);
}

async function contact(a: Account, b: Account) {
  await pool.query(
    'INSERT INTO channels(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid))',
    [a.id, b.id],
  );
}

async function transponder(model = 'beacon_transponder', opts: Parameters<CombatSite['ship']>[2] = {}) {
  const id = await site.ship(captain.id, 'Lantern', { dx: 900, ...opts });
  await pool.query('UPDATE ships SET accessories=$2 WHERE id=$1', [id, JSON.stringify([model])]);
  return id;
}

beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...loadConfig(process.env), UNIVERSE_SEED: `tr-universe-${run}` } });
  site = new CombatSite(pool);
  captain = await register('Captain');
  friend = await register('Friend');
  officer = await register('Officer');
  member = await register('Member');
  stranger = await register('Stranger');
  await contact(captain, friend);
  const faction = randomUUID();
  await pool.query(
    `INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter,minted_at)
     VALUES($1,$2,$3,$4,$5,'dawn','Lights on',now())`,
    [faction, captain.id, captain.starter, `Lamp ${run}`, run.slice(0, 5).toUpperCase()],
  );
  await pool.query(
    `INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'moderator'),($1,$4,'member')`,
    [faction, captain.id, officer.id, member.id],
  );
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

describe('O2.50 · beacon transponder', () => {
  it('is off when fitted and only its captain turns it', async () => {
    const ship = await transponder();
    expect((await seen(friend, ship))).toBeUndefined();
    expect((await turn(null, ship, true)).statusCode).toBe(401);
    for (const other of [friend, officer, stranger]) expect((await turn(other, ship, true)).statusCode).toBe(403);
    expect((await turn(captain, randomUUID(), true)).statusCode).toBe(404);
    expect((await post(captain, `/ships/${ship}/transponder`, { on: 'yes' })).statusCode).toBe(400);
    const bare = await site.ship(captain.id, 'Bare', { dx: 900 });
    expect((await turn(captain, bare, true)).statusCode).toBe(409);
    expect((await turn(captain, ship, true)).statusCode).toBe(200);
    expect(await seen(friend, ship)).toMatchObject({ link: 'friend', name: 'Lantern', ownerName: 'Captain' });
    expect((await turn(captain, ship, false)).statusCode).toBe(200);
    expect(await seen(friend, ship)).toBeUndefined();
  });

  it('shows the friend, the faction only with the enhanced model, never the stranger', async () => {
    const standard = await transponder();
    const enhanced = await transponder('beacon_transponder_enhanced');
    for (const ship of [standard, enhanced]) await turn(captain, ship, true);
    expect((await seen(friend, standard))?.link).toBe('friend');
    expect((await seen(friend, enhanced))?.link).toBe('friend');
    for (const peer of [officer, member]) {
      expect(await seen(peer, standard)).toBeUndefined();
      expect((await seen(peer, enhanced))?.link).toBe('faction');
    }
    for (const ship of [standard, enhanced]) {
      expect(await seen(stranger, ship)).toBeUndefined();
      expect(await seen(captain, ship)).toBeUndefined();
    }
    expect(Object.keys((await seen(friend, standard))!).sort())
      .toEqual(['category', 'id', 'link', 'name', 'ownerName', 'size', 'x', 'y']);
  });

  it('never names a world that the reader has not discovered', async () => {
    const hidden = await site.planet(captain.id, { dx: 5_000 });
    const docked = await transponder('beacon_transponder', { dock: hidden, dx: 5_000 });
    const known = await transponder('beacon_transponder', { dock: friend.starter });
    for (const ship of [docked, known]) await turn(captain, ship, true);
    const unnamed = (await seen(friend, docked))!;
    expect(unnamed).not.toHaveProperty('at');
    expect(JSON.stringify(unnamed)).not.toContain(hidden);
    expect((await seen(friend, known))?.at?.id).toBe(friend.starter);
    await pool.query(
      `UPDATE ships SET status='transit',docked_body_id=NULL,origin_x=x,origin_y=y,dest_x=x+100,dest_y=y,
         dest_body_id=$2,departed_at=now()-interval '1 hour',arrives_at=now()+interval '1 hour' WHERE id=$1`,
      [docked, hidden],
    );
    const moving = (await seen(friend, docked))!;
    expect(moving.to).toEqual({ x: expect.any(Number), y: expect.any(Number) });
    expect(JSON.stringify(moving)).not.toContain(hidden);
  });

  it('closes at once on war and on a ban, and reopens with the peace', async () => {
    const ship = await transponder('beacon_transponder_enhanced');
    await turn(captain, ship, true);
    const order = (who: Account, body: Record<string, unknown>) => post(who, '/diplomacy/orders', body);
    expect((await order(friend, { kind: 'hostility', peerId: captain.id, action: 'war' })).statusCode).toBe(200);
    expect(await seen(friend, ship)).toBeUndefined();
    expect((await order(friend, { kind: 'hostility', peerId: captain.id, action: 'propose' })).statusCode).toBe(200);
    expect(await seen(friend, ship)).toBeUndefined();
    expect((await order(captain, { kind: 'hostility', peerId: friend.id, action: 'accept' })).statusCode).toBe(200);
    expect(await seen(friend, ship)).toBeDefined();
    const ban = await order(captain, {
      kind: 'access', bodyId: captain.starter,
      order: { kind: 'permit', guestId: friend.id, settings: { ally: false, banned: true, combat: false } },
    });
    expect(ban.statusCode).toBe(200);
    expect(await seen(friend, ship)).toBeUndefined();
  });

  it('closes at once for a former friend and a former member', async () => {
    const former = await register(`Former${run}`);
    await contact(captain, former);
    const ship = await transponder('beacon_transponder_enhanced');
    await turn(captain, ship, true);
    expect((await seen(former, ship))?.link).toBe('friend');
    await pool.query('DELETE FROM channels WHERE $1 IN (player_a,player_b)', [former.id]);
    expect(await seen(former, ship)).toBeUndefined();
    await pool.query("UPDATE faction_members SET role='retired' WHERE player_id=$1", [member.id]);
    expect(await seen(member, ship)).toBeUndefined();
  });

  it('disappears when stored, destroyed or removed, and comes back off', async () => {
    const ship = await transponder('beacon_transponder_enhanced');
    await turn(captain, ship, true);
    await pool.query("UPDATE ships SET status='warehoused' WHERE id=$1", [ship]);
    expect(await seen(officer, ship)).toBeUndefined();
    await pool.query("UPDATE ships SET status='idle' WHERE id=$1", [ship]);
    expect(await seen(officer, ship)).toBeDefined();
    await pool.query("UPDATE ships SET accessories='[]' WHERE id=$1", [ship]);
    expect(await seen(officer, ship)).toBeUndefined();
    await pool.query(`UPDATE ships SET accessories='["beacon_transponder_enhanced"]' WHERE id=$1`, [ship]);
    expect(await seen(officer, ship)).toBeUndefined();
    await turn(captain, ship, true);
    await pool.query('DELETE FROM ships WHERE id=$1', [ship]);
    expect(await seen(officer, ship)).toBeUndefined();
  });
});
