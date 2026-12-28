/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/BALANCE_LOG.md Rounds 71–73 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 | docs/BALANCE_LOG.md Rounds 71–73 */
import { expect, it } from 'vitest';
import {
  acceptsPayment, ALL_RESOURCE_IDS, coversCrossing, crossedLimits, ENGINE_TYPES, flightDrive,
  fuelLimits, GAME_DAY_SECONDS, hoverIdleFuelUPerDay, HULLS, podPrices, PORT_MARGIN, returnReserve,
  splitPayment, STARGATE_EXIT_SCATTER_MAX_PC, type StarFuel,
} from '@atg/shared';
import { portPriceRound } from '../../../shared/src/balance/portPriceRound.js';
import { balancedRates } from '../../src/services/fairValue.js';
import { postedPrices } from '../../src/services/portPrices.js';
import { POCKET_MIN_ISOLATION_PC, POCKET_NEIGHBOR_MAX_PC, STARTER_FUEL_U, STARTER_STOCK } from '../../src/gen/spawn.js';

const ordinary = Object.fromEntries(ALL_RESOURCE_IDS.map(id => [id, 100]));
const ports = [
  { poor: true, stock: { ...ordinary, fuel_hot: 50, fuel_cold: 50, fuel_gas: 50, ore: 170 } },
  { poor: false, stock: ordinary },
].map(({ poor, stock }) => ({ poor, prices: podPrices(stock), fair: balancedRates(stock) }));

const fits = [
  ...Object.values(HULLS).flatMap(h => ENGINE_TYPES.map(engine =>
    ({ category: h.category, size: h.size, boxes: h.containers, engine, level: 1 }))),
  ...[1, 2, 3].map(level => ({ category: 'probe', size: null, boxes: 0, engine: null, level })),
  { category: 'personal', size: null, boxes: 0, engine: null, level: 1 },
];

function* trials() {
  for (const { category, size, boxes, engine, level } of fits) {
    const drive = (used: number) => flightDrive({ hullCategory: category, hullSize: size, engineType: engine,
      containers: boxes, used, accessories: [], upgrades: {}, conversions: {} }, 0, false, GAME_DAY_SECONDS * 1000)!;
    const day = hoverIdleFuelUPerDay(category, size ?? '', level);
    const full = drive(boxes);
    const fuel: StarFuel = engine ? `fuel_${engine}` : 'fuel_cold';
    for (const start of [1, 0.5, 0.05]) for (const pc of [24, 80, 150]) for (const load of [0, 0.5, 1]) {
      const used = Math.ceil(load * boxes);
      const before = drive(used).burnPerPc;
      const burn = drive(Math.min(boxes, used + 1)).burnPerPc;
      const units = full.tank * start;
      const trip = (pc + STARGATE_EXIT_SCATTER_MAX_PC) * full.burnPerPc + day;
      for (const missing of [1, 3]) for (const { poor, prices, fair } of ports) {
        const rate = fair.ore[fuel], cost = missing * rate, left = units - cost;
        const nearestPc = poor ? pc / 4 : pc;
        const old = nearestPc * before > full.tank ? day : nearestPc * before;
        const keep = returnReserve({ nearestPc, supplyPc: pc, before, burn, tank: full.tank, day });
        const can = full.tank > 0 && units >= pc * before;
        const safe = can && left >= pc * burn + day;
        const flight = full.tank > 0 && left >= trip;
        const accepts = (price: number, floor: number, service: boolean) => {
          const parts = splitPayment({ resource: 'ore', dueT: missing, rate: price, fuel, cargo: {}, tankT: units });
          return !parts.shortT && coversCrossing(crossedLimits(fuelLimits(floor), parts, price, units, service));
        };
        yield { category, size, poor, missing, start, units, cost, rate, left, old, day, can, safe, flight, trip,
          range: pc * burn, tank: full.tank, kept: accepts(rate, keep, false),
          legacy: acceptsPayment(prices, { [fuel]: cost }, 'ore', missing),
          newPrice: acceptsPayment(prices, { ore: missing }, 'ore', missing) && accepts(rate, trip, false),
          service: accepts(rate, trip, true), high: accepts(31, trip, false),
          cellSafe: units - fair.fuel_cells[fuel] * missing >= trip,
          cellLegacy: acceptsPayment(prices, { [fuel]: fair.fuel_cells[fuel] * missing }, 'carbon', missing),
          cells: acceptsPayment(prices, { fuel_cells: missing }, 'carbon', missing) &&
            accepts(fair.fuel_cells[fuel], trip, false) };
      }
    }
  }
}

