/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222
 * @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.4–6 | docs/SCHEMA.md §172 */
import { expect, it, vi } from 'vitest';
import { emptyParty, leafletHour, residentsOf, tradeCounts } from '@atg/shared';
import { config } from '../../src/config.js';
import type { ProductionSnapshot } from '../../src/sim/rebase.js';
import { offerTerms, quietHour, signTerms } from '../../src/services/groundLeaflet.js';
import * as settlement from '../../src/services/groundSettlement.js';
import { groundTime, openFront, postHour } from '../../src/services/groundSteps.js';
import { groundSchema } from '../../src/api/ground.js';
import { groundMessage, readGroundMessage } from '../../src/messages/groundMail.js';
import { projectFront } from '../../src/services/groundReadings.js';
import type { Front } from '../../src/services/groundStore.js';

const current = { operationId:'5593bd3e-d493-4372-9ed2-656cb29b0ac0', version:7 };
it('takes only a signature on this front or one of the three bounded answers', () => {
  const offer = { action:'offer', ...current };
  expect(groundSchema.safeParse(offer).success).toBe(true);
  for (const answer of ['accept','counter','refuse']) {
    const order = { ...current, action:'answer', answer };
    expect(groundSchema.safeParse(order).success).toBe(true);
    for (const bad of [{answer:'surrender'}, {order:'accept'}, {shipId:current.operationId}, {version:-1},
      {dueAt:15000}, {answer:{cargo:'food_3'}}, {role:'diplomat'}, {playerId:current.operationId}]) {
      expect(groundSchema.safeParse({ ...order, ...bad }).success).toBe(false);
    }
  }
  expect(groundSchema.safeParse({ ...offer, diplomat:current.operationId }).success).toBe(false);
  expect(groundSchema.safeParse({ ...offer, version:undefined }).success).toBe(false);
});

it('gives both signers only the public terms and clock, no indication of the private fallback or garrison', () => {
  const order = { call:tradeCounts({ engineer:875 },875), priority:['hidden'], leaflet:'accept' as const };
  const party = emptyParty();
  const front: Front = { x:1,y:2,actor_id:'guard',touched_at:new Date(2),id:current.operationId,body_id:'b',
    name:'Ri', phase:'fighting', owner_id:'a', defender_id:'d', priority:[], command:order,
    attack_version:7, defence_version:101, started_at:new Date(1), next_at:new Date(4900),
    battle:{hour:40,earliest:24,attacker:party,defender:{people:{human:875,forged:0,vess:0},trades:order.call},
      attackDead:party,defenceDead:party,outcome:'fighting',prepared:true,priority:[],heroes:[],order },
    leaflet_phase:'offered',leaflet_due_at:new Date(12345),leaflet_envoy:'private' };
  const read = (owner:string, f=front) => projectFront(owner,f,[],[],[]);
  const a = read('a')!, d = read('d')!;
  expect(a.leaflet).toEqual({ phase:'offered', dueAt:12345 });
  expect(d.leaflet).toEqual(a.leaflet);
  expect(read('c')).toBeUndefined();
  expect(d.instructions?.leaflet).toBe('accept');
  expect(a).toEqual(read('a',{...front, defence_version:102,command:null,
    battle:{...front.battle!,earliest:36,defender:party,order:{ ...order, leaflet:'refuse' }}}));
  expect(JSON.stringify(a)).not.toMatch(/accept|hidden|private|875|earliest|gun|callPending/);
  expect(JSON.stringify(d)).not.toMatch(/guard|private/);
  expect(read('d',{ ...front, leaflet_phase:'countered' })!.leaflet).toEqual({ phase:'countered', dueAt:12345 });
  expect(read('a',{ ...front, leaflet_phase:'refused' })!.leaflet).toEqual({ phase:'refused' });
});

