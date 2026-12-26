/** @verifies docs/BACKLOG.md#O2-48 | docs/DESIGN_GUIDE.md §4.4 */
import { expect, it } from 'vitest';
import { advanceTrades, censusTrades, splitTrades, joinTrades, tradeFactor, tradeTotal, tradeTargets } from './trades.js';
const target = { civilian: 20, engineer: 20, medic: 20, soldier: 20, official: 20 };
it('settles a long interval like separate counts even with a short store', () => {
  for (const kg of [0, 4, 53, 200]) {
    let state = { target }, paid = 0;
    for (let i=0;i<19;i++) {
      const day = advanceTrades(state, 103, kg-paid, true, 1);
      state = {target, ...day.state}; paid += day.kg;
    }
    expect(advanceTrades({target},103,kg,true,19)).toEqual({state,kg:paid});
  }
});
it('leaves a post for a day; cancellation never graduates or refunds',()=>{
  const first = advanceTrades({target},100,20,true,1);
  expect(first.kg).toBe(5);
  expect(tradeTotal(first.state.training)).toBe(5);
  const lost = advanceTrades(first.state,100,15,false,1);
  expect(tradeTotal(lost.state.active)).toBe(0);
  expect(tradeTotal(lost.state.training)).toBe(0);
  expect(lost.kg).toBe(0);
});
it('keeps both rolls across a partial passage',()=>{
  const state = {active:{engineer:5, medic:3}, senior:{soldier:2}};
  const {left,moved}=splitTrades(state,{actives:10,seniors:3},{actives:5,seniors:1});
  expect(tradeTotal(moved.active)).toBe(4);
  expect(joinTrades(left,moved)).toMatchObject(state);
});
it('validates exact shares and caps the gain',()=>{
  expect(tradeTargets({...target, medic:19})).toBe(false);
  expect(tradeTargets(target)).toBe(true);
  expect(tradeFactor('food_1',{},100)).toBe(1);
  expect(tradeFactor('food_1',{medic:100},100)).toBe(1.1);
});
it('moves retiring specialists and admits new adults without a skill',()=>{
  const before={actives:10,seniors:0};
  const state=censusTrades({active:{soldier:10}},before,{actives:10,seniors:4},4);
  expect(state).toMatchObject({active:{soldier:6},senior:{soldier:4}});
  expect(censusTrades(state,{actives:10,seniors:4},{actives:14,seniors:0},0,4).active).toEqual({soldier:10});
});
it('carries a retirement across a rounding boundary, even below half a seat',()=>{
  const next=censusTrades({active:{medic:10}},{actives:9.6,seniors:0.4},{actives:9.4,seniors:0.6},0.2);
  expect(next.senior).toEqual({medic:1});
});
it('does not hide the last half seat in floating point subtraction',()=>{
  const all=splitTrades({active:{engineer:2}},{actives:1.49999999999999,seniors:0},{actives:1,seniors:0});
  expect(all.moved.active).toEqual({engineer:1});
  expect(all.left.active).toEqual({engineer:1});
});
