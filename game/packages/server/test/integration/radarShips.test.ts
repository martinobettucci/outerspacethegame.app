/** @spec docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
/** @verifies docs/BACKLOG.md#O2-55 | docs/GAME_BOOK.md §4 | docs/DESIGN_GUIDE.md §9.2 | docs/DAT.md §14.177 | docs/SCHEMA.md §158 */
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { BASE_SKY_PC, RADAR_QUIET_MINUTES, type CombatReport, type RadarInstrument, type ShipContact } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { createSession } from '../../src/services/sessions.js';
import { combatReports } from '../../src/services/combatReports.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { chartInstant, processDueEvents } from '../../src/sim/events.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
const hour = 3_600_000 / config.TIME_SCALE;
const radar = '/galaxy/radar';
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config });
});
afterEach(() => { vi.restoreAllMocks(); });
afterAll(async () => { await app.close(); await pool.end(); });

async function session(player: string) {
  const cookie = 'atg_session=' + (await createSession(pool, player)).token;
  return {
    get: (url: string, viewer = player) => app.inject({ method: 'GET', url, headers: { cookie, 'x-atg-viewer': viewer } }),
    cradle: (id: string, probeId: string, action: 'load' | 'unload') => app.inject({
      method: 'POST', url: '/ships/' + id + '/cradle', headers: { cookie }, payload: { probeId, action },
    }),
    set: (payload: object, viewer = player) => app.inject({ method: 'POST', url: radar, payload,
      headers: { cookie, 'x-atg-viewer': viewer } }),
  };
}

