/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §§14.166, 14.169 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.170 | docs/MANUAL_PLAN.md §10.149 */
import { describe, expect, it } from 'vitest';
import { BPS_BASE, emptyParty, GROUND, LANDING_SEATS, tradeCounts, type GroundReading } from '@atg/shared';
import { digitsApart, callEntry, controlText, editOrder, issueOrder, loadProblem, moveSite, parseCall, reuse, toggleSite,
  type Home } from './model';

const call = tradeCounts({ soldier: 10 }, LANDING_SEATS.s);
const instructions = { call, priority: ['mine'], leaflet: 'accept' as const };
const contacts = [{ id:'mine', key:'mine' as const, level:2 },{ id:'twin', key:'mine' as const, level:2 }];
const home: Home = { bodyId:'home',name:'Hesper',contacts,version:4,instructions,available:call,portLimit:35 };
const front: GroundReading = {
  id:'front',bodyId:'home',name:home.name,side:'defence',phase:'descent',hour:0,version:1,
  contacts,roll:emptyParty(),lost:emptyParty(),priority:['mine'],instructions,callPending:false,
};

describe('The private entry at the ground desk', () => {
  it('keeps the typed strings, refusing incomplete or out-of-range numbers without a clamp', () => {
    const entry = callEntry(call);
    for (const n of ['', '-1','1.5','2e1','0,3','2147483648','a',' ']) {
      const bad = { ...entry, soldier:n };
      expect(parseCall(bad)).toBeUndefined();
      expect(bad.soldier).toBe(n);
    }
    expect(parseCall({...entry,soldier:'0010'})).toEqual(call);
  });

  it('separates home reserve, profession, minimum party and remaining places', () => {
    expect(loadProblem(call, 25, home, false)).toBeUndefined();
    expect(loadProblem(call, 24, home, false)).toBe('space');
    expect(loadProblem(call, 25, {...home, portLimit:21},false)).toBe('reserve');
    expect(loadProblem(call, 25, {...home, portLimit:null},false)).toBe('port');
    expect(loadProblem({...call, medic:1}, 60,home,false)).toBe('trade');
    expect(loadProblem(tradeCounts({},1), 25,home,false)).toBe('minimum');
    expect(loadProblem(tradeCounts({},1), 25,home,true)).toBeUndefined();
    expect(loadProblem(emptyParty().trades, 25,home,true)).toBe('empty');
  });

  it('sends only pressed sites in order and never quietly changes a lost site to a blind order', () => {
    const first = toggleSite([], 'twin');
    expect(first).toEqual(['twin']);
    const both = toggleSite(first,'mine');
    expect(moveSite(both,'mine',-1)).toEqual(['mine','twin']);
    expect(moveSite(both,'twin',-1)).toEqual(both);
    expect(toggleSite(both,'twin')).toEqual(['mine']);
    expect(both).toEqual(['twin','mine']);
    const own = {...front,side:'attack' as const, instructions:undefined, callPending:undefined};
    const priorities = {...editOrder(own),priority:both};
    expect(issueOrder(own,priorities)).toEqual({action:'priorities',operationId:own.id,priority:both,version:1});
    expect(issueOrder({...own,contacts:contacts.slice(1)},priorities)).toBeUndefined();
    expect(issueOrder({...own,phase:'taken'},priorities)).toBeUndefined();
  });

  it('distinguishes standing, waiting and spent calls, including a zero waiting call', () => {
    expect(issueOrder(home,editOrder(home))).toEqual({action:'standing',bodyId:'home',version:4,instructions});
    expect(parseCall(editOrder(front).counts)).toEqual(call);
    const fighting = {...front,phase:'fighting' as const};
    expect(parseCall(editOrder(fighting).counts)).toEqual(emptyParty().trades);
    const waiting = {...fighting,callPending:true};
    expect(parseCall(editOrder(waiting).counts)).toEqual(call);
    const zero = {...waiting,instructions:{...instructions,call:emptyParty().trades}};
    expect(issueOrder({...zero,callPending:false},editOrder(zero))).toBeUndefined();
    expect(issueOrder(fighting,editOrder(front))).toBeUndefined();
    expect(issueOrder({...front,instructions:undefined},editOrder(front))).toBeUndefined();
  });

  it('makes a newer version a deliberate comparison, retaining input and the latest stored answer', () => {
    const old = editOrder(front);
    const draft = {...old,counts:{...old.counts,soldier:'007'},priority:['twin']};
    const fresh = {...front,version:2,instructions:{...instructions,leaflet:'refuse' as const}};
    expect(issueOrder(fresh,draft)).toBeUndefined();
    const carried = reuse(fresh,draft);
    expect(carried.counts.soldier).toBe('007');
    expect(issueOrder(fresh,carried)).toEqual({ action:'defend',operationId:'front',version:2,
      instructions:{...fresh.instructions,call:{...call,soldier:7},priority:['twin']} });
    expect(issueOrder({...front,instructions:{...instructions,call:emptyParty().trades}},draft)).toBeUndefined();
  });

  it('never rounds a lost building up to a win, including the French reading', () => {
    expect(controlText(GROUND.threshold-1,'en')).toBe('50.99%');
    expect(controlText(GROUND.threshold-1,'fr').replace(/\s/g,' ')).toBe('50,99 %');
    expect(controlText(GROUND.threshold,'en')).toBe('51%');
    expect(controlText(BPS_BASE,'en')).toBe('100%');
  });
});

it('a daily output reads to the kilogram, or further when the change is smaller', () => {
  expect(digitsApart(-1.55931536,-1.52571536)).toBe(3);
  expect(digitsApart(-0.00686325,-0.00661325)).toBe(4);
  expect(digitsApart(0,1e-12)).toBe(9);
});
