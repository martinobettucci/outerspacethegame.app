/** @spec docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
/** @verifies docs/BACKLOG.md#O2-59 | docs/DESIGN_GUIDE.md §3.2-v2 i | docs/DAT.md §14.216 */
import {
  CLOCK_DAYS, CLOCK_FAMILIES, emptyResidents, GAME_DAY_SECONDS, homeAfterLaunch, settleShift, worldTable,
  type RatesInput, type ResourceId, type Supply,
} from '@atg/shared';
import { describe, expect, it } from 'vitest';
import { populationDay } from '../../src/sim/ageForecast.js';
import { schoolReading, supplyCalendar, survivalForecasts, worldOutlook } from '../../src/sim/population.js';
import type { ProductionSnapshot } from '../../src/sim/rebase.js';
import { survivingShifts } from '../../src/sim/staffing.js';
import { isBreathless, isRelieved, isStarving } from '../../src/sim/survival.js';
import { site, start, supplyWorld } from '../supplyWorld.js';

const dayMs = GAME_DAY_SECONDS * 1000;
const elapsed = (iso: string | null, scale: number) => iso ? (Date.parse(iso) - start) * scale / dayMs : Infinity;

/** Independent of the prediction. Sample the live shift every 1/100 day,
 * thin crews and run the very same daily count as pop_daily. */
function simulate(initial: ProductionSnapshot, scale: number) {
  const snap = structuredClone(initial);
  const shift = snap.shift!;
  const dry: Partial<Record<Supply, number>> = {};
  const empty: RatesInput['stocks'] = {};
  const population: number[] = [];
  const first = 100 + Math.round(((snap.popAsOfMs ?? start) - start) * scale * 100 / dayMs);
  let credit = snap.workforceRemainder ?? 0;
  const settle = () => {
    const { rates, rateInput, workforce, hands, crewed } = settleShift(shift);
    Object.assign(snap, { rates, rateInput, workforce, hands, serviceRates: crewed.rates });
  };
  const flow = (store: RatesInput['stocks'], rates: RatesInput['stocks']) => {
    for (const [good, rate] of Object.entries(rates) as [ResourceId, number][]) {
      store[good] = Math.max(0, (store[good] ?? 0) + rate / 100);
      if (store[good]! < 1e-9) store[good] = 0;
    }
  };
  for (let tick = 0; tick <= 3000; tick++) {
    const day = tick / 100;
    const now = start + day * dayMs / scale;
    settle();
    for (const good of Object.keys(initial.stocks) as ResourceId[])
      if (initial.stocks[good]! > 0 && !snap.stocks[good]) empty[good] ??= day;
    for (const family of CLOCK_FAMILIES) {
      if (snap.clockDeadlines[family] && isRelieved(snap, family)) delete snap.clockDeadlines[family];
      if (!isStarving(snap, family)) continue;
      dry[family] ??= day;
      snap.clockDeadlines[family] ??= new Date(now + CLOCK_DAYS[family] * dayMs / scale).toISOString();
    }
    if (isBreathless(snap)) dry.oxygen ??= day;
    for (const lack of snap.rates.forgedLacks) dry[lack === 'water' ? 'water' : 'cells'] ??= day;
    if (snap.rates.maintained < 1 - 1e-6) dry.parts ??= day;
    if (tick >= first && (tick - first) % 100 === 0) {
      const result = populationDay(snap, now, scale, 1);
      const cut = survivingShifts(snap.buildings, shift.actives, result.census.pyramid.actives, credit);
      if (cut) {
        credit = cut.credit;
        const kept = (id: string) => cut.retained.find(b => b.id === id)?.workforce ?? 0;
        for (const b of snap.buildings) b.workforce = kept(b.id);
        for (const p of shift.posts) p.workforce = kept(p.buildingId);
        for (const p of shift.services) p.workforce = kept(p.id!);
        shift.assigned = cut.retained.reduce((sum, b) => sum + b.workforce, 0);
      }
      Object.assign(snap, result.census, { illness: result.newIllness, unempOverDays: result.unempOverDays, popAsOfMs: now });
      shift.actives = snap.pyramid.actives;
      shift.world.residents = snap.residents;
      shift.world.population = snap.population;
      settle();
    }
    if (tick % 100 === 0) population.push(snap.population);
    if (tick === 3000) break;
    flow(snap.stocks, snap.rates.stockRates);
    flow(snap.deposits, snap.rates.depositRates);
  }
  return { dry, empty, population };
}