async function scene() {
  const s = new CombatSite(pool), a = await s.player('Ada'), b = await s.player('Ben');
  const own = await session(a), other = await session(b);
  const world = await s.planet(a);
  const t = Date.now() + 10_000;
  const fly = (ids: string[], from: number, to: number, start = t, duration = hour, y = 0) =>
    combatTransaction(pool, async c => {
      await chartInstant(c, start);
      await c.query('SELECT FROM ships WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [ids]);
      await c.query(`UPDATE ships SET status='transit',x=$2,origin_x=$2,dest_x=$3,y=$4,origin_y=$4,dest_y=$4,
          departed_at=$5,arrives_at=$6 WHERE id=ANY($1::uuid[])`,
      [ids, s.x + from, s.x + to, s.y + y, new Date(start), new Date(start + duration)]);
    });
  const stop = (id: string, offset: number, time: number) => combatTransaction(pool, async c => {
    await chartInstant(c, time);
    await c.query("UPDATE ships SET status='idle',x=$1,departed_at=NULL,arrives_at=NULL WHERE id=$2", [s.x + offset, id]);
  });
  const letters = async (viewer = a) => (await combatReports(pool, viewer)).filter(r => r.radar);
  return { s, a, b, own, other, world, t, fly, stop, letters };
}

async function drain(nowMs: number) {
  const result = await processDueEvents(pool, baseHandlers(config.TIME_SCALE), { nowMs, batchSize: 2 });
  expect(result.failed).toBe(0);
}

it('shares the exact Defense whitelist, with a moving contact, a stopped contact and no personal ship', async () => {
  const { s, b, own, world, t, fly } = await scene();
  const id = await s.ship(b, 'Swan', { category: 'cargo', cargo: { ore: 57 }, dx: -100 });
  const probe = await s.ship(b, 'Cold', { category: 'probe' });
  const personal = await s.ship(b, 'Private', { category: 'personal' });
  await pool.query(`UPDATE ships SET accessories='["signal_mirror"]' WHERE id=$1`, [id]);
  await fly([id], -100, 100);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(t + hour / 2);
  let glass = '';
  for (const tier of [0, 1, 2, 3]) {
    if (tier === 1) glass = await s.building(world, 'telescope');
    if (tier > 1) await pool.query('UPDATE buildings SET level=$1 WHERE id=$2', [tier, glass]);
    const chart = await own.get('/galaxy?tier=3&manifest=true');
    const defense = await own.get('/combat');
    expect(chart.statusCode).toBe(200);
    expect(defense.statusCode).toBe(200);
    const rows = chart.json().contacts as ShipContact[];
    expect(rows).toEqual(defense.json().contacts);
    expect(rows.map(c => c.id).sort()).toEqual([id, probe].sort());
    expect(chart.body).not.toContain(personal);
    const fix = rows.find(c => c.id === id)!;
    expect(fix).toMatchObject({ name: 'Swan', ownerName: 'Ben', tier, x: s.x, y: s.y });
    expect(Object.keys(fix).sort()).toEqual([
      'id','name','ownerName','x','y','category','size','status','tier','protected',
      ...(tier >= 1 ? ['heading'] : []), ...(tier >= 2 ? ['destination'] : []), ...(tier === 3 ? ['manifest'] : []),
    ].sort());
    if (tier >= 1) expect(fix.heading).toEqual({ x: 1, y: 0 });
    if (tier >= 2) expect(fix.destination).toEqual({ x: s.x + 100, y: s.y });
    if (tier === 3) expect(fix.manifest).toMatchObject({ cargo: { ore: 57 }, accessories: ['signal_mirror'] });
    expect(rows.find(c => c.id === probe)?.probeLevel).toBe(tier === 3 ? 1 : undefined);
    expect(JSON.stringify(rows)).not.toMatch(/arrives_at|flight_leg|radar_warn|departed_at|dest_body_id/);
  }
  await pool.query(`UPDATE bodies SET service_rates='{"telescope":0}' WHERE id=$1`, [world]);
  clock.mockReturnValue(t + hour);
  for (const url of ['/galaxy','/combat']) {
    expect((await own.get(url)).json().contacts.map((c: ShipContact) => c.id)).toEqual([probe]);
  }
});

it('limits individual and group controls to the current holder, including transfers and newly built hulls', async () => {
  const { s, a, b, own, other, world } = await scene();
  const hull = await s.ship(a, 'Wake', { category: 'cargo' });
  const eye = await s.ship(a, 'Blink', { category: 'probe' });
  expect((await app.inject({ method: 'GET', url: radar })).statusCode).toBe(401);
  expect((await own.get(radar, b)).statusCode).toBe(403);
  expect((await own.set({ all: 'world', on: false }, b)).statusCode).toBe(403);
  expect((await own.set({ all: 'world', id: world, on: false })).statusCode).toBe(400);
  const cases = [['world', world], ['probe', eye], ['ship', hull]] as const;
  for (const [kind, id] of cases) {
    const key = radar + '?kind=' + kind + '&id=' + id;
    const on = kind === 'world';
    expect((await own.get(key)).json()).toMatchObject([{ kind, id, on }]);
    expect((await other.get(key)).statusCode).toBe(404);
    expect((await other.set({ kind, id, on: !on })).statusCode).toBe(404);
    expect((await own.set({ kind, id, on: !on })).json()).toMatchObject([{ id, on: !on }]);
    expect((await own.set({ all: kind, on })).statusCode).toBe(200);
    expect((await own.get(key)).json()).toMatchObject([{ id, on }]);
    expect((await own.set({ all: kind, on: !on })).statusCode).toBe(200);
  }
  const fresh = [await s.planet(a, { dx: 120 }), await s.ship(a, 'New'), await s.ship(a, 'New eye', { category: 'probe' })];
  const list = (await own.get(radar)).json() as RadarInstrument[];
  for (const [kind, id] of cases) {
    expect(list.find(i => i.id === id)?.on).toBe(kind !== 'world');
    const table = kind === 'world' ? 'bodies' : 'ships';
    await pool.query(`UPDATE ${table} SET owner_id=$1 WHERE id=$2`, [b, id]);
    expect((await own.set({ kind, id, on: false })).statusCode).toBe(404);
    expect((await other.get(radar + '?kind=' + kind + '&id=' + id)).json()).toMatchObject([{ id, on: kind === 'world' }]);
  }
  for (const [i, id] of fresh.entries()) expect(list.find(r => r.id === id)?.on).toBe(i === 0);
});

it('preserves one exact offline entry through touching scopes, a stop and a delayed worker', async () => {
  const { s, a, b, own, t, fly, stop, letters } = await scene();
  await s.planet(a, { dx: 2 * BASE_SKY_PC });
  const id = await s.ship(b, 'Swan', { category: 'cargo', dx: -100 });
  const personal = await s.ship(b, 'Private', { category: 'personal', dx: -100 });
  await fly([id, personal], -100, 300);
  const root = t + (100 - BASE_SKY_PC) * hour / 400;
  await drain(t);
  const event = await s.row(`SELECT e.* FROM events e JOIN radar_tracks t ON e.payload->>'contact'=t.seq::text
    WHERE kind='combat_contact' AND payload ? 'radar' AND t.subject=$1 ORDER BY due_at LIMIT 1`, [id]);
  expect(event?.due_at.getTime()).toBe(Math.ceil(root));
  expect(event?.payload).not.toHaveProperty('legId');
  await stop(id, 100, t + hour / 2);
  await drain(t + hour);
  await drain(t + hour + 1);
  const reports = await letters();
  expect(reports).toHaveLength(1);
  expect(reports[0]).toMatchObject({ eventAt: root, radar: {
    name: 'Swan', captain: 'Ben', instrument: 'Frosthaven', count: 1, x: s.x - BASE_SKY_PC, y: s.y,
  } });
  const messages = (await own.get('/combat/reports')).json() as CombatReport[];
  expect(messages).toEqual(reports);
  expect(messages[0]?.french?.title).toContain('Swan');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Math.ceil(root) + 1);
  const me = await own.get('/me');
  expect(me.json().radarBell).toBe(reports[0]!.incident);
  expect(me.body).not.toContain('Swan');
  clock.mockReturnValue(Math.ceil(root) + 60_001);
  expect((await own.get('/me')).json()).not.toHaveProperty('radarBell');
  expect(await letters(b)).toHaveLength(0);
});