it('translates one receipt per public decision without mentioning absence or an order', () => {
  for (const phase of ['offered','countered','refused','surrendered','withdrawn'] as const) {
    const en = groundMessage(phase,'Côte · North');
    const fr = readGroundMessage(en.title,en.detail)!;
    if (phase === 'offered') {
      expect(en.title).toBe('Surrender requested · Côte · North');
      expect(fr.title).toBe('Reddition demandée · Côte · North');
    }
    expect(fr.title).not.toEqual(en.title);
    expect(fr.title).toContain('Côte · North');
    expect(fr.detail).not.toEqual(en.detail);
    expect(JSON.stringify([en,fr])).not.toMatch(/automatic|automatique|expired|absen|standing|permanent/i);
  }
});

it('includes a dock, orbit and an escort at its carrier, excluding other wars and free flight', async () => {
  const { localTruce } = await import('../../src/services/groundTruce.js');
  const db = { query:async (sql:string,[worlds,at]:[string[],Date]) => {
    expect(sql).toContain('leaflet_closed_at');
    expect(at).toEqual(new Date(7000));
    return { rows:worlds.includes('site') ? [{ owner_id:'a', defender_id:'d',body_id:'site' }] : [] };
  }} as unknown as import('pg').PoolClient;
  for (const row of [{status:'docked',docked_body_id:'site'},{status:'hovering',hover_body_id:'site'},
    {status:'hovering',leader:{status:'hovering',hover_body_id:'site'}}]) {
    const held = await localTruce(db,7000,[{row}]);
    expect(held('a','d')).toBe(true);
    expect(held('d','a')).toBe(true);
    expect(held('d','guest')).toBe(false);
    expect(held('a','guest')).toBe(false);
  }
  expect((await localTruce(db,7000,[{row:{ status:'transit',hover_body_id:'site' }}]))('d','a')).toBe(false);
  const here = { status:'hovering',hover_body_id:'site' };
  const away = { status:'hovering',hover_body_id:'other' };
  const free = { status:'transit',hover_body_id:'site' };
  const mixed = await localTruce(db,7000,[{row:here},{row:away},{row:free}]);
  expect(mixed('a','d',here,away)).toBe(true);
  expect(mixed('a','d',away,free)).toBe(false);
  expect(mixed('d','a',away,away)).toBe(false);
  expect((await localTruce(db,7000,[],'other'))('a','d')).toBe(false);
  expect((await localTruce(db,7000,[],'site'))('d','a')).toBe(true);
});

it('uses only an awake diplomat and cannot sign on an hour the calendar has not reached',async () => {
  const { envoy,offerEnvoy } = await import('../../src/services/groundTerms.js');
  const { noInstructions } = await import('../../src/services/groundStore.js');
  const at = (h:number) => groundTime(100,h,config.TIME_SCALE);
  const party = emptyParty(), order = noInstructions();
  const front:Front = {id:'front',body_id:'site',name:'Rysh',x:0,y:0,owner_id:'a',defender_id:'b',actor_id:'guard',
    command:null,started_at:new Date(1),touched_at:new Date(at(0)),next_at:new Date(at(37)),priority:[],
    phase:'fighting',attack_version:0,defence_version:0,
    battle:{hour:36,earliest:36,outcome:'fighting',attacker:{...party,trades:tradeCounts({soldier:10},10)},
      defender:party,attackDead:party,defenceDead:party,prepared:true,priority:[],heroes:[],order}};
  const ship = {hull_category:'combat',hull_size:'m',survival:{food_2:2,water:10,cells:0},
    survival_watch:{human:1,forged:1,vess:0},survival_as_of:new Date(at(36))};
  const query = async (sql:string,params:unknown[]) => {
    if (!sql.includes('npcs')) return {rows:[],rowCount:0};
    const officers = [
      {officer:'a',rarity:'legendary',people:'forged'},
      {officer:'b',rarity:'common',people:'human'},
      {officer:'c',rarity:'common',people:'human'},
    ];
    return {rows:officers.filter(o => !params[3] || params[3]===o.officer).map(o=>({...o,...ship}))};
  };
  const db = {query} as unknown as import('pg').PoolClient;
  expect(await envoy(db,{...front,leaflet_envoy:'a'},at(36),true)).toBeUndefined();
  expect(await offerEnvoy(db,front,at(36),false)).toBe('b');
  ship.survival.cells = 2;
  expect(await offerEnvoy(db,front,at(36),true)).toBe('a');
  expect(await offerEnvoy(db,front,at(36)-1,true)).toBeUndefined();
  expect(await offerEnvoy(db,front,at(37),true)).toBeUndefined();
  expect(await offerEnvoy(db,{...front,leaflet_phase:'refused'},at(36),true)).toBeUndefined();
});

