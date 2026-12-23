/** @verifies docs/BACKLOG.md#O4 | docs/COMBAT.md §2/§3/§4/§8 | docs/DESIGN_GUIDE.md §6/§9.2/§10/§19 | docs/OVERHAUL.md §O6.1/§O6.2 */
import { describe, expect, it } from 'vitest';
import {
  COMBAT, combatStats, escapeRound, groundFire, simultaneousVolley,
  type BattleFit, type Combatant, type FireOrder,
} from './combat.js';
import { HULLS, MIN_CREW } from './ships.js';
import { armorHpMult, type InstalledUpgrades } from './items.js';
import { unitStats, type UnitKey } from './units.js';
import type { HullSize } from './types.js';

/**
 * Small scenario comparisons, not a population or economic forecast.
 * All hulls start stationary in their common firing band, on full tanks
 * and outside any protection. Both fleets converge fire on one ship.
 * The main and escort defenders use return fire. A withdrawing ship
 * must survive the round on which it earns release.
 */
type Actor = Combatant & { power:number; speed:number; mobile:boolean };
type Mark = 1 | 2 | 3;
type Outcome = 'win'|'loss'|'mutual'|'escape'|'silent';
const sizes:HullSize[]=['s','m','l'];
const grades:Mark[]=[1,2,3];

function hull(size:HullSize, mark:Mark=1, options: {
  support?:boolean; guest?:boolean; loaded?:boolean; crew?:number; ground?:boolean; fuel?:number;
}={}):Actor {
  const category=options.guest?'cargo':'combat';
  const base=HULLS[`${category}_${size}`];
  const upgrades:InstalledUpgrades=mark===1?{}:{
    engine:mark,armor:mark,
    ...(base.slots.weapon?{weapon:mark}:{}),
    ...(base.slots.obs?{obs:mark}:{}),
  };
  const fit:BattleFit={
    size,category,upgrades,crew:options.crew??MIN_CREW[size],fuel:options.fuel??base.tankU,
    externalObs:options.support??false,anchored:false,cargoUsed:options.loaded?base.containers:0,
  };
  const stats=combatStats(fit);
  return {
    id:size,name:size,hp:base.armorHp*armorHpMult(upgrades),mitigation:stats.mitigation,
    power:options.ground?stats.ground:stats.air,threat:stats.air,speed:stats.speed,
    mobile:fit.crew>=MIN_CREW[size]&&fit.fuel>0,
  };
}

function screen(key:UnitKey,level=1): Actor {
  const stats=unitStats(key,level);
  return {id:key,name:key,hp:stats.hp,mitigation:stats.mitigation,threat:stats.attack,
    power:groundFire(key,level,'hover',0),speed:0,mobile:false};
}

function force(side:string, actor:Actor, count:number) {
  return Array.from({length:count},(_,i)=>({...actor,id:side+String(i).padStart(3,'0')}));
}

function fight(left:Actor,right:Actor,opts:{
  scale?:number; attackers?:number; defenders?:number; escape?:boolean;
}={}) {
  const allies=force('a',left,opts.attackers??1);
  const visitors=force('b',right,opts.defenders??1);
  const all=[...allies,...visitors];
  const lock=opts.escape&&right.mobile?escapeRound(false,left.speed,right.speed):Infinity;
  const step=Math.max(1,Math.round(COMBAT.roundSeconds*1000/(opts.scale??1)));
  function outcome(result:Outcome,rounds:number) {
    return {result,rounds,wallMs:step*rounds,left:allies.reduce((sum,h)=>sum+h.hp,0),
      right:visitors.reduce((sum,h)=>sum+h.hp,0)};
  }
  for (let round=1;round<=200;round++) {
    const orders:FireOrder[]=all.filter(a=>a.hp>0&&a.power>0).map((source)=>{
      const targets=allies.includes(source)?visitors:allies;
      return {source,priority:'focus',focusId:targets[0]!.id,
        candidates:targets.map(target=>({target,power:source.power}))};
    });
    const volley=simultaneousVolley(orders);
    if (!volley.hits.length) return outcome('silent',round-1);
    for (const impact of volley.impacts) all.find(h=>h.id===impact.id)!.hp=impact.hp;
    const attackerAlive=allies.some(h=>h.hp>0), defenderAlive=visitors.some(h=>h.hp>0);
    if (!attackerAlive||!defenderAlive) {
      return outcome(attackerAlive?'win':defenderAlive?'loss':'mutual',round);
    }
    if (round>=lock) return outcome('escape',round);
  }
  throw new Error('Stationary battle did not resolve within the tactical proof budget.');
}

