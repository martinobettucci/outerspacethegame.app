/** @spec docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 */
/** @verifies docs/BACKLOG.md#O5-38 | docs/DESIGN_GUIDE.md §3.4.1 | docs/DAT.md §14.173 | docs/DESIGN_SYSTEM_APP.md §14.174 */
/** @spec docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BACKLOG.md#O5-35 | docs/BACKLOG.md#O5-37 | docs/DESIGN_GUIDE.md §6.0 | docs/DAT.md §14.154 */
/** @verifies docs/BALANCE_LOG.md Round 63 */
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../buildings.js';
import { constructionPace, constructionTerms, PREFABRICATION, WORK_CREWS } from '../constructionPace.js';
import { governancePrivileges } from '../diplomacy.js';
import { industryEfficiency, EFFICIENCY_MU } from '../formulas.js';
import { advanceWorks, newWork, workDone, workPerDay } from '../pacedWorks.js';
import { jobsOptimal, STARTER_POP } from '../popv2.js';
import { planetTechAvailability, STARTER_PRE_UNLOCKED } from '../techtree.js';
import { DAY_MS, starterWorld } from './starterWorld.js';

const voices = (n: number) => governancePrivileges(Array.from({ length: n }, () => 'industrialist' as const)).industrialDuration;
const mine = BUILDINGS.mine;
const levels = [1, 2, 3] as const;
const rounded = (n: number) => Math.round(n * 100) / 100;

describe('Round 63, three mines on different deposits', () => {
  it('finishes every opening at the price quoted, with no free study', () => {
    const worlds = Array.from({ length: 256 }, (_, i) => starterWorld(i, true));
    const ore = worlds.map(w => w.stock.ore!);
    expect([Math.min(...ore), Math.max(...ore)]).toEqual([100, 130]);
    expect(worlds.every(w => !w.stock.steel_l && w.pyramid.actives === 191)).toBe(true);
    expect(PREFABRICATION.some(key => STARTER_PRE_UNLOCKED.includes(key))).toBe(false);
    for (const w of worlds) {
      const dna = planetTechAvailability(w.seed);
      expect(PREFABRICATION.every(key => dna.available.has(key))).toBe(true);
    }
    const deposits = ['ore', 'carbon', 'silicon'] as const;
    const shift = Math.round(EFFICIENCY_MU * jobsOptimal('mine', 1, STARTER_POP));
    expect((shift + WORK_CREWS[0]) * deposits.length).toBe(165);
    for (const [government, workers, hours] of [[0, 0, 6], [0, 20, 4.2], [1, 0, 4.5], [1, 20, 3.15]] as const) {
      const terms = constructionTerms(voices(government), 0, 0, 191, STARTER_PRE_UNLOCKED);
      const { totalMs } = constructionPace(1, terms, workers, DAY_MS);
      expect(totalMs).toBe(Math.round(DAY_MS * hours / 24));
      let finished = 0;
      for (const w of worlds) {
        const queue = deposits.map(key => newWork(mine.placementCost, totalMs, key));
        const result = advanceWorks(queue, { stock: w.stock, base: {}, kept: {} }, totalMs, DAY_MS);
        expect(result.turns.every(t => t.turn !== 'stopped')).toBe(true);
        expect(w.stock.ore! - result.stock.ore!).toBeCloseTo(24, 10);
        finished += result.works.filter(workDone).length;
      }
      expect(finished).toBe(768);
    }
  });

  it.each([
    [STARTER_POP, [0.84, 7.11, 40.28]], [8_000, [0.26, 2.27, 12.65]],
  ] as const)('measures the cost of taking the same adults out of another mine at population %i', (population, lost) => {
    const terms = constructionTerms(1, 0, 0, 0, []);
    const job = levels.map(level => {
      const workers = WORK_CREWS[level - 1]!;
      const { normalHours, hours } = constructionPace(level, terms, workers);
      const posts = jobsOptimal('mine', level, population);
      const atBest = Math.round(posts * EFFICIENCY_MU);
      const daily = mine.batchesPerDayByLevel![level - 1]!;
      const cost = daily * (1 - industryEfficiency((atBest - workers) / posts)) * hours / 24;
      return { cost: rounded(cost), benefit: rounded(daily * (normalHours - hours) / 24) };
    });
    expect(job.map(j => j.cost)).toEqual(lost);
    expect(job.map(j => j.benefit)).toEqual([0.75, 6, 36]);
  });

  it.each([
    [1, false, [99.60, 74.70, 49.80]], [2, false, [124.49, 93.37, 62.25]], [3, true, [128, 96, 64]],
  ] as const)('caps the daily ore rate with %i industrial voices, a posted engineer, trades and all studies', (n, limited, rates) => {
    const terms = constructionTerms(voices(n), 0.2, 2400, 4000, PREFABRICATION);
    const costs = [mine.placementCost, ...mine.levelUpCost];
    expect(levels.map(level => {
      const i = level - 1;
      const pace = constructionPace(level, terms, WORK_CREWS[i]!, DAY_MS);
      expect(pace.limited).toBe(limited);
      return rounded(workPerDay(newWork(costs[i]!, pace.totalMs, 'mine'), DAY_MS).ore!);
    })).toEqual(rates);
  });
});
