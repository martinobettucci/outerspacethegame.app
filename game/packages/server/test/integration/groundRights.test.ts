/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.5–6 | docs/DAT.md §14.222 */
/** @spec docs/BACKLOG.md#O4-23 | docs/DAT.md §14.166 | docs/SCHEMA.md §155
 * @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§1, 5, 29–30 | docs/DESIGN_GUIDE.md §4.4 | docs/MANUAL_PLAN.md §10.146 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { partySize } from '@atg/shared';
import { combatReports } from '../../src/services/combatReports.js';
import { createTestPool } from './helpers.js';
import { district, type District } from './groundFixtures.js';
import { opposed } from './leafletFixtures.js';

let pool: pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });

const guards = ['last','bond','grace','sanctuary','shield','authority','overdue'] as const;
type Guard = typeof guards[number] | 'truce' | 'war' | 'peace' | 'actor' | 'title';

async function change(d: District, key: Guard, at: number) {
  const {s,a,b,spare,bodyId,actorId,authority} = d;
  switch (key) {
    case 'last': return pool.query('UPDATE bodies SET owner_id=NULL WHERE id=$1',[spare]);
    case 'bond': return pool.query('UPDATE bodies SET is_starter=true,account_bound_until=$2 WHERE id=$1',
      [bodyId,new Date(at+86_400_000)]);
    case 'grace': return pool.query('UPDATE bodies SET colonized_at=$2 WHERE id=$1',[bodyId,new Date(at)]);
    case 'sanctuary':
      await s.building(bodyId,'diplomatic_district',3);
      return s.npc(b,bodyId,'planet','diplomat');
    case 'shield':
      await pool.query('UPDATE players SET created_at=$2,shield_voided_at=NULL WHERE id=$1',[b,new Date(at)]);
      return pool.query('UPDATE bodies SET is_starter=true WHERE id=$1',[spare]);
    case 'overdue': return pool.query(`UPDATE ships SET survival_as_of=$2,
      survival_watch='{"human":3,"forged":0,"vess":0}',survival='{"food_2":0,"water":0}' WHERE id=$1`,
    [actorId,new Date(at-1_000)]);
    case 'authority': return pool.query('DELETE FROM buildings WHERE id=$1',[authority]);
    case 'truce': return pool.query(`INSERT INTO hostilities(player_a,player_b,begun_at,truce_by)
       VALUES(least($1::uuid,$2::uuid),greatest($1::uuid,$2::uuid),$3,$2)`,[a,b,new Date(at)]);
    case 'war': return pool.query('UPDATE hostilities SET begun_at=$2 WHERE $1 IN (player_a,player_b)',[a,new Date(at)]);
    case 'peace': return pool.query('DELETE FROM hostilities WHERE $1 IN (player_a,player_b)',[a]);
    case 'actor': return pool.query('DELETE FROM ships WHERE id=$1',[actorId]);
    case 'title': return pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1',[bodyId,await s.player('Other')]);
  }
}

it.each([...guards,'truce'] as const)('leaves the ship, party and world in place on %s at the order', async key => {
  const d = await district(pool);
  const {s,shipId,actorId,bodyId} = d;
  const partyId = await d.load(), at = await d.fly();
  await change(d,key,at);
  const ship = await d.ship(), site = await d.census();
  await expect(d.order({action:'land',shipId,actorId,bodyId,partyId,priority:[]},at))
    .rejects.toMatchObject({code:'not_available'});
  expect(await d.ship()).toEqual(ship);
  expect(await d.census()).toEqual(site);
  expect(await d.ship(actorId)).toMatchObject({status:'hovering',hover_body_id:bodyId});
  expect(await s.count('SELECT FROM ground_operations WHERE body_id=$1',[bodyId])).toBe(0);
  expect(await s.count('SELECT FROM hostilities WHERE $1 IN (player_a,player_b) AND truce_by IS NULL',[d.a])).toBe(0);
});

it.each([...guards,'war','peace','actor','title'] as const)('rechecks %s at the winning edge and settles without title', async key => {
  const d = await district(pool);
  const {s,a,bodyId,post} = d;
  const {id} = await d.first(true);
  for (let h=1; h<24; h++) await s.edge('ground_hour',{id});
  const edge = await s.edge('ground_hour',{id,hour:24},false);
  await change(d,key,edge.dueAt.getTime());
  await s.apply(edge);
  await s.apply(edge);
  const after = await d.census();
  expect(after!.owner_id).not.toBe(a);
  expect(after!.population).toBe(5114);
  expect((await d.state(id))!.phase).toBe('cancelled');
  expect(await s.count('SELECT FROM buildings WHERE id=$1 AND ground_stop IS NOT NULL',[post])).toBe(0);
  expect(await s.count('SELECT FROM exchange_claims WHERE body_id=$1',[bodyId])).toBe(0);
  expect(await s.count('SELECT FROM combat_operations WHERE id=$1',[id])).toBe(0);
}, 60_000);

it.each(['unprepared','wreck','orbit'] as const)('settles the real carrier on %s before the first post', async key => {
  const d = await district(pool);
  const {s,a,b,bodyId,shipId} = d;
  await s.unit(b,bodyId,'turret_light',1,true);
  const partyId = await d.load();
  const at = await d.fly();
  if (key === 'unprepared') await pool.query("UPDATE ships SET upgrades='{}' WHERE id=$1",[shipId]);
  if (key === 'wreck') await pool.query('UPDATE ships SET hull_hp=1 WHERE id=$1',[shipId]);
  if (key === 'orbit') await s.ship(b,'Guard',{hover:bodyId});
  const result = await d.order({action:'land',actorId:d.actorId,shipId,partyId,bodyId,priority:[]},at);
  if (!('accepted' in result)) throw new Error('Expected landing');
  const id = result.operationId!;
  const edge = await s.edge('ground_descent',{id});
  await s.apply(edge);
  expect((await d.state(id))!.phase).toBe('cancelled');
  expect(await s.count('SELECT FROM ground_sites WHERE operation_id=$1',[id])).toBe(0);
  expect((await d.census())!.population).toBe(5000);
  const reports = (await combatReports(pool,a)).filter(r => r.incident===id && r.hits.length);
  if (key==='wreck') {
    expect(await d.ship()).toBeUndefined();
    expect(reports).toHaveLength(1);
  } else {
    expect(partySize((await d.ship())!.ground_party.aboard)).toBe(114);
    expect(reports).toHaveLength(0);
  }
  expect((await d.ship(d.actorId))!.status).toBe('hovering');
});

it('treats a new siege as an interruption before touchdown and leaves the Civil undamaged', async () => {
  const d = await district(pool);
  const {s,a,b,bodyId} = d;
  await s.unit(b,bodyId,'turret_light',1,true);
  const {operationId:id,at} = await d.start();
  const hp = (await d.ship())!.hull_hp;
  const escort = await s.ship(a,'Escort',{hover:bodyId});
  await s.order(a,{action:'raid',bodyId,shipIds:[escort]},at);
  await s.edge('ground_descent',{id});
  expect((await d.state(id))!.phase).toBe('cancelled');
  expect(await d.ship()).toMatchObject({settlers:114,hull_hp:hp});
});

it.each([...guards,'war','peace','actor','title'] as const)('voids a signed truce on %s without losing either roll', async key => {
  const d = await opposed(pool,'accept');
  const {s,a,id,bodyId,at,until} = d;
  await until(36);
  await d.offer();
  const before = (await d.front()).battle;
  const local = (await d.census())!.population;
  await change(d,key,at(36)+1);
  await expect(d.answer('accept',at(36)+2)).rejects.toMatchObject({code:'not_available'});
  const edge = await s.edge('ground_hour',{id,hour:37});
  await s.apply(edge);
  expect(await d.front()).toMatchObject({phase:'cancelled',leaflet_phase:'void',next_at:null});
  const world = (await d.census())!;
  expect(world.owner_id).not.toBe(a);
  expect(world.population).toBeCloseTo(local + partySize(before.attacker) + partySize(before.defender));
  expect(await s.count('SELECT FROM exchange_claims WHERE body_id=$1',[bodyId])).toBe(0);
  expect(await s.count('SELECT FROM combat_operations WHERE id=$1',[id])).toBe(0);
},90_000);

it('keeps both sovereigns referenced and distinguishes logout from deletion while a reply is due', async () => {
  const d = await opposed(pool);
  const {s,a,b,id,at} = d;
  await d.until(36);
  await d.offer();
  for (const owner of [a,b]) {
    expect(await s.count('SELECT FROM sessions WHERE player_id=$1',[owner])).toBe(0);
    await expect(pool.query('DELETE FROM players WHERE id=$1',[owner])).rejects.toMatchObject({code:'23503'});
  }
  expect(await d.front()).toMatchObject({id,leaflet_phase:'offered',next_at:new Date(at(37))});
  await d.until(60);
  expect(await d.front()).toMatchObject({leaflet_phase:'refused',phase:'fighting'});
  expect((await d.census())!.owner_id).toBe(b);
},120_000);