it('sees through a loan without borrowing the switch or the warning', async () => {
  const { s, a, b, world, t, fly, letters } = await scene();
  const viewer = await s.player('Loan'), guest = await session(viewer);
  const scope = await s.building(world, 'telescope');
  await pool.query(`INSERT INTO planet_shares(giver_id,guest_id,body_id,kind,telescope_id)
    VALUES($1,$2,$3,'telescope',$4)`, [a, viewer, world, scope]);
  expect((await guest.get(radar)).json()).toEqual([]);
  expect((await guest.set({ kind: 'world', id: world, on: false })).statusCode).toBe(404);
  const id = await s.ship(b, 'Swan', { category: 'cargo', dx: -400 });
  await fly([id], -400, 400);
  vi.spyOn(Date, 'now').mockReturnValue(t + hour / 2);
  expect((await guest.get('/galaxy')).json().contacts).toMatchObject([{ id, tier: 1 }]);
  await drain(t + hour);
  expect(await letters()).toHaveLength(1);
  expect(await letters(viewer)).toHaveLength(0);
});

it('dates the crossing of a moving ship and a moving probe, cancels a turn and starts silently inside', async () => {
  const { s, a, b, own, world, t, fly, letters } = await scene();
  const eye = await s.ship(a, 'Blink', { category: 'probe', dx: 100 });
  const target = await s.ship(b, 'Rook', { category: 'cargo', dx: -100 });
  const turn = await s.ship(b, 'Turn', { category: 'cargo', dx: -100 });
  const inside = await s.ship(b, 'Already here', { category: 'cargo', dx: 100 });
  await own.set({ kind: 'world', id: world, on: false });
  await own.set({ kind: 'probe', id: eye, on: true });
  await fly([target, turn], -100, 100);
  await fly([eye], 100, -100);
  await drain(t);
  expect(await letters()).toHaveLength(0);
  await fly([turn], -80, -500, t + hour / 10);
  await drain(t + hour);
  expect(await letters()).toMatchObject([{ eventAt: t + 0.35 * hour, radar: { name: 'Rook', instrument: 'Blink' } }]);
  expect(await s.row('SELECT id FROM ships WHERE id=$1', [inside])).toBeDefined();
});

