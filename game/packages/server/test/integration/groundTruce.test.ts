/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.3–6 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { partySize } from '@atg/shared';
import { config } from '../../src/config.js';
import { moveShip } from '../../src/services/ships.js';
import { combatTransaction } from '../../src/services/combatRules.js';
import { localTruce } from '../../src/services/groundTruce.js';
import { watchGarrison } from '../../src/services/combatWatch.js';
import { createTestPool } from './helpers.js';
import { ordered, review } from './groundFixtures.js';
import { opposed } from './leafletFixtures.js';

let pool:pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const blocked = {code:'not_available'};

it('needs the best awake diplomat on this M throughout and spends the offer even if that hero dies', async () => {
  const d = await opposed(pool,'accept',false);
  const {s,a,b,id,at,actorId,front} = d;
  await d.until(36);
  await pool.query("UPDATE npcs SET role='diplomat' WHERE bound_host_id=$1",[d.shipId]);
  const { rows } = await pool.query("SELECT id FROM npcs WHERE bound_host_id=$1 ORDER BY id",[actorId]);
  const [first,best] = rows.map(r => r.id);
  await pool.query("UPDATE npcs SET owner_id=$1,role='diplomat' WHERE id=$2",[b,first]);
  await expect(d.offer()).rejects.toMatchObject(blocked);
  await pool.query('UPDATE npcs SET owner_id=$1 WHERE id=$2',[a,first]);
  await pool.query("UPDATE npcs SET role='diplomat',rarity='legendary' WHERE id=$1",[best]);
  await d.offer();
  const before = await front();
  expect(before.leaflet_envoy).toBe(best);
  await pool.query('DELETE FROM npcs WHERE id=$1',[best]);
  await s.npc(a,actorId,'ship','pilot');
  await expect(d.answer('accept',at(36)+1)).rejects.toMatchObject(blocked);
  await d.until(37);
  expect(await front()).toMatchObject({phase:'fighting',leaflet_phase:'refused',leaflet_envoy:best,
    battle:{ ...before.battle,hour:37 }});
  expect(await s.row('SELECT owner_id FROM npcs WHERE id=$1',[first])).toEqual({owner_id:a});
  await expect(d.offer(at(37)+1,2)).rejects.toMatchObject(blocked);
  await d.order({ action:'withdraw',operationId:id,version:2 },at(37)+2);
},90_000);

