/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/DAT.md §§14.141, 14.166 | docs/COMBAT.md §29.6 */
import { expect, it } from 'vitest';
import { emptyParty, HABITAT, tradeCounts, type GroundPost } from '@atg/shared';
import { actorReason } from '../../src/services/combatOperations.js';
import { groundSchema } from '../../src/api/ground.js';
import type pg from 'pg';
import type { Fighter } from '../../src/services/combatHulls.js';
import { groundDesk, projectFront, reviewCarrier } from '../../src/services/groundReadings.js';
import type { Front } from '../../src/services/groundStore.js';

const id = '1c23ea76-a2c2-48ce-bbc2-ad8d23a3dfc5';
const trades = tradeCounts({ soldier:25 },25);
const order = { action:'review', draft:{ kind:'load', bodyId:id, shipId:id, trades } };
it('refuses fractional, negative, excessive or forged rolls and duplicate priorities before locking', () => {
  expect(groundSchema.safeParse(order).success).toBe(true);
  for (const bad of [{ medic:0.1 }, { soldier:-1 }, { civilian:1e17 }, { pilot:2 }, { soldier:'25' }]) {
    expect(groundSchema.safeParse({...order,draft:{...order.draft,trades:{...trades,...bad}}}).success).toBe(false);
  }
  expect(groundSchema.safeParse({...order, canLand:true}).success).toBe(false);
  expect(groundSchema.safeParse({ action:'priorities', operationId:id, version:0, priority:[id,id.toUpperCase()] }).success).toBe(false);
  expect(groundSchema.safeParse({ action:'leaflet', operationId:id, version:2 }).success).toBe(false);
});

it('never projects an opponent, private clock, hidden site, count, instruction or linked gun', () => {
  const defender = { people:{human:0,forged:0,vess:94}, trades:tradeCounts({ engineer:94 },94) };
  const attacker = { people:{human:27,forged:0,vess:0}, trades:tradeCounts({ soldier:27 },27) };
  const operation: Front = { x:1,y:2,actor_id:'m',touched_at:new Date(2),id, body_id:'target', name:'Cove', phase:'fighting', owner_id:'captain', defender_id:'owner',
    priority:['front','secret-target'], command:{call:defender.trades, priority:['private'], leaflet:'accept'},
    attack_version:3, defence_version:17, started_at:new Date(1), next_at:new Date(8080),
    battle:{hour:5, earliest:24, attacker, defender, attackDead:emptyParty(), defenceDead:emptyParty(),
      outcome:'fighting',prepared:true,priority:['front'],heroes:[],
      order:{call:defender.trades,priority:[],leaflet:'accept'}} };
  const post: GroundPost = {key:'mine',level:2,status:'active',idle:true,idleHours:1,restart:6,id:'front',control:5500,attack:attacker.trades,defence:defender.trades,attackLost:0,defenceLost:0,
    limit:877,attackCarry:239,defenceCarry:321,guns:['secret-gun']};
  const see = (viewer:string, f=operation) => projectFront(viewer,f,[post,{...post,id:'private'}],
    [{id:'front',key:'mine',level:2}],[]);
  const a = see('captain')!, d = see('owner')!;
  expect(a.actorId).toBe(operation.actor_id);
  expect(d).not.toHaveProperty('actorId');
  expect(a.version).toBe(3);
  expect(d.version).toBe(17);
  expect(d.callPending).toBe(true);
  expect(a).not.toHaveProperty('callPending');
  const spent = see('owner',{ ...operation, command:null })!;
  expect(spent.callPending).toBe(false);
  expect(spent.instructions?.call).toEqual(defender.trades);
  expect(see('owner',{...operation,phase:'repelled'})).not.toHaveProperty('callPending');
  expect(a.roll).toEqual(attacker);
  expect(d.roll).toEqual(defender);
  expect(a.priority).toEqual(['front']);
  expect(JSON.stringify(a)).not.toMatch(/private|accept|secret|94|877|earliest|gun|Carry|limit|defence|floor|threshold|denominator/i);
  expect(JSON.stringify(d)).not.toMatch(/secret|877|earliest|gun|Carry|limit|attack|floor|threshold|denominator|27/i);
  const before = { ...operation,battle:null,phase:'descent' as const,command:null,
    standing:{call:defender.trades,priority:['front'],leaflet:'accept' as const} };
  expect(see('owner',before)!.instructions).toEqual(before.standing);
  expect(see('owner',before)!.callPending).toBe(false);
  expect(see('captain',before)!.instructions).toBeUndefined();
  expect(see('guest')).toBeUndefined();
  expect(see('stranger')).toBeUndefined();
  expect(see('captain',{...operation,defence_version:55,command:null,
    battle:{...operation.battle!,earliest:36,defender:emptyParty()}})).toEqual(a);
});

