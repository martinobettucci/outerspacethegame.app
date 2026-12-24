/** @spec docs/BACKLOG.md#O4-15 | docs/COMBAT.md §26 | docs/ANIMATION.md §13 | docs/DESIGN_SYSTEM_APP.md §14.75 | docs/MANUAL_PLAN.md §10.54 | docs/DAT.md §14.55 */
/** @spec docs/BACKLOG.md#O4-12 | docs/COMBAT.md §§4–5/14/23 | docs/DAT.md §14.52 | docs/DESIGN_SYSTEM_APP.md §14.72 | docs/MANUAL_PLAN.md §10.51 */
/** @spec docs/BACKLOG.md#O6-35 | docs/COMBAT.md §§15–17 | docs/FLIGHT.md §§23–25 | docs/DAT.md §14.40 */
/** @spec docs/BACKLOG.md#O2-32 | docs/FLIGHT.md §23 | docs/COMBAT.md §14 | docs/SCHEMA.md §090 | docs/DAT.md §14.36 | docs/DESIGN_SYSTEM_APP.md §14.60 | docs/MANUAL_PLAN.md §10.37 */
/** @spec docs/BACKLOG.md#O4-5 | docs/FLIGHT.md §24 | docs/COMBAT.md §15 | docs/SCHEMA.md §091 | docs/DAT.md §14.37 | docs/DESIGN_SYSTEM_APP.md §14.61 | docs/MANUAL_PLAN.md §10.38 */
/** @spec docs/BACKLOG.md#O2-33 | docs/FLIGHT.md §25 | docs/COMBAT.md §§14–15 | docs/SCHEMA.md §092 | docs/DAT.md §14.38 | docs/DESIGN_SYSTEM_APP.md §14.62 | docs/MANUAL_PLAN.md §10.39 */
/** @spec docs/BACKLOG.md#O6 | docs/OVERHAUL.md §O6.1/§O6.3/§O6.10 | docs/COMBAT.md §10–10.1 | docs/MANUAL_PLAN.md §7 */
import type pg from 'pg';
import { config } from '../config.js';
import { gameDaysToRealMs } from '../sim/lazy.js';
import { registerPlayer } from '../services/players.js';
import { planetDetail } from '../services/planets.js';
import { visibleBodies } from '../services/world.js';
import { openPod, podPricing } from '../services/pods.js';
import { assignCrew, buildShip, moveShip, provisionShip, refuelShip, undockShip, warehouseShip, fleet, listNpcs } from '../services/ships.js';
import { combatCommand } from '../services/combatOrders.js';
import { combatBoard, garrisonWorld } from '../services/combatIntel.js';
import { beginLocalCareer, Settlement, careers, type IndustryHost, LOCAL_CAREER_PASSWORD } from './proofIndustry.js';

/** Each captain yields at the next decision. Advance the shared queue to
 * the earliest such deadline before resuming just that captain. */
