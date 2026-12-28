/** @verifies docs/BACKLOG.md#O2-41 | docs/GEAR_CATALOG.md §4.2 | docs/DAT.md §14.112 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.107 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/GAME_BOOK.md §6/§12 | docs/DAT.md §14.90 | docs/SCHEMA.md §116 */
/** @verifies docs/BACKLOG.md#O2-37 | docs/FLIGHT.md §5 | docs/GAME_BOOK.md §14/19 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §9–11 | docs/GAME_BOOK.md §6/§7/§14 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–9 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
/** @verifies docs/BACKLOG.md#O3 | docs/EXCHANGE.md §4.1/8 | docs/DESIGN_GUIDE.md §6 | docs/MASTER_PLAN.md §W9a */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1–3 | docs/DAT.md §14 | docs/GAME_BOOK.md §15 | docs/DESIGN_GUIDE.md §1/§19 */
/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §4 | docs/EXCHANGE.md §8.1 */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COLONY_SEED_STOCK, GAME_DAY_SECONDS, PROBE, probeBuildCost } from '@atg/shared';
import { createTestPool, staffTestHull, readyTestHull, staffServices, studied, LUCK_PEPPER } from './helpers.js';
import { registerPlayer } from '../../src/services/players.js';
import { config } from '../../src/config.js';
import { assignCrew, buildProbe, moveShip, fleet, setProbeFuelOrder } from '../../src/services/ships.js';
import { colonizeShip } from '../../src/services/colonization.js';
import { disassembleGear, fabricateGear, uninstallGear } from '../../src/services/gear.js';
import { groundItemSpace } from '../../src/services/itemStorage.js';
import { baseHandlers } from '../../src/sim/handlers.js';
import { enqueue, processDueEvents } from '../../src/sim/events.js';
import { probeQuota } from '../../src/services/flightIndustry.js';

let pool: pg.Pool;
let owner: string, rival: string, world: string, other: string, wild: string, now: number;
const fast = {timeScale:3600};
const seed = randomUUID();
const one = async (q:string, values:unknown[]) => (await pool.query(q,values)).rows[0];
const vessel = (id:string) => one('SELECT * FROM ships WHERE id=$1',[id]);
async function edge(nowMs:number) {
  expect((await processDueEvents(pool,baseHandlers(),{nowMs})).failed).toBe(0);
}
async function inspect<T>(fn:(c:pg.PoolClient)=>Promise<T>) {
  const c=await pool.connect();
  try {return await fn(c)} finally {c.release()}
}

beforeAll(async()=>{
  pool=await createTestPool();
  const spawn = (name:string) => registerPlayer(pool,{
    displayName:name, politics:'industrialist', universeSeed:seed, luckPepper: LUCK_PEPPER,
    email:name+'-'+seed+'@test.local',password:'One-universe-123',
  });
  const a=await spawn('Archivist'), b=await spawn('Custodian');
  owner=a.playerId; rival=b.playerId; world=a.spawn.starterPlanetId; other=b.spawn.starterPlanetId;
  wild=a.spawn.wildPlanetIds[0]!;
  now=Date.now();
  await pool.query("UPDATE bodies SET climate='temperate',size='m',tiles=8 WHERE id=$1",[wild]);
});
afterAll(async()=>{ await pool.end() });


