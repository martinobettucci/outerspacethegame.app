/** @verifies docs/BACKLOG.md#O6-40 | docs/DAT.md §14.63 | docs/DESIGN_GUIDE.md §19 */
import { describe, expect, it } from 'vitest';
import { openingIntervals, prioritiseMetal } from '../../src/db/openingIntervals.js';

describe('Time spent reaching a second world', () => {
  const hardware = { shipyardDays: 34, hullOrderDays: 44, hullBuiltDays: 45, colonyHardwareDays: 48.5 };
  it('accounts once for the real dates, including immediate departures', () => {
    const intervals = openingIntervals({
      ...hardware,
      colonyLaunchDays: 48.5,
      arrivalDays: 49.95215,
      secondWorldDays: 52.95215,
    });
    expect(intervals).toEqual({
      industry: 34,
      hullSavings: 10,
      assembly: 1,
      program: 3.5,
      provisioning: 0,
      flight: 1.45215,
      settlement: 3,
    });
    expect(Object.values(intervals).reduce((a, b) => a + b, 0)).toBeCloseTo(52.95215, 5);
  });
  it('does not convert denied recruitment into an instant trip', () => {
    expect(openingIntervals(hardware)).toEqual({
      industry: 34,
      hullSavings: 10,
      assembly: 1,
      program: 3.5,
    });
    expect(openingIntervals({})).toEqual({});
    expect(openingIntervals({ ...hardware, colonyLaunchDays: 54.001 })).toMatchObject({
      provisioning: 5.501,
    });
  });
  it.each([
    { arrivalDays: 55 },
    { shipyardDays: -1 },
    { shipyardDays: Infinity },
    { shipyardDays: 20, hullOrderDays: 19 },
  ])('rejects a broken chronology %j', (dates) => {
    expect(() => openingIntervals(dates)).toThrow(RangeError);
  });
});

describe('Foundry supply shift', () => {
  const row = (recipe: string, workforce: number, ideal: number, producing = true) => ({
    site: { recipe, workforce },
    workforce,
    ideal,
    producing,
  });
  it('covers the ore mine before a furnace, preserving the support shifts', () => {
    const jobs = [
      row('steel_l', 30, 35),
      row('extract:ore', 124, 130),
      row('extract:carbon', 25, 35),
      row('cells_from_temperate', 17, 35),
      row('steel_l', 0, 35, false),
    ];
    prioritiseMetal(jobs);
    expect(jobs.map((x) => x.workforce)).toEqual([19, 13, 0, 34, 130]);
    expect(jobs.reduce((sum, j) => sum + j.workforce, 0)).toBe(196);
  });
  it('keeps workers when there is no shortfall or no active destination', () => {
    const jobs = [row('steel_l', 35, 35), row('extract:ore', 0, 20, false), row('extract:carbon', 30, 35)];
    prioritiseMetal(jobs);
    expect(jobs.map((x) => x.workforce)).toEqual([35, 0, 30]);
  });
  it('releases only the necessary seats before applying any increase', () => {
    const jobs = [row('steel_l', 34, 35), row('extract:carbon', 28, 35), row('extract:ore', 12, 13)];
    prioritiseMetal(jobs);
    expect(jobs.map((x) => x.workforce)).toEqual([26, 35, 13]);
  });
});