export async function dualCareer(pool:pg.Pool,end:number,defended=false,survey=false) {
  const local=await beginLocalCareer(pool,careers.combat,end,345,'returning-local');
  const visitor=await registerPlayer(pool,{
    email:careers.flight.email,displayName:careers.flight.displayName,politics:defended?'militarist':careers.flight.politics,
    universeSeed:config.UNIVERSE_SEED,luckPepper:config.LUCK_PEPPER,password:LOCAL_CAREER_PASSWORD,
  },local.registeredAtMs,'returning-local');
  const buyer:IndustryHost={...visitor,bodyId:visitor.spawn.starterPlanetId,registeredAtMs:local.registeredAtMs,
    get nowMs(){return local.nowMs},tick:local.tick,
    detail:()=>planetDetail(pool,visitor.playerId,visitor.spawn.starterPlanetId,local.nowMs)};
  const captains=[local,buyer];
  const initial=await Promise.all(captains.map(c=>c.detail()));
  const pc=Math.hypot(initial[0]!.x-initial[1]!.x,initial[0]!.y-initial[1]!.y);
  console.info(JSON.stringify({pc,starts:initial.map(p=>[p.name,p.climate,p.size,p.tiles,p.tech.maxLevel.shipyard,p.tech.maxLevel.telescope])}));
  if(pc>225)throw Error('Choose a closer pair or add a fuel stop.');
  type Waiting={until:number; resume:()=>void};
  let signal:()=>void;
  let failure:unknown;
  const waiting=new Map<number,Waiting>();
  function park(id:number,until:number){
    return new Promise<void>(resume=>{
      waiting.set(id,{until,resume});signal();
    });
  }
  for(const [id,c] of captains.entries()){
    const scenario=async()=>{
      const plan=new Settlement(pool,{...c,get nowMs(){return local.nowMs},tick:(until)=>park(id,until)},id===0||defended?'combat':'flight',end,undefined,
        survey&&id===1?careers.combat.facilities.map(([key,level,recipe])=>[key,key==='telescope'?3:level,recipe]):undefined);
      await plan.mark('registered');
      await plan.start();
      await plan.finance();
      await plan.present();
    };
    waiting.set(id,{until:local.nowMs,resume:()=>void scenario().then(()=>signal(),e=>{failure=e;signal()})});
  }
  while(waiting.size){
    const [id,choice]=Array.from(waiting).sort(([a,x],[b,y])=>x.until-y.until||a-b)[0]!;
    waiting.delete(id);
    if(choice.until<local.nowMs)throw Error('Out of order');
    if(choice.until>local.nowMs)await local.tick(choice.until);
    await new Promise<void>(resolve=>{signal=resolve;choice.resume()});
    if(failure)throw failure;
  }
  return {local,buyer};
}
export async function seedDamage(pool:pg.Pool,reserves=false,defended=false,survey=false) {
  const scale=config.TIME_SCALE;
  const end=Date.now();
  const day=gameDaysToRealMs(1,scale);
  const captains=await dualCareer(pool,end-Math.round(10.75*day),defended,survey);
  // Only Velix has the light-turret card. In this history Ornev sends the
  // strike instead of granting a missing technology to either sovereign.
  const {local,buyer}=defended?{local:captains.buyer,buyer:captains.local}:captains;
  const options=()=>({nowMs:local.nowMs,timeScale:scale});
  const contact=(await visibleBodies(pool,local.playerId)).find(p=>p.id===buyer.bodyId);
  if(!contact)throw Error('Target unseen. Improve local telescope before continuing.');
  const hulls=[{c:local,name:'Comet Watch',size:'m'},{c:buyer,name:'Polar Guard',size:'s'}];
  let commissioned=local.nowMs;
  for(const {c,name,size} of hulls){
    await warehouseShip(pool,c.playerId,c.spawn.cargoShipId,options());
    const yard=await buildShip(pool,c.playerId,c.bodyId,{category:'combat',size,name},options());
    commissioned=Math.max(commissioned,+yard.completesAt);
  }
  await local.tick(commissioned);
  let shipId='';
  let guard='';
  for(const {c,name,size} of hulls){
    const fighter=(await fleet(pool,c.playerId,c.nowMs)).find(s=>s.name===name);
    if(!fighter)throw Error('Undelivered hull.');
    if(size==='m')shipId=fighter.id;else guard=fighter.id;
    for(let i=0;i<(size==='m'?2:0);i++){
      const quotes=await podPricing(pool);
      console.info(JSON.stringify({ore:quotes.prices.ore}));
      await openPod(pool,c.playerId,{planetId:c.bodyId,resource:'ore'},{universeSeed:config.UNIVERSE_SEED,nowMs:c.nowMs});
    }
    const crew=(await listNpcs(pool,c.playerId)).filter(n=>!n.boundHostId);
    for(const n of crew.slice(0,size==='m'?3:1))await assignCrew(pool,c.playerId,fighter.id,n.id,options());
    await refuelShip(pool,c.playerId,fighter.id,options());
    console.info(JSON.stringify({name,supplies:await provisionShip(pool,c.playerId,fighter.id,options())}));
  }
  const route=await moveShip(pool,local.playerId,shipId,{bodyId:contact.id},options());
  console.info(JSON.stringify({target:contact.name,burn:route.fuelBurned,pc:route.distancePc,days:(+route.arrivesAt-local.nowMs)/day}));
  // While the intruder is in transit, pay for two independent defenders.
  // Leave the actual encounter, designation and launch to the two captains.
  const alert:string[]=[];
  if(defended) {
    // All costs and installation timers settle during the visitor's real flight.
    const {playerId,bodyId}=buyer;
    const site=()=>garrisonWorld(pool,playerId,bodyId,local.nowMs);
    const key='turret_light';
    const yard=await site();
    const card=yard.cards.find(c=>c.key===key);
    const line=yard.lines.find(l=>l.durationMs);
    if(!yard.military||!card?.available||card.missing.length||!line)throw Error('Missing local production for the turret.');
    if(!card.unlocked)await combatCommand(pool,playerId,{action:'unit_unlock',bodyId,key},local.nowMs);
    await combatCommand(pool,playerId,{action:'unit_build',bodyId,districtId:line.id,key,level:1},local.nowMs);
    const delivered=(await site()).lines.find(l=>l.id===line.id)?.jobs[0]?.readyAt;
    if(!delivered||delivered>=end)throw Error('The local turret is still in production.');
    await local.tick(delivered);
    const turret=(await site()).units.find(u=>u.status==='stored'&&u.key===key);
    if(!turret)throw Error('The local turret was not delivered.');
    await combatCommand(pool,playerId,{action:'unit_change',bodyId,unitId:turret.id,direction:'install'},local.nowMs);
  }
  if(reserves){
    for(const name of ['Saffron Wing','Peregrine']){
      const {playerId,bodyId}=buyer;
      const yard=await buildShip(pool,playerId,bodyId,{category:'combat',size:'s',name},options());
      if(+yard.completesAt>end)throw Error('Reserve not ready before the start of the watch.');
      await local.tick(+yard.completesAt);
      const fighter=(await fleet(pool,playerId,local.nowMs)).find(s=>s.name===name);
      if(!fighter)throw Error('The local shipyard did not deliver '+name);
      const {npc}=await openPod(pool,playerId,{planetId:bodyId,resource:'ore'},
        {universeSeed:config.UNIVERSE_SEED,nowMs:local.nowMs});
      await assignCrew(pool,playerId,fighter.id,npc.id,options());
      await refuelShip(pool,playerId,fighter.id,options());
      await provisionShip(pool,playerId,fighter.id,options());
      alert.push(fighter.id);
    }
  }
  if(+route.arrivesAt>local.nowMs)await local.tick(+route.arrivesAt);
  await local.tick(end);
  if(defended){
    const gun=(await garrisonWorld(pool,buyer.playerId,buyer.bodyId,end)).units.find(u=>u.status==='installed'&&u.powered);
    if(!gun)throw Error('The paid battery is not ready.');
    console.info(JSON.stringify({garrison:gun.key,posture:gun.posture}));
  }
  await undockShip(pool,buyer.playerId,guard);
  for(const id of alert) await undockShip(pool,buyer.playerId,id);
  for(const id of [local.playerId,buyer.playerId]){
    const board=await combatBoard(pool,id);
    console.info(JSON.stringify({fighters:board.ships.filter(s=>s.category==='combat').map(s=>[s.name,s.stats.canFire,s.status]),contacts:board.contacts.map(s=>[s.name,s.protected])}));
  }
}
