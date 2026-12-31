/** @spec docs/BACKLOG.md#O4-24 | docs/COMBAT.md §29.5 | docs/DAT.md §14.222
 * @verifies docs/BACKLOG.md#O4-24 | docs/COMBAT.md §§29.3–6 | docs/BALANCE_LOG.md Round 91 */
import { expect, it } from 'vitest';
import { advanceGround, beginGround, groundColony, GROUND } from './groundAssault.js';
import { emptyParty, partySize } from './groundParty.js';
import { residentTotals, residentsOf } from './residents.js';
import { tradeCounts } from './trades.js';
import {
  LEAFLET, decideLeaflet, leafletDeadline, leafletHour, surrenderGround,
} from './groundLeaflet.js';

const call = tradeCounts({ soldier: 120 }, 120);
function stalemate() {
  const opening = beginGround({
    prepared:true, colony:{ residents:residentsOf({ children:4, actives:300, seniors:8 },{}),
      trades:{ active:{ soldier:120 } } },
    sites:[{ id:'mine', key:'mine', level:1, status:'active' }],
    party:{ people:{ human:120, forged:0, vess:0 }, trades:call },
    standing:{ call, priority:[], leaflet:'refuse' },
  });
  return advanceGround(opening,GROUND.absentHours);
}

it('uses the longer floor for everyone and spends the decision day inside the existing limit', () => {
  expect(LEAFLET).toMatchObject({ first:36, until:96, hours:24, ships:1 });
  for (let h=0; h<=GROUND.hours; h++) {
    const due = leafletDeadline(h);
    if (h < 36 || h >= 96) expect(due).toBeUndefined();
    else {
      expect(due).toBe(h + 24);
      expect(due).toBeLessThan(GROUND.hours);
    }
  }
  expect(leafletDeadline(36.5)).toBeUndefined();
});

it('allows exactly one counter, switches the signer and never takes it by silence', () => {
  expect(decideLeaflet('offered','attack','accept')).toBeUndefined();
  expect(decideLeaflet('offered','defence','counter')).toBe('countered');
  expect(decideLeaflet('countered','defence','refuse')).toBeUndefined();
  expect(decideLeaflet('countered','attack','counter')).toBeUndefined();
  expect(decideLeaflet('countered','attack','accept')).toBe('withdrawn');
  expect(decideLeaflet('offered','defence','accept')).toBe('surrendered');
  expect(decideLeaflet('offered','defence','refuse')).toBe('refused');
  expect(decideLeaflet('offered','clock')).toBe('refused');
  expect(decideLeaflet('offered','clock','accept')).toBe('surrendered');
  expect(decideLeaflet('countered','clock','accept')).toBe('refused');
  for (const phase of ['surrendered','withdrawn','refused','void'] as const) {
    expect(decideLeaflet(phase,'defence','accept')).toBeUndefined();
    expect(decideLeaflet(phase,'clock','accept')).toBeUndefined();
  }
});

it('charges interrupted work without a shot, a casualty, a posting or a catch-up exchange', () => {
  const start = stalemate();
  expect(start.outcome).toBe('fighting');
  const end = leafletDeadline(start.hour)!;
  let state = start;
  while (state.hour < end) state = leafletHour(state);
  expect(state).toEqual({ ...start, hour:end,
    posts:start.posts.map(p => ({ ...p, idleHours:p.idleHours+LEAFLET.hours })) });
  const result = advanceGround(state,GROUND.hours);
  expect(result.outcome).toBe('repelled');
  expect(result.hour).toBe(GROUND.hours);
  const control = advanceGround(start, GROUND.hours - LEAFLET.hours);
  expect(result.attackDead).toEqual(control.attackDead);
  expect(result.defenceDead).toEqual(control.defenceDead);
  expect(start.hour).toBe(36);
  expect(() => leafletHour(result)).toThrow(RangeError);
});

it('accepts only a living force on a legal hour and settles the two surviving rolls without another loss', () => {
  const start = stalemate();
  const taken = surrenderGround(start);
  expect(taken.outcome).toBe('taken');
  expect(taken.attackDead).toEqual(start.attackDead);
  expect(taken.defenceDead).toEqual(start.defenceDead);
  expect(taken.posts[0]).toMatchObject({ control:0, idle:false, restart:0 });
  expect(residentTotals(groundColony(taken).residents).actives
    + partySize(taken.attackDead) + partySize(taken.defenceDead)).toBe(420);
  expect(() => surrenderGround({ ...start, hour:35, earliest:24 })).toThrow(RangeError);
  expect(() => surrenderGround({ ...start, hour:GROUND.hours })).toThrow(RangeError);
  expect(() => surrenderGround({ ...start, attacker:emptyParty() })).toThrow(RangeError);
  expect(() => surrenderGround({ ...start, posts:[] })).toThrow(RangeError);
  expect(() => surrenderGround(taken)).toThrow(RangeError);
});
