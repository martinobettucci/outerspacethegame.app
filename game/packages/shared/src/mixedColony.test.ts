/** @spec docs/BACKLOG.md#O2-39 */
/** @verifies docs/BACKLOG.md#O2-39 | docs/OVERHAUL.md §O6.19 | docs/DESIGN_GUIDE.md §4.2 | docs/BALANCE_LOG.md Round 39 | docs/DAT.md §14.98 */
import { describe, expect, it } from 'vitest';
import { CHASSIS_COST, chassisCapacity, OVERHAUL_COST, serviceChassis, WEAR_PER_DAY, wearChassis, workshopDay } from './chassis.js';
import { NEW_TEAM_LOSS, nextTeamDay, teamMix, teamWork } from './mixedTeams.js';
import { jobsOptimal } from './popv2.js';
import { emptyResidents, residentTotals, type Residents } from './residents.js';
import { isSiliconOrder, shareSilicon, SILICON_ORDERS, siliconFloor } from './siliconOrder.js';

const mix = (): Residents => ({
  human: { children: 40, actives: 120, seniors: 60 },
  forged: { children: 0, actives: 100, seniors: 10 },
  vess: { children: 40, actives: 80, seniors: 30 },
});
const plenty = { steel_l: 10, silicon: 10, fuel_cells: 10 };

describe('wear and workshop of the Forged', () => {
  it('wears the chassis in service, faster without parts, and never one on standby', () => {
    expect(wearChassis(mix(), 1, 1).forged).toEqual({ children: 0, actives: 99, seniors: 11 });
    expect(wearChassis(mix(), 1, 0).forged.actives).toBeCloseTo(100 * (1 - WEAR_PER_DAY.neglected), 9);
    expect(wearChassis(mix(), 0, 0).forged).toEqual(mix().forged);
    expect(residentTotals(wearChassis(mix(), 0.5, 0.5)).seniors).toBeGreaterThan(residentTotals(mix()).seniors);
    expect(wearChassis(mix(), 1, 1).human).toEqual(mix().human);
  });

  it('needs staff, and works more at each level', () => {
    const staffed = (level: 1 | 2 | 3) => [{ level, workforce: Math.round(0.7 * jobsOptimal('workshop', level, 500)) }];
    expect(chassisCapacity([], 500)).toBe(0);
    expect(chassisCapacity([{ level: 3, workforce: 0 }], 500)).toBe(0);
    const [one, two, three] = [1, 2, 3].map((level) => chassisCapacity(staffed(level as 1), 500));
    expect(one).toBeGreaterThanOrEqual(3);
    expect(two).toBeGreaterThan(one!);
    expect(three).toBeGreaterThan(two!);
  });

  it('overhauls first, then builds, and pays for exactly that', () => {
    const day = workshopDay({ worn: 3.9, order: 50, capacity: 5, stock: plenty, room: 100 });
    expect(day).toMatchObject({ overhauled: 3.9, built: 1.1, hold: null });
    expect(day.bill.steel_l).toBeCloseTo(3.9 * OVERHAUL_COST.steel_l + 1.1 * CHASSIS_COST.steel_l, 12);
    expect(day.bill.silicon).toBeCloseTo(3.9 * OVERHAUL_COST.silicon + 1.1 * CHASSIS_COST.silicon, 12);
    expect(day.bill.fuel_cells).toBeCloseTo(1.1 * CHASSIS_COST.fuel_cells, 12);
    const after = serviceChassis(mix(), day);
    expect(after.forged.actives).toBeCloseTo(105, 12);
    expect(after.forged.seniors).toBeCloseTo(6.1, 12);
  });

  it('names what holds the next chassis and never touches the silicon kept for meals', () => {
    const ask = (extra: object) => workshopDay({ worn: 0, order: 5, capacity: 10, stock: plenty, room: 100, ...extra });
    expect(ask({ stock: { ...plenty, fuel_cells: 2.2 * CHASSIS_COST.fuel_cells } })).toMatchObject({ built: 2.2, hold: 'fuel_cells' });
    expect(ask({ reserve: 10 })).toMatchObject({ built: 0, hold: 'silicon', bill: {} });
    expect(ask({ room: 1.5 })).toMatchObject({ built: 1.5, hold: 'room' });
    expect(ask({ capacity: 0 })).toMatchObject({ built: 0, hold: 'workshop' });
    expect(ask({ capacity: 0, order: 0 }).hold).toBeNull();
    expect(ask({})).toMatchObject({ built: 5, hold: null });
  });
});

describe('teams', () => {
  it('counts a difference for the hands that have it', () => {
    const team = teamMix(mix(), 1);
    expect(team).toEqual({ forged: 100 / 300, vess: 80 / 300 });
    expect(teamMix(mix(), 0)).toEqual({ forged: 0, vess: 80 / 200 });
    expect(teamMix(emptyResidents(), 1)).toEqual({ forged: 0, vess: 0 });
    expect(teamWork(team, 0, 1).output).toBeCloseTo(1 - NEW_TEAM_LOSS * 0.6, 12);
    expect(teamWork(team, 2, 1)).toEqual({ output: 1 + 0.04 / 3, inputs: 1 });
    expect(teamWork(team, 9, 0).output).toBe(1);
    expect(teamWork(team, 9, 1).inputs).toBeCloseTo(1 - 0.06 * (80 / 300), 12);
  });
  it('changes nothing for humans, whatever the day', () => {
    for (const day of [0, 0.5, 1, 4, Infinity]) expect(teamWork({ forged: 0, vess: 0 }, day, 1)).toEqual({ output: 1, inputs: 1 });
  });
  it('announces its next change once', () => {
    expect([0, 1, 3.9, 4, 50].map(nextTeamDay)).toEqual([1, 4, 4, null, null]);
  });
});

describe('silicon', () => {
  it('serves the first use entirely, then the next, and invents nothing', () => {
    const needs = { parts: 2, meals: 3, fleet: 10 };
    expect(shareSilicon(4, needs, ['parts', 'meals', 'fleet'])).toEqual({ parts: 2, meals: 2, fleet: 0 });
    expect(shareSilicon(4, needs, ['fleet', 'parts', 'meals'])).toEqual({ parts: 0, meals: 0, fleet: 4 });
    expect(shareSilicon(-1, needs, ['fleet', 'parts', 'meals'])).toEqual({ parts: 0, meals: 0, fleet: 0 });
    expect(shareSilicon(99, needs, ['fleet', 'parts', 'meals'])).toEqual(needs);
  });
  it('knows the six orders and refuses any other list', () => {
    expect(new Set(SILICON_ORDERS.map(String)).size).toBe(6);
    expect(SILICON_ORDERS.every(isSiliconOrder)).toBe(true);
    for (const bad of [null, [], ['parts', 'parts', 'fleet'], ['parts', 'meals'], ['parts', 'meals', 'fleet', 'fleet'], ['a', 'b', 'c']])
      expect(isSiliconOrder(bad)).toBe(false);
  });
  it('keeps ten days of emergency meals for the Vess, and nothing on a world without them', () => {
    expect(siliconFloor(mix())).toBeCloseTo((80 + 0.6 * 70) * 0.0001 * 10, 12);
    expect(siliconFloor(emptyResidents())).toBe(0);
  });
});
