/** @spec docs/BACKLOG.md#O4-18 | docs/COMBAT.md §§2/3/5/9 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §§9.2/10.1 | docs/SCHEMA.md §112 | docs/MANUAL_PLAN.md §6 */
/** @verifies docs/BACKLOG.md#O4-18 | docs/COMBAT.md §§2/3/5/9 | docs/DIPLOMACY.md §5 | docs/DESIGN_GUIDE.md §§9.2/10.1 | docs/SCHEMA.md §112 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  COMBAT, GAME_DAY_SECONDS, HULLS, planetTechAvailability, TECH_NODES, toTonnes, unitBuildCost,
  type CombatBoard, type GroundWorld,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { fighters, hullRows } from '../../src/services/combatHulls.js';
import { combatReports } from '../../src/services/combatReports.js';
import { combatMs } from '../../src/services/combatRules.js';
import { assignCrew, moveShip, refuelShip } from '../../src/services/ships.js';
import { createTestPool } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

const day = Math.round(GAME_DAY_SECONDS * 1000 / config.TIME_SCALE);
/** Send a hull 700 pc away in one game day. Half a day later it is 350 pc out. */
async function depart(s: CombatSite, shipId: string) {
  await pool.query(
    `UPDATE ships SET status='transit',hover_body_id=NULL,origin_x=x,origin_y=y,dest_x=x+700,dest_y=y,
       departed_at=$2,arrives_at=$3 WHERE id=$1`, [shipId, new Date(s.now), new Date(s.now + day)],
  );
  return s.now + day / 2;
}

async function alliance(a: string, b: string) {
  const { rows: [house] } = await pool.query(
    `INSERT INTO factions(owner_id,name,tag,crest,charter,minted_at)
       VALUES($1::uuid,'F'||$1::uuid::text,upper(left($1::uuid::text,5)),'orbit','Allied',now()) RETURNING id`, [a]);
  await pool.query(
    "INSERT INTO faction_members(faction_id,player_id,role) VALUES($1,$2,'owner'),($1,$3,'member')", [house.id, a, b]);
}

describe('O4.18 · external OBS follows the Crusader that gives it', () => {
  async function covered(shipId: string, when: number) {
    const [ship] = await fighters(pool, await hullRows(pool, 's.id=$1', [shipId]), when);
    return ship!.stats;
  }

  it('covers an escort beside its moving carrier and withdraws the cover left at departure', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const carrier = await s.ship(a, 'Carrier', { size: 'l' });
    const wing = await s.ship(a, 'Wing', { size: 's', status: 'hovering' });
    const left = await s.ship(a, 'Left behind', { size: 's' });
    const inside = await s.ship(a, 'Rim', { size: 's', dx: 350 + COMBAT.flagshipRadiusPc - .01 });
    const outside = await s.ship(a, 'Past the rim', { size: 's', dx: 350 + COMBAT.flagshipRadiusPc + .01 });
    const rival = await s.ship(b, 'Rival', { size: 's', dx: 350 });
    expect((await covered(left, s.now)).externalObs).toBe(true);
    await pool.query('UPDATE ships SET follow_ship_id=$1 WHERE id=$2', [carrier, wing]);
    const mid = await depart(s, carrier);

    const { air } = COMBAT.batteries.s;
    expect(await covered(wing, mid)).toMatchObject({ externalObs: true, air: air[0] });
    expect(await covered(inside, mid)).toMatchObject({ externalObs: true });
    expect(await covered(outside, mid)).toMatchObject({ externalObs: false });
    expect((await covered(left, mid)).air).toBeCloseTo(air[0] * COMBAT.unsupportedFighter);
    expect((await covered(rival, mid)).externalObs).toBe(false);

    await alliance(a, b);
    expect((await covered(rival, mid)).externalObs).toBe(true);

    await pool.query("UPDATE ships SET installing_item='obs_l2' WHERE id=$1", [carrier]);
    expect((await covered(wing, mid)).externalObs).toBe(false);
  });

  it('reads a Crusader in formation from its host and ignores one in a berth', async () => {
    const s = new CombatSite(pool), a = await s.player();
    const host = await s.ship(a, 'Host', { category: 'cargo', size: 'l' });
    const flagship = await s.ship(a, 'Flagship', { size: 'l', status: 'hovering' });
    const ahead = await s.ship(a, 'Ahead', { size: 's', dx: 350 });
    await pool.query('UPDATE ships SET follow_ship_id=$1 WHERE id=$2', [host, flagship]);
    const mid = await depart(s, host);
    expect((await covered(ahead, mid)).externalObs).toBe(true);
    expect((await covered(ahead, s.now)).externalObs).toBe(false);
    await pool.query("UPDATE ships SET status='docked' WHERE id=$1", [flagship]);
    expect((await covered(ahead, mid)).externalObs).toBe(false);
  });

  it('applies full power to the volley an escort fires from the moving formation', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const carrier = await s.ship(a, 'Carrier', { size: 'l', crew: 0 });
    const wing = await s.ship(a, 'Wing', { size: 's', status: 'hovering' });
    await pool.query("UPDATE ships SET follow_ship_id=$1,combat_posture='escort' WHERE id=$2", [carrier, wing]);
    const mid = await depart(s, carrier);
    const raider = await s.ship(b, 'Raider', { dx: 350 });
    await s.order(b, { action: 'attack', shipIds: [raider], targetId: carrier }, mid);
    await s.nextRound(raider);
    expect((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [raider]))?.hull_hp)
      .toBeCloseTo(HULLS.combat_m.armorHp - COMBAT.batteries.s.air[0]);
  });
});

