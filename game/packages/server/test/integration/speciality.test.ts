/** @spec docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.97 */
/** @verifies docs/BACKLOG.md#O2-40 | docs/DESIGN_GUIDE.md §§4.2, 6, 11.4 | docs/GAME_BOOK.md §12 | docs/DAT.md §14.97 */
/**
 * One test per speciality. Two characters of the same role and rarity, with
 * two different draws, hold the same post in turn. The order goes through the
 * public API, or through the order desk of the battle, and the difference is
 * read on what the server wrote.
 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AMM_FEE_HOUSE_BP, BUILD_HOURS_BY_LEVEL, COMBAT, HULLS, PINGS_PER_DAY, ROLE_STAT, SETTLER_DRAW_DIVISOR, SETTLER_TRIP_RISK_BASE,
  TECH_NODES, discountedUnlockCost, governancePrivileges, specialityEffects, specialityHails, unitStats, type NpcRole, type Rarity,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { fighters, hullRows } from '../../src/services/combatHulls.js';
import { dockedRoll, postedHails } from '../../src/services/speciality.js';
import { createTestPool, stockRecord } from './helpers.js';
import { CombatSite } from './combatFixtures.js';

let pool: pg.Pool;
let app: Awaited<ReturnType<typeof buildServer>>;
beforeAll(async () => {
  pool = await createTestPool();
  app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
});
afterAll(async () => { await app.close(); await pool.end(); });

/** Rare people: worst and best draw of the same card. */
const LOW = 0.06, HIGH = 0.18;

async function captain(politics = 'civic') {
  const reply = await app.inject({ method: 'POST', url: '/auth/register',
    payload: { displayName: 'Captain', email: `${randomUUID()}@test.local`, password: 'testing-new-account-321', politics } });
  expect(reply.statusCode).toBe(201);
  const set = reply.headers['set-cookie'];
  const cookie = (Array.isArray(set) ? set[0] : set)!.split(';')[0]!;
  const world: string = reply.json().starterPlanetId;
  const { rows: [body] } = await pool.query('SELECT owner_id FROM bodies WHERE id=$1', [world]);
  const id: string = body.owner_id;
  const send = (method: 'GET' | 'POST', url: string, payload?: object) =>
    app.inject({ method, url, headers: { cookie }, ...(payload ? { payload } : {}) });
  const ok = async <T>(method: 'GET' | 'POST', url: string, payload?: object): Promise<T> => {
    const answer = await send(method, url, payload);
    expect(answer.statusCode, answer.body).toBe(200);
    return answer.json();
  };
  return { id, world, send, ok };
}
type Captain = Awaited<ReturnType<typeof captain>>;

async function hire(owner: string, role: NpcRole, roll: number, rarity: Rarity = 'rare'): Promise<string> {
  const { rows: [npc] } = await pool.query(
    "INSERT INTO npcs(gender,face,owner_id,people,role,rarity,stat_rolls) VALUES('she',1,$1,$2,$3,$4,$5) RETURNING id",
    [owner, 'human', role, rarity, { [ROLE_STAT[role]]: roll }]);
  return npc.id;
}

