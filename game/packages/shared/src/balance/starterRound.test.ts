/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @verifies docs/BACKLOG.md#O5-23 | docs/DESIGN_GUIDE.md §3.4.1 | docs/BALANCE_LOG.md Round 46 */
/** @verifies docs/BACKLOG.md#O6 | docs/OVERHAUL.md §§O6.2–O6.5 | docs/FLIGHT.md §§1–6/12 | docs/DESIGN_GUIDE.md §§1–8/11–12/17/19 | docs/BALANCE_LOG.md Rounds 9–12 */
/** @verifies docs/BACKLOG.md#O6-49 | docs/DESIGN_GUIDE.md §19 | docs/BALANCE_LOG.md Round 43 */
/** @verifies docs/BACKLOG.md#O6-54 | docs/DESIGN_GUIDE.md §1 | docs/BALANCE_LOG.md Round 42 */
import { describe, expect, it } from 'vitest';
import { cohort } from './campaignRound.js';
import { opening } from './starterRound.js';
import { researchFirst, starterStress } from './starterStress.js';
import { count, shift, starterWorld, type Line } from './starterWorld.js';

describe('Deterministic starter careers', () => {
  it('locks the stream and pays every step, preserving fractional census and gas stocks', () => {
    const w = starterWorld(6);
    expect(w).toMatchObject({ size: 'm', quality: 'F', tiles: 11,
      stock: { ore: 116, silicon: 32, water: 37, food_1: 37, fuel_hot: 150 },
      pyramid: { children: 64, actives: 191, seniors: 95 }, deposits: { ore: 7944 } });
    expect(count(w.pyramid)).toBe(350);
    // The homes take their crew first, so the births are those of a full service (Round 46).
    const a = opening(6, { traceShifts: true });
    expect(a).toEqual(opening(6, { traceShifts: true }));
    expect(a.audit.find(r => r.event === 'probe')!.stock.fuel_hot).toBe(132.5);
    expect(a.audit.find(r => r.event === 'freighter')!.stock.fuel_hot).toBe(72.5);
    expect(a.audit.filter(r => r.event === 'shift')).toHaveLength(a.dates.embark! * 4);
    expect(a.audit.every(r => Object.values(r.stock).every(v => v >= 0 && Number.isFinite(v)))).toBe(true);
    expect(a.dates.owned! - a.dates.landfall!).toBeCloseTo(3);
    expect(a.snapshots[9]!.population).toBeCloseTo(328.676);
    expect(opening(6, { cargoFirst: true }).dates.firstBuild).toBeLessThan(a.dates.firstBuild!);
    expect(opening(6, { cargoFirst: true }).dates.owned).toBeUndefined();
  });

  it('matches 256 seeds on both clocks with ten uncensored daily observations', () => {
    const row = cohort(256, {}, true);
    expect(row.days).toHaveLength(10);
    expect(row.maxDriftSeconds).toBeLessThanOrEqual(3.6);
    expect(row.days.every(s => s.population.n === 256 && s.minFood > 0 && s.minWater > 0 &&
      s.illness + s.famine + s.unemployment + s.dead + s.locks === 0)).toBe(true);
    expect(row.days[9]!.natural).toBeCloseTo(31.674, 2);
    expect(row.milestones.starterShip).toMatchObject({ byDay10: 256, median: 0 });
    expect(row.milestones.probe).toMatchObject({ byDay10: 256, median: 0.25 });
    expect(row.milestones.firstFlight.n).toBe(157);
    expect(row.tradeBefore8).toBe(81);
    expect(row.noUnassistedReturn).toBe(157);
    // The opening keeps its staffing policy. An empty trace shift now delays the median by one watch.
    expect(row.milestones.firstBuild).toMatchObject({ byDay10: 0, n: 256, median: 40 });
    expect(row.milestones.owned).toMatchObject({ byDay10: 0, n: 165 });
    expect(row.unpaid.map(u => u.index)).toEqual([]);
  }, 60000);

  it('counts the registration age in game days, so the clock speed does not move the outcome', () => {
    const fast = opening(6, { scale: 3600, history: 'fresh' });
    expect(fast.blocked).toBeNull();
    // The hull and its equipment are ready first, then wait for the first recruitment.
    expect(fast.dates.colonyKit).toBe(44.75);
    expect(fast.dates.crew).toBe(45);
    expect(opening(6, { scale: 1, history: 'fresh' }).dates.owned).toBeDefined();
    expect(opening(6, { scale: 3600, history: 'returning' }).dates.owned).toBeDefined();
    expect(() => cohort(1, { history: 'fresh' }, true)).toThrow();
  });

  it('distinguishes a refused fare, a geological shortfall and a policy-limited target', () => {
    expect(opening(46, { policy: 'control' }).blocked).toBe('voyage fuel');
    expect(opening(46)).toMatchObject({ blocked: null, tank: 72.5 });
    // Every one of the 256 seeds pays its programme now: a shorter observation stops one before it.
    expect(opening(53)).toMatchObject({ blocked: null });
    const limited = opening(53, { horizon: 40 });
    expect(limited.blocked).toBe('horizon: learn colony_program');
    expect(limited.bill).toEqual({ ore: 100, steel_l: 50, fuel_cells: 25 });
    expect(limited.oreLeft).toBeGreaterThan(0);
    expect(opening(53).injected).toBe(0);
    const seed = Array.from({ length: 64 }, (_, i) => i).find(i => {
      const w = starterWorld(i);
      return w.wild.every(t => t.climate !== 'temperate') && w.wild.some(t => t.climate !== 'poison') &&
        opening(i, { allowExtreme: true }).dates.owned != null;
    })!;
    expect(opening(seed).blocked).toBe('no temperate target');
    expect(['hot', 'cold']).toContain(opening(seed, { allowExtreme: true }).expeditionClimate);
  });

  it('detects an ore trap even after a real pad refund and avoids it without a grant', () => {
    expect(researchFirst(6)).toMatchObject({ starting: 116, free: 3, refund: 4, mine: 8, trapped: true });
    expect(researchFirst(6, true)).toMatchObject({ free: 18, stop: 'reserved probe', trapped: false });
    const rows = Array.from({ length: 1024 }, (_, i) => i);
    expect(rows.filter(i => researchFirst(i).trapped)).toHaveLength(152);
    expect(rows.some(i => researchFirst(i, true).trapped)).toBe(false);
  });

  it('shows real pressure in negative controls and does not burn the same input twice', () => {
    const s = starterStress();
    expect(s).toEqual(starterStress(3600));
    expect(s.dry.at(-1)).toMatchObject({ day: 3, population: 0 });
    expect(s.hunger.at(-1)).toMatchObject({ day: 10, population: 0 });
    expect(s.relief.at(-1)).toMatchObject({ day: 10, clocks: 0, famine: 0 });
    expect(s.trips).toEqual([{ aboard: 200, survivors: 195, relief: 5 }, { aboard: 211, survivors: 206, relief: 0 }]);
    expect(s.jammed).toBe(0);
    expect(s.released).toBeGreaterThan(0);
    const w = starterWorld(6);
    w.stock.ore = 1;
    const line: Line = { key: 'smelter', recipe: 'steel_l', level: 1, output: 'steel_l',
      active: true, runPct: 0, workforce: 0 };
    shift(w, [line, { ...line }], { steel_l: 100 }, 0.25);
    expect(w.stock.steel_l!).toBeGreaterThan(0);
    expect(w.stock.ore! + 2 * w.stock.steel_l!).toBeCloseTo(1);
    expect(() => shift(w, [], {}, 1)).toThrow();
    expect(() => opening(-1)).toThrow();
    expect(() => opening(0, { horizon: 9 })).toThrow();
    expect(() => cohort(0)).toThrow();
  });
});

