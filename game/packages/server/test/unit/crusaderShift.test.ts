/** @spec docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @verifies docs/BACKLOG.md#O5-39 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §3.2-v2 n | docs/DAT.md §14.180 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.180 | docs/MANUAL_PLAN.md §10.157 */
/** @spec docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
/** @verifies docs/BACKLOG.md#O1-70 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.167 | docs/DESIGN_SYSTEM.md §§6–9 | docs/DESIGN_SYSTEM_APP.md §14.168 | docs/MANUAL_PLAN.md §10.147 */
import { describe, expect, it } from 'vitest';
import { readAboard } from '../../src/services/crusaderShift.js';
import { forgedPace, residentNeeds } from '@atg/shared';
import { residentsAboard } from '../../src/sim/aboard.js';

const shiftAboard = (...args: Parameters<typeof readAboard>) => readAboard(...args).shift;
const census = {
  children: 60, actives: 200, seniors: 40,
  peoples: { forged: { actives: 80, seniors: 2 }, vess: { children: 20, actives: 70, seniors: 10 } },
};
const supplies = { water: 100, oxygen: 100, food_1: 200, food_3: 100, fuel_cells: 100, silicon: 10 };

describe('The shift a Crusader can support on present stores', () => {
  it('counts adults of each people without serving or altering the real stock', () => {
    const held = Object.freeze({ ...supplies });
    const copy = structuredClone(census);
    expect(shiftAboard(copy, held)).toEqual({ human: 50, forged: 80, vess: 70 });
    expect(held).toEqual(supplies);
    expect(copy).toEqual(census);
  });

  it('counts awake Forged and honours the daily oxygen threshold for the living', () => {
    const needs = residentNeeds(residentsAboard(census), true, 0);
    const stock = { ...supplies, fuel_cells: needs.cells / 4, oxygen: needs.oxygen };
    expect(shiftAboard(census, stock)).toEqual({ human: 50, forged: 20, vess: 70 });
    expect(shiftAboard(census, { ...stock, oxygen: 0 })).toEqual({ human: 0, forged: 20, vess: 0 });
    expect(shiftAboard(census, { ...stock, water: 0 })).toEqual({ human: 50, forged: 0, vess: 70 });
  });

  it('distinguishes no census from no eligible adult', () => {
    expect(shiftAboard(null, supplies)).toBeNull();
    expect(shiftAboard({ children: 90 }, null)).toEqual({ human: 0, forged: 0, vess: 0 });
  });
});

it('separates service, standby, wear and the early end of an airless day without consuming stores', () => {
  const needs = residentNeeds(residentsAboard(census), true, 0);
  const stores = Object.freeze({ ...supplies, fuel_cells: needs.cells / 4 });
  const result = readAboard(census, stores);
  expect(result.shift?.forged).toBe(20);
  expect(result.forgedCensus).toMatchObject({ actives: 80, seniors: 2 });
  expect(result.forgedCensus?.worn).toBeCloseTo(0.2, 10);
  expect(readAboard(census, { ...stores, oxygen: 0 }).forgedCensus?.worn).toBe(0);
  expect(readAboard(census, { ...stores, silicon: 0 }).forgedCensus?.worn).toBeCloseTo(0.4, 10);
  expect(readAboard(null, stores).forgedCensus).toBeNull();
});

it('keeps the same hundred days for the last Forged in service aboard a mobile world', () => {
  const last = { ...census, peoples: { forged: { actives: 0.001, seniors: 31.7 } } };
  const reading = readAboard(last, supplies).forgedCensus!;
  expect(forgedPace(reading, { worn: reading.worn, built: 0, overhauled: 0 }).daysLeft).toBe(100);
});