it('groups one wing only, keeps other arrivals separate and filters friends and faction peers', async () => {
  const { s, a, b, world, t, fly, letters } = await scene();
  const f = await s.player('Friend'), peer = await s.player('Peer');
  await pool.query('INSERT INTO channels(player_a,player_b) VALUES(least($1::uuid,$2::uuid),greatest($1::uuid,$2::uuid))', [a, f]);
  const faction = randomUUID();
  await pool.query(`INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter,minted_at)
    VALUES($1,$2,$3,'Lookouts','WATCH','dawn','Watch the rim',now())`, [faction, a, world]);
  await pool.query(`INSERT INTO faction_members(faction_id,player_id,role)
    VALUES($1,$2,'owner'),($1,$3,'member')`, [faction, a, peer]);
  const ids = [];
  for (const [i, owner] of [b, b, b, f, peer].entries())
    ids.push(await s.ship(owner, 'Swan ' + i, { dx: -100, category: 'cargo' }));
  const wing = randomUUID();
  await pool.query("INSERT INTO fleet_formations(id,owner_id,name) VALUES($1,$2,'Private formation')", [wing, b]);
  await pool.query('INSERT INTO fleet_members(formation_id,ship_id,priority) VALUES($1,$2,1),($1,$3,2)', [wing, ids[0], ids[1]]);
  await fly(ids, -100, 100);
  await drain(t + hour);
  const reports = await letters();
  expect(reports.map(r => r.radar!.count).sort()).toEqual([1, 2]);
  expect(reports.every(r => r.radar?.captain === 'Ben')).toBe(true);
  expect(JSON.stringify(reports)).not.toContain(wing);
});

it('limits a rapid return across two wakes and admits a later crossing at either clock speed', async () => {
  const { s, b, t, fly, letters } = await scene();
  const id = await s.ship(b, 'Rim', { category: 'cargo', dx: -100 });
  const wait = RADAR_QUIET_MINUTES * 60_000 / config.TIME_SCALE;
  const leg = Math.max(2, Math.floor(wait / 4));
  await fly([id], -100, 100, t, leg);
  await drain(t + leg);
  await fly([id], 100, -100, t + leg, leg);
  await drain(t + 2 * leg);
  expect(await letters()).toHaveLength(1);
  await fly([id], -100, 100, t + Math.ceil(wait) + 1, leg);
  await drain(t + Math.ceil(wait) + leg + 1);
  expect(await letters()).toHaveLength(2);
});