describe('O4.18 · a boarding stops when the target can resist', () => {
  async function siege(crew: number, fuel: number) {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const home = await s.planet(b);
    await s.building(home, 'spaceport', 2);
    await s.stock(home, 'fuel_cold', 500);
    const target = await s.ship(b, 'Empty cockpit', { size: 's', crew, fuel, dock: home });
    const shipId = await s.ship(a, 'Prize crew');
    await s.order(a, { action: 'board', shipId, targetId: target });
    const hold = (await s.row('SELECT * FROM combat_operations WHERE actor_id=$1', [shipId]))!;
    const interrupted = async () =>
      (await s.row('SELECT interrupted FROM combat_operations WHERE id=$1', [hold.id]))?.interrupted;
    const settle = async () => {
      await s.edge('combat_operation', { id: hold.id });
      return (await s.row('SELECT owner_id FROM ships WHERE id=$1', [target]))?.owner_id;
    };
    const wait = (hours: number) => s.now + hours * day / 24;
    return { s, a, b, target, interrupted, settle, wait };
  }

  it('lets a refuelled hull with nobody aboard be taken, and tells both sides', async () => {
    for (const fuel of [0, 5]) {
      const { a, b, target, interrupted, settle, wait } = await siege(0, fuel);
      const { loaded } = await refuelShip(pool, b, target, { units: 3, nowMs: wait(1) });
      expect(loaded).toBe(3);
      expect(await interrupted()).toBe(false);
      expect(await settle()).toBe(a);
      for (const side of [a, b]) {
        expect((await combatReports(pool, side)).filter((r) => r.title.startsWith('Ship seized'))).toHaveLength(1);
      }
    }
  });

  it('ends the hold on fuel with a crew aboard, whichever comes first', async () => {
    const manned = await siege(1, 0);
    await refuelShip(pool, manned.b, manned.target, { units: 3, nowMs: manned.wait(1) });
    expect(await manned.interrupted()).toBe(true);
    expect(await manned.settle()).toBe(manned.b);

    const fuelled = await siege(0, 0);
    await refuelShip(pool, fuelled.b, fuelled.target, { units: 3, nowMs: fuelled.wait(.5) });
    expect(await fuelled.interrupted()).toBe(false);
    const pilot = await fuelled.s.npc(fuelled.b, fuelled.target, 'ship', 'pilot');
    await pool.query('UPDATE npcs SET bound_host_id=NULL,bound_host_type=NULL WHERE id=$1', [pilot]);
    expect(await fuelled.interrupted()).toBe(true);
    // The pilot left again. The interruption still stands at the deadline.
    expect(await fuelled.settle()).toBe(fuelled.b);
  });

  it('checks the ordinary crew order and leaves a dry crewed hull defenceless', async () => {
    const { s, a, b, target, interrupted, settle, wait } = await siege(0, 0);
    const { rows: [pilot] } = await pool.query(
      "INSERT INTO npcs(gender,face,owner_id,people,role,rarity) VALUES('she',1,$1,'human','pilot','common') RETURNING id", [b]);
    await assignCrew(pool, b, target, pilot.id, { nowMs: wait(1) });
    expect(await interrupted()).toBe(false);
    // Fuel for another engine gives this hull nothing to fly with.
    await pool.query(`UPDATE ships SET fuel=fuel||'{"hot":5}' WHERE id=$1`, [target]);
    expect(await interrupted()).toBe(false);
    expect(await settle()).toBe(a);
    expect(await s.count("SELECT 1 FROM npcs WHERE bound_host_id=$1 AND owner_id=$2", [target, a])).toBe(1);
  });
});

