/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
/** @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.3–6 | docs/DAT.md §14.222 | docs/SCHEMA.md §172 */
import type pg from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { COMBAT, GROUND, LEAFLET, partySize } from '@atg/shared';
import { config } from '../../src/config.js';
import { combatReports } from '../../src/services/combatReports.js';
import { retrieveShip, undockShip } from '../../src/services/ships.js';
import { enqueue } from '../../src/sim/events.js';
import { createTestPool } from './helpers.js';
import { ordered } from './groundFixtures.js';
import { opposed } from './leafletFixtures.js';

let pool:pg.Pool;
beforeAll(async () => { pool = await createTestPool(); });
afterAll(async () => { await pool.end(); });
const first = LEAFLET.first, due = first + LEAFLET.hours;
const blocked = {code:'not_available'};

it('uses the private answer once, keeps a reserve ship for a real exit and divides everything else', async () => {
  const d = await opposed(pool,'accept');
  const {s,a,b,bodyId,actorId,officer,id,at,until,front} = d;
  await until(first-1);
  await expect(d.offer(at(first)-1)).rejects.toMatchObject(blocked);
  await until(first);
  const before = (await front()).battle;
  const site = async () => (await s.row('SELECT post FROM ground_sites WHERE operation_id=$1',[id]))!.post;
  const initial = await site(), population = (await d.census())!.population;
  const cargo = { category:'cargo',size:'s',dock:bodyId,status:'warehoused',crew:1,cargo:{ore:2} } as const;
  const [escape,prize] = [await s.ship(b,'Light',cargo),await s.ship(b,'Dusk',cargo)].sort() as [string,string];
  const third = await s.player('Visitor');
  const guest = await s.ship(third,'Visitor',cargo);
  const quay = await s.ship(b,'Quay',{category:'cargo',size:'s',dock:bodyId});
  const governor = await s.npc(b,bodyId);
  const battery = await s.unit(b,bodyId,'turret_light',1,true);
  await enqueue(pool,'ship_retrieved',new Date(at(due+2)),{shipId:escape,bodyId,ownerId:b});
  await d.offer(at(first)+1);
  expect(await front()).toMatchObject({ leaflet_phase:'offered',leaflet_envoy:officer,
    leaflet_due_at:new Date(at(due)),next_at:new Date(at(first+1)) });
  // This replacement concerns the next assault only.
  await d.order({action:'standing',bodyId,version:1,instructions:ordered(0)},at(first)+2,b);
  await until(due-1);
  const quiet = await front();
  expect(quiet.battle).toEqual({ ...before,hour:due-1 });
  expect(await site()).toEqual({ ...initial,idleHours:initial.idleHours+LEAFLET.hours-1 });
  expect((await d.census())!.owner_id).toBe(b);
  await expect(d.answer('refuse',at(due))).rejects.toMatchObject(blocked);
  const edge = await s.edge('ground_hour',{id,hour:due});
  await s.apply(edge);
  const end = await front();
  expect(end).toMatchObject({phase:'taken',leaflet_phase:'surrendered',leaflet_closed_at:new Date(at(due)),
    ended_at:new Date(at(due)),next_at:null,battle:{ ...before,outcome:'taken',hour:due }});
  const world = (await d.census())!;
  expect(world.owner_id).toBe(a);
  expect(world.population).toBeCloseTo(population + partySize(before.attacker) + partySize(before.defender));
  expect(await d.ship(actorId)).toMatchObject({owner_id:a,status:'docked',docked_body_id:bodyId});
  expect(await s.row('SELECT owner_id,bound_host_id FROM npcs WHERE id=$1',[officer]))
    .toMatchObject({owner_id:a,bound_host_id:actorId});
  expect(await s.row('SELECT owner_id FROM npcs WHERE id=$1',[governor])).toEqual({owner_id:a});
  expect(await s.row('SELECT owner_id,status FROM ground_units WHERE id=$1',[battery]))
    .toMatchObject({owner_id:a,status:'installed'});
  expect(await d.ship(escape)).toMatchObject({owner_id:b,guest_parked:true,port_collection:true,
    warehouse_id:null,status:'warehoused',cargo:{ore:2}});
  for (const hull of [prize,guest]) {
    expect(await d.ship(hull)).toMatchObject({owner_id:a,guest_parked:false,status:'warehoused'});
    expect(await s.row('SELECT owner_id FROM npcs WHERE bound_host_id=$1',[hull])).toEqual({owner_id:a});
  }
  expect(await d.ship(quay)).toMatchObject({owner_id:b,status:'docked'});
  expect(await s.count("SELECT FROM events WHERE kind='ship_retrieved' AND payload->>'shipId'=$1",[escape])).toBe(0);
  const gold = (await s.row(`SELECT s.amount_t,c.tons FROM planet_stock s JOIN exchange_claims c
    USING(body_id,resource) WHERE s.body_id=$1 AND s.resource='gold' AND c.player_id=$2 AND c.reason='plunder'`,[bodyId,b]))!;
  expect(gold.amount_t+gold.tons).toBeCloseTo(123.456,8);
  expect(gold.amount_t).toBeCloseTo(123.456*COMBAT.plunderFraction,8);
  for (const who of [a,b,third]) {
    const receipts = (await combatReports(pool,who)).filter(r => r.incident===id);
    if (who===third) expect(receipts).toHaveLength(0);
    else expect(receipts.find(r => r.kind==='occupy')?.detail).toContain('2 reserve hulls captured');
    const reports = receipts.filter(r => r.kind==='ground');
    for (const title of ['Surrender requested','World surrendered'])
      expect(reports.filter(r => r.title.startsWith(title))).toHaveLength(who === third ? 0 : 1);
  }
  expect(await s.count('SELECT FROM ground_orders WHERE body_id=$1',[bodyId])).toBe(0);
  const ticket = await retrieveShip(pool,b,escape,{ nowMs:at(due)+1,timeScale:config.TIME_SCALE });
  await s.edge('ship_retrieved',{shipId:escape});
  const clock = vi.spyOn(Date,'now').mockReturnValue(+ticket.readyAt+1);
  try { await undockShip(pool,b,escape); } finally { clock.mockRestore(); }
  expect(await d.ship(escape)).toMatchObject({owner_id:b,status:'hovering',hover_body_id:bodyId,port_collection:false});
},120_000);

