/** @spec docs/BACKLOG.md#O4-23 | docs/COMBAT.md §29 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
/** @verifies docs/BACKLOG.md#O4-23 | docs/COMBAT.md §§29.1–4, 29.6 | docs/DAT.md §14.166 | docs/SCHEMA.md §155 */
import { describe, expect, it } from 'vitest';
import {
  emptyResidents, groundMajority, groundTaken, groundWorkplaces, term, joinColony, partySize, tradeCounts,
  type GroundColony, type GroundOrder, type GroundParty, type GroundSite,
} from '@atg/shared';
import { lostAtSite, divideStock, groundTime, openFront, postHour, settleFront } from '../../src/services/groundSteps.js';

const residents = emptyResidents();
residents.human.actives = 500;
const colony: GroundColony = { residents, trades: { active: { soldier: 300 } } };
const force = (n: number): GroundParty => ({ people: { human: n, forged: 0, vess: 0 },
  trades: tradeCounts({ soldier: n }, n) });
const standing: GroundOrder = { call: force(0).trades, priority: [], leaflet: 'refuse' };
const mine: GroundSite = { id: 'm', key: 'mine', level: 1, status: 'active' };
function open(live = false, sites = [mine]) {
  return openFront({ colony, party: force(120), prepared: true, sites, standing,
    ...(live && { command: standing }) }, []);
}