it('uses the channel and faction at the crossing, even if they change before the worker runs', async () => {
  const { s, a, b, world, t, fly, letters } = await scene();
  const friend = await s.player('Friend'), peer = await s.player('Peer');
  const party = randomUUID();
  await pool.query(`INSERT INTO factions(id,owner_id,seat_id,name,tag,crest,charter,minted_at)
    VALUES($1,$2,$3,'Crossing','RIM','dawn','At the crossing',now())`, [party, a, world]);
  await pool.query(`INSERT INTO faction_members(faction_id,player_id,role)
    VALUES($1,$2,'owner'),($1,$3,'member')`, [party, a, peer]);
  const channel = 'INSERT INTO channels(player_a,player_b) VALUES(least($1::uuid,$2::uuid),greatest($1::uuid,$2::uuid))';
  await pool.query(channel, [a, friend]);
  const ids: string[] = [];
  for (const owner of [b, friend, peer]) ids.push(await s.ship(owner, 'Swan', { category: 'cargo', dx: -100 }));
  await fly(ids, -100, 100);
  await combatTransaction(pool, async c => {
    await chartInstant(c, t + hour / 2);
    await c.query('DELETE FROM channels WHERE $1 IN (player_a,player_b)', [friend]);
    await c.query("UPDATE faction_members SET role='retired' WHERE player_id=$1", [peer]);
    await c.query(channel, [a, b]);
  });
  await fly(ids, 100, -100, t + hour);
  await drain(t + hour * 2);
  const records = await letters();
  expect(records.map(r => [r.radar?.captain, r.eventAt]).sort()).toEqual([
    ['Ben', t + 0.2 * hour], ['Friend', t + 1.2 * hour], ['Peer', t + 1.2 * hour],
  ]);
});

it('keeps a probe’s private choice across real cradle orders, but sleeps while carried', async () => {
  const { s, a, own, other, world } = await scene();
  const host = await s.ship(a, 'Hauler', { category: 'cargo', hover: world });
  const eye = await s.ship(a, 'Scout', { category: 'probe', hp: 32, fuel: 12, hover: world });
  await pool.query(`UPDATE ships SET accessories='["probe_cradle"]' WHERE id=$1`, [host]);
  await s.building(world, 'probe_pad');
  const key = radar + '?kind=probe&id=' + eye;
  const order = { kind: 'probe', id: eye, on: true };
  expect((await own.set(order)).json()).toMatchObject([{ id: eye, running: true, on: true }]);
  expect((await own.cradle(host, eye, 'load')).statusCode).toBe(200);
  expect((await own.get(key)).json()).toMatchObject([{ name: 'Scout', running: false, on: true }]);
  expect(await s.row('SELECT FROM radar_tracks WHERE subject=$1 AND end_ms IS NULL', [eye])).toBeUndefined();
  expect((await other.get(key)).statusCode).toBe(404);
  expect((await other.set({ ...order, on: false })).statusCode).toBe(404);
  expect((await own.set({ all: 'probe', on: false })).statusCode).toBe(200);
  expect((await own.get(key)).json()).toMatchObject([{ running: false, on: false }]);
  expect((await own.set(order)).statusCode).toBe(200);
  expect((await own.cradle(host, eye, 'unload')).statusCode).toBe(200);
  expect((await own.get(key)).json()).toMatchObject([{ name: 'Scout', running: true, on: true }]);
  expect(await s.row('SELECT FROM radar_tracks WHERE subject=$1 AND end_ms IS NULL AND scope IS NOT NULL', [eye])).toBeDefined();
});

it('finds an escort on the moving leader, hides a passenger and rings for the two exposed hulls', async () => {
  const { s, b, own, t, fly, letters } = await scene();
  const leader = await s.ship(b, 'Carrier', { size: 'l', dx: -350 });
  const escort = await s.ship(b, 'Escort', { size: 's', dx: -350 });
  const hidden = await s.ship(b, 'Cabin', { category: 'cargo', dx: -350 });
  await pool.query(`UPDATE ships SET follow_ship_id=$1, status=CASE WHEN id=$2 THEN 'hovering' ELSE 'docked' END
    WHERE id=ANY($3::uuid[])`, [leader, escort, [escort, hidden]]);
  await fly([leader], -350, 350);
  vi.spyOn(Date, 'now').mockReturnValue(t + hour / 2);
  const chart = (await own.get('/galaxy')).json();
  expect(chart.contacts).toEqual((await own.get('/combat')).json().contacts);
  expect(chart.contacts.map((r: ShipContact) => r.id).sort()).toEqual([leader, escort].sort());
  expect(chart.contacts.every((r: ShipContact) => r.x === s.x && r.y === s.y)).toBe(true);
  await drain(t + hour);
  expect((await letters()).map(r => r.radar!.name).sort()).toEqual(['Carrier', 'Escort']);
});