function cohort(scale:number) {
  const basis={total:0,loss:0,win:0,mutual:0,escape:0,silent:0};
  const duels={...basis},haulers={...basis};
  let rounds=0,wallMs=0;
  for (const support of [false,true]) for (const size of sizes) for (const mark of grades) {
    const ship=hull(size,mark,{support});
    for (const opponent of sizes) for (const variant of grades) {
      for (const escape of [true,false]) {
        const battle=fight(ship,hull(opponent,variant,{support}),{scale,escape});
        duels.total++;duels[battle.result]++;
        rounds+=battle.rounds;wallMs+=battle.wallMs;
      }
      for (const loaded of [true,false]) {
        const hauler=hull(opponent,variant,{guest:true,loaded});
        const battle=fight(ship,hauler,{scale,escape:true});
        haulers.total++;haulers[battle.result]++;
        rounds+=battle.rounds;wallMs+=battle.wallMs;
      }
    }
  }
  return {duels,haulers,rounds,wallMs};
}

function formation(crew:number,support:boolean,mark:Mark) {
  const wins={s:0,m:0,l:0,mutual:0};
  for (const left of sizes) for (const right of sizes) {
    if (left===right) continue;
    const battle=fight(hull(left,mark,{support}),hull(right,mark,{support}),{
      attackers:crew/MIN_CREW[left],defenders:crew/MIN_CREW[right],
    });
    if (battle.result==='mutual') wins.mutual++;
    else if (battle.result==='win') wins[left]++;
    else if (battle.result==='loss') wins[right]++;
    else throw new Error('Both sides are crewed, armed and committed.');
  }
  return wins;
}

describe('Defense · tactical comparisons for the deployment clock',()=>{
  it('matches the complete stationary cohort at ordinary and accelerated speeds',()=>{
    const baseline=cohort(1);
    expect(baseline.duels.total).toBe(324);
    expect(baseline.haulers.total).toBe(324);
    expect(baseline.duels.mutual).toBeGreaterThan(0);
    expect(baseline.haulers.win+baseline.haulers.escape).toBe(baseline.haulers.total);
    for (const scale of [60,600,3600]) {
      const current=cohort(scale);
      expect(current).toEqual({...baseline,wallMs:baseline.rounds*Math.max(1,Math.round(COMBAT.roundSeconds*1000/scale))});
    }
    console.info('Stationary tactical cohort',baseline);
  });

  it('compares equally staffed fleets across every pair of sizes and three equipment grades',()=>{
    // Equal pilot counts do not equalize industrial cost, weapon slot
    // counts or valuable escort positions. Report both orderings.
    const crew=24;
    const formations=grades.flatMap(mark=>[false,true].map(support=>({mark,support,...formation(crew,support,mark)})));
    for (const line of formations) {
      expect(line.s+line.m+line.l+line.mutual).toBe(6);
      expect([line.s,line.m,line.l,line.mutual].every(n=>n%2===0)).toBe(true);
    }
    console.info('Grouped by pilot count',formations);
  });

  it('measures the first encounter with and without observation, and the same pilot shortfall',()=>{
    const cargo=hull('s',1,{guest:true});
    const unsupported=fight(hull('s'),cargo,{escape:true,scale:60});
    const supported=fight(hull('s',1,{support:true}),cargo,{escape:true,scale:60});
    expect(unsupported).toMatchObject({result:'escape',rounds:4,wallMs:4000});
    expect(unsupported.right).toBeCloseTo(51.2);
    expect(supported.right).toBeCloseTo(32);
    expect(fight(hull('s',3,{support:true}),cargo,{escape:true})).toMatchObject({result:'win',rounds:4});
    for (const size of sizes) {
      const starved=hull(size,3,{crew:MIN_CREW[size]-1});
      expect(fight(starved,cargo,{escape:true}).result).toBe('silent');
      expect(fight(hull(size,3,{fuel:0}),cargo,{escape:true}).result).toBe('silent');
    }
  });

  it('shows focused screen outcomes and resolves simultaneous loss at the same instant',()=>{
    const ship=(size:HullSize,mark:Mark)=>hull(size,mark,{ground:true,support:true});
    const light=screen('turret_light');
    expect(fight(ship('s',1),light)).toMatchObject({result:'loss',rounds:2,left:0,right:130});
    expect(fight(ship('m',1),light)).toMatchObject({result:'mutual',rounds:5,left:0,right:0});
    expect(fight(ship('m',3),light).result).toBe('win');
    expect(fight(ship('l',1),screen('turret_heavy')).result).toBe('win');
    expect(fight(ship('l',1),screen('turret_heavy',2),{defenders:2}).result).toBe('loss');
    expect(fight(ship('l',3),screen('turret_heavy',2),{defenders:2}).result).toBe('win');
  });
});