async function commander() {
  const seed = randomUUID();
  let email = '';
  // The founding world must be able to study the light turret.
  for (let i = 0; !email; i++) {
    const candidate = `${seed}-${i}@test.local`;
    if (planetTechAvailability(`${seed}:starter:${candidate}`).available.has('unit_turret_light')) email = candidate;
  }
  const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: seed } });
  const registration = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName: 'Resolute', email, password: 'testing-new-account-321', politics: 'militarist' } });
  expect(registration.statusCode).toBe(201);
  const setCookie = registration.headers['set-cookie'];
  const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)!.split(';')[0]!;
  const bodyId: string = registration.json().starterPlanetId;
  const { rows: [owner] } = await pool.query('SELECT id FROM players WHERE email=$1', [email]);
  return {
    app, bodyId, playerId: String(owner.id),
    order: (payload: Record<string, unknown>) =>
      app.inject({ method: 'POST', url: '/combat/orders', headers: { cookie }, payload }),
    read: async <T>(url: string): Promise<T> => {
      const reply = await app.inject({ method: 'GET', url, headers: { cookie } });
      expect(reply.statusCode).toBe(200);
      return reply.json();
    },
  };
}

describe('O4.18 · one price for a unit card', () => {
  it('shows, compares and debits the discounted bundle with a stock between the two prices', async () => {
    const { app, bodyId, order, read } = await commander();
    const base = TECH_NODES.unit_turret_light.unlockCost;
    const stock = async (ore: number, steel: number) => {
      for (const [key, tons] of [['ore', ore], ['steel_l', steel]] as const) await pool.query(
        `INSERT INTO planet_stock(body_id,resource,amount_t,as_of,rate_t_per_day) VALUES($1,$2,$3,now(),0)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,as_of=now(),rate_t_per_day=0`, [bodyId, key, tons]);
    };
    const card = async () => {
      const world = await read<GroundWorld>(`/combat/world/${bodyId}`);
      return { world, card: world.cards.find((c) => c.key === 'turret_light')! };
    };
    try {
      await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'workshop')", [bodyId]);
      expect((await card()).card).toMatchObject({ available: true, unlocked: false, missing: [], unlockCost: base });
      await pool.query(
        `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
         VALUES($1,'research_center',2,'active',0,(SELECT coalesce(max(tile_index),-1)+1 FROM buildings WHERE body_id=$1))`, [bodyId]);
      const price = (await card()).card.unlockCost;
      expect(price).toEqual({ ore: 24, steel_l: 8 });
      expect((await read<{ tech: { researchCostFactor: number } }>(`/planets/${bodyId}`)).tech.researchCostFactor)
        .toBeCloseTo(price.ore! / base.ore!);

      const unlock = { action: 'unit_unlock', bodyId, key: 'turret_light' };
      await stock(price.ore! - .01, price.steel_l!);
      expect((await order(unlock)).statusCode).toBe(409);
      await stock(price.ore! + 1, price.steel_l! + .5);
      expect((await order(unlock)).statusCode).toBe(200);
      const after = await card();
      expect(after.card.unlocked).toBe(true);
      expect(after.world.supplies.ore).toBeCloseTo(1, 6);
      expect(after.world.supplies.steel_l).toBeCloseTo(.5, 6);
      expect((await order(unlock)).statusCode).toBe(409);
    } finally { await app.close(); }
  });

  it('keeps the ordinary price of a paid unit apart from research savings', async () => {
    const { app, bodyId, order, read } = await commander();
    try {
      await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'unit_turret_light')", [bodyId]);
      for (const key of ['research_center', 'military_district'] as const) await pool.query(
        `INSERT INTO buildings(body_id,key,level,status,workforce,tile_index)
         VALUES($1,$2,1,'active',5,(SELECT coalesce(max(tile_index),-1)+1 FROM buildings WHERE body_id=$1))`,
        [bodyId, key]);
      const cost = unitBuildCost('turret_light', 1).steel_l!;
      await pool.query(
        `INSERT INTO planet_stock(body_id,resource,amount_t,as_of,rate_t_per_day) VALUES($1,'steel_l',$2,now(),0)
         ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$2,as_of=now(),rate_t_per_day=0`, [bodyId, cost]);
      const districtId = (await read<GroundWorld>(`/combat/world/${bodyId}`)).lines[0]!.id;
      expect((await order({ action: 'unit_build', bodyId, districtId, key: 'turret_light', level: 1 })).statusCode).toBe(200);
      // The works take the whole ordinary price as they advance, and nothing at the order.
      const { rows } = await pool.query("SELECT price FROM works WHERE body_id=$1 AND payload ? 'queue'", [bodyId]);
      expect(rows).toHaveLength(1);
      expect(toTonnes(rows[0].price)).toEqual({ steel_l: cost });
      expect((await read<GroundWorld>(`/combat/world/${bodyId}`)).supplies.steel_l).toBeCloseTo(cost, 1);
    } finally { await app.close(); }
  });
});

