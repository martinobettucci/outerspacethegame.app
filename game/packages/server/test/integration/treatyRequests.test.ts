/** @spec docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1/§3 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §11/§19 */
/** @verifies docs/BACKLOG.md §O3.6 | docs/DIPLOMACY.md §1/§3 | docs/COMBAT.md §1 | docs/GAME_BOOK.md §11/§19 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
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

type Answer = { status: number; error?: string; message?: string };
/** Every request below is sent by the account it names, without a screen. */
async function asPlayer(id: string) {
  const cookie = 'atg_session=' + (await createSession(pool, id)).token;
  const post = async (url: string, payload: object = {}): Promise<Answer> => {
    const response = await server.inject({ method: 'POST', url, headers: { cookie }, payload });
    return { status: response.statusCode, ...response.json() };
  };
  return { id, post, treaty: (order: object) => post('/diplomacy/orders', order) };
}

it('delivers a faction hail to its owner and refuses it once the member has left', async () => {
  const s = new CombatSite(pool);
  const owner = await asPlayer(await s.player('Speaker'));
  const member = await asPlayer(await s.player('Member'));
  const caller = await asPlayer(await s.player('Caller'));
  const seat = await s.planet(owner.id, { dx: 700 });
  const world = await s.planet(member.id);
  await s.building(await s.planet(caller.id, { dx: 5 }), 'telescope', 3);
  const faction = randomUUID(), tag = s.x.toString(36).slice(-4).toUpperCase();
  await pool.query(
    `INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter,minted_at)
     VALUES($1,$2,$3,$4,$5,'dawn','Open docks',now())`, [faction, owner.id, seat, 'League ' + tag, tag],
  );
  await pool.query("INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'member')",
    [faction, owner.id, member.id]);

  const hail = () => caller.treaty({ kind: 'hail', target: 'faction', id: world });
  expect((await caller.treaty({ kind: 'hail', target: 'faction', id: seat })).status).toBe(409);
  // The caller learns neither who minted the banner nor where that owner lives.
  const accepted = await hail();
  expect(accepted).toEqual({ status: 200, ok: true, id: expect.any(String) });
  const signals = async () => (await pool.query(
    'SELECT to_player,target_kind,target_label FROM pings WHERE from_player=$1 ORDER BY created_at,id', [caller.id],
  )).rows;
  const first = { to_player: owner.id, target_kind: 'faction', target_label: `[${tag}] League ${tag}` };
  expect(await signals()).toEqual([first]);
  // The first hail is closed, so only the banner can refuse the next one.
  await pool.query("UPDATE pings SET status='ignored' WHERE from_player=$1", [caller.id]);

  expect((await member.treaty({ kind: 'faction', id: faction, action: 'leave', phase: 'active' })).status).toBe(200);
  const refused = await hail();
  expect(refused).toMatchObject({ status: 409, error: 'not_available' });
  expect(refused.message).toMatch(/signal/i);
  expect(await signals()).toEqual([first]);
  expect((await caller.treaty({ kind: 'hail', target: 'planet', id: world })).status).toBe(200);
  expect((await signals())[1]).toMatchObject({ to_player: member.id, target_kind: 'planet' });
});

it('lands a combat hull in a sanctuary only with clearance, and protects it only at the dock', async () => {
  const s = new CombatSite(pool);
  const host = await asPlayer(await s.player('Host'));
  const guest = await asPlayer(await s.player('Guest'));
  const hunter = await asPlayer(await s.player('Hunter'));
  await pool.query("UPDATE players SET created_at=now()-interval '60 days' WHERE id=ANY($1::uuid[])",
    [[host.id, guest.id, hunter.id]]);
  const world = await s.planet(host.id);
  await s.building(world, 'diplomatic_district', 3);
  const port = await s.building(world, 'spaceport', 2);
  await pool.query(`UPDATE buildings SET config='{"landing":"everyone"}' WHERE id=$1`, [port]);
  await s.npc(host.id, world, 'planet', 'diplomat');
  const escort = await s.ship(guest.id, 'Escort', { size: 's', hover: world });
  const trader = await s.ship(guest.id, 'Trader', { size: 's', category: 'cargo', crew: 1, hover: world });
  const raider = await s.ship(hunter.id, 'Raider', { size: 's', hover: world });
  const attack = (targetId: string) =>
    hunter.post('/combat/orders', { action: 'attack', targetId, shipIds: [raider] });
  const permit = (combat: boolean) => host.treaty({ kind: 'access', bodyId: world,
    order: { kind: 'permit', guestId: guest.id, settings: { ally: false, banned: false, combat } } });
  const engaged = () => s.count('SELECT 1 FROM combat_participants WHERE ship_id=ANY($1::uuid[])', [[escort, trader, raider]]);

  // The open port admits the freighter. The fighter also needs the host's word.
  expect((await guest.post(`/ships/${trader}/land`)).status).toBe(200);
  const refused = await guest.post(`/ships/${escort}/land`);
  expect(refused).toMatchObject({ status: 403, error: 'forbidden' });
  expect(refused.message).toMatch(/explicit clearance/);
  expect((await permit(true)).status).toBe(200);
  expect((await guest.post(`/ships/${escort}/land`)).status).toBe(200);

  for (const docked of [escort, trader]) {
    const answer = await attack(docked);
    expect(answer).toMatchObject({ status: 403, error: 'forbidden' });
    expect(answer.message).toMatch(/protection/);
  }
  expect(await engaged()).toBe(0);
  // Lifting off returns the same hull to ordinary space.
  expect((await guest.post(`/ships/${escort}/undock`)).status).toBe(200);
  expect((await s.row('SELECT status,hover_body_id FROM ships WHERE id=$1', [escort])))
    .toEqual({ status: 'hovering', hover_body_id: world });
  expect((await attack(escort)).status).toBe(200);
  expect(await engaged()).toBe(2);
});
