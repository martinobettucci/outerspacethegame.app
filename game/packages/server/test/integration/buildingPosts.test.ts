/** @spec docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/BACKLOG.md#O2-51 | docs/DESIGN_GUIDE.md §4.3 | docs/DAT.md §14.155 */
/** @verifies docs/SCHEMA.md §143 | docs/GAME_BOOK.md §§10–12
 * Run at both development clock rates, 1 and 3600.
 * Move the service clock, never the process clock. No waiting on a tick. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ROLE_STAT, SHIP_RETRIEVE_HOURS, UNIT_DEPLOY_MINUTES, buildingBonus, probeBuildCost, researchCostFactor,
  settleShift, specialityHails, telescopeRangePc,
  type NpcRole, type People,
} from '@atg/shared';
import { buildServer } from '../../src/api/server.js';
import { config } from '../../src/config.js';
import { notices } from '../../src/messages/catalogue.js';
import { assignBuildingPost } from '../../src/services/buildingPosts.js';
import { destroyBuilding } from '../../src/services/combatDamage.js';
import { garrisonWorld } from '../../src/services/combatIntel.js';
import { gameHoursMs } from '../../src/services/combatRules.js';
import { fabricateGear } from '../../src/services/gear.js';
import { marketModifiers } from '../../src/services/exchangeBase.js';
import { instruments } from '../../src/services/fleetRadar.js';
import { postedHails } from '../../src/services/speciality.js';
import { installGovernor } from '../../src/services/governance.js';
import { lockGround } from '../../src/services/hullLocks.js';
import { orderTransaction } from '../../src/services/orderTransaction.js';
import { demolishBuilding, localResearchPrice, planetDetail, retoolBuilding } from '../../src/services/planets.js';
import { serviceRateOf } from '../../src/services/serviceRates.js';
import { buildProbe, listNpcs, retrieveShip } from '../../src/services/ships.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { CombatSite } from './combatFixtures.js';
import { createTestPool } from './helpers.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const hour = 3_600_000 / config.TIME_SCALE;
const roll = 0.18;

async function hire(owner: string, role: NpcRole = 'engineer', people: People = 'human', draw = roll) {
  const { rows: [person] } = await pool.query<{ id: string }>(
    `INSERT INTO npcs(owner_id,gender,face,people,role,rarity,stat_rolls)
     VALUES($1,'she',1,$2,$3,$4,$5) RETURNING id`,
    [owner, people, role, draw > 0.18 ? 'epic' : 'rare', { [ROLE_STAT[role]]: draw }]);
  return person!.id;
}

async function setup(key = 'spaceport', size: 'm' | 'l' = 'm') {
  const s = new CombatSite(pool), owner = await s.player(), world = await s.planet(owner, { size });
  const site = await s.building(world, key), person = await hire(owner);
  await s.stock(world, 'water', 25);
  await s.stock(world, 'food_1', 25);
  const appoint = (to = site, who = person, at = s.now) =>
    assignBuildingPost(pool, owner, world, to, who, at);
  const settle = (at = s.now) => orderTransaction(pool, (c) => recomputePlanetRates(c, world, at));
  const read = (at = s.now) => planetDetail(pool, owner, world, at);
  const find = (id = person) => s.row('SELECT * FROM npcs WHERE id=$1', [id]);
  const demolish = (holderId?: string) =>
    demolishBuilding(pool, owner, world, site, { nowMs: s.now, timeScale: config.TIME_SCALE, holderId });
  return { s, owner, world, site, person, appoint, settle, read, find, demolish };
}

async function lost(person: string, cause: string) {
  expect((await pool.query('SELECT id FROM npcs WHERE id=$1', [person])).rowCount).toBe(0);
  expect((await pool.query(
    "SELECT evidence FROM economic_observations WHERE stream='personnel' AND source_key=$1",
    ['death:' + person])).rows).toEqual([{ evidence: { kind: 'death', cause } }]);
}

describe('post orders', () => {
  it('gives the identical refusal for every missing, misplaced or foreign site', async () => {
    const { s, owner, world, site, person, find } = await setup();
    const other = await s.player(), second = await s.planet(owner, { dx: 100 });
    for (const [captain, body, building] of [
      [owner, world, randomUUID()], [owner, randomUUID(), site], [owner, second, site], [other, world, site],
    ] as const) {
      await expect(assignBuildingPost(pool, captain, body, building, person)).rejects
        .toMatchObject({ code: 'not_found', refusal: notices.buildingNotFound });
    }
    expect(await find()).toMatchObject({ bound_host_type: null, bound_host_id: null });
  });

  it.each(['constructing', 'retooling', 'demolishing', 'ruin'])('refuses a site in state %s', async (state) => {
    const { site, appoint, find } = await setup();
    if (state === 'ruin') await pool.query('UPDATE buildings SET abandoned_at=now() WHERE id=$1', [site]);
    else await pool.query('UPDATE buildings SET status=$2 WHERE id=$1', [site, state]);
    await expect(appoint()).rejects.toMatchObject({ code: 'not_available', refusal: notices.postNeedsWorkingSite });
    expect((await find())?.building_id).toBeNull();
  });

  it('admits a pilot, refuses a merchant, an empty function and a second occupant', async () => {
    const { s, owner, world, site, appoint, find } = await setup();
    const hq = await s.building(world, 'faction_hq');
    await expect(appoint(hq)).rejects.toMatchObject({ refusal: notices.noBuildingPost });
    await expect(appoint(site, await hire(owner, 'merchant'))).rejects.toMatchObject({ refusal: notices.postRoleRefused });
    const pilot = await hire(owner, 'pilot');
    await appoint(site, pilot);
    await expect(appoint()).rejects.toMatchObject({ refusal: notices.postTaken });
    expect(await find(pilot)).toMatchObject({ bound_host_type: 'building', bound_host_id: site, building_id: site });
    // The database also guards a second writer, even outside the order service.
    await expect(s.npc(owner, site, 'building', 'engineer')).rejects.toMatchObject({ code: '23505' });
    await expect(s.npc(owner, randomUUID(), 'building', 'engineer')).rejects.toMatchObject({ code: '23503' });
  });

  it('refuses a governor, a traveller and the keeper of another building', async () => {
    const { s, owner, world, site, appoint } = await setup();
    const ship = await s.ship(owner, 'Outbound', { status: 'transit', crew: 0 });
    const port = await s.building(world, 'depot');
    for (const [host, kind] of [[world, 'planet'], [ship, 'ship'], [port, 'building']] as const) {
      const bound = await s.npc(owner, host, kind, 'engineer');
      await expect(appoint(site, bound)).rejects.toMatchObject({ refusal: notices.characterAlreadyAssignedChooseSomeone });
    }
  });

  it('reveals nothing about another hand, an escrow or a dead character', async () => {
    const { s, owner, world, site, person, appoint, demolish } = await setup();
    const other = await hire(await s.player()), escrow = await hire(owner);
    await pool.query('UPDATE npcs SET owner_id=NULL WHERE id=$1', [escrow]);
    await appoint();
    await demolish(person);
    const open = await s.building(world, 'depot');
    for (const id of [other, escrow, person, randomUUID()]) {
      await expect(appoint(open, id)).rejects.toMatchObject({ code: 'not_found', refusal: notices.characterNotFound });
    }
    expect(await s.count('SELECT id FROM npcs WHERE building_id=$1', [site])).toBe(0);
  });

  it('requires a real free person, never a client-supplied rate or an obsolete demolition review', async () => {
    const app = await buildServer({ pool, config: { ...config, UNIVERSE_SEED: randomUUID() } });
    try {
      const login = await app.inject({ method: 'POST', url: '/auth/register', payload: {
        email: randomUUID() + '@test.local', displayName: 'Keeper', password: 'testing-new-account-321', politics: 'civic',
      } });
      expect(login.statusCode).toBe(201);
      const set = login.headers['set-cookie'];
      const cookie = (Array.isArray(set) ? set[0] : set)!.split(';')[0]!;
      const world = login.json().starterPlanetId as string;
      const s = new CombatSite(pool);
      const owner = (await s.row('SELECT owner_id FROM bodies WHERE id=$1', [world]))!.owner_id;
      const id = await s.building(world, 'depot');
      const npcId = await hire(owner);
      const order = (command: string, payload: object) => app.inject({ method: 'POST',
        url: `/planets/${world}/buildings/${id}/${command}`, headers: { cookie }, payload });
      expect((await order('post', { npcId, bonus: 1 })).statusCode).toBe(400);
      expect((await order('post', { npcId: 'nobody' })).statusCode).toBe(400);
      expect((await order('post', { npcId })).statusCode).toBe(200);
      const roster = (await app.inject({ method: 'GET', url: '/npcs', headers: { cookie } })).json();
      expect(roster.npcs).toContainEqual(expect.objectContaining({ id: npcId, post: expect.objectContaining({ world, key: 'depot' }) }));
      expect((await order('demolish', {})).statusCode).toBe(409);
      expect((await order('demolish', { holderId: randomUUID() })).statusCode).toBe(409);
      expect((await order('demolish', { holderId: npcId })).statusCode).toBe(200);
      await lost(npcId, 'demolition');
    } finally { await app.close(); }
  });
});

describe('the instant of an order', () => {
  it('settles both old slopes until the appointment, both new slopes after it, and quotes the exact shift', async () => {
    const { s, world, site, person, settle, read, appoint } = await setup('mine');
    await pool.query("UPDATE buildings SET recipe='extract:ore',workforce=100 WHERE id=$1", [site]);
    await pool.query("INSERT INTO deposits(body_id,resource,initial_t,amount_t,as_of) VALUES($1,'ore',1000,1000,$2)",
      [world, new Date(s.now)]);
    await s.stock(world, 'ore', 5);
    await settle();
    const lines = async () => {
      const row = (await s.row(`SELECT p.amount_t AS stock,p.rate_t_per_day AS gain,p.as_of AS made,
          d.amount_t AS left,d.rate_t_per_day AS drain,d.as_of AS dug
        FROM planet_stock p JOIN deposits d USING(body_id,resource)
        WHERE p.body_id=$1 AND p.resource='ore'`, [world]))!;
      return { stock: Number(row.stock), gain: Number(row.gain), left: Number(row.left), drain: Number(row.drain),
        made: row.made.getTime(), dug: row.dug.getTime() };
    };
    const before = await lines();
    expect(before.gain).toBeGreaterThan(0);
    expect(before.drain).toBeCloseTo(-before.gain, 10);
    const shift = (await read()).shift!;
    const postBonus = buildingBonus('mine', { role: 'engineer', statRolls: { [ROLE_STAT.engineer]: roll } });
    const advertised = settleShift({ ...shift, posts: shift.posts.map((p) =>
      p.buildingId === site ? { ...p, postBonus } : p) }).rates;
    const at = s.now + 3 * hour;
    await appoint(site, person, at);
    const now = await lines();
    expect(now).toMatchObject({ made: at, dug: at });
    expect(now.stock).toBeCloseTo(5 + before.gain * 3 / 24, 9);
    expect(now.left).toBeCloseTo(1000 + before.drain * 3 / 24, 9);
    expect(now.gain).toBeCloseTo(before.gain * (1 + postBonus), 9);
    expect(now.drain).toBeCloseTo(-now.gain, 9);
    expect(now.gain).toBeCloseTo(advertised.stockRates.ore!, 9);
    const view = await read(at);
    expect(view.buildings.find((b) => b.id === site)).toMatchObject({
      holder: { id: person, bonus: postBonus, supplied: true }, effBatchesPerDay: Math.round(now.gain * 100) / 100,
    });
    expect(settleShift(view.shift!).rates.stockRates.ore).toBeCloseTo(now.gain, 9);
    await settle(at + 2 * hour);
    const later = await lines();
    expect(later.stock).toBeCloseTo(now.stock + now.gain * 2 / 24, 9);
    expect(later.left).toBeCloseTo(now.left + now.drain * 2 / 24, 9);
    expect(later.left + later.stock).toBeCloseTo(1005, 9);
  });

  it('applies a port bonus to its own machinery, sleeps at a shortage, then returns with the same person', async () => {
    const { s, owner, world, site, appoint, settle, read } = await setup();
    const other = await s.building(world, 'spaceport');
    const forged = await hire(owner, 'pilot', 'forged');
    const rate = (id: string) => serviceRateOf(pool, world, 'spaceport', id);
    await appoint(site, forged);
    expect(await rate(site)).toBe(1);
    expect((await read()).buildings.find((b) => b.id === site)?.holder).toMatchObject({ supplied: false, bonus: 0 });
    await s.stock(world, 'fuel_cells', 1);
    await settle();
    expect(await rate(site)).toBeCloseTo(1.072);
    expect(await rate(other)).toBe(1);
    expect((await read()).buildings.find((b) => b.id === site)?.service?.effective).toBeCloseTo(1.072);
    await s.stock(world, 'water', 0);
    await settle();
    expect(await rate(site)).toBe(1);
    await s.stock(world, 'water', 2);
    await settle();
    expect(await rate(site)).toBeCloseTo(1.072);
    expect((await listNpcs(pool, owner)).find((p) => p.id === forged)?.post)
      .toMatchObject({ key: 'spaceport', world, name: 'Frosthaven', tileIndex: 0 });
  });

  it('keeps the person but suspends the benefit for a refit', async () => {
    const { s, owner, world, site, person, appoint, read } = await setup('shipyard');
    await appoint();
    const result = await retoolBuilding(pool, owner, world, site, 'engine_hot',
      { nowMs: s.now, timeScale: config.TIME_SCALE });
    expect(result.instant).toBe(false);
    expect((await read()).buildings.find((b) => b.id === site)?.holder).toMatchObject({ id: person, bonus: 0 });
    await s.edge('retool_complete', { buildingId: site });
    const held = (await read(result.completesAt!.getTime())).buildings.find((b) => b.id === site)?.holder;
    expect(held?.id).toBe(person);
    expect(held?.bonus).toBeCloseTo(0.072);
  });
});

describe('the service used by an order', () => {
  it('extends the real sight circle, leaves work at the crew rate and withdraws the circle on demolition', async () => {
    const { s, owner, site, read, appoint, demolish } = await setup('telescope');
    const sight = async () => (await instruments(pool, owner, s.now))[0]!.radius;
    const scientist = await hire(owner, 'scientist');
    expect(await sight()).toBe(telescopeRangePc(1));
    await appoint(site, scientist);
    const service = (await read()).buildings.find((b) => b.id === site)!.service!;
    expect(service).toMatchObject({ rate: 1, articleRate: 1 });
    expect(service.effective).toBeCloseTo(1.072);
    expect(await sight()).toBeCloseTo(telescopeRangePc(1, service.effective), 9);
    await demolish(scientist);
    expect(await sight()).toBe(telescopeRangePc(0));
  });

  it('charges the discounted bill shown by the pad without changing the number of starts', async () => {
    const { s, owner, site, world, read, appoint } = await setup('probe_pad');
    const free = (await read()).probes!;
    await s.stock(world, 'ore', 20);
    await s.stock(world, 'silicon', 20);
    await appoint(site, await hire(owner, 'pilot'));
    const quota = (await read()).probes!;
    expect(quota.capacity).toBe(free.capacity);
    expect(quota.materialDiscount).toBeCloseTo(0.072);
    const bill = probeBuildCost(1, quota.materialDiscount);
    await buildProbe(pool, owner, world, { level: 1, nowMs: s.now, timeScale: config.TIME_SCALE });
    for (const resource of ['ore', 'silicon'] as const) {
      const row = await s.row('SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource=$2', [world, resource]);
      expect(Number(row!.amount_t)).toBeCloseTo(20 - bill[resource]!, 9);
    }
    expect((await read()).probes).toMatchObject({ built: 1, capacity: free.capacity });
  });

  it('changes the duration only for new jobs on the selected military line and foundry', async () => {
    const { s, owner, world, site, read, appoint } = await setup('military_district');
    const foundry = await s.building(world, 'weapon_foundry', 2);
    await installGovernor(pool, owner, world, await hire(owner, 'soldier'), s.now);
    await pool.query("INSERT INTO tech_unlocks(body_id,node_key) VALUES($1,'unit_turret_light')", [world]);
    await s.stock(world, 'steel_l', 200);
    await s.stock(world, 'fuel_cells', 100);
    const line = async () => (await garrisonWorld(pool, owner, world, s.now)).lines[0]!;
    const place = () => s.order(owner, { action: 'unit_build', bodyId: world, districtId: site, key: 'turret_light', level: 1 });
    const first = (await line()).durationMs!;
    await place();
    await appoint(site, await hire(owner, 'soldier'));
    const second = (await line()).durationMs!;
    expect(second).toBeCloseTo(first / 1.072, -1);
    await place();
    expect((await line()).jobs.map((job) => job.durationMs)).toEqual([first, second]);
    const reading = async (id: string) => (await read()).buildings.find((b) => b.id === id)!.service!.lineHours!;
    expect(await reading(site)).toBeCloseTo(second / hour, 9);
    const before = await reading(foundry);
    await appoint(foundry, await hire(owner));
    const after = await reading(foundry);
    expect(after * hour).toBeCloseTo(before * hour / 1.072, -1);
    const made = await fabricateGear(pool, owner, world, 'weapon_l2',
      { nowMs: s.now, timeScale: config.TIME_SCALE, hostId: foundry });
    expect(made.completesAt.getTime() - s.now).toBeCloseTo(after * hour, -1);
  });

  it('uses the warehouse that actually stores the unit or the hull', async () => {
    const { s, owner, world, site, read, appoint } = await setup('warehouse');
    const other = await s.building(world, 'warehouse');
    await s.building(world, 'spaceport');
    const ship = await s.ship(owner, 'Stored', { category: 'cargo', size: 's', dock: world, status: 'warehoused' });
    const unitId = await s.unit(owner, world, 'turret_light');
    await pool.query('UPDATE ships SET warehouse_id=$2 WHERE id=$1', [ship, site]);
    await pool.query('UPDATE ground_units SET warehouse_id=$2 WHERE id=$1', [unitId, site]);
    await appoint();
    const buildings = (await read()).buildings;
    expect(buildings.find((b) => b.id === other)!.service!.effective).toBe(1);
    const rate = buildings.find((b) => b.id === site)!.service!.effective;
    expect(rate).toBeCloseTo(1.072);
    const unit = (await garrisonWorld(pool, owner, world, s.now)).units.find((u) => u.id === unitId)!;
    expect(unit.retrievalRate).toBeCloseTo(rate, 9);
    await s.order(owner, { action: 'unit_change', bodyId: world, unitId, direction: 'install' });
    const deployment = await s.edge('combat_ground', { unitId, phase: 'deploy' }, false);
    expect(deployment.dueAt.getTime() - s.now).toBe(gameHoursMs(UNIT_DEPLOY_MINUTES.s / 60 / rate));
    const out = await retrieveShip(pool, owner, ship, { nowMs: s.now, timeScale: config.TIME_SCALE });
    expect(out.readyAt.getTime() - s.now).toBeCloseTo(SHIP_RETRIEVE_HOURS.s * hour / rate, -1);
  });

  it('applies one daily limit across the market and district, separately from the house fee', async () => {
    const { s, owner, site, world, appoint } = await setup('market');
    const district = await s.building(world, 'commerce_district'), house = await s.building(world, 'casino');
    const guest = await s.player(), modifiers = () => marketModifiers(pool, world, owner, guest);
    const base = await modifiers();
    await appoint(site, await hire(owner, 'merchant'));
    await appoint(district, await hire(owner, 'diplomat', 'human', 0.1));
    expect((await modifiers()).dailyMultiplier).toBeCloseTo(base.dailyMultiplier * 1.072, 9);
    await appoint(house, await hire(owner, 'merchant'));
    const taken = await modifiers();
    expect(taken.dailyMultiplier).toBeCloseTo(base.dailyMultiplier * 1.072, 9);
    expect(taken.houseBp).toBeCloseTo(base.houseBp * (1 + roll), 9);
  });

  it('never asks for a crew where a crew changes nothing', async () => {
    const { s, world, read } = await setup('market');
    await s.building(world, 'casino');
    await s.building(world, 'faction_hq');
    await pool.query('UPDATE buildings SET workforce=0 WHERE body_id=$1', [world]);
    const view = await read();
    const getLimiting = (key: string) => view.buildings.find((b) => b.key === key)?.limiting;
    expect(getLimiting('casino')).toBe('ok');
    expect(getLimiting('faction_hq')).toBe('ok');
    expect(getLimiting('market')).toBe('understaffed');
  });

  it('compares the scientist and the diplomat with the strongest existing specialist instead of adding them', async () => {
    const { s, owner, world, site, read, appoint } = await setup('research_center', 'l');
    const district = await s.building(world, 'diplomatic_district');
    const putInOffice = async (role: 'scientist' | 'diplomat', draw: number) => {
      const officer = await hire(owner, role, 'human', draw);
      await installGovernor(pool, owner, world, officer, s.now);
    };
    await putInOffice('scientist', 0.10);
    await putInOffice('diplomat', 0.20);
    await appoint(site, await hire(owner, 'scientist'));
    await appoint(district, await hire(owner, 'diplomat'));
    const view = await read();
    const bill = researchCostFactor(view.tech.governingArchetypes, 1, roll);
    expect(view.tech.researchCostFactor).toBeCloseTo(bill, 9);
    expect(await localResearchPrice(pool, world, view.tech.governingArchetypes)).toBeCloseTo(bill, 9);
    expect(await postedHails(pool, owner)).toBe(specialityHails(0.20));
    expect(view.bestHails).toBe(specialityHails(0.20));
  });
});

describe('one binding through overlapping orders', () => {
  it('two candidates for the same site never displace one another', async () => {
    const { s, owner, site, person, appoint } = await setup();
    const other = await hire(owner, 'pilot');
    const orders = await Promise.allSettled([appoint(site, person), appoint(site, other)]);
    expect(orders.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(orders.find((o) => o.status === 'rejected')).toMatchObject({ reason: { refusal: notices.postTaken } });
    expect(await s.count('SELECT id FROM npcs WHERE building_id=$1', [site])).toBe(1);
    expect(await s.count('SELECT id FROM npcs WHERE owner_id=$1 AND bound_host_type IS NULL', [owner])).toBe(1);
  });

  it('two different world locks cannot spend the same recruit twice', async () => {
    const { s, owner, site, person, appoint, find } = await setup();
    const remote = await s.planet(owner, { dx: -25 });
    const second = await s.building(remote, 'depot');
    const orders = await Promise.allSettled([appoint(), assignBuildingPost(pool, owner, remote, second, person, s.now)]);
    expect(orders.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(orders.find((o) => o.status === 'rejected')).toMatchObject({
      reason: { refusal: notices.characterAlreadyAssignedChooseSomeone },
    });
    expect([site, second]).toContain((await find())?.building_id);
  });

  it('a demolition reviewed as vacant and an appointment cannot both succeed', async () => {
    const { s, site, appoint, demolish, find } = await setup();
    const [post, removal] = await Promise.allSettled([appoint(), demolish()]);
    expect([post, removal].filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    const appointed = post.status === 'fulfilled';
    expect(appointed ? removal : post).toMatchObject({
      reason: { refusal: appointed ? notices.postChanged : notices.postNeedsWorkingSite },
    });
    expect((await find())?.building_id).toBe(appointed ? site : null);
    expect((await s.row('SELECT status FROM buildings WHERE id=$1', [site]))?.status)
      .toBe(appointed ? 'active' : 'demolishing');
  });
});

describe('the fate of a post', () => {
  it('loses the person immediately, once, without returning a recruit when the plot clears', async () => {
    const { s, owner, site, person, appoint, demolish } = await setup('depot');
    await appoint();
    await expect(demolish()).rejects.toMatchObject({ refusal: notices.postChanged });
    await demolish(person);
    await lost(person, 'demolition');
    expect((await s.row('SELECT status FROM buildings WHERE id=$1', [site]))?.status).toBe('demolishing');
    const done = await s.edge('demolition_complete', { buildingId: site });
    await s.apply(done);
    await lost(person, 'demolition');
    expect(await listNpcs(pool, owner)).toEqual([]);
    expect(await s.count('SELECT id FROM buildings WHERE id=$1', [site])).toBe(0);
  });

  it('loses the holder to fire even if the order is replayed', async () => {
    const { s, world, site, person, appoint } = await setup('depot');
    await appoint();
    await orderTransaction(pool, async (c) => {
      await lockGround(c, { ports: [world] });
      await destroyBuilding(c, site, s, s.now);
      await destroyBuilding(c, site, s, s.now);
    });
    await lost(person, 'building');
  });

  it('keeps ruins and the free hand through extinction, with no person left at any post', async () => {
    const { s, owner, world, site, person, appoint } = await setup();
    const second = await s.building(world, 'depot');
    const keeper = await hire(owner), safe = await hire(owner);
    await appoint();
    await appoint(second, keeper);
    await orderTransaction(pool, async (c) => {
      await lockGround(c, { ports: [world] });
      await extinguishPlanet(c, { bodyId: world, pyramid: { children: 350, actives: 4530, seniors: 120 } }, s.now);
    });
    await lost(person, 'extinction');
    await lost(keeper, 'extinction');
    expect(await s.count('SELECT id FROM buildings WHERE id=ANY($1::uuid[]) AND abandoned_at IS NOT NULL',
      [[site, second]])).toBe(2);
    expect((await listNpcs(pool, owner)).map((p) => p.id)).toEqual([safe]);
  });

  it('a change of title without a sale carries the post and leaves the rest of the hand alone', async () => {
    const { s, owner, world, site, person, appoint, find } = await setup();
    const recipient = await s.player(), free = await hire(owner);
    await appoint();
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1', [world, recipient]);
    expect(await find()).toMatchObject({ owner_id: recipient, building_id: site, bound_host_type: 'building' });
    expect((await listNpcs(pool, owner)).map((p) => p.id)).toEqual([free]);
    const [moved] = await listNpcs(pool, recipient);
    expect(moved).toMatchObject({ id: person, post: { world, key: 'spaceport' } });
    await expect(appoint(site, free)).rejects.toMatchObject({ code: 'not_found' });
  });
});