it('debits only the active probe tank and resets the clock for each reserve',async()=>{
  // Three slots, JSON order differs from configured order. One second
  // switches valves and a second one drains the newly selected gas slot.
  const day=GAME_DAY_SECONDS*1000/config.TIME_SCALE;
  const charge=PROBE.hoverUPerDay*1000/day;
  const t=Date.now();
  const {id}=await one(
    `INSERT INTO ships(owner_id,hull_category,name,x,y,status,probe_level,fuel,fuel_order,
      fuel_rate_u_per_day,fuel_as_of) VALUES($1,'probe','Spindle',300,301,'idle',1,$2,$3,$4,$5) RETURNING id`,
    [owner,{hot:1,cold:2,gas:charge},JSON.stringify(['hot','cold','gas']),-PROBE.hoverUPerDay,new Date(t)],
  );
  for(const order of [['hot','cold'],['hot','cold','hot'],['hot','gas','x']])
    await expect(setProbeFuelOrder(pool,owner,id,order,t)).rejects.toMatchObject({code:'not_available'});
  await expect(setProbeFuelOrder(pool,rival,id,['cold','hot','gas'],t)).rejects.toMatchObject({code:'forbidden'});
  await setProbeFuelOrder(pool,owner,id,['gas','hot','cold'],t+1000);
  const a=await vessel(id);
  expect(a.fuel.hot).toBeCloseTo(1-charge,10);
  expect(a.fuel.cold).toBe(2);
  expect(a.fuel.gas).toBeCloseTo(charge,10);
  const next=()=>one("SELECT due_at FROM events WHERE processed_at IS NULL AND kind='ship_fuel_out' AND payload->>'shipId'=$1",[id]);
  const due=(await next()).due_at.valueOf();
  expect(due).toBeGreaterThanOrEqual(t+2000);
  expect(due).toBeLessThanOrEqual(t+2001);
  await edge(due);
  const b=await vessel(id);
  expect(b.fuel.hot).toBeCloseTo(1-charge,10);
  expect(b.fuel.cold).toBe(2);
  expect(b.fuel.gas).toBeCloseTo(0,10);
  expect(b.fuel_as_of.valueOf()).toBe(due);
  expect((await next()).due_at.valueOf()).toBeGreaterThan(due);
  const view=(await fleet(pool,owner,due)).find(s=>s.id===id)!;
  expect(view).toMatchObject({fuelOrder:['gas','hot','cold'],fuelType:'hot',tankU:PROBE.tankU});
});

