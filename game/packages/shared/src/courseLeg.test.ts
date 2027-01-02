/** @verifies docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/SCHEMA.md §095 */
/** @verifies docs/BACKLOG.md#O2-25 | docs/FLIGHT.md §8/20 | docs/DESIGN_GUIDE.md §9.1 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { legPoint, converterTank, flightTank, planBurn, scoopArc, unearnedPickup } from './courseLeg.js';
import { legProgress } from './trip.js';
import { totalFuelUnits } from './ships.js';
import { segmentCircleCrossingPc } from './wear.js';

describe('The flown and unflown parts of a leg', () => {
  it('uses the recorded flight interval, clamps both endpoints and turns in both axes', () => {
    const start = { x: 104.5, y: 223 };
    const end = { x: 20.5, y: 231 };
    expect(legProgress(100, 300, 30)).toBe(0);
    expect(legProgress(100, 300, 301)).toBe(1);
    expect(legPoint(start, end, legProgress(100, 300, 150))).toEqual({ x: 83.5, y: 225 });
    expect(legProgress(100, 101, 100)).toBe(0);
    expect(legProgress(100, 101, 101)).toBe(1);
  });

  it('keeps the tail of the original draw order even if the selector has moved', () => {
    const initial = Object.freeze({ gas: 1, hot: 3, cold: 9 });
    const paid = planBurn(initial, null, ['gas', 'hot', 'cold'], 8)!;
    expect(paid.draws).toEqual([
      { grade: 'gas', units: 1 }, { grade: 'hot', units: 3 }, { grade: 'cold', units: 4 },
    ]);
    expect(paid.fuel).toEqual({ gas: 0, hot: 0, cold: 5 });
    expect(flightTank(paid.fuel, paid.draws, 0).fuel).toEqual(initial);
    const turn = flightTank(paid.fuel, paid.draws, 0.25);
    expect(turn).toEqual({ fuel: { gas: 0, hot: 2, cold: 9 }, unburned: { hot: 2, cold: 4 }, spare: paid.fuel });
    expect(flightTank(paid.fuel, paid.draws, 0.5).unburned).toEqual({ cold: 4 });
    expect(flightTank(paid.fuel, paid.draws, 1)).toEqual({ fuel: paid.fuel, unburned: {}, spare: paid.fuel });
    expect(planBurn(turn.fuel, null, ['cold', 'gas', 'hot'], 10)?.fuel).toEqual({ gas: 0, hot: 1, cold: 0 });
    expect(paid.fuel).toEqual({ gas: 0, hot: 0, cold: 5 });
  });

  it('never draws from a foreign grade, overpays a short tank or borrows a pickup', () => {
    const fuel = Object.freeze({ hot: 50, gas: 0.3 });
    expect(planBurn(fuel, 'gas', ['hot', 'gas'], 0.4)).toBeNull();
    expect(planBurn(fuel, 'gas', [], NaN)).toBeNull();
    expect(planBurn(fuel, 'gas', [], -1)).toBeNull();
    const paid = planBurn(fuel, 'gas', null, 0.3)!;
    expect(paid.fuel).toEqual({ hot: 50, gas: 0 });
    expect(flightTank(paid.fuel, paid.draws, 0.5).fuel).toEqual({ hot: 50, gas: 0.15 });
    expect(planBurn({}, null, null, 0)).toEqual({ draws: [], fuel: {} });
  });

  it('conserves each original compartment under repeated turns and fractional debits', () => {
    const start = { cold: 0.877, hot: 4.131, gas: 0.302 };
    for (const order of [['cold', 'hot', 'gas'], ['gas', 'cold', 'hot'], ['hot', 'cold', 'gas']]) {
      let tank: Record<string, number> = start;
      let consumed = 0;
      for (let n = 0; n < 80; n++) {
        const burn = totalFuelUnits(tank) * 0.8;
        const paid = planBurn(tank, null, order, burn)!;
        const leg = flightTank(paid.fuel, paid.draws, n / 1000);
        consumed += n / 1000 * burn;
        expect(totalFuelUnits(leg.fuel) + consumed).toBeCloseTo(totalFuelUnits(start), 10);
        for (const [grade, units] of Object.entries(start)) {
          expect(leg.fuel[grade]!).toBeGreaterThanOrEqual(0);
          expect(leg.fuel[grade]!).toBeLessThanOrEqual(units + 1e-12);
        }
        tank = leg.fuel;
      }
    }
  });
});

it('settles only earned scoop credit and gives the original tank priority over an overflowing pickup', () => {
  const payment = [{ grade: 'cold', units: 6 }];
  expect(flightTank({ cold: 48 }, payment, 0.25, { grade: 'cold', unearned: 4, limit: 60 }))
    .toEqual({ fuel: { cold: 48.5 }, unburned: { cold: 4.5 }, spare: { cold: 44 } });
  expect(flightTank({ cold: 60 }, payment, 0.25, { grade: 'cold', unearned: 2, limit: 60 }))
    .toEqual({ fuel: { cold: 60 }, unburned: { cold: 4.5 }, spare: { cold: 58 } });
});

it('settles a fractional draw at arrival without a microscopic credit or a free short approach', () => {
  const full = flightTank({ cold: 0, gas: 0, hot: 0 }, [
    { grade: 'cold', units: 0.3 }, { grade: 'gas', units: 0.2 }, { grade: 'hot', units: 0.1 },
  ], 1);
  expect(full.unburned).toEqual({});
  expect(planBurn({}, 'cold', null, 0.0000000005)).toBeNull();
});

it('clips a scoop to both ends of a leg and never pays for a tangent', () => {
  const start = { x: 1, y: 1 }, end = { x: 1, y: 21 };
  expect(scoopArc(start, end, start, 5, 2)).toEqual({ from: 0, to: 0.25, units: 10 });
  expect(scoopArc(start, end, end, 5, 2)).toEqual({ from: 0.75, to: 1, units: 10 });
  expect(scoopArc(start, end, { x: 1, y: 11 }, 12, 2)).toEqual({ from: 0, to: 1, units: 40 });
  expect(scoopArc(start, end, { x: 6, y: 11 }, 5, 2)).toBeNull();
  expect(scoopArc(start, start, start, 5, 2)).toBeNull();
  const arc = scoopArc(end, start, { x: 4, y: 15 }, 5, 2)!;
  expect(arc.from).toBeCloseTo(0.1, 12);
  expect(arc.to).toBeCloseTo(0.5, 12);
  expect(arc.units).toBeCloseTo(16, 12);
});

it('settles concurrent pickups independently and recovers at most the advance actually granted', () => {
  const arcs = [{ from: 0, to: 0.5, units: 10 }, { from: 0.25, to: 0.75, units: 4 }];
  expect(unearnedPickup(14, arcs, 0)).toBe(14);
  expect(unearnedPickup(14, arcs, 0.25)).toBe(9);
  expect(unearnedPickup(14, arcs, 0.5)).toBe(2);
  expect(unearnedPickup(14, arcs, 0.75)).toBe(0);
  expect(unearnedPickup(8, arcs, 0.25)).toBe(3);
  expect(unearnedPickup(8, arcs, 0.5)).toBe(0);
});

it('matches a fresh intersection of the flown segment at every intermediate fix', () => {
  const start = { x: 100_021, y: 120_019 }, end = { x: 100_001, y: 120_034 };
  for (const offset of [-2, 1, 4, 9, 21, 24, 27]) {
    const star = { x: start.x - 0.8 * offset + 1.8, y: start.y + 0.6 * offset + 2.4 };
    const arc = scoopArc(start, end, star, 5, 0.75)!;
    for (let i = 0; i <= 50; i++) {
      const fix = legPoint(start, end, i / 50);
      const pc = segmentCircleCrossingPc(start.x, start.y, fix.x, fix.y, star.x, star.y, 5);
      expect(arc.units - unearnedPickup(arc.units, [arc], i / 50)).toBeCloseTo(pc * 0.75, 8);
    }
  }
});

describe('The tank of a trip under way (O2.52)', () => {
  const day = 86_400_000;
  const launch = { cold: 40, gas: 3 };
  const burn = planBurn(launch, 'cold', null, 24)!;

  it('follows the distance flown and lands on the figure of the review', () => {
    const at = (days: number) => flightTank(burn.fuel, burn.draws, legProgress(0, 4 * day, days * day));
    expect([0, 1, 2, 3, 4].map((d) => at(d).fuel.cold)).toEqual([40, 34, 28, 22, 16]);
    expect(at(4).fuel).toEqual(burn.fuel);
    expect(at(9).fuel).toEqual(burn.fuel);
    // A grade the engine does not burn never moves.
    expect(at(2).fuel.gas).toBe(3);
  });

  it('burns faster while a primer boost runs, from the same recorded bends', () => {
    const bends = [{ atMs: day, share: 0.6 }];
    const at = (days: number) => flightTank(burn.fuel, burn.draws, legProgress(0, 3 * day, days * day, bends)).fuel.cold;
    expect(at(0.5)).toBeCloseTo(40 - 24 * 0.3, 12);
    expect(at(1)).toBeCloseTo(40 - 24 * 0.6, 12);
    expect(at(2)).toBeCloseTo(40 - 24 * 0.8, 12);
    expect(at(3)).toBe(16);
  });

  it('gives the same tank whatever the readings made before', () => {
    let seen = 41;
    for (let i = 0; i <= 400; i++) {
      const now = flightTank(burn.fuel, burn.draws, i / 400);
      expect(now.fuel.cold!).toBeLessThan(seen);
      expect(now.fuel.cold! - now.unburned.cold! || now.fuel.cold!).toBeCloseTo(16, 10);
      seen = now.fuel.cold!;
    }
  });

  it('never lets an order take what the trip will still burn, nor a pickup not made yet', () => {
    const dry = planBurn({ cold: 24 }, 'cold', null, 24)!;
    expect(flightTank(dry.fuel, dry.draws, 0.5)).toEqual({ fuel: { cold: 12 }, unburned: { cold: 12 }, spare: { cold: 0 } });
    const scoop = { grade: 'cold', unearned: 6, limit: 60 };
    expect(flightTank({ cold: 6 }, dry.draws, 0.5, scoop)).toEqual({ fuel: { cold: 12 }, unburned: { cold: 12 }, spare: { cold: 0 } });
  });

  it('leaves a converter the spare fuel and the room that is really free', () => {
    const half = flightTank(burn.fuel, burn.draws, 0.5);
    expect(converterTank(half, 'cold', 60)).toEqual({ fuel: 16, tank: 48 });
    expect(converterTank(half, 'gas', 60)).toEqual({ fuel: 3, tank: 60 });
    // An advance still to be collected keeps its room at the arrival.
    expect(converterTank(flightTank({ cold: 50 }, burn.draws, 0.9), 'cold', 60, 20)).toEqual({ fuel: 50, tank: 40 });
    expect(converterTank({ fuel: { cold: 7 }, unburned: {}, spare: { cold: 7 } }, 'cold', 60)).toEqual({ fuel: 7, tank: 60 });
  });
});