/** A ship with free seats at the docks of a world. */
async function dockedShip(owner: string, world: string, status = 'docked'): Promise<string> {
  const { rows: [ship] } = await pool.query(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,hover_body_id,docked_at,fuel,engine_type,survival,cargo)
     SELECT $1,'cargo','l','Post',x,y,$3,CASE WHEN $3='docked' THEN id END,CASE WHEN $3<>'docked' THEN id END,now(),
       '{"cold":50}','cold','{"water":60,"food_2":60}','{}' FROM bodies WHERE id=$2 RETURNING id`, [owner, world, status]);
  return ship.id;
}

/** The two people take the same post one after the other. */
async function takeTurns(post: string, kind: 'ship' | 'planet', people: string[], act: (roll: number) => Promise<void>) {
  for (const id of people) {
    await pool.query('UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL WHERE id=ANY($1)', [people]);
    const { rows: [npc] } = await pool.query(
      'UPDATE npcs SET bound_host_type=$2,bound_host_id=$3 WHERE id=$1 RETURNING role,stat_rolls', [id, kind, post]);
    await act(Number(npc.stat_rolls[ROLE_STAT[npc.role as NpcRole]]));
  }
}

async function supply(world: string, stocks: Record<string, number>) {
  for (const [key, tons] of Object.entries(stocks)) await pool.query(
    `INSERT INTO planet_stock(body_id,resource,amount_t,as_of,rate_t_per_day) VALUES($1,$2,$3,now(),0)
     ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=$3,as_of=now(),rate_t_per_day=0`, [world, key, tons]);
}

/** Game hours promised by an order, between the clocks read around it. */
async function promised(order: () => Promise<{ completesAt: string }>) {
  const from = Date.now(), { completesAt } = await order(), to = Date.now();
  const hours = (since: number) => (Date.parse(completesAt) - since) * config.TIME_SCALE / 3_600_000;
  return { least: hours(to), most: hours(from) };
}
function expectHours(got: { least: number; most: number }, hours: number) {
  // The completion date is stored to the millisecond.
  const grain = 2 * config.TIME_SCALE / 3_600_000;
  expect(got.least).toBeLessThanOrEqual(hours + grain);
  expect(got.most).toBeGreaterThanOrEqual(hours - grain);
  // The window must be narrower than the gap between two draws.
  expect(got.most - got.least).toBeLessThan(BUILD_HOURS_BY_LEVEL[0] * (HIGH - LOW) / 2);
}

describe('O2.40 · engineer', () => {
  async function yard(c: Captain) {
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'mine'),($1,'depot') ON CONFLICT DO NOTHING", [c.world]);
    await pool.query('UPDATE bodies SET tiles=12 WHERE id=$1', [c.world]);
    return async () => {
      await pool.query('DELETE FROM buildings WHERE body_id=$1', [c.world]);
      await supply(c.world, { ore: 200, carbon: 60, steel_l: 60, steel_h: 20, silicon: 40 });
      return promised(() => c.ok('POST', `/planets/${c.world}/build`, { building: 'mine', tileIndex: 0, recipe: 'extract:ore' }));
    };
  }

  it('builds and upgrades faster from a docked ship, by the figure of the card', async () => {
    const c = await captain(), build = await yard(c);
    expectHours(await build(), BUILD_HOURS_BY_LEVEL[0]);
    const ship = await dockedShip(c.id, c.world);
    const people = [await hire(c.id, 'engineer', LOW), await hire(c.id, 'engineer', HIGH)];
    await takeTurns(ship, 'ship', people, async (roll) => {
      expectHours(await build(), BUILD_HOURS_BY_LEVEL[0] * (1 - roll));
      const { rows: [mine] } = await pool.query(
        "UPDATE buildings SET status='active',completes_at=NULL WHERE body_id=$1 RETURNING id", [c.world]);
      await pool.query('DELETE FROM works WHERE body_id=$1', [c.world]);
      await supply(c.world, { ore: 200, carbon: 60, steel_l: 60, steel_h: 20, silicon: 40 });
      expectHours(await promised(() => c.ok('POST', `/planets/${c.world}/buildings/${mine.id}/levelup`, {})),
        BUILD_HOURS_BY_LEVEL[1] * (1 - roll));
    });
  });

  it('counts the best alone, and nobody in orbit, without a post or in the service of a visitor', async () => {
    const c = await captain(), visitor = await captain(), build = await yard(c);
    await pool.query("UPDATE bodies SET size='m' WHERE id=$1", [c.world]);
    const orbit = await dockedShip(c.id, c.world, 'hovering');
    const foreign = await dockedShip(visitor.id, c.world);
    const people = [await hire(c.id, 'engineer', LOW), await hire(c.id, 'engineer', HIGH)];
    const guest = await hire(visitor.id, 'engineer', HIGH);
    await pool.query("UPDATE npcs SET bound_host_type='ship',bound_host_id=$2 WHERE id=$1", [guest, foreign]);
    await pool.query("UPDATE npcs SET bound_host_type='ship',bound_host_id=$2 WHERE id=$1", [people[0], orbit]);
    expectHours(await build(), BUILD_HOURS_BY_LEVEL[0]);
    await pool.query("UPDATE ships SET status='docked',docked_body_id=hover_body_id,hover_body_id=NULL WHERE id=$1", [orbit]);
    // One seated officially by the ordinary order, the other still aboard.
    await c.ok('POST', `/planets/${c.world}/governors`, { npcId: people[1] });
    // An engineer in office is also an Industrialist voice, whose constant stays.
    expectHours(await build(), BUILD_HOURS_BY_LEVEL[0] * governancePrivileges(['industrialist']).industrialDuration * (1 - HIGH));
    const view = await c.ok<{ governance: { governors: { statRolls: Record<string, number> }[] } }>('GET', `/planets/${c.world}`);
    expect(view.governance.governors[0]!.statRolls).toEqual({ industry_bonus: HIGH });
  });
});

describe('O2.40 · scientist', () => {
  it('lowers the price shown and the price debited, whatever the grade', async () => {
    const c = await captain(), ship = await dockedShip(c.id, c.world);
    const price = async () => (await c.ok<{ tech: { researchCostFactor: number } }>('GET', `/planets/${c.world}`)).tech.researchCostFactor;
    const bare = await price();
    // Never masked by the draw of the world: every world has it.
    const node = 'colony_program';
    expect(TECH_NODES[node].neverMasked).toBe(true);
    const cost = TECH_NODES[node].unlockCost;
    const people = [await hire(c.id, 'scientist', LOW), await hire(c.id, 'scientist', HIGH)];
    for (const [post, kind] of [[ship, 'ship'], [c.world, 'planet']] as const)
      await takeTurns(post, kind, people, async (roll) => {
        // A governor also changes the political voice of the world, so compare with the rule.
        expect(await price()).toBeCloseTo(bare * (1 - roll), 9);
        await pool.query('DELETE FROM tech_unlocks WHERE body_id=$1 AND node_key=$2', [c.world, node]);
        await supply(c.world, Object.fromEntries(Object.keys(cost).map((k) => [k, 400])));
        const before = await Promise.all(Object.keys(cost).map((k) => stockRecord(pool, c.world, k)));
        await c.ok('POST', `/planets/${c.world}/unlock`, { node });
        const paid = discountedUnlockCost(cost, bare * (1 - roll)) as Record<string, number>;
        for (const [i, key] of Object.keys(cost).entries())
          expect(before[i]!.amount - (await stockRecord(pool, c.world, key)).amount).toBeCloseTo(paid[key]!, 5);
      });
    // Two scientists never add up.
    await pool.query("UPDATE npcs SET bound_host_type='ship',bound_host_id=$2 WHERE id=ANY($1)", [people, ship]);
    expect(await price()).toBeCloseTo(bare * (1 - HIGH), 9);
  });
});

describe('O2.40 · diplomat', () => {
  it('raises the hail limit that the server enforces', async () => {
    const c = await captain(), other = await captain(), ship = await dockedShip(c.id, c.world);
    // The other world must be in sight to be hailed.
    await pool.query('UPDATE bodies SET x=(SELECT x+1 FROM bodies WHERE id=$2),y=(SELECT y FROM bodies WHERE id=$2) WHERE id=$1',
      [other.world, c.world]);
    const allowance = async () => (await c.ok<{ allowance: { maxPings: number; pings: number } }>('GET', '/comms')).allowance;
    expect((await allowance()).maxPings).toBe(PINGS_PER_DAY);
    const people = [await hire(c.id, 'diplomat', LOW), await hire(c.id, 'diplomat', HIGH)];
    const extra = (roll: number) => specialityEffects({ role: 'diplomat', rarity: 'rare', statRolls: { diplomacy_bonus: roll } })[0]!.value;
    expect([extra(LOW), extra(HIGH)]).toEqual([3, 9]);
    // As many hails already sent as the less gifted one allows.
    await pool.query(
      `INSERT INTO pings(from_player,to_player,status,target_label) SELECT $1,$2,'ignored','Aube' FROM generate_series(1,$3::int)`,
      [c.id, other.id, PINGS_PER_DAY + extra(LOW)]);
    await takeTurns(ship, 'ship', people, async (roll) => {
      expect(await allowance()).toMatchObject({ maxPings: PINGS_PER_DAY + extra(roll) });
      const reply = await c.send('POST', '/pings', { bodyId: other.world });
      expect(reply.statusCode, reply.body).toBe(roll === LOW ? 409 : 200);
    });
    await pool.query("UPDATE ships SET status='hovering',hover_body_id=docked_body_id,docked_body_id=NULL WHERE id=$1", [ship]);
    expect((await allowance()).maxPings).toBe(PINGS_PER_DAY);
  });
});

describe('O2.40 · merchant', () => {
  it('lowers the house fee of the trader aboard and raises that of the world in office', async () => {
    const host = await captain('mercantile'), guest = await captain();
    const { rows: [market] } = await pool.query(
      "INSERT INTO buildings(body_id,key,level,tile_index,status,workforce) VALUES($1,'market',2,0,'active',0) RETURNING id", [host.world]);
    await supply(host.world, { silicon: 60, hydrogen: 60 });
    await host.ok('POST', `/planets/${host.world}/buildings/${market.id}/amm`, { slotIndex: 0, x: 'silicon', y: 'hydrogen', depositX: 20, depositY: 20 });
    // Everyone may trade here; the first contact is another chapter.
    await pool.query('INSERT INTO channels(player_a,player_b) VALUES(LEAST($1::uuid,$2::uuid),GREATEST($1::uuid,$2::uuid))', [host.id, guest.id]);
    const ship = await dockedShip(guest.id, host.world);
    const fee = async () => {
      await pool.query(`UPDATE ships SET cargo='{"silicon":4}' WHERE id=$1`, [ship]);
      const before = (await stockRecord(pool, host.world, 'silicon')).amount;
      const swap = await guest.ok<{ houseFeeT: number }>('POST', `/markets/${market.id}/amm-trade`,
        { slotIndex: 0, shipId: ship, give: 'silicon', giveT: 4 });
      const earned = (await stockRecord(pool, host.world, 'silicon')).amount - before;
      expect(earned).toBeCloseTo(swap.houseFeeT, 6);
      return swap.houseFeeT;
    };
    const base = 4 * AMM_FEE_HOUSE_BP / 10_000;
    expect(await fee()).toBeCloseTo(base, 9);
    await takeTurns(ship, 'ship', [await hire(guest.id, 'merchant', LOW), await hire(guest.id, 'merchant', HIGH)],
      async (roll) => { expect(await fee()).toBeCloseTo(base * (1 - roll), 9); });
    await pool.query('DELETE FROM npcs WHERE bound_host_id=$1', [ship]);
    await takeTurns(host.world, 'planet', [await hire(host.id, 'merchant', LOW), await hire(host.id, 'merchant', HIGH)],
      async (roll) => { expect(await fee()).toBeCloseTo(base * (1 + roll), 9); });
  });
});

describe('O2.40 · soldier', () => {
  it('strengthens the volley of the ship where the soldier serves, in the air and on the ground', async () => {
    for (const roll of [LOW, HIGH]) {
      const s = new CombatSite(pool), a = await s.player(), b = await s.player();
      const gun = await s.ship(a, 'Gun', { crew: 2 }), target = await s.ship(b, 'Target', { category: 'cargo', size: 'l', hp: 400, dx: .3 });
      const twin = await s.ship(a, 'Twin', { dx: 900 });
      const id = await hire(a, 'soldier', roll);
      await pool.query("UPDATE npcs SET bound_host_type='ship',bound_host_id=$2 WHERE id=$1", [id, gun]);
      const [armed] = await fighters(pool, await hullRows(pool, 's.id=$1', [gun]), s.now);
      const [bare] = await fighters(pool, await hullRows(pool, 's.id=$1', [twin]), s.now);
      expect(armed!.stats.ground).toBeCloseTo(bare!.stats.ground * (1 + roll), 6);
      await s.order(a, { action: 'attack', shipIds: [gun], targetId: target });
      await s.nextRound(gun);
      const { hull_hp: left } = (await s.row('SELECT hull_hp FROM ships WHERE id=$1', [target]))!;
      expect(400 - left).toBeCloseTo(HULLS.combat_m.slots.weapon * COMBAT.batteries.m.air[0] * (1 + roll), 5);
    }
  });

  it('strengthens the ground weapons of the governed world, and not those of an ally there', async () => {
    const power = unitStats('turret_light', 1).attack;
    const site = async (roll: number | null, allied = false) => {
      const s = new CombatSite(pool), a = await s.player(), b = await s.player();
      const world = await s.planet(a);
      if (roll !== null) {
        const id = await hire(a, 'soldier', roll);
        await pool.query("UPDATE npcs SET bound_host_type='planet',bound_host_id=$2 WHERE id=$1", [id, world]);
      }
      const gunner = allied ? await s.player() : a;
      if (allied) {
        await pool.query('INSERT INTO planet_permits(body_id,guest_id,ally) VALUES($1,$2,true)', [world, gunner]);
        await pool.query('INSERT INTO planet_facilities(body_id,parking,garrison) VALUES($1,true,true)', [world]);
      }
      const turret = await s.unit(gunner, world, 'turret_light', 1, true);
      const damage = async (ship: string, full: number) => {
        await s.nextRound(ship);
        return full - (await s.row('SELECT hull_hp FROM ships WHERE id=$1', [ship]))!.hull_hp;
      };
      return { s, a, b, world, turret, damage };
    };
    /** Fire on command at a visitor in orbit. */
    const hit = async (roll: number | null) => {
      const { s, a, b, world, turret, damage } = await site(roll);
      const target = await s.ship(b, 'Target', { category: 'cargo', crew: 1, hp: 160, hover: world });
      await s.order(a, { action: 'unit_fire', bodyId: world, unitId: turret, targetId: target });
      return damage(target, 160);
    };
    /** Automatic fire at a raider. */
    const repel = async (roll: number, allied = false) => {
      const { s, b, world, damage } = await site(roll, allied);
      const raider = await s.ship(b, 'Raider', { size: 'l', hover: world, hp: HULLS.combat_l.armorHp });
      await s.order(b, { action: 'raid', bodyId: world, shipIds: [raider] });
      return damage(raider, HULLS.combat_l.armorHp);
    };
    expect(await hit(null)).toBeCloseTo(power, 5);
    expect(await hit(LOW)).toBeCloseTo(power * (1 + LOW), 5);
    expect(await hit(HIGH)).toBeCloseTo(power * (1 + HIGH), 5);
    expect(await repel(HIGH)).toBeCloseTo(power * (1 + HIGH), 5);
    expect(await repel(HIGH, true)).toBeCloseTo(power, 5);
  });
});

describe('O2.40 · pilot', () => {
  it('saves settlers at the arrival by the points of the card', async () => {
    const lost: number[] = [];
    for (const roll of [0.02, 0.04]) {
      const s = new CombatSite(pool), a = await s.player();
      const home = await s.planet(a), wild = await s.planet(a, { dx: 40 });
      const ship = await s.ship(a, 'Ark', { category: 'civil', size: 'm', crew: 2, hp: HULLS.civil_m.armorHp });
      const id = await hire(a, 'pilot', roll, 'common');
      await pool.query("UPDATE npcs SET bound_host_type='ship',bound_host_id=$2 WHERE id=$1", [id, ship]);
      await pool.query(
        `UPDATE ships SET status='transit',origin_x=x,origin_y=y,dest_x=x+40,dest_y=y,dest_body_id=$2,settlers_origin_body_id=$3,
           departed_at=$4::timestamptz-interval '1 day',arrives_at=$4,settlers=500,settlers_children=100,settlers_actives=300,settlers_seniors=100
         WHERE id=$1`, [ship, wild, home, new Date(s.now)]);
      const { rows: [event] } = await pool.query(
        `INSERT INTO events(due_at,kind,payload) SELECT arrives_at,'ship_arrival',jsonb_build_object('shipId',id) FROM ships WHERE id=$1
         RETURNING id,kind,due_at,payload`, [ship]);
      await s.apply({ id: String(event.id), kind: event.kind, dueAt: event.due_at, payload: event.payload });
      const after = (await s.row('SELECT settlers FROM ships WHERE id=$1', [ship]))!.settlers;
      lost.push(500 - after);
      expect(500 - after).toBe(Math.floor(500 * (SETTLER_TRIP_RISK_BASE - roll / SETTLER_DRAW_DIVISOR) + 1e-9));
      const [card] = specialityEffects({ role: 'pilot', rarity: 'common', statRolls: { settler_risk_reduction: roll }, boundHostType: 'ship' });
      expect(card!.value).toBeCloseTo(roll / SETTLER_DRAW_DIVISOR, 12);
    }
    // 500 × (5 % − 2 % ÷ 6) = 23,3 and 500 × (5 % − 4 % ÷ 6) = 21,7.
    expect(lost).toEqual([23, 21]);
  });
});

describe('O2.40 with O2.38 · a Forged on standby', () => {
  it('gives no figure at the docks nor in the battery until the cells are aboard', async () => {
    const s = new CombatSite(pool), c = await captain();
    const berth = await dockedShip(c.id, c.world), gun = await s.ship(await s.player(), 'Gun');
    const { owner_id: gunner } = (await s.row('SELECT owner_id FROM ships WHERE id=$1', [gun]))!;
    const seat = async (id: string, ship: string) => pool.query(
      "UPDATE npcs SET people='forged',bound_host_type='ship',bound_host_id=$2 WHERE id=$1", [id, ship]);
    await seat(await hire(c.id, 'diplomat', HIGH), berth);
    await seat(await hire(gunner, 'soldier', HIGH), gun);
    const cells = async (ship: string, amount: number) => pool.query(
      `UPDATE ships SET survival=$2,survival_as_of=now(),survival_watch='{"human":0,"forged":1,"vess":0}' WHERE id=$1`,
      [ship, { water: 60, cells: amount }]);
    const read = async () => {
      const [hull] = await fighters(pool, await hullRows(pool, 's.id=$1', [gun]), Date.now());
      return { docked: await dockedRoll(pool, 'diplomat', c.world, c.id), hails: await postedHails(pool, c.id), fire: hull!.stats.ground };
    };
    await cells(berth, 0); await cells(gun, 0);
    const asleep = await read();
    expect(asleep).toMatchObject({ docked: 0, hails: 0 });
    await cells(berth, 60); await cells(gun, 60);
    const awake = await read();
    expect(awake).toMatchObject({ docked: HIGH, hails: specialityHails(HIGH) });
    expect(awake.fire).toBeCloseTo(asleep.fire * (1 + HIGH), 6);
  });
});