/** Intercept the writes at the service boundary. The database proofs
 * exercise the same instants with real locks, receipts and both titles. */
it.each([1,3600])('keeps the first and last quiet hours on the touchdown clock at ×%i',async scale => {
  const saved = config.TIME_SCALE;
  const finish = vi.spyOn(settlement,'endFront').mockResolvedValue(undefined);
  try {
    config.TIME_SCALE = scale;
    const at = (h:number) => new Date(500 + h * 3_600_000 / scale);
    const call = tradeCounts({soldier:120},120);
    const state = postHour(openFront({
      colony:{residents:residentsOf({children:4,actives:300,seniors:8},{}),trades:{active:{soldier:120}}},
      party:{people:{human:120,forged:0,vess:0},trades:call}, prepared:true,
      sites:[{id:'m',key:'mine',level:1,status:'active'}],standing:{call,priority:[],leaflet:'refuse'},
    },[]),36);
    const front:Front = {id:'front',body_id:'port',name:'Rysh',x:0,y:0,owner_id:'a',defender_id:'b',actor_id:'guard',
      started_at:at(0),touched_at:at(0),next_at:at(37),priority:[],phase:'fighting',attack_version:0,defence_version:0,
      battle:state,command:{...state.order,leaflet:'accept'}};
    const query = vi.fn(async (sql:string,_values:unknown[]) => {
      if (sql.includes('npcs')) return {rows:[{officer:'envoy',people:'human',rarity:'common',hull_category:'combat',
        hull_size:'m',survival:{food_2:10,water:10},survival_watch:{human:1,forged:0,vess:0},survival_as_of:at(36)}]};
      if (sql.includes('FROM buildings')) return {rows:[{id:'m'}]};
      if (sql.includes('INSERT INTO events')) return {rows:[{id:'31'}]};
      return {rows:[],rowCount:0};
    });
    const db = {query} as unknown as import('pg').PoolClient;
    const snap = {} as ProductionSnapshot;
    const sent = new Date(+at(37)-1);
    await offerTerms(db,front,+sent);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('leaflet_sent_at'),['front','envoy',sent,at(60)]);
    Object.assign(front,{leaflet_phase:'offered',leaflet_sent_at:sent,leaflet_due_at:at(60),leaflet_envoy:'envoy'});
    let current = state;
    for (let h=37; h<60; h++) {
      query.mockClear();
      await quietHour(db,front,+at(h),snap,current);
      current = leafletHour(current);
      const {posts:_posts,reserve:_reserve,...battle} = current;
      expect(query).toHaveBeenCalledWith(expect.stringContaining('UPDATE ground_operations'),
        ['front',at(0),at(h+1),battle,'fighting',null,true]);
      expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO events'),
        [at(h+1),'ground_hour',JSON.stringify({id:'front',hour:h+1})]);
      expect(finish).not.toHaveBeenCalled();
      front.battle = battle;
      front.next_at = at(h+1);
    }
    await expect(signTerms(db,front,+at(60),'defence','refuse')).rejects.toMatchObject({code:'not_available'});
    await quietHour(db,front,+at(60),snap,current);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledWith(db,front,+at(60),
      expect.objectContaining({hour:60,outcome:'taken',attackDead:state.attackDead,defenceDead:state.defenceDead}),
      snap,'surrendered');
    // The same pending instruction has no force over a counter.
    query.mockClear();
    front.leaflet_phase = 'countered';
    await quietHour(db,front,+at(60),snap,current);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('leaflet_closed_at'),['front','refused',at(60)]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO events'),
      [at(61),'ground_hour',JSON.stringify({id:'front',hour:61})]);
  } finally { config.TIME_SCALE = saved; finish.mockRestore(); }
});
