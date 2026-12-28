/** @spec docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-54 | docs/DESIGN_GUIDE.md §§4.2, 4.4, 6.0 | docs/DAT.md §14.159 */
/** @verifies docs/BACKLOG.md#O2-48 | docs/DESIGN_GUIDE.md §4.4 */
import { expect, it } from 'vitest';
import { advanceSchool } from './school.js';
import { advanceWorks, type PacedWork } from './pacedWorks.js';
import { emptyResidents } from './residents.js';
import { censusTrades, splitTrades, joinTrades, tradeFactor, tradeTotal, tradeTargets } from './trades.js';
const target = { civilian: 20, engineer: 20, medic: 20, soldier: 20, official: 20 };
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

it('keeps an unfed class civilian through several counts despite ample metal', () => {
  const store = { food_1: 0, food_2: 0, food_3: 0, steel_l: 1 };
  let rolls: import('./trades.js').Trades = { target };
  const residents = { ...emptyResidents(), human: { children: 0, actives: 100, seniors: 0 } };
  let work: PacedWork | undefined;
  for (let count = 0; count < 4; count++) {
    const day = advanceSchool(rolls, residents, true, 24_000, work);
    rolls = day.trades;
    work = advanceWorks([day.work!], { stock: store, kept: {}, base: {} }, 24_000, 24_000).works[0]!;
    expect(work).toMatchObject({ state: 'waiting', doneMs: 0 });
    expect(tradeTotal(rolls.active)).toBe(0);
    expect(tradeFactor('extract:ore', rolls.active, 100)).toBe(1);
  }
});