const cases = [...trials()];

it('71 — protects every previously reachable depot, including a full box gained by a payment', () => {
  expect(fits).toHaveLength(31);
  expect(cases).toHaveLength(3348);
  expect(cases.filter(r => !r.tank)).toHaveLength(108);
  const reach = cases.filter(r => r.can);
  expect(reach).toHaveLength(1876);
  const lost = reach.filter(r => r.left < r.range);
  expect(lost.filter(r => r.left >= 0)).toHaveLength(406);
  expect(lost.filter(r => r.left >= r.day)).toHaveLength(406);
  expect(lost.filter(r => r.left >= r.old)).toHaveLength(181);
  expect(lost.filter(r => r.left >= r.old + r.day)).toHaveLength(180);
  expect(reach.filter(r => r.kept !== r.safe)).toEqual([]);
  const safe = reach.filter(r => r.kept);
  expect(safe).toHaveLength(906);
  expect(safe.reduce((s, r) => s + r.cost, 0)).toBe(39822);
  expect(safe.reduce((s, r) => s + r.cost / r.units, 0) / safe.length).toBeCloseTo(0.311606, 6);
  expect([1, 0.5, 0.05].map(f => safe.filter(r => r.start === f).length)).toEqual([618, 288, 0]);
  expect(safe.filter(r => r.missing === 1)).toHaveLength(633);
});

it('72 — compares the goods, the mixed basket and whole-service ceilings on the same flights', () => {
  expect(ports.map(p => p.fair.ore.fuel_hot)).toEqual([26, 29]);
  const safe = cases.filter(r => r.flight);
  expect(safe).toHaveLength(753);
  expect(safe.filter(r => r.legacy)).toHaveLength(0);
  expect(safe.filter(r => r.rate > 28)).toHaveLength(369);
  expect(cases.filter(r => r.newPrice !== r.flight)).toEqual([]);
  expect(cases.filter(r => r.units >= r.trip + 31 * r.missing)).toHaveLength(660);
  expect(cases.some(r => r.high)).toBe(false);
  const circuits = cases.filter(r => r.category === 'cargo');
  expect(circuits).toHaveLength(972);
  expect(circuits.filter(r => r.cellSafe)).toHaveLength(270);
  expect(circuits.filter(r => r.cellSafe && r.cellLegacy)).toHaveLength(0);
  expect(circuits.filter(r => r.cellSafe !== r.cells)).toEqual([]);
  expect(circuits.filter(r => r.flight)).toHaveLength(234);
  expect(circuits.filter(r => r.service)).toHaveLength(144);
  expect(circuits.filter(r => r.flight && !r.service).every(r => r.missing === 3)).toBe(true);
});

it('73 — keeps the return and the margin for one extra ore service on the full cargo', () => {
  const opening = { stock: STARTER_STOCK, fuel: STARTER_FUEL_U,
    near: POCKET_MIN_ISOLATION_PC, far: POCKET_NEIGHBOR_MAX_PC };
  const full = ports.flatMap(({ poor, fair }) => {
    const calls = portPriceRound(opening, () => ({ fair, prices: postedPrices(fair, [], false).prices })).calls;
    return calls.filter(c => c.fill === 1 && c.world === 'old').map(v => {
      const atHome = poor ? v.rich.earned - v.poor.earned : 0;
      const profit = v.soloProfit! + atHome - atHome / (1 + PORT_MARGIN);
      const left = v.soloFuel! + atHome;
      const price = fair.ore.fuel_hot;
      return { profit, net: profit - price, tank: left - price, day: hoverIdleFuelUPerDay('cargo', v.size),
        larger: profit - 3 * price, wouldLeave: left - 3 * price };
    });
  });
  expect(full.map(v => Number(v.net.toFixed(3)))).toEqual([4.767, 43.2, 324.719, 11.734, 61.889, 413.995]);
  expect(full.every(v => v.tank > v.day)).toBe(true);
  expect(full.filter(v => v.wouldLeave < 0)).toHaveLength(3);
  expect(full.filter(v => v.wouldLeave >= 0 && v.larger < 0)).toHaveLength(1);
});
