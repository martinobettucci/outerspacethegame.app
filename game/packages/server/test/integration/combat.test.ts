/** @verifies docs/BACKLOG.md#O4-27 | docs/COMBAT.md §32 | docs/DAT.md §14.224 */
/** @verifies docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @verifies docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @verifies docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @verifies docs/BACKLOG.md#O2-17 | docs/FLEET_INSTRUCTIONS.md §1–7 | docs/SCHEMA.md §078 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §17 | docs/DAT.md §14.14 | docs/DESIGN_SYSTEM_APP.md §14.30/14.33 | docs/MANUAL_PLAN.md §10.8/10.11 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §1–§3/§7 | docs/DESIGN_GUIDE.md §2/§6/§9.2/§10/§18 | docs/MANUAL_PLAN.md §6 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COMBAT, HULLS, JUNK_DECAY_KEEP_PER_DAY, junkHitHp, type CombatBoard } from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { depositJunkAt } from '../../src/services/junk.js';
import { combatBoard, visibleShipOwner } from '../../src/services/combatIntel.js';
import { combatReports } from '../../src/services/combatReports.js';
import {
  assertShipFree, assertWorldTransferable, canSettleStarter, combatMs, combatTransaction,
  isSanctuary, receivedToday, recordTradeTransfer, shieldCovers, shieldsFor,
} from '../../src/services/combatRules.js';
import { contactAtRest, planCombatPath } from '../../src/services/combatWatch.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

describe('O4 · protected authority', () => {
  it('authenticates reads, rejects invented command fields and never serves a stranger’s garrison', async () => {
    const s = new CombatSite(pool);
    const foreign = await s.planet(await s.player());
    const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      expect((await app.inject({ method: 'GET', url: '/combat' })).statusCode).toBe(401);
      const registration = await app.inject({
        method: 'POST', url: '/auth/register',
        payload: { displayName: 'Resolute', email: `${randomUUID()}@test.local`,
          password: 'testing-new-account-321', politics: 'militarist' },
      });
      expect(registration.statusCode).toBe(201);
      const setCookie = registration.headers['set-cookie'];
      const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)!.split(';')[0]!;
      const headers = { cookie };
      for(const path of ['/fleets','/fleets/orders']){
        const method=path==='/fleets'?'GET':'POST'
        expect((await app.inject({method,url:path})).statusCode).toBe(401)
        expect((await app.inject({method,url:path,headers:{...headers,'x-atg-viewer':randomUUID()}})).statusCode).toBe(403)
      }
      const wings=await app.inject({method:'GET',url:'/fleets',headers})
      expect(wings.headers['cache-control']).toBe('private, no-store')
      expect(wings.json()).toMatchObject({wings:[],contacts:[],missions:[],records:[]})
      const before = await app.inject({ method: 'GET', url: '/combat', headers });
      expect(before.statusCode).toBe(200);
      const board: CombatBoard = before.json();
      expect(board.primary).toBeTruthy();
      expect(board.shieldVoided).toBe(false);
      expect(board.ships.every((h) => h.category !== 'personal')).toBe(true);
      const bodyId = registration.json().starterPlanetId;
      expect((await app.inject({ method: 'GET', url: `/combat/world/${bodyId}`, headers })).statusCode).toBe(200);
      expect((await app.inject({ method: 'GET', url: `/combat/world/${foreign}`, headers })).statusCode).toBe(404);
      const flight={wing:{solo:board.ships[0]!.id},goal:{kind:'orbit',bodyId}}
      for(const draft of [{...flight,speed:30},{...flight,wing:{...flight.wing,ownerId:randomUUID()}},
          {...flight,goal:{kind:'vengeance',sightingId:randomUUID(),extraPc:100,reserve:-1}},
          {...flight,goal:{...flight.goal,x:2,y:3}}]){
        expect((await app.inject({method:'POST',url:'/fleets/orders',headers,payload:{action:'review',draft}})).statusCode).toBe(400)
      }
      const policy = { action: 'policy', shipId: board.ships[0]!.id,
        posture: 'hold', priority: 'weakest', retaliate: false, evade: false };
      const invalid = await app.inject({ method: 'POST', url: '/combat/orders', headers,
        payload: { ...policy, playerId: randomUUID(), power: 50 } });
      expect(invalid.statusCode).toBe(400);
      const accepted = await app.inject({ method: 'POST', url: '/combat/orders', headers, payload: policy });
      expect(accepted.statusCode).toBe(200);
      expect(accepted.json()).toEqual({ accepted: true });
      const contact = await app.inject({ method: 'GET', url: '/combat/reports?before=bad', headers });
      expect(contact.statusCode).toBe(400);
    } finally { await app.close(); }
  });

  it('preserves both starter origins and real binding when extinction removes title', async () => {
    const s = new CombatSite(pool);
    const owner = await s.player();
    const peer = await s.player();
    const first = await s.planet(owner, { starter: true });
    const extra = await s.planet(owner, { starter: true, dx: 15 });
    const starter = await s.row('SELECT * FROM bodies WHERE id=$1', [first]);
    expect(starter?.starter_primary).toBe(true);
    expect((await s.row('SELECT starter_primary FROM bodies WHERE id=$1', [extra]))?.starter_primary).toBe(false);
    const before = await shieldsFor(pool, [owner]);
    expect(shieldCovers(before.get(owner), { x: s.x + 100, y: s.y }, s.now)).toBe(true);
    expect(shieldCovers(before.get(owner), { x: s.x + 101, y: s.y }, s.now)).toBe(false);
    await expect(combatTransaction(pool, (c) => assertWorldTransferable(c, first, s.now)))
      .rejects.toMatchObject({ code: 'not_available' });
    await combatTransaction(pool, (c) => extinguishPlanet(c, {
      bodyId: extra, pyramid: { children: 0, actives: 0, seniors: 0 },
    }, s.now));
    const wild = await s.row('SELECT * FROM bodies WHERE id=$1', [extra]);
    expect(wild).toMatchObject({ owner_id: null, is_starter: true, starter_owner_id: owner });
    expect(await canSettleStarter(pool, extra, owner, s.now)).toBe(true);
    expect(await canSettleStarter(pool, extra, peer, s.now)).toBe(false);
    const released = combatMs(wild!.account_bound_until);
    expect(await canSettleStarter(pool, extra, peer, released)).toBe(true);
    await expect(combatTransaction(pool, (c) => assertWorldTransferable(c, first, released + 10_000)))
      .rejects.toThrow(/last starter/i);
  });

  it('serializes competing receipts and rolls back both shields on refusal', async () => {
    const s = new CombatSite(pool);
    const a = await s.player(), b = await s.player(), receiver = await s.player();
    const transfer = (source: string, tons: number, when = s.now) =>
      combatTransaction(pool, (c) => recordTradeTransfer(c, source, receiver, tons, when));
    await expect(transfer(a, 100.001)).rejects.toMatchObject({ code: 'not_available' });
    expect([...(await shieldsFor(pool, [a, receiver])).values()].every((p) => !p.voided)).toBe(true);
    const results = await Promise.allSettled([transfer(a, 60), transfer(b, 60)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await receivedToday(pool, receiver, s.now)).toBe(60);
    await transfer(a, 40);
    await expect(transfer(a, 0.0001)).rejects.toThrow(/UTC/);
    await transfer(b, 0);
    expect([...(await shieldsFor(pool, [a,b,receiver])).values()].every((p) => p.voided)).toBe(true);
    await transfer(a, 100, s.now + 86_400_000);
    await transfer(a, 1000, s.now + 14 * 86_400_000);
  });

  it('distinguishes parked politics from an earned sanctuary', async () => {
    const s = new CombatSite(pool);
    const owner = await s.player();
    const bodyId = await s.planet(owner);
    await s.building(bodyId, 'diplomatic_district', 3);
    await s.ship(owner, 'Envoy', { category: 'personal', dock: bodyId });
    await pool.query("UPDATE players SET politics='diplomatic' WHERE id=$1", [owner]);
    expect(await isSanctuary(pool, bodyId)).toBe(false);
    await s.npc(owner, bodyId, 'planet', 'diplomat');
    expect(await isSanctuary(pool, bodyId)).toBe(true);
    const visitor = await s.player();
    const bird = await s.ship(visitor, 'Streak', { hover: bodyId });
    await expect(s.order(visitor, { action: 'raid', bodyId, shipIds: [bird] })).rejects.toThrow(/Sanctuary/);
    const civilian = await s.ship(owner, 'Courier', { category: 'cargo', dock: bodyId });
    await expect(s.order(visitor, { action: 'attack', targetId: civilian, shipIds: [bird] })).rejects.toThrow(/protection/);
  });
});

describe('O4 · targeting, sensors and movement', () => {
  it('projects only the best covering instrument and hides personal, stored or remote targets', async () => {
    const s = new CombatSite(pool);
    const a = await s.player(), b = await s.player();
    const world = await s.planet(a);
    const ship = await s.ship(b, 'Courier', { category: 'cargo', dx: 2, cargo: { ore: 3 } });
    const personal = await s.ship(b, 'Sovereign', { category: 'personal' });
    const lost = await s.ship(b, 'No signal', { dx: 900 });
    const stored = await s.ship(b, 'Bay', { dock: world, status: 'warehoused' });
    for (const id of [personal, lost, stored]) expect(await visibleShipOwner(pool, a, id, s.now)).toBeNull();
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+10,dest_y=y,departed_at=$2,arrives_at=$3
        WHERE id=$1`, [ship, new Date(s.now), new Date(s.now + 100_000)],
    );
    const inspect = async () => (await combatBoard(pool, a, s.now)).contacts.find((contact) => contact.id === ship);
    const base = await inspect();
    expect(base?.tier).toBe(0);
    expect(base).not.toHaveProperty('heading');
    const station = await s.building(world, 'telescope', 1);
    const low = await inspect();
    expect(low?.heading).toEqual({ x: 1, y: 0 });
    expect(low).not.toHaveProperty('destination');
    await pool.query('UPDATE buildings SET level=2 WHERE id=$1', [station]);
    const mid = await inspect();
    expect(mid?.destination).toEqual({ x: s.x + 12, y: s.y });
    expect(mid).not.toHaveProperty('manifest');
    await pool.query('UPDATE buildings SET level=3 WHERE id=$1', [station]);
    const high = await inspect();
    expect(high?.manifest?.cargo).toEqual({ ore: 3 });
    expect(high).not.toHaveProperty('owner_id');
  });

  it('checks operator, shield, range, and held assets on the same live rows', async () => {
    const s = new CombatSite(pool);
    const a = await s.player(), b = await s.player();
    await s.planet(a, { starter: true });
    await s.planet(b, { starter: true, dx: 2 });
    const fighter = await s.ship(a, 'Bird');
    const victim = await s.ship(b, 'Hauler', { dx: 2, category: 'cargo' });
    const order = { action: 'attack' as const, shipIds: [fighter], targetId: victim };
    await expect(s.order(a, order)).rejects.toThrow(/protection/);
    expect((await shieldsFor(pool,[a])).get(a)?.voided).toBe(false);
    await combatTransaction(pool, (c) => recordTradeTransfer(c, b, a, 0, s.now));
    await pool.query('UPDATE ships SET x=x+2 WHERE id=$1', [victim]);
    await expect(s.order(a, order)).rejects.toThrow(/range/);
    await pool.query('UPDATE ships SET x=x-2 WHERE id=$1', [victim]);
    await expect(s.order(b, order)).rejects.toMatchObject({ code: 'not_found' });
    await s.order(a, order);
    await expect(assertShipFree(pool, victim)).rejects.toThrow(/committed/);
    expect(await s.count('SELECT id FROM combat_engagements WHERE initiator_id=$1', [a])).toBe(1);
    await s.order(a, order);
    expect(await s.count('SELECT id FROM combat_engagements WHERE initiator_id=$1', [a])).toBe(1);
    await s.nextRound(fighter);
    expect((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [victim]))?.hull_hp)
      .toBe(HULLS.cargo_m.armorHp - 30);
  });

  it('schedules a crossing, ignores a changed route and intercepts flights already en route', async () => {
    const s = new CombatSite(pool);
    const a = await s.player(), b = await s.player();
    const patrol = await s.ship(a, 'Sentinel');
    const visitor = await s.ship(b, 'Nightingale', { category: 'cargo', dx: -10 });
    await pool.query("UPDATE ships SET combat_posture='unknown' WHERE id=$1", [patrol]);
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+20,dest_y=y,
           departed_at=$2,arrives_at=$3 WHERE id=$1`,
      [visitor, new Date(s.now), new Date(s.now + 1_000_000)],
    );
    await combatTransaction(pool, (c) => planCombatPath(c, visitor, s.now));
    const stale = await s.edge('combat_contact', { watcher: patrol, target: visitor }, false);
    expect(stale.dueAt.getTime()).toBe(s.now + 350_000);
    await pool.query('UPDATE ships SET dest_x=dest_x+10 WHERE id=$1', [visitor]);
    await s.apply(stale);
    expect(await s.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', [visitor])).toBeUndefined();
    await combatTransaction(pool, (c) => contactAtRest(c, patrol, s.now + 1000));
    await s.edge('combat_contact', { watcher: patrol, target: visitor });
    expect(await s.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', [visitor])).toBeDefined();
    await s.nextRound(patrol);
    expect((await combatReports(pool, b)).some((r) => r.hits.length > 0)).toBe(true);
  });

  it('uses one live debris impact per crossing and honors reduced wear', async () => {
    const s = new CombatSite(pool);
    const a = await s.player();
    const ship = await s.ship(a, 'Glider', { category: 'cargo', dx: -2 });
    await combatTransaction(pool, (c) => depositJunkAt(c, s.x, s.y, 20, s.now));
    await pool.query(
      `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+4,dest_y=y,
          departed_at=$2,arrives_at=$3,accessories='["ballast_shielding"]' WHERE id=$1`,
      [ship, new Date(s.now), new Date(s.now + 10_000)],
    );
    await combatTransaction(pool, (c) => planCombatPath(c, ship, s.now));
    const crossing = await s.edge('combat_crossing', { ship });
    const hp = (await s.row('SELECT hull_hp FROM ships WHERE id=$1', [ship]))?.hull_hp;
    // The field thins during the fraction of a day flown to its centre.
    const ageDays = (crossing.dueAt.getTime() - s.now) * config.TIME_SCALE / 86_400_000;
    expect(ageDays).toBeGreaterThan(0);
    expect(hp).toBeCloseTo(
      HULLS.cargo_m.armorHp - junkHitHp(20 * JUNK_DECAY_KEEP_PER_DAY ** ageDays, ['ballast_shielding']), 7);
    expect(await s.count("SELECT 1 FROM events WHERE kind='combat_crossing' AND payload->>'ship'=$1", [ship])).toBe(1);
  });

  it('resolves both-zero, host fate and a replay without a second payout', async () => {
    const s = new CombatSite(pool);
    const a = await s.player(), b = await s.player();
    const left = await s.ship(a, 'A', { hp: 30, cargo: { ore: 5 } });
    const right = await s.ship(b, 'B', { hp: 30 });
    const pilot = await s.row("SELECT id FROM npcs WHERE bound_host_type='ship' AND bound_host_id=$1 LIMIT 1", [left]);
    await pool.query("INSERT INTO pod_openings(player_id,resource,tons_paid,npc_id) VALUES ($1,'ore',10,$2)", [a, pilot!.id]);
    await s.order(a, { action: 'attack', shipIds: [left], targetId: right });
    const round = await s.nextRound(left);
    await s.apply(round);
    expect(await s.count('SELECT 1 FROM ships WHERE id=ANY($1::uuid[])', [[left,right]])).toBe(0);
    expect(await s.count('SELECT 1 FROM npcs WHERE bound_host_id=ANY($1::uuid[])', [[left,right]])).toBe(0);
    expect((await s.row('SELECT npc_id FROM pod_openings WHERE player_id=$1', [a]))?.npc_id).toBeNull();
    const field = await s.row('SELECT amount_t,floating FROM junk_fields WHERE cell_x=$1 AND cell_y=$2', [s.x * 2, s.y * 2]);
    expect(field?.amount_t).toBeCloseTo(COMBAT.salvageFraction * (150 + 150 + 5 * (1 - COMBAT.cargoSurvival)), 6);
    expect(field?.floating).toEqual({ ore: 5 * COMBAT.cargoSurvival });
    const outsider=await s.player();
    for (const [recipient,own,other] of [[a,left,right],[b,right,left]] as const) {
      const reports=await combatReports(pool,recipient);
      const loss=reports.find((r)=>r.kind==='lost');
      expect(loss?.hits).toHaveLength(2);
      expect(loss?.hits.filter(hit => hit.floating)).toMatchObject([{ target: 'A', floating: field?.floating }]);
      expect(JSON.stringify(loss?.hits)).toContain(own);
      expect(JSON.stringify(loss?.hits)).not.toContain(other);
      for (const shot of loss!.hits) {
        expect(shot.replay).toMatchObject({
          from:{kind:'ship',category:'combat',size:'m'},to:{kind:'ship',category:'combat',size:'m'},
          sourceLost:true,targetLost:true,returnDamage:30,
        });
        expect(JSON.stringify(shot)).not.toMatch(/cargo|owner|fuel|crew|accessories|upgrades|manifest|destination/);
      }
      const published=round.dueAt.getTime();
      expect((await combatBoard(pool,recipient,published-1)).latestSalvo).toBeUndefined();
      expect((await combatBoard(pool,recipient,published)).latestSalvo).toEqual(loss);
      expect((await combatBoard(pool,recipient,published+7_001)).latestSalvo).toBeUndefined();
      expect(await combatReports(pool,outsider,loss!.id)).toEqual([]);
    }
    expect(await combatReports(pool,outsider)).toEqual([]);
    expect((await combatBoard(pool,outsider,round.dueAt.getTime())).latestSalvo).toBeUndefined();
  });
});