describe('Portable hardware and storage custody',()=>{
  let fitted: string;
  it('reserves the tenth space, then returns the same privately held part', async()=>{
    const part=randomUUID();
    await pool.query(
      "INSERT INTO buildings(body_id,key,level,tile_index,status) VALUES ($1,'workshop',2,0,'active')",[world],
    );
    await studied(pool,world,'hull_patch_kit');
    await pool.query(
      "INSERT INTO planet_items(body_id,item_key) SELECT $1,'heat_recycler' FROM generate_series(1,9)",[world],
    );
    fitted=(await one(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,docked_body_id,accessories,accessory_ids)
         SELECT $1,'cargo','s','Spare',x,y,'warehoused',id,'["hull_patch_kit"]',$3
         FROM bodies WHERE id=$2 RETURNING id`,[owner,world,{hull_patch_kit:part}],
    )).id;
    const job=await uninstallGear(pool,owner,fitted,'hull_patch_kit',{...fast,nowMs:now});
    expect(await inspect(c=>groundItemSpace(c,world))).toEqual({reserved:10,capacity:10,available:0});
    await expect(fabricateGear(pool,owner,world,'hull_patch_kit',fast)).rejects.toThrow(/storage full/);
    await edge(job.completesAt.getTime());
    expect(await one('SELECT body_id,warehouse_id,item_key FROM planet_items WHERE id=$1',[part]))
      .toEqual({body_id:world,warehouse_id:null,item_key:'hull_patch_kit'});
    expect((await vessel(fitted)).accessories).toEqual([]);
    now=job.completesAt.getTime()+1;
  });
  it('leaves the part mounted on loss of title and releases the reservation', async()=>{
    const id=randomUUID();
    await pool.query("DELETE FROM planet_items WHERE body_id=$1 AND item_key='hull_patch_kit'",[world]);
    await pool.query(
      `UPDATE ships SET accessories='["hull_patch_kit"]',accessory_ids=$2 WHERE id=$1`,
      [fitted,{hull_patch_kit:id}],
    );
    const job=await uninstallGear(pool,owner,fitted,'hull_patch_kit',{...fast,nowMs:now});
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1',[world,rival]);
    await edge(job.completesAt.getTime());
    expect(await vessel(fitted)).toMatchObject({
      installing_item:null,accessories:['hull_patch_kit'],accessory_ids:{hull_patch_kit:id},
    });
    expect(await inspect(c=>groundItemSpace(c,world))).toMatchObject({available:1});
    expect(await one('SELECT id FROM planet_items WHERE id=$1',[id])).toBeUndefined();
    await pool.query('UPDATE bodies SET owner_id=$2 WHERE id=$1',[world,owner]);
    now=job.completesAt.getTime()+1;
  });
  it('respects a place already reserved for fabrication and returns only the salvage',async()=>{
    await pool.query(`INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,'steel_l',50,now())
      ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=50,rate_t_per_day=0`,[world]);
    const part=await fabricateGear(pool,owner,world,'hull_patch_kit',{...fast,nowMs:now});
    const removal=await uninstallGear(pool,owner,fitted,'hull_patch_kit',{...fast,nowMs:now});
    expect(removal.completesAt.getTime()).toBeLessThan(part.completesAt.getTime());
    await edge(removal.completesAt.getTime());
    const steel=async()=>Number(
      (await one("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='steel_l'",[world])).amount_t);
    // A work takes its goods as it progresses. At the removal, the kit of 20 t
    // being made has taken its built share only, and the salvage returns 10 t.
    const built=(removal.completesAt.getTime()-now)/(part.completesAt.getTime()-now);
    expect(await steel()).toBeCloseTo(50-20*built+10,4);
    expect(await one("SELECT id FROM planet_items WHERE body_id=$1 AND item_key='hull_patch_kit'",[world]))
      .toBeUndefined();
    await edge(part.completesAt.getTime());
    // Once the fabrication is over: its whole price paid, the salvage returned.
    expect(await steel()).toBeCloseTo(40,4);
    expect(await inspect(c=>groundItemSpace(c,world))).toMatchObject({reserved:10});
    now=part.completesAt.getTime()+1;
  });
});

it('shows only bound pilot mitigation and refuses a stellar or void destination for passengers',async()=>{
  const {id}=await one(
    `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,settlers,settlers_actives,
      settlers_origin_body_id,engine_type,fuel,item_cargo)
     VALUES($1,'civil','m','Lantern',22000,27000,'idle',211,211,$2,'cold','{"cold":100}','["colonizer"]') RETURNING id`,
    [owner,world]);
  const [pilot,engineer]=await readyTestHull(pool,id);
  await pool.query("UPDATE npcs SET role='pilot',stat_rolls=$2 WHERE id=$1",[pilot,{settler_risk_reduction:.0125}]);
  await pool.query('UPDATE npcs SET stat_rolls=$2 WHERE id=$1',[engineer,{settler_risk_reduction:.85}]);
  const record=async()=>(await fleet(pool,owner,now)).find(ship=>ship.id===id)!;
  expect((await record()).passengerRisk).toBeCloseTo(.05-.0125/6,8);
  const star=await one("SELECT id FROM bodies WHERE body_type='star' LIMIT 1",[]);
  const before=await vessel(id);
  await expect(moveShip(pool,owner,id,{bodyId:star.id},{...fast,nowMs:now})).rejects.toThrow(/planet/);
  await expect(moveShip(pool,owner,id,{x:22001,y:27000},{...fast,nowMs:now})).rejects.toMatchObject({code:'not_available'});
  const after=await vessel(id);
  expect(after).toMatchObject({settlers:211,status:'idle',item_cargo:before.item_cargo,fuel:before.fuel});
  await pool.query("UPDATE ships SET status='docked',docked_body_id=$2 WHERE id=$1",[id,other]);
  expect((await record()).mixedOrigin).toBe(true);
});

describe('Delayed settlement',()=>{
  let ark:string, crew:string[], vehicle:string;
  const consumed=randomUUID(), spare=randomUUID(), recycler=randomUUID(), fitted=randomUUID();
  it('refuses a stale timer and cancels an uncrewed settlement without consuming cargo',async()=>{
    ark=(await one(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,hover_body_id,settlers,settlers_actives,
          item_cargo,item_cargo_ids,accessories,accessory_ids,survival,fuel,founding_supplies)
         SELECT $1,'civil','l','Archives',x,y,'hovering',id,237,237,
          '["heat_recycler","colonizer","colonizer"]',$3,'["hull_patch_kit"]',$4,
          '{"food_2":2,"water":3,"oxygen":4}','{"hot":11,"cold":9}',$5
         FROM bodies WHERE id=$2 RETURNING id`,
      [owner,wild,JSON.stringify([recycler,consumed,spare]),{hull_patch_kit:fitted},COLONY_SEED_STOCK],
    )).id;
    vehicle=(await one(
      `INSERT INTO ground_units(owner_id,ship_id,unit_key,status,level,hp)
         VALUES($1,$2,'turret_light','cargo',1,21) RETURNING id`,[owner,ark],
    )).id;
    crew=await staffTestHull(pool,ark);
    const order=await colonizeShip(pool,owner,ark,{...fast,nowMs:now});
    const old={shipId:ark,bodyId:wild,playerId:owner,startedAt:now-1};
    await inspect(c=>enqueue(c,'colony_established',new Date(now+5),old));
    await edge(now+5);
    expect((await vessel(ark)).status).toBe('colonizing');
    await pool.query('UPDATE npcs SET bound_host_type=NULL,bound_host_id=NULL WHERE id=$1',[crew[0]]);
    await edge(order.completesAt.getTime());
    expect(await vessel(ark)).toMatchObject({
      status:'hovering',docked_body_id:null,docked_at:null,
      vehicle_containers:1,item_cargo_ids:[recycler,consumed,spare],
    });
    expect((await one('SELECT owner_id FROM bodies WHERE id=$1',[wild])).owner_id).toBeNull();
    now=order.completesAt.getTime()+1;
  });
  it('spends one colonizer and returns all other equipment, rations, vehicles and crew',async()=>{
    await pool.query("UPDATE npcs SET bound_host_type='ship',bound_host_id=$2,rarity='rare' WHERE id=$1",
      [crew[0],ark]);
    await pool.query("UPDATE npcs SET rarity='legendary' WHERE id=$1",[crew[1]]);
    await pool.query("UPDATE npcs SET rarity='epic' WHERE id=$1",[crew[2]]);
    const order=await colonizeShip(pool,owner,ark,{...fast,nowMs:now});
    await edge(order.completesAt.getTime());
    expect(await vessel(ark)).toBeUndefined();
    const copied=await pool.query('SELECT id,item_key,warehouse_id FROM planet_items WHERE body_id=$1',[wild]);
    expect(copied.rows).toHaveLength(3);
    expect(copied.rows).toEqual(expect.arrayContaining([
      {id:spare,item_key:'colonizer',warehouse_id:null},
      {id:recycler,item_key:'heat_recycler',warehouse_id:null},
      {id:fitted,item_key:'hull_patch_kit',warehouse_id:null},
    ]));
    expect(await one('SELECT * FROM ground_units WHERE id=$1',[vehicle])).toMatchObject({
      ship_id:null,status:'stored',powered:false,hp:21,body_id:wild,warehouse_id:null,owner_id:owner,
    });
    expect((await pool.query("SELECT id FROM npcs WHERE bound_host_type='planet' AND bound_host_id=$1",[wild])).rows)
      .toEqual([{id:crew[1]}]);
    const released=await one('SELECT count(*)::int AS n FROM npcs WHERE id=ANY($1) AND bound_host_id IS NULL',[crew]);
    expect(released.n).toBe(7);
    const stock=Object.fromEntries((await pool.query(
      'SELECT resource,amount_t FROM planet_stock WHERE body_id=$1',[wild],
    )).rows.map(r=>[r.resource,Number(r.amount_t)]));
    expect(stock.oxygen).toBeCloseTo(COLONY_SEED_STOCK.oxygen!+4,2);
    expect(stock.food_2).toBeCloseTo(COLONY_SEED_STOCK.food_2!+2,2);
    expect(stock.water).toBeCloseTo(COLONY_SEED_STOCK.water!+3,2);
    expect(stock.fuel_hot).toBeCloseTo(11,2);
    expect(stock.fuel_cold).toBeCloseTo(9,2);
    await expect(disassembleGear(pool,owner,wild,'colonizer')).rejects.toThrow(/sealed/);
    now=order.completesAt.getTime()+1;
  });
});