/** @verifies docs/BACKLOG.md#O5-38 | docs/BALANCE_LOG.md Round 83 */
it('keeps the first ten days supplied with mixed starters on both clocks', () => {
  const starts = cohort(256, { mixed: true }, true);
  expect(starts.days.every(d => d.population.n === 256 && d.famine + d.locks + d.dead === 0)).toBe(true);
  expect(Math.min(...starts.days.map(d => d.minWater))).toBeCloseTo(29.538405, 5);
  expect(Math.min(...starts.days.map(d => d.minFood))).toBeCloseTo(21.916157, 5);
  expect(starts.milestones.firstBuild).toMatchObject({ n: 256, median: 39.5 });
  expect(starts.maxDriftSeconds).toBeLessThanOrEqual(3.6);
  // One measured opening. The crew leaves these two mines for the next orders.
  let day = 0;
  const stops: Record<string, number> = {};
  opening(6, { mixed: true, horizon: 10, observe({ sites, rates, elapsedDays }) {
    for (const site of sites) {
      if (!site.active || !site.output || site.workforce) continue;
      stops[site.output] ??= day;
      expect(rates[site.output] ?? 0).toBeLessThanOrEqual(0);
    }
    day += elapsedDays;
  } });
  expect(stops).toMatchObject({ lithium: 7.25, silicon: 7.25 });
}, 60000);
