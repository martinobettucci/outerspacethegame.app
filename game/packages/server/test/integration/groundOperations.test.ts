/** @spec docs/BACKLOG.md#O4-23 | docs/DAT.md §14.166 | docs/SCHEMA.md §155
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.146 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { COMBAT, GROUND, partySize, shotCost, tradeCounts } from '@atg/shared';
import { config } from '../../src/config.js';
import { gameHoursMs, combatTransaction } from '../../src/services/combatRules.js';
import { losePeoples } from '../../src/sim/residents.js';
import { recomputePlanetRates } from '../../src/sim/rebase.js';
import { extinguishPlanet } from '../../src/sim/extinction.js';
import { hasMilitaryAuthority } from '../../src/services/combatIndustry.js';
import { combatReports } from '../../src/services/combatReports.js';
import { groundTime } from '../../src/services/groundSteps.js';
import { createTestPool } from './helpers.js';
import { accepted, district, ordered, review } from './groundFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

it.each([false,true])('awards once on the exact hour, live answer %s, and reopens only then', async live => {
  const d = await district(pool);
  const {s,a,b,bodyId,post,actorId,shipId} = d;
  const lastDay = (await d.census())!.pop_as_of;
  const {id,touch} = await d.first(live);
  const at = (h: number) => groundTime(touch,h,config.TIME_SCALE);
  const floor = live ? COMBAT.occupationHours : GROUND.absentHours;
  expect(await d.ship()).toMatchObject({settlers:0,ground_party:null,vehicle_containers:0});
  expect(await d.ship(actorId)).toMatchObject({status:'docked',docked_body_id:bodyId});
  const state = (await d.state(id))!;
  expect(state.battle).toMatchObject({earliest:floor,hour:0});
  expect(partySize(state.battle.attacker)).toBe(114);
  expect(state.battle.reserve).toBeUndefined();
  const works = () => s.row('SELECT status,ground_stop,ground_reopens_at FROM buildings WHERE id=$1',[post]);
  expect(await works()).toMatchObject({status:'occupied',ground_stop:id,ground_reopens_at:null});
  const later = {action:'defend' as const,operationId:id,version:live ? 1 : 0,instructions:ordered(0)};
  await d.order(later,touch,b);
  await expect(d.order(later,touch,b)).rejects.toMatchObject({code:'not_available'});
  await expect(d.order({...later,version:later.version+1},at(1),b)).rejects.toMatchObject({code:'not_available'});
  for (let h=1; h<floor; h++) {
    if (h === COMBAT.occupationHours) await s.edge('combat_operation',{id});
    const edge = await s.edge('ground_hour',{id,hour:h});
    expect(edge.dueAt.getTime()).toBe(at(h));
    if (h===1) await s.apply(edge);
    expect((await d.state(id))!.battle.hour).toBe(h);
    expect((await d.census())!.pop_as_of).toEqual(lastDay);
  }
  if (live) await s.edge('combat_operation',{id});
  expect((await d.census())!.owner_id).toBe(b);
  expect((await d.state(id))!.next_at.getTime()).toBe(at(floor));
  const edge = await s.edge('ground_hour',{id,hour:floor});
  await s.apply(edge);
  const outcome = (await d.state(id))!;
  expect(outcome).toMatchObject({phase:'taken',next_at:null,ended_at:new Date(at(floor))});
  const colony = (await d.census())!;
  expect(colony.owner_id).toBe(a);
  expect(colony.population).toBeCloseTo(5114);
  expect(colony.trades.active.soldier).toBe(814);
  for (const p of ['forged','vess']) expect(colony.peoples[p].actives).toBe(900+state.battle.attacker.people[p]);
  expect(await s.count('SELECT FROM combat_operations WHERE id=$1',[id])).toBe(0);
  expect(await s.count("SELECT FROM events WHERE kind='ground_hour' AND payload->>'id'=$1 AND processed_at IS NULL",[id])).toBe(0);
  const gold = (await s.row(`SELECT s.amount_t,c.tons FROM planet_stock s JOIN exchange_claims c
      USING(body_id,resource) WHERE s.body_id=$1 AND s.resource='gold' AND c.player_id=$2 AND c.reason='plunder'`,[bodyId,b]))!;
  expect(gold.amount_t+gold.tons).toBeCloseTo(123.456,8);
  expect(gold.amount_t).toBeCloseTo(123.456*COMBAT.plunderFraction,8);
  for (const who of [a,b]) {
    const reports = (await combatReports(pool,who)).filter(r => r.incident===id && r.kind==='ground');
    for (const title of ['Party ashore','Site taken','Ground threshold reached','World taken']) {
      const match = reports.filter(r => r.title.startsWith(title));
      expect(match).toHaveLength(1);
      expect(match[0]!.french!.title).not.toBe(match[0]!.title);
    }
  }
  expect(await works()).toMatchObject({status:'occupied',ground_stop:null,ground_reopens_at:new Date(at(floor+GROUND.restart))});
  const reopen = await s.edge('ground_reopen',{id});
  await s.apply(reopen);
  expect(await works()).toMatchObject({status:'active',ground_stop:null,ground_reopens_at:null});
  await expect(d.order({action:'withdraw',operationId:id,version:0},at(floor+7))).rejects.toMatchObject({code:'not_found'});
}, 60_000);

it('closes the live district and releases the same staff immediately on withdrawal', async () => {
  const d = await district(pool,true);
  const {s,b,bodyId} = d;
  await s.npc(b,bodyId);
  const building = await s.building(bodyId,'military_district',2);
  const staff = () => s.row('SELECT status,workforce FROM buildings WHERE id=$1',[building]);
  const before = await staff();
  expect(await hasMilitaryAuthority(pool,b)).toBe(true);
  const {id,touch} = await d.first();
  expect(await staff()).toEqual({...before,status:'occupied'});
  expect(await hasMilitaryAuthority(pool,b)).toBe(false);
  await d.order({action:'withdraw',operationId:id,version:0},touch);
  expect(await staff()).toEqual(before);
  expect(await hasMilitaryAuthority(pool,b)).toBe(true);
});

it('settles a posted party and waiting relief once on retreat, including the fresh local reserve', async () => {
  const d = await district(pool);
  const {s,a,b,bodyId,post} = d;
  await d.order({action:'standing',bodyId,version:0,instructions:ordered(31,[post])},s.now,b);
  const {id,touch} = await d.first();
  expect((await d.census())!.population).toBe(4969);
  const extra = await d.civil('Wave');
  const partyId = await d.load(extra,15,id,touch);
  const now = await d.fly(extra,touch);
  // Advance any intervening hours in this theatre at their own timestamps.
  while ((await d.state(id))!.next_at.getTime() <= now) await s.edge('ground_hour',{id});
  const approach = {action:'relieve' as const,operationId:id,version:0,shipId:extra,partyId};
  await d.order(approach,now);
  await expect(d.order(approach,now)).rejects.toMatchObject({code:'not_available'});
  const arrival = await s.edge('ground_descent',{id});
  const at = arrival.dueAt.getTime();
  const waiting = (await s.row("SELECT * FROM ground_landings WHERE operation_id=$1 AND phase='waiting'",[id]))!;
  expect(partySize(waiting.manifest.aboard)).toBe(15);
  expect((await d.ship(extra))!.settlers).toBe(0);
  const current = (await d.state(id))!.battle;
  const pending = await s.edge('ground_hour',{id},false);
  await pool.query('UPDATE bodies SET population=population+5 WHERE id=$1',[bodyId]);
  const before = (await d.census())!.population;
  await d.order({action:'withdraw',operationId:id,version:1},at,a);
  await s.apply(pending);
  await s.apply(arrival);
  expect((await d.state(id))!.phase).toBe('cancelled');
  expect((await d.census())!.population).toBe(before+partySize(current.attacker)+partySize(current.defender)+15);
  expect((await d.census())!.owner_id).toBe(b);
  expect(await s.count('SELECT FROM buildings WHERE body_id=$1 AND ground_stop IS NOT NULL',[bodyId])).toBe(0);
  expect(await s.count('SELECT FROM exchange_claims WHERE body_id=$1',[bodyId])).toBe(0);
  expect(await s.count("SELECT FROM ground_landings WHERE operation_id=$1 AND phase='ashore'",[id])).toBe(2);
  expect((await d.ship(d.actorId))!.status).toBe('hovering');
});

it('admits relief on the exact posting edge, once, even when the hour was enqueued first', async () => {
  const d = await district(pool);
  const {s} = d;
  const {id,touch} = await d.first();
  const extra = await d.civil('Relief');
  const partyId = await d.load(extra,15,id,touch);
  const arrived = await d.fly(extra,touch);
  const delay = gameHoursMs(COMBAT.roundSeconds / 3600);
  while ((await d.state(id))!.next_at.getTime() < arrived+delay) await s.edge('ground_hour',{id});
  const old = (await d.state(id))!;
  const at = old.next_at.getTime();
  const n = (await d.ship(extra))!.settlers;
  expect(n).toBeGreaterThan(0);
  await d.order({action:'relieve',operationId:id,shipId:extra,partyId,version:0},at-delay);
  const order = {action:'priorities' as const,operationId:id,version:1,priority:[]};
  await expect(d.order(order,at)).rejects.toMatchObject({code:'not_available'});
  const hour = await s.edge('ground_hour',{id});
  expect((await d.state(id))!.battle.hour).toBe(old.battle.hour);
  const arrival = await s.edge('ground_descent',{id});
  expect(arrival.dueAt).toEqual(hour.dueAt);
  await s.apply(arrival);
  expect(await d.ship(extra)).toMatchObject({settlers:0,ground_party:null,vehicle_containers:0});
  expect((await s.edge('ground_hour',{id})).dueAt).toEqual(hour.dueAt);
  await s.apply(hour);
  const now = (await d.state(id))!;
  expect(now.battle.hour).toBe(old.battle.hour+1);
  expect(partySize(now.battle.attacker)).toBe(partySize(old.battle.attacker)+n);
  expect(await s.count("SELECT FROM ground_landings WHERE operation_id=$1 AND phase='ashore'",[id])).toBe(2);
  expect(await s.count("SELECT FROM events WHERE kind='ground_hour' AND processed_at IS NULL AND payload->>'id'=$1",[id])).toBe(1);
});

it.each([true,false])('leaves no army on a dead world or duplicate survivors after a local loss, total %s', async total => {
  const d = await district(pool);
  const {s,bodyId,b} = d;
  await d.order({action:'standing',bodyId,version:0,instructions:ordered(20)},s.now,b);
  const {id,touch} = await d.first();
  const pending = await s.edge('ground_hour',{id},false);
  const {battle} = (await d.state(id))!;
  await combatTransaction(pool,async c => {
    if (!total) await c.query("UPDATE bodies SET peoples='{}' WHERE id=$1",[bodyId]);
    const snap = (await recomputePlanetRates(c,bodyId,touch))!;
    if (total) await extinguishPlanet(c,snap,touch);
    else await losePeoples(c,snap,['human'],touch);
  });
  const result = await d.census();
  if (total) {
    expect(result).toMatchObject({owner_id:null,population:0});
    const {battle:finished} = (await d.state(id))!;
    expect(partySize(finished.attackDead)).toBe(114);
    expect(partySize(finished.defenceDead)).toBe(20);
    const counters = (await s.row('SELECT demo_counters FROM bodies WHERE id=$1',[bodyId]))!.demo_counters;
    expect(counters.deaths.actives).toBe(4530+114);
  } else {
    const alive = [battle.attacker,battle.defender].reduce((n,p) => n+p.people.vess+p.people.forged,0);
    expect(alive).toBeGreaterThan(0);
    expect(result).toMatchObject({owner_id:b,population:alive});
  }
  expect((await d.state(id))!.phase).toBe('cancelled');
  await s.apply(pending);
  expect(await d.census()).toEqual(result);
});

it.each([true,false])('shares one real shot between a raid and a relief, raid first %s', async raidFirst => {
  const d = await district(pool);
  const {s,a,b,bodyId} = d;
  const {id,touch} = await d.first();
  const extra = await d.civil('Wave');
  const partyId = await d.load(extra,15,id,touch);
  const now = await d.fly(extra,touch);
  while ((await d.state(id))!.next_at.getTime() <= now) await s.edge('ground_hour',{id});
  const raider = await s.ship(a,'Escort',{hover:bodyId});
  // A new gun can fire, but cannot add a site or change a frozen link.
  const gun = await s.unit(b,bodyId,'turret_light',1,true);
  const quantity = async () => (await s.row(
    "SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'",[bodyId]))!.amount_t;
  const before = await quantity();
  const raid = () => s.order(a,{action:'raid',bodyId,shipIds:[raider]},now);
  const relief = () => d.order({action:'relieve',shipId:extra,partyId,operationId:id,version:0},now);
  if (raidFirst) { await raid(); await relief(); } else { await relief(); await raid(); }
  const fire = () => s.nextRound(raider);
  const fly = () => s.edge('ground_descent',{id,step:0});
  const first = await (raidFirst ? fire() : fly());
  const second = await (raidFirst ? fly() : fire());
  expect(first.dueAt).toEqual(second.dueAt);
  expect(before-await quantity()).toBeCloseTo(shotCost('turret_light',1).ore,8);
  expect((await d.state(id))!.fired[gun]).toBe(first.dueAt.getTime());
  const hits = (await combatReports(pool,b)).flatMap(r => r.hits).filter(h =>
    h.replay?.from.kind==='unit' && h.replay.from.ownId===gun);
  expect(hits).toHaveLength(1);
  expect(hits[0]!.target).toBe(raidFirst ? 'Escort' : 'Wave');
});

it('can win a site back and keeps casualties, failed control and new buildings separate', async () => {
  const d = await district(pool);
  const {s,b,bodyId,post,actorId,shipId} = d;
  const draft = {...d.draft(),trades:tradeCounts({soldier:40,medic:40},120)};
  const r = review(await d.order({action:'review',draft}));
  const partyId = accepted(await d.order({action:'confirm',shipId,reviewId:r.reviewId})).partyId!;
  const at = await d.fly();
  const id = accepted(await d.order({action:'land',actorId,bodyId,shipId,partyId,priority:[]},at)).operationId!;
  await s.edge('ground_descent',{id});
  await s.building(bodyId,'warehouse');
  const site = async () => (await s.row('SELECT post FROM ground_sites WHERE operation_id=$1 AND building_id=$2',[id,post]))!.post;
  for (let h=0; h<12 && (await site()).control < GROUND.threshold; h++) await s.edge('ground_hour',{id});
  expect((await site()).control).toBeGreaterThanOrEqual(GROUND.threshold);
  expect(await s.count('SELECT FROM ground_sites WHERE operation_id=$1',[id])).toBe(1);
  const now = (await d.state(id))!.next_at.getTime()-1;
  await d.order({action:'defend',operationId:id,version:0,instructions:ordered(80,[post])},now,b);
  for (let h=0; h<9; h++) await s.edge('ground_hour',{id});
  expect((await site()).control).toBeLessThan(GROUND.threshold);
  expect((await site()).attackLost).toBeGreaterThan(0);
  expect((await combatReports(pool,b)).some(r => r.french?.title.startsWith('Bâtiment repris'))).toBe(true);
  await pool.query('DELETE FROM buildings WHERE id=$1',[post]);
  await s.edge('ground_hour',{id});
  expect((await d.state(id))!.phase).toBe('cancelled');
  expect((await d.census())!.owner_id).toBe(b);
  expect((await site()).attackLost).toBeGreaterThan(0);
  expect(await site()).toMatchObject({control:0,restart:0,idle:false});
  expect(await s.count('SELECT FROM ground_sites WHERE operation_id=$1 AND NOT destroyed',[id])).toBe(0);
});

it.each([true,false])('requires a new clearance at the exact award of a bare hold, clear %s', async clear => {
  const d = await district(pool,true);
  const {id} = await d.first(true);
  const {s,bodyId,a,b} = d;
  for (let i=1;i<COMBAT.occupationHours;i++) await s.edge('ground_hour',{id});
  await s.edge('combat_operation',{id});
  if (!clear) await s.unit(b,bodyId,'turret_light',1,true);
  await s.edge('ground_hour',{id});
  expect((await d.state(id))!.phase).toBe(clear ? 'taken' : 'repelled');
  expect((await d.census())!.owner_id).toBe(clear ? a : b);
});

it('keeps the opposed site until hour 120, then frees it without discarding either roll', async () => {
  const d = await district(pool);
  const {s,b,bodyId} = d;
  await d.order({action:'standing',bodyId,version:0,instructions:ordered(120)},s.now,b);
  const {id} = await d.first();
  for (let i=1;i<GROUND.hours;i++) await s.edge('ground_hour',{id});
  expect((await d.state(id))!.phase).toBe('fighting');
  const edge = await s.edge('ground_hour',{id,hour:GROUND.hours});
  await s.apply(edge);
  const state = (await d.state(id))!;
  expect(state.phase).toBe('repelled');
  const {attackDead,defenceDead} = state.battle;
  expect((await d.census())!.population).toBe(5114-partySize(attackDead)-partySize(defenceDead));
  expect(await s.count('SELECT FROM buildings WHERE body_id=$1 AND ground_stop IS NOT NULL',[bodyId])).toBe(0);
  expect((await s.row('SELECT post FROM ground_sites WHERE operation_id=$1',[id]))!.post.control).toBe(0);
}, 90_000);

it('stops a paid class while its own block is contested and resumes only what remains', async () => {
  const d = await district(pool,true);
  const {s,bodyId} = d;
  await s.building(bodyId,'residential');
  const target = {civilian:90,engineer:10,medic:0,soldier:0,official:0};
  await pool.query('UPDATE bodies SET trades=$2,pop_as_of=$3 WHERE id=$1',
    [bodyId,{target},new Date(s.now-gameHoursMs(24))]);
  const school = async () => (await s.row("SELECT config->'school' AS course FROM bodies WHERE id=$1",[bodyId]))!.course;
  await combatTransaction(pool,c => recomputePlanetRates(c,bodyId,s.now));
  await s.edge('pop_daily',{bodyId});
  expect(await school()).toMatchObject({state:'running',doneMs:0});
  const {id} = await d.first();
  const paid = await school();
  expect(paid.state).toBe('suspended');
  expect(paid.doneMs).toBeGreaterThan(0);
  const hour = await s.edge('ground_hour',{id,hour:1});
  expect(await school()).toMatchObject({state:'suspended',doneMs:paid.doneMs});
  await d.order({action:'withdraw',operationId:id,version:0},hour.dueAt.getTime());
  expect(await school()).toMatchObject({state:'running',doneMs:paid.doneMs});
});