it('lets a counter expire refused, with one original deadline, a pending local call and no catch-up',async () => {
  const d = await opposed(pool,'accept');
  const {s,a,b,id,at,until,front} = d;
  await until(first);
  const start = (await front()).battle;
  await d.order({action:'defend',operationId:id,version:0,instructions:{...ordered(7),leaflet:'accept'}},at(first),b);
  await d.offer(at(first)+1);
  await until(due-1);
  await d.answer('counter',at(due)-1,2);
  expect(await front()).toMatchObject({leaflet_phase:'countered',leaflet_due_at:new Date(at(due))});
  await expect(d.answer('accept',at(due),2,a)).rejects.toMatchObject(blocked);
  await until(due);
  expect(await front()).toMatchObject({phase:'fighting',leaflet_phase:'refused',command:{call:ordered(7).call},
    battle:{ ...start,hour:due },next_at:new Date(at(due+1))});
  await expect(d.offer(at(due)+1,3)).rejects.toMatchObject(blocked);
  await until(due+1);
  const resumed = await front();
  expect(resumed.command).toBeNull();
  expect(partySize(resumed.battle.defender)+partySize(resumed.battle.defenceDead)).toBe(127);
  await until(GROUND.hours);
  expect(await front()).toMatchObject({phase:'repelled',ended_at:new Date(at(GROUND.hours))});
  expect((await d.census())!.owner_id).toBe(b);
  expect(await s.count('SELECT FROM combat_operations WHERE id=$1',[id])).toBe(0);
},150_000);

it('spends the last possible offer and never steals the last fighting hour',async () => {
  const d = await opposed(pool);
  await d.until(LEAFLET.until-1);
  await d.offer(d.at(LEAFLET.until)-1);
  expect((await d.front()).leaflet_due_at).toEqual(new Date(d.at(GROUND.hours-1)));
  await d.until(GROUND.hours-1);
  expect(await d.front()).toMatchObject({leaflet_phase:'refused',phase:'fighting'});
  await d.until(GROUND.hours);
  expect(await d.front()).toMatchObject({phase:'repelled',ended_at:new Date(d.at(GROUND.hours))});
},150_000);

it('refuses the first signature once the last window has closed', async () => {
  const d = await opposed(pool);
  await d.until(LEAFLET.until);
  await expect(d.offer(d.at(LEAFLET.until))).rejects.toMatchObject(blocked);
  expect(await d.front()).toMatchObject({phase:'fighting',leaflet_phase:null,attack_version:0,defence_version:0});
},120_000);