it('prevents fire, boarding, raids, live calls and re-entry, then wakes watches without replaying missed fire', async () => {
  const d = await opposed(pool);
  const {s,id,bodyId,a,b,at} = d;
  await d.until(36);
  const now = at(36)+1;
  const escort = await s.ship(a,'Escort',{ hover:bodyId });
  const guard = await s.ship(b,'Guard',{ hover:bodyId });
  const empty = await s.ship(b,'Empty',{ category:'cargo',hover:bodyId,crew:0 });
  const gun = await s.unit(b,bodyId,'turret_light',1,true);
  await pool.query("UPDATE ground_units SET posture='all' WHERE id=$1",[gun]);
  const ore = async () => (await s.row("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'",[bodyId]))!.amount_t;
  const stock = await ore();
  await d.offer(now);
  // A delayed contact keeps the date of the encounter, on both sides
  // of the signature, including while the question is still open.
  const held = async (time:number) => (await localTruce(pool,time,[],bodyId))(a,b);
  expect(await held(now-1)).toBe(false);
  expect(await held(now)).toBe(true);
  const current = {operationId:id,version:1};
  await expect(d.order({action:'priorities',...current,priority:[]},now)).rejects.toMatchObject(blocked);
  await expect(d.order({action:'defend',...current,instructions:ordered(20)},now,b)).rejects.toMatchObject(blocked);
  await expect(d.order({action:'review',draft:d.draft(d.shipId,15,id)},now)).rejects.toMatchObject(blocked);
  await expect(d.order({action:'withdraw',...current},now)).rejects.toMatchObject(blocked);
  await expect(s.order(a,{action:'raid',bodyId,shipIds:[escort]},now)).rejects.toMatchObject(blocked);
  await expect(s.order(a,{action:'attack',shipIds:[escort],targetId:guard},now)).rejects.toMatchObject(blocked);
  await expect(s.order(b,{action:'attack',shipIds:[guard],targetId:escort},now)).rejects.toMatchObject(blocked);
  await expect(s.order(a,{action:'board',shipId:escort,targetId:empty},now)).rejects.toMatchObject(blocked);
  await expect(s.order(b,{action:'unit_fire',bodyId,unitId:gun,targetId:escort},now)).rejects.toMatchObject({code:'forbidden'});
  await combatTransaction(pool,c => watchGarrison(c,bodyId,now));
  const contact = await s.edge('combat_contact',{unit:gun,target:escort});
  expect(await ore()).toBe(stock);
  expect(await s.count('SELECT FROM combat_engagements WHERE body_id=$1',[bodyId])).toBe(0);
  expect(await s.count('SELECT FROM combat_participants WHERE ship_id=ANY($1::uuid[])',[[escort,guard]])).toBe(0);
  await d.answer('refuse',now+1);
  expect(await held(now-1)).toBe(false);
  expect(await held(now)).toBe(true);
  expect(await held(now+1)).toBe(false);
  await s.apply(contact);
  expect(await s.count('SELECT FROM combat_engagements WHERE body_id=$1',[bodyId])).toBe(0);
  const currentWatch = await s.edge('combat_contact',{unit:gun,target:escort});
  expect(currentWatch.dueAt.getTime()).toBe(now+1);
  await s.nextRound(escort);
  expect(await ore()).toBeLessThan(stock);
},90_000);

it('never pauses an existing raid to save a ship', async () => {
  const d = await opposed(pool);
  const {s,bodyId,a,b,at} = d;
  await d.until(36);
  const raider = await s.ship(a,'Assailant',{hover:bodyId});
  await s.unit(b,bodyId,'turret_light',1,true);
  await s.order(a,{action:'raid',bodyId,shipIds:[raider]},at(36));
  await expect(d.offer(at(36)+1)).rejects.toMatchObject(blocked);
  expect((await d.front()).leaflet_phase).toBeNull();
  await s.nextRound(raider);
  expect((await d.front()).last_fire_at).not.toBeNull();
},90_000);

it('finishes a committed descent first, counts its waiting crew once and admits no later party',async () => {
  const d = await opposed(pool);
  const {s,id,a,at,until} = d;
  const extra = await d.civil('Wave');
  const partyId = await d.load(extra,15,id,at(0));
  const arrived = await d.fly(extra,at(0));
  expect(arrived).toBeLessThan(at(36));
  await until(36);
  await d.order({action:'relieve',operationId:id,shipId:extra,partyId,version:0},at(36));
  await expect(d.offer(at(36)+1,1)).rejects.toMatchObject(blocked);
  const descent = await s.edge('ground_descent',{id});
  const landed = descent.dueAt.getTime();
  const waiting = (await s.row("SELECT manifest FROM ground_landings WHERE operation_id=$1 AND phase='waiting'",[id]))!;
  const before = (await d.front()).battle;
  const local = (await d.census())!.population;
  await d.offer(landed,1);
  await d.answer('accept',landed+1);
  await s.apply(descent);
  const n = partySize(waiting.manifest.aboard);
  expect((await d.census())!.population).toBeCloseTo(local + partySize(before.attacker) + partySize(before.defender) + n);
  expect((await d.census())!.owner_id).toBe(a);
  expect(await s.count("SELECT FROM ground_landings WHERE operation_id=$1 AND phase='ashore'",[id])).toBe(2);
},90_000);