it('offers the Civil the survey for the first priority without asking for a battery or a vote', async () => {
  const carrier = {
    id, name:'Morning', position:{x:1,y:2}, occupied:false,
    row:{id, name:'Morning', owner_id:'captain', hull_size:'s', hull_category:'civil',
      hover_body_id:'target', status:'hovering', ground_party:{ id:'my-group' }, members:[]},
  } as unknown as Fighter;
  const site = {id:'depot',key:'depot',level:2};
  for (const level of [0, 2, 3]) {
    const queries: string[] = [];
    const reader = {query:async (sql: string) => {
      queries.push(sql);
      if (sql.includes('active_planet_shares')) return { rows:[{x:1,y:2,level,rate:1}] };
      if (sql.includes('FROM buildings WHERE body_id')) return {rows:[site]};
      return { rows:[] };
    }} as unknown as pg.PoolClient;
    const reading = await reviewCarrier(reader,'captain',carrier,1000);
    expect(reading.contacts).toEqual(level === 3 ? [site] : []);
    expect(reading.descent?.prepared).toBe(false);
    expect(queries.join(' ')).not.toMatch(/ground_units|ground_sites/);
    expect(queries.some(q => q.includes('FROM buildings WHERE body_id'))).toBe(level === 3);
    const busy = await reviewCarrier(reader,'captain',{ ...carrier, occupied:true },1000);
    expect(busy.contacts).toEqual([]);
    expect(busy.descent).toBeUndefined();
  }
});

it('rejects a dead occupier before it can commit a party or declare war, even before the worker runs', () => {
  const vessel = { hp:20, row:{ owner_id:'captain', hull_category:'combat', hull_size:'m', status:'hovering' },
    fit:{ crew:3,fuel:20 } } as unknown as Fighter;
  const reason = (craft: Fighter) => actorReason(craft,'captain',undefined,1000);
  expect(reason(vessel)).toBeNull();
  expect(reason({ ...vessel, hp:0 })).toBeTruthy();
  expect(reason({ ...vessel, row:{ ...vessel.row, survival_as_of:new Date(1),
    survival_watch:{ human:3, forged:0, vess:0 }, survival:{ water:0, food_2:0 } } })).toBeTruthy();
});

it('reads the private limit and the opening of this stay only, even when a Civil is at a foreign port', async () => {
  const birth = 10_000, now = birth + 1;
  const ferry = {id,owner_id:'captain',name:'Morning Ferry',hull_category:'civil',hull_size:'s',x:1,y:0,
    status:'docked',docked_body_id:'home',docked_at:new Date(birth),crew:1,members:[],fuel:{hot:12},engine_type:'hot',hp:50};
  const colony = {id:'home',name:'Velix',x:1,y:0,port:true,rate:0.5,
    adults:25.8,pop_children:HABITAT.leaveAtHome,pop_seniors:0,trades:{active:{}},
    peoples:{forged:{actives:8.9},vess:{actives:8.95}}};
  async function read(berth?:number,port=true) {
    const source = {query:async (sql:string,params:unknown[]) => {
      if (sql.includes("s.owner_id=$1 AND s.hull_category='civil'")) {
        expect(params).toEqual(['captain']);
        return {rows:[{...ferry},{...ferry,id:'abroad',docked_body_id:'other'}]};
      }
      if (sql.includes('LEFT JOIN ground_orders o')) {
        expect(sql).toContain('WHERE b.owner_id=$1');
        expect(params).toEqual(['captain']);
        return {rows:[{...colony,port,opened:{[id]:berth,wrong:birth}}]};
      }
      return {rows:[]};
    }} as unknown as pg.PoolClient;
    return groundDesk(source,'captain',now);
  }
  const timed = await read(birth-1);
  expect(timed.carriers[0]?.quayOpensAt).toBeGreaterThan(now);
  expect(timed.carriers[1]).not.toHaveProperty('quayOpensAt');
  expect(timed.worlds[0]?.portLimit).toBe(23);
  expect(JSON.stringify(timed)).not.toMatch(/opened|wrong|peoples|docked_at/);
  const served = await read(birth);
  expect(served.carriers[0]).not.toHaveProperty('quayOpensAt');
  const inactive = await read(undefined,false);
  expect(inactive.worlds[0]?.portLimit).toBeNull();
  expect(inactive.carriers[0]).not.toHaveProperty('quayOpensAt');
});