describe('one ground operation, from the first living landing', () => {
  it('returns a soldierless first landing without calling residents or opening the front to relief', () => {
    const party = { ...force(25),trades:tradeCounts({medic:25},25) };
    const call = { ...standing, call:force(40).trades };
    const state = openFront({ colony, party, prepared:true, sites:[mine], standing:call, command:call },['gun']);
    expect(state.outcome).toBe('repelled');
    expect(partySize(state.defender)).toBe(0);
    expect(state.reserve).toEqual(colony);
    expect(postHour(state,1,[{hour:1,landed:force(120)}])).toBe(state);
    expect(settleFront(state).trades.active).toMatchObject({soldier:300,medic:25});
  });

  it('distinguishes a stopped service from a building under construction', () => {
    const state = open();
    expect(groundWorkplaces(state)).toEqual([mine.id]);
    expect(state.posts[0]!.idle).toBe(false);
    expect(groundWorkplaces(postHour(state,1,[{hour:1,cancel:true}]))).toEqual([]);
    expect(term('en','occupied')).toBe('closed by fighting');
    expect(term('fr','occupied')).toBe('fermé par les combats');
  });

  it.each([1, 3600])('keeps the first possible title on its own edge at ×%i', scale => {
    for (const live of [true, false]) {
      const first = live ? 24 : 36;
      const at = 1234567;
      expect(groundTime(at, first, scale)).toBe(at + first * 3_600_000 / scale);
      let state = open(live);
      const straight = postHour(state, first, [{hour: 1, command: standing}]);
      for (let hour = 1; hour < first; hour++) {
        state = postHour(state, hour, hour === 1 ? [{ hour, command: standing }] : []);
        expect(state.outcome).toBe('fighting');
        expect(state.earliest).toBe(first);
        expect(postHour(state, hour)).toBe(state);
      }
      state = postHour(state, first);
      expect(state).toEqual(straight);
      expect(state.outcome).toBe('taken');
      expect(postHour(state, 120)).toBe(state);
      expect(settleFront(state).residents.human.actives).toBe(620);
    }
  });

  it('tests a win at 120 before repelling, including exactly 51 percent', () => {
    expect(groundTaken(5099)).toBe(false);
    expect(groundTaken(5100)).toBe(true);
    expect(groundMajority(51, 100)).toBe(true);
    expect(groundMajority(50, 100)).toBe(false);
    expect(groundMajority(1, 2)).toBe(false);
    const state = open();
    const p = state.posts[0]!;
    state.hour = 118;
    p.control = 0;
    state.attacker = force(p.limit);
    const before = postHour(state, 119);
    expect(before.outcome).toBe('fighting');
    expect(postHour(before, 120).outcome).toBe('repelled');
    before.posts[0]!.control = 2600;
    expect(postHour(before, 120).outcome).toBe('taken');
  });

  it('requires fresh clearance only on an initially bare ground', () => {
    expect(postHour(open(false, []), 36).outcome).toBe('repelled');
    expect(postHour(open(false, []), 36, [{ hour: 36, clearHold: true }]).outcome).toBe('taken');
    expect(postHour(open(), 36, [{ hour: 36, destroyed: ['m'], clearHold: true }]).outcome).toBe('cancelled');
  });

  it('keeps fractional and whole losses per site and never overwrites a living reserve', () => {
    const first = openFront({ party: force(120), colony, sites: [mine], prepared: true,
      standing: { ...standing, call: force(40).trades } }, ['g']);
    const state = postHour(first, 9);
    const p = state.posts[0]!;
    expect(p.attackLost).toBe(partySize(state.attackDead));
    expect(p.defenceLost).toBe(partySize(state.defenceDead));
    expect(p.attackCarry).toBeLessThan(10_000);
    expect(p.defenceCarry).toBeLessThan(10_000);
    expect(p.attackLost + p.defenceLost).toBeGreaterThan(0);
    const fresh = joinColony(state.reserve, force(17));
    const stopped = postHour({ ...state, reserve: fresh }, 10, [{hour: 10, cancel: true}]);
    const after = settleFront(stopped, force(5));
    expect(after.residents.human.actives + p.attackLost + p.defenceLost).toBe(642);
    expect(after.trades.active!.soldier! + p.attackLost + p.defenceLost).toBe(442);
  });

  it('charges only those ashore when the world itself is destroyed, including waiting relief', () => {
    const order = { ...standing, call: force(75).trades };
    const battle = openFront({ colony, party:force(120), prepared:true, sites:[mine], standing:order },[]);
    const prior = postHour(battle,4);
    expect(partySize(prior.attackDead)).toBeGreaterThan(0);
    const lost = lostAtSite(prior,force(12));
    expect(lost.outcome).toBe('cancelled');
    expect(lost.posts[0]).toMatchObject({control:0,restart:0,idle:false});
    expect(partySize(lost.attackDead)).toBe(132);
    expect(partySize(lost.defenceDead)).toBe(75);
    expect(partySize(lost.defender)+partySize(lost.attacker)).toBe(0);
    expect(lostAtSite(lost,force(12))).toBe(lost);
    expect(prior.outcome).toBe('fighting');
  });

  it('splits only settled goods and leaves nothing outside the two claims', () => {
    expect(divideStock(13.517)).toEqual({ kept: 13.517 / 4, returned: 13.517 - 13.517 / 4 });
  });
});

import { descentPlan } from '@atg/shared';
import { approachRound, firingTurn } from '../../src/services/groundSteps.js';

it('shares a turn with a raid, rotates after the last activation and silences only held guns', () => {
  const approach = { step: 0, hp: 100, distance: 0, mitigation: 0, plan: descentPlan(2, false, []),
    guns: ['g1','g2'].map(id => ({ id, powered: true, responds: true, key:'turret_light' as const, level:1 })),
    stock: { ore: 1, carbon: 1 } };
  expect(firingTurn(499, 500, 60)).toBe(false);
  expect(firingTurn(499, 559, 60)).toBe(true);
  expect(approachRound(approach, { fired: { g1: 1 }, ready: false, silent: [] }).shot).toBeUndefined();
  expect(approachRound(approach, { fired: { g1: 1 }, ready: true, silent: [] }).shot?.id).toBe('g2');
  expect(approachRound(approach, { fired: { g1: 1 }, ready: true, silent: ['g2'] }).shot?.id).toBe('g1');
  expect(approachRound(approach, { fired: {}, ready: true, silent: ['g1','g2'] }).status).toBe('landed');
});