it('lets a flight land in orbit but refuses its descent and a previous port review even after refusal',async () => {
  const d = await opposed(pool);
  const {s,a,id,bodyId,at} = d;
  await d.until(36);
  const extra = await d.civil('Wave'), next = await d.civil('Spare');
  const partyId = await d.load(extra,15,id,at(36));
  const pending = review(await d.order({action:'review',draft:d.draft(next,12,id)},at(36)));
  await moveShip(pool,a,extra,{bodyId},{nowMs:at(36),timeScale:config.TIME_SCALE});
  const arrival = await s.edge('ship_arrival',{shipId:extra},false);
  expect(arrival.dueAt.getTime()).toBeGreaterThan(at(36)+1);
  expect(arrival.dueAt.getTime()).toBeLessThan(at(59));
  await d.offer(at(36)+1);
  const sign = {action:'confirm' as const,shipId:next,reviewId:pending.reviewId};
  await expect(d.order(sign,at(36)+2)).rejects.toMatchObject(blocked);
  const delay = Math.floor((arrival.dueAt.getTime()-at(36))*config.TIME_SCALE/3_600_000);
  await d.until(36+delay);
  await s.apply(arrival);
  await d.until(59);
  const wave = {action:'relieve' as const,shipId:extra,partyId,operationId:id};
  await expect(d.order({...wave,version:1},at(59))).rejects.toMatchObject(blocked);
  await d.answer('refuse',at(59)+1);
  await expect(d.order({...wave,version:2},at(59)+2)).rejects.toMatchObject(blocked);
  await expect(d.order(sign,at(59)+2)).rejects.toMatchObject(blocked);
  expect(await d.ship(extra)).toMatchObject({status:'hovering',hover_body_id:bodyId,ground_party:{id:partyId}});
  expect(await d.ship(next)).toMatchObject({status:'docked',ground_party:null});
  expect(await s.count('SELECT FROM ground_landings WHERE operation_id=$1',[id])).toBe(1);
},120_000);

it('leaves other captains free to fight here and both signers free to fight elsewhere',async () => {
  const d = await opposed(pool);
  const {s,a,b,bodyId,spare,at} = d;
  await d.until(36);
  await d.offer();
  const visitor = await s.player('South Star');
  const escort = await s.ship(a,'Escort',{hover:bodyId});
  const third = await s.ship(visitor,'Visitor',{hover:bodyId,hp:180});
  const patrol = await s.ship(a,'Patrol',{hover:spare,dx:20});
  const post = await s.ship(b,'Post',{hover:spare,dx:20,hp:180});
  for (const [source,targetId] of [[escort,third],[patrol,post]] as const) {
    await s.order(a,{action:'attack',shipIds:[source],targetId},at(36)+1);
    await s.nextRound(source);
    expect((await d.ship(targetId))!.hull_hp).toBeLessThan(180);
    expect((await d.front()).leaflet_phase).toBe('offered');
  }
  expect(await s.count("SELECT FROM combat_reports WHERE player_id=$1 AND kind='ground'",[visitor])).toBe(0);
},90_000);

it.each(['refused','withdrawn','surrendered'] as const)('checks each current patrol once after talks end as %s',async phase => {
  const d = await opposed(pool);
  const {s,a,b,bodyId,at} = d;
  await d.until(36);
  const ships = [await s.ship(a,'Watch',{hover:bodyId}),await s.ship(b,'Patrol',{hover:bodyId})];
  await pool.query("UPDATE ships SET combat_posture='all' WHERE id=ANY($1::uuid[])",[ships]);
  await d.offer();
  const end = at(36)+2;
  if (phase === 'withdrawn') {
    await d.answer('counter',end-1);
    await d.answer('accept',end,2,a);
  } else await d.answer(phase === 'surrendered' ? 'accept' : 'refuse',end);
  expect((await d.front()).leaflet_phase).toBe(phase);
  for (const [watcher,target] of [[ships[0],ships[1]],[ships[1],ships[0]]]) {
    expect(await s.count(`SELECT FROM events WHERE processed_at IS NULL AND kind='combat_contact'
      AND payload->>'watcher'=$1 AND payload->>'target'=$2 AND due_at=$3`,[watcher,target,new Date(end)])).toBe(1);
  }
},90_000);