it('keeps the crossing that preceded a sale and hands a world over silently while occupied', async () => {
  const { s, a, b, world, t, fly, letters } = await scene();
  const buyer = await s.player('Cy');
  const id = await s.ship(b, 'Crossing', { category: 'cargo', dx: -100 });
  await fly([id], -100, 100);
  await combatTransaction(pool, async c => {
    await chartInstant(c, t + hour / 2);
    await c.query('UPDATE bodies SET owner_id=$1 WHERE id=$2', [buyer, world]);
  });
  await fly([id], 100, -100, t + hour);
  await drain(t + 2 * hour);
  expect(await letters(a)).toMatchObject([{ eventAt: t + 0.2 * hour, radar: { name: 'Crossing' } }]);
  expect(await letters(buyer)).toMatchObject([{ eventAt: t + 1.2 * hour, radar: { name: 'Crossing' } }]);
});

it('cancels the world before entry, arms a hull silently inside and uses its mirror on the return', async () => {
  const { s, a, b, own, t, fly, letters } = await scene();
  const hull = await s.ship(a, 'Hawk', { category: 'cargo' });
  await pool.query(`UPDATE ships SET accessories='["signal_mirror"]' WHERE id=$1`, [hull]);
  const id = await s.ship(b, 'Visitor', { category: 'cargo', dx: -100 });
  await fly([id], -100, 100);
  await drain(t);
  const clock = vi.spyOn(Date, 'now').mockReturnValue(t + hour / 10);
  expect((await own.set({ all: 'world', on: false })).statusCode).toBe(200);
  clock.mockReturnValue(t + hour / 2);
  expect((await own.set({ kind: 'ship', id: hull, on: true })).json()).toMatchObject([{ radiusPc: 60, on: true }]);
  await drain(t + hour);
  expect(await letters()).toEqual([]);
  await fly([id], 100, -100, t + hour);
  await drain(t + 2 * hour);
  expect(await letters()).toMatchObject([{ eventAt: t + 1.2 * hour, radar: {
    instrument: 'Hawk', name: 'Visitor', x: s.x + 60,
  } }]);
});

it('keeps radar and voluntary broadcasts separate and hides a personal hull even with a transmitter', async () => {
  const { s, a, b, own, t, fly, letters } = await scene();
  const ship = await s.ship(b, 'Lantern', { category: 'cargo', dx: -100, cargo: { ore: 57 } });
  const craft = await s.ship(b, 'Secret', { category: 'personal', dx: -100 });
  await pool.query('INSERT INTO channels(player_a,player_b) VALUES(least($1::uuid,$2::uuid),greatest($1::uuid,$2::uuid))', [a, b]);
  await pool.query(`UPDATE ships SET accessories='["beacon_transponder"]',transponder_on=true
    WHERE id=ANY($1::uuid[])`, [[ship, craft]]);
  await fly([ship, craft], -100, 100);
  const now = vi.spyOn(Date, 'now').mockReturnValue(t + hour / 2);
  const read = async () => {
    const reply = await own.get('/galaxy');
    expect(reply.statusCode).toBe(200);
    expect(reply.body).not.toContain(craft);
    expect(reply.body).not.toContain('Secret');
    expect(reply.body).not.toContain('radar_warn');
    expect(reply.json().beacons).toMatchObject([{ id: ship, link: 'friend', to: { x: s.x + 100 } }]);
    return reply.json().contacts as ShipContact[];
  };
  const rows = await read();
  expect(rows).toMatchObject([{ id: ship, tier: 0 }]);
  expect(rows[0]).not.toHaveProperty('destination');
  expect(rows[0]).not.toHaveProperty('manifest');
  now.mockReturnValue(t + hour);
  expect(await read()).toEqual([]);
  await drain(t + hour);
  expect(await letters()).toEqual([]);
});