describe('Relief and probe production',()=>{
  it('only a distinct staffed and stationary ship within the relief radius can bring a new crew member', async()=>{
    const [ship,escort]= (await pool.query(
      `INSERT INTO ships(owner_id,hull_category,hull_size,name,x,y,status,fuel,survival)
       SELECT $1,'cargo','s','Recovery',600000+n*2,600000,'idle','{"cold":15}','{"food_2":0.1,"water":0.1}'
       FROM generate_series(1,2) n RETURNING id`,[owner],
    )).rows.map(r=>r.id as string);
    const recruit=(await one(
      "INSERT INTO npcs(gender,face,owner_id,people,role,rarity) VALUES('she',1,$1,'human','pilot','common') RETURNING id",[owner],
    )).id;
    const relief=(escortId:string)=>assignCrew(pool,owner,ship!,recruit,{escortId,nowMs:now});
    await expect(relief(ship!)).rejects.toThrow(/independent/);
    await expect(relief(escort!)).rejects.toThrow(/Crew aboard/);
    const [escortPilot]=await staffTestHull(pool,escort!);
    await expect(relief(escort!)).rejects.toThrow(/within/);
    await pool.query('UPDATE ships SET x=600003 WHERE id=$1',[escort]);
    const probe=await one(
      `INSERT INTO ships(owner_id,hull_category,name,x,y,status,transfer_target_id)
       VALUES($1,'probe','Line',600003,600000,'idle',$2) RETURNING id`,[owner,ship],
    );
    await expect(relief(probe.id)).rejects.toThrow(/independent/);
    await expect(relief(escort!)).rejects.toThrow(/fuel line/);
    await pool.query('UPDATE ships SET transfer_target_id=NULL WHERE id=$1',[probe.id]);
    await expect(assignCrew(pool,owner,ship!,escortPilot!,{escortId:escort!,nowMs:now})).rejects.toThrow(/character is already assigned/);
    await relief(escort!);
    expect((await one('SELECT bound_host_id FROM npcs WHERE id=$1',[escortPilot])).bound_host_id).toBe(escort);
    expect((await one('SELECT bound_host_id FROM npcs WHERE id=$1',[recruit])).bound_host_id).toBe(ship);
    expect((await vessel(ship!)).survival_watch).not.toBeNull();
    await moveShip(pool,owner,ship!,{x:600008,y:600000},{...fast,nowMs:now});
    expect((await vessel(ship!)).status).toBe('transit');
  });

  it('counts pad receipts per world for a scaled day, including destroyed probes and simultaneous orders', async()=>{
    for (const id of [world,other]) {
      await pool.query(
        "INSERT INTO buildings(body_id,key,level,tile_index,status) VALUES($1,'probe_pad',2,NULL,'active')",[id],
      );
      await staffServices(pool,id);
      for (const key of ['ore','silicon']) {
        await pool.query(
          `INSERT INTO planet_stock(body_id,resource,amount_t,as_of) VALUES($1,$2,1000,now())
            ON CONFLICT(body_id,resource) DO UPDATE SET amount_t=1000,rate_t_per_day=0`,[id,key],
        );
      }
    }
    const buy=(at:number,level:1|2|3=1)=>buildProbe(pool,owner,world,{...fast,nowMs:at,level});
    const day=Math.round(GAME_DAY_SECONDS*1000/fast.timeScale);
    await expect(buy(now,3)).rejects.toThrow(/pad/);
    const first=await buy(now,2);
    expect(first.level).toBe(2);
    const before=await one("SELECT amount_t FROM planet_stock WHERE body_id=$1 AND resource='ore'",[world]);
    expect(Number(before.amount_t)).toBeCloseTo(1000-probeBuildCost(2).ore!,1);
    await pool.query('DELETE FROM ships WHERE id=$1',[first.probeId]);
    for (let i=1;i<PROBE.startsPerDay.pad[1]-1;i++) await buy(now+i);
    const orders=await Promise.allSettled([buy(now+10),buy(now+10)]);
    expect(orders.filter(o=>o.status==='fulfilled')).toHaveLength(1);
    // The later timestamp got the lock first. An earlier requester is still one too many.
    await expect(buy(now+9)).rejects.toThrow(/probe slots/);
    expect((await buildProbe(pool,rival,other,{...fast,nowMs:now+10})).level).toBe(2);
    expect(await inspect(c=>probeQuota(c,world,now+10,fast.timeScale))).toMatchObject({
      built:PROBE.startsPerDay.pad[1],capacity:PROBE.startsPerDay.pad[1],
      nextAt:new Date(now+day).toISOString(),
    });
    await expect(buy(now+day-1)).rejects.toThrow(/probe slots/);
    expect((await buy(now+day)).level).toBe(1);
    await expect(buy(now+day)).rejects.toThrow(/probe slots/);
  });
});