describe('O4.18 · retreat during the initiator commitment', () => {
  it('gives the same term against an armed pursuer within reach', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const hunter = await s.ship(a, 'Hunter', { size: 's' });
    const guard = await s.ship(b, 'Guard', { size: 'l', dx: 1 });
    await s.order(b, { action: 'policy', shipId: guard, posture: 'hold', priority: 'focus', retaliate: false, evade: false });
    await s.order(a, { action: 'attack', shipIds: [hunter], targetId: guard });
    await s.order(a, { action: 'retreat', shipId: hunter });
    const engaged = () => s.count('SELECT 1 FROM combat_participants WHERE ship_id=ANY($1::uuid[])', [[hunter, guard]]);
    for (let round = 1; round < COMBAT.initiatorLock; round++) await s.nextRound(hunter);
    expect(await engaged()).toBe(2);
    await s.nextRound(hunter);
    expect(await engaged()).toBe(0);
  });

  it('releases a defender that asked to leave although no enemy can reach it', async () => {
    const s = new CombatSite(pool), a = await s.player(), b = await s.player();
    const hunter = await s.ship(a, 'Hunter', { size: 'l' });
    const guard = await s.ship(b, 'Guard', { size: 'l', dx: 1 });
    // Upgraded optics let an escort answer from beyond the reach of the hunter.
    const far = COMBAT.baseRadiusPc * 1.4;
    const leaver = await s.ship(b, 'Leaver', { size: 's', dx: far });
    const sniper = await s.ship(b, 'Sniper', { size: 's', dx: far });
    await pool.query(`UPDATE ships SET upgrades='{"obs":3}',combat_posture='escort' WHERE id=ANY($1::uuid[])`, [[leaver, sniper]]);
    await s.order(b, { action: 'policy', shipId: guard, posture: 'hold', priority: 'focus', retaliate: false, evade: false });
    await s.order(a, { action: 'attack', shipIds: [hunter], targetId: guard });
    const engaged = (id: string) => s.count('SELECT 1 FROM combat_participants WHERE ship_id=$1', [id]);
    await s.nextRound(hunter);
    // Evasion is a standing order. It does not pull a safe ship off the line.
    expect([await engaged(leaver), await engaged(sniper)]).toEqual([1, 1]);
    await s.order(b, { action: 'retreat', shipId: leaver });
    await s.nextRound(hunter);
    expect([await engaged(leaver), await engaged(sniper), await engaged(guard)]).toEqual([0, 1, 1]);
  });

  it('holds the initiator for its 20 rounds, then releases both ships', async () => {
    const { app, playerId: a, order, read } = await commander();
    try {
      const s = new CombatSite(pool), b = await s.player();
      const hunter = await s.ship(a, 'Hunter', { size: 's' });
      const relief = await s.ship(a, 'Relief', { size: 's', dx: .2 });
      const hauler = await s.ship(b, 'Hauler', { category: 'cargo', size: 'l', crew: 8, dx: 1 });
      await s.order(b, { action: 'policy', shipId: hauler, posture: 'hold', priority: 'focus', retaliate: false, evade: false });
      await s.order(a, { action: 'attack', shipIds: [hunter], targetId: hauler });
      const battle = async () => s.row(
        `SELECT p.*,e.round_no,e.next_at FROM combat_participants p JOIN combat_engagements e ON e.id=p.engagement_id
          WHERE ship_id=$1`, [hunter]);
      const retreat = (shipId: string) => order({ action: 'retreat', shipId });
      expect((await retreat(hauler)).statusCode).toBe(409);
      expect((await retreat(hunter)).statusCode).toBe(200);
      const away = (owner: string, shipId: string, nowMs: number) =>
        moveShip(pool, owner, shipId, { x: s.x + 5, y: s.y }, { nowMs, timeScale: config.TIME_SCALE });

      const joined = 4;
      for (let round = 1; round < COMBAT.initiatorLock; round++) {
        await s.nextRound(hunter);
        const row = await battle();
        expect(row, `round ${round}`).toMatchObject({ retreat: true, round_no: round });
        if (round === joined) {
          await s.order(a, { action: 'attack', shipIds: [relief], targetId: hauler }, combatMs(row!.next_at) - 1);
          expect((await retreat(relief)).statusCode).toBe(200);
        }
      }
      const seen = (await read<CombatBoard>('/combat')).ships.find((ship) => ship.id === hunter);
      expect(seen?.engagement).toMatchObject({ side: 'attack', retreating: true, round: COMBAT.initiatorLock - 1 });
      const last = combatMs((await battle())!.next_at);
      await expect(away(a, hunter, last - 1)).rejects.toThrow(/committed/);

      await s.nextRound(hunter);
      expect(await battle()).toBeUndefined();
      expect((await combatReports(pool, a)).find((r) => r.kind === 'escape'))
        .toMatchObject({ title: 'Disengaged · Hunter', round: COMBAT.initiatorLock });
      expect((await away(a, hunter, last)).arrivesAt.getTime()).toBeGreaterThan(last);

      // A ship that joined later serves the same commitment from its own entry.
      for (let round = 1; round <= joined; round++) {
        expect(await s.row('SELECT 1 FROM combat_participants WHERE ship_id=$1', [relief]), `extra ${round}`).toBeDefined();
        await expect(away(b, hauler, last)).rejects.toThrow(/committed/);
        await s.nextRound(relief);
      }
      expect(await s.count('SELECT 1 FROM combat_participants WHERE ship_id=ANY($1::uuid[])', [[relief, hauler]])).toBe(0);
      expect((await s.row('SELECT hull_hp FROM ships WHERE id=$1', [hauler]))?.hull_hp).toBeGreaterThan(0);
      const end = last + joined * day / 1440;
      expect((await away(b, hauler, end)).arrivesAt.getTime()).toBeGreaterThan(end);
    } finally { await app.close(); }
  });
});
