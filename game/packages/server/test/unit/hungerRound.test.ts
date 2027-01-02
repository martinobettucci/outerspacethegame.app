/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @spec docs/BACKLOG.md#O2-58 | docs/GAME_BOOK.md §10 | docs/DESIGN_GUIDE.md §§3.2-v2, 4.4 | docs/DAT.md §14.205 */
/** @verifies docs/BACKLOG.md#O2-58 | docs/BALANCE_LOG.md Round 90 */
import { readFileSync } from 'node:fs';
import {
  CLOCK_DAYS, crewNeeded, residentsOf, settleResidents, settleShift, stableSplit,
  type ClockFamily, type ServiceKey,
} from '@atg/shared';
import { describe, expect, it, vi } from 'vitest';
import { populationDay } from '../../src/sim/ageForecast.js';
import { gameDaysToRealMs } from '../../src/sim/lazy.js';
import { populationIndicators } from '../../src/sim/population.js';
import type { ProductionSnapshot } from '../../src/sim/rebase.js';
import { survivingShifts } from '../../src/sim/staffing.js';
import { isRelieved, isStarving } from '../../src/sim/survival.js';

// Only this comparison uses the former distribution. The same day, clock,
// services and staff calculation run on both sides, with no switch in the game.
const run = vi.hoisted(() => ({ former: false }));
// The census now reads this module inside the shared package.
vi.mock('../../../shared/dist/residents.js', async importOriginal => {
  const rules = await importOriginal<typeof import('../../../shared/dist/residents.js')>();
  return { ...rules, buryClock: (...args: Parameters<typeof rules.buryClock>) =>
    (run.former ? rules.bury : rules.buryClock)(...args) };
});

const sites: ServiceKey[] = ['residential', 'shipyard', 'probe_pad', 'workshop', 'warehouse', 'spaceport',
  'research_center', 'telescope', 'clinic', 'market', 'obs_station', 'commerce_district'];
const level = (key: ServiceKey): 1 | 3 => key === 'residential' ? 1 : 3;
const start = Date.UTC(2032, 0, 1);
const record = readFileSync(new URL('../../../../../docs/BALANCE_LOG.md', import.meta.url), 'utf8').split('## Round 90.')[1];

/** Fill whole posts up to the recommended crew. No hiring after day zero. */
function firstTeams(population: number, adults: number): Parameters<typeof survivingShifts>[0] {
  let left = Math.floor(adults);
  const teams = sites.map(id => {
    const workforce = Math.min(left, crewNeeded(id, level(id), population));
    left -= workforce;
    return { id, workforce };
  });
  expect(left).toBe(0);
  return teams.filter(b => b.workforce);
}

type Reading = [population: number, onShift: number, children: number];
function rescue(initial: number, family: ClockFamily, dry: number, speed: number, former: boolean) {
  run.former = former;
  const ms = gameDaysToRealMs(1, speed);
  const deadline = new Date(start + CLOCK_DAYS[family] * ms).toISOString();
  let census = settleResidents(residentsOf(stableSplit(initial), null));
  let teams = firstTeams(initial, census.pyramid.actives);
  let credit = 0, illness = 0, unempOverDays = 0;
  const readings: Reading[] = [];
  for (let day = 0; day <= dry + 60; day++) {
    // At the deadline the last losses precede delivery. An empty world stays empty.
    if (!census.population) {
      if ([dry, dry + 30, dry + 60].includes(day)) readings.push([0, 0, 0]);
      continue;
    }
    const { residents, population, pyramid } = census;
    const stocks = { food_2: day < dry && family === 'food' ? 0 : 100,
      water: day < dry && family === 'water' ? 0 : 100, med_2: 100 };
    const services = teams.map(({ id, workforce }) => {
      const key = id as ServiceKey;
      return { id, key, level: level(key), workforce };
    });
    const shift = { world: { residents, population, stocks, planetMultiplier: 1, deposits: {} },
      services, repairs: [], posts: [], actives: pyramid.actives, attending: 0,
      assigned: teams.reduce((sum, b) => sum + b.workforce, 0), storageBaseT: 1000, depotBonusT: 0 };
    const { rates, rateInput, crewed, workforce, hands } = settleShift(shift);
    const snap: ProductionSnapshot = {
      ...census, rates, rateInput, shift, workforce, hands, stocks, illness, unempOverDays,
      bodyId: 'world', ownerId: 'owner', size: 's', quality: 'B', climate: 'temperate', artificial: false, land: null,
      serviceRates: crewed.rates, serviceCrews: {}, standby: { share: 0, lacks: [] },
      buildings: services.map(b => ({ ...b, status: 'active', recipe: null, lines: null, runPct: 100 })),
      clockDeadlines: day < dry ? { [family]: deadline } : {}, demoCounters: {},
      popAsOfMs: start + day * ms, colonizedAtMs: null, trades: {}, holders: {}, idle: [],
      storageCapT: shift.storageBaseT, industries: [], deposits: {}, depositInitial: {}, pooled: {}, pooledT: 0,
      works: { works: [], kept: {}, base: {}, nextMs: null }, formerPort: { rate: 1, openQuays: undefined },
      formerSight: 0, serviceSettles: null, hoverShips: [], repairShips: [], chassisOrder: 0, chassisRecycle: 0,
    };
    if (day === 0) expect(isStarving(snap, family)).toBe(true);
    if (day === dry) expect(isRelieved(snap, family)).toBe(true);
    if ([dry, dry + 30, dry + 60].includes(day)) {
      const { onShift } = populationIndicators(snap);
      expect(onShift).toBeLessThanOrEqual(pyramid.actives);
      readings.push([population, onShift, pyramid.children]);
    }
    if (day === dry + 60) break;
    const next = populationDay(snap, start + (day + 1) * ms, speed, 0);
    const thinned = survivingShifts(teams, pyramid.actives, next.census.pyramid.actives, credit);
    if (thinned) { teams = thinned.retained; credit = thinned.credit; }
    census = next.census;
    illness = next.newIllness;
    unempOverDays = next.unempOverDays;
  }
  return readings;
}

describe.each([500, 2000])('Round 90 · %i residents', total => {
  for (const family of ['water', 'food'] as const) {
    it.each(family === 'water' ? [1, 2, 3] : [3, 6, 9])('rescue after %i days without ' + family, dry => {
      const compare = (speed: number) => [rescue(total, family, dry, speed, true), rescue(total, family, dry, speed, false)] as const;
      const [before, after] = compare(1);
      expect(compare(3600)).toEqual([before, after]);
      for (const [rule, values] of [['Before', before], ['After', after]] as const) {
        const readings = values.map(row => row.join(' / '));
        expect(record).toContain('| ' + [total, family, dry, rule, ...readings].join(' | ') + ' |');
      }
      expect(after).toHaveLength(3);
      if (dry === CLOCK_DAYS[family]) {
        expect(after).toEqual([[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
        expect(before).toEqual(after);
      } else {
        expect(after[0]![1]).toBeGreaterThan(before[0]![1]);
        expect(after[0]![2]).toBeLessThan(before[0]![2]);
        if (dry * 2 > CLOCK_DAYS[family]) expect(after[0]![2]).toBe(0);
      }
    });
  }
});