describe.each([1, 3600])('supply alarm at ×%i', scale => {
  const adults = (who: 'human' | 'forged') => {
    const r = emptyResidents();
    r[who].actives = 1000;
    return r;
  };
  const human = () => ({ residents: adults('human'), services: [] });
  const compare = (snap: ProductionSnapshot) => {
    const before = structuredClone(snap);
    const { short } = worldOutlook(snap, schoolReading(snap, start), supplyCalendar(snap, start, scale));
    expect(snap).toEqual(before);
    const run = simulate(snap, scale);
    expect(Object.keys(short).sort()).toEqual(Object.keys(run.dry).sort());
    for (const [family, actual] of Object.entries(run.dry) as [Supply, number][]) {
      const { days, cause } = short[family]!;
      expect(Math.abs(days - actual), family).toBeLessThanOrEqual(1);
      if (cause) expect(Math.abs(cause.days - run.empty[cause.resource]!)).toBeLessThanOrEqual(1);
    }
    return { ...run, short };
  };

  it('warns while a growing temperate colony is still making more water than it drinks', () => {
    const snap = supplyWorld();
    expect(snap.rates.popNeeds.oxygen).toBe(0);
    expect(snap.rates.stockRates.water).toBeGreaterThan(0);
    const { dry, empty, population } = compare(snap);
    expect(population[0]).toBe(1700);
    expect(population[9]).toBeCloseTo(2460, -2);
    expect(empty.oxygen).toBeCloseTo(9, 0);
    expect(dry.water! - empty.oxygen!).toBeCloseTo(3.5, 0);
    const { water, oxygen } = survivalForecasts(snap, start, scale);
    expect(oxygen).toBeNull();
    expect(water?.state, JSON.stringify({ day9: population[9], oxygen: empty.oxygen, water: dry.water })).toBe('projected');
    expect(water!.cause?.resource).toBe('oxygen');
    expect(elapsed(water!.cause!.at, scale)).toBeCloseTo(empty.oxygen!, 1);
    expect(elapsed(water!.dryAt, scale)).toBeCloseTo(dry.water!, 1);
    expect(elapsed(water!.deathAt, scale)).toBeCloseTo(dry.water! + CLOCK_DAYS.water, 1);
  });

  it('keeps quiet for thirty days when the pump and the harvest cover demand', () => {
    const snap = supplyWorld({ ...human(), stocks: { hydrogen: 150, oxygen: 80, carbon: 50, sulfur: 50,
      water: 3, food_2: 3, med_2: 30 }, posts: [site('waterworks', 'water', 1, 35, 20), site('farm', 'food_2', 1, 35, 10)] });
    expect(snap.rates.stockRates.water).toBeCloseTo(0, 9);
    expect(snap.rates.stockRates.food_2).toBeCloseTo(0, 9);
    expect(compare(snap).dry).toEqual({});
    expect(survivalForecasts(snap, start, scale)).toMatchObject({
      water: { state: 'stable' }, food: { state: 'stable' }, oxygen: null,
    });
  });

  it('uses the next saved count even for a launch three quarters of the way through a day', () => {
    const port = (loaded: boolean) => {
      const snap = supplyWorld({ stocks: { oxygen: loaded ? 18 : 26, hydrogen: 160, water: loaded ? 4 : 16,
        food_2: loaded ? 200 : 212, med_2: 30 } });
      snap.popAsOfMs = start - .75 * dayMs / scale;
      snap.colonizedAtMs = snap.popAsOfMs;
      snap.buildings.push({ id: 'idle', key: 'mine', level: 1, status: 'active', recipe: null, lines: null,
        workforce: 16, runPct: 0 });
      snap.shift!.assigned += 16;
      return snap;
    };
    const home = port(false), after = port(true);
    const { short, dry } = compare(after);
    const calendar = supplyCalendar(home, start, scale);
    expect(calendar?.nextCountMs).toBe(start + .25 * dayMs / scale);
    expect(calendar?.otherPosts).toMatchObject([{ id: 'idle', workforce: 16 }]);
    // The course review receives precisely these values over the wire.
    const wire = JSON.stringify({ shift: home.shift, supplyCalendar: calendar, table: worldTable(home.rates), stock: {} });
    const warnings = homeAfterLaunch(JSON.parse(wire), { expeditions: 1 });
    expect(warnings).toEqual([{ key: 'water', left: 4, days: short.water!.days, cause: short.water!.cause }]);
    expect(warnings[0]!.days).toBeCloseTo(dry.water!, 1);
    expect(warnings[0]!.cause?.resource).toBe('oxygen');
  });

  it('follows a shrinking colony breathing its last air', () => {
    const snap = supplyWorld({ ...human(), breathesOxygen: true, posts: [],
      stocks: { water: 100, food_2: 100, med_2: 30, oxygen: 10 } });
    const { dry, population } = compare(snap);
    expect(population[10]).toBeLessThan(population[0]!);
    expect(dry.oxygen).toBeGreaterThan(10);
    expect(dry.oxygen).toBeLessThan(30);
    const oxygen = survivalForecasts(snap, start, scale).oxygen!;
    expect(oxygen.deathAt).toEqual(oxygen.dryAt);
    expect(elapsed(oxygen.dryAt, scale)).toBeCloseTo(dry.oxygen!, 1);
  });

  it('dates the missed meals after the last harvest on a farm world', () => {
    const snap = supplyWorld({ ...human(), stocks: { water: 150, carbon: 80, sulfur: 8, food_2: 6, med_2: 30 },
      posts: [site('farm', 'food_2', 1, 35, 15)] });
    expect(snap.rates.stockRates.food_2).toBeGreaterThan(0);
    const { short, dry, empty } = compare(snap);
    expect(short.food?.cause?.resource).toBe('sulfur');
    expect(dry.food).toBeGreaterThan(empty.sulfur!);
    expect(elapsed(survivalForecasts(snap, start, scale).food!.dryAt, scale)).toBeCloseTo(dry.food!, 1);
  });

  it.each(['cells', 'water'] as const)('dates the first standby for lack of %s, including chassis wear', family => {
    const cells = family === 'cells';
    const snap = supplyWorld({ residents: adults('forged'), services: [],
      stocks: cells ? { water: 100, fuel_cells: 0.5, crystal_temperate: 1, silicon: 100 }
        : { water: 1, fuel_cells: 50, hydrogen: 50, oxygen: 2, silicon: 100 },
      posts: [cells ? site('refinery', 'cells_from_temperate', 1, 35, 1) : site('waterworks', 'water', 1, 35, 4)] });
    const { dry, short } = compare(snap);
    expect(dry[family]).toBeGreaterThan(9);
    expect(short[family]?.cause?.resource).toBe(cells ? 'crystal_temperate' : 'oxygen');
    const alarms = survivalForecasts(snap, start, scale);
    expect(alarms.food).toBeNull();
    expect(alarms.oxygen).toBeNull();
    expect(alarms.water?.deathAt).toBeNull();
  });
});
