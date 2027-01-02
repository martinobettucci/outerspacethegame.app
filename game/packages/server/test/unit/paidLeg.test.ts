/** @verifies docs/BACKLOG.md#O2-52 | docs/DESIGN_GUIDE.md §6.0 | docs/FLIGHT.md §20 | docs/SCHEMA.md §095 | docs/DAT.md §14.150 */
import { describe, expect, it } from 'vitest';
import { burnRate, ownerPayment, tankInFlight } from '../../src/sim/paidLeg.js';
import { converterFuel, evaluatedSlots, storedSlots, type ShipRow } from '../../src/sim/shipDrain.js';

const START = 1_000_000, SPAN = 80_000;
const at = (share: number) => START + SPAN * share;
const ship = (over: Partial<ShipRow> = {}): ShipRow => ({
  id: 'swift', status: 'transit', hull_category: 'cargo', hull_size: 's', engine_type: 'cold', upgrades: {},
  fuel: { cold: 10 }, fuel_rate_u_per_day: 0, fuel_as_of: new Date(START), fuel_order: null,
  departed_at: new Date(START), arrives_at: new Date(at(1)),
  flight_leg: { id: 'leg', draws: [{ grade: 'cold', units: 8 }] }, ...over,
});

describe('The tank of a recorded leg', () => {
  it('follows the distance and never writes the column', () => {
    const row = ship();
    expect([0, 0.25, 0.5, 1, 2].map(s => evaluatedSlots(row, at(s)).cold)).toEqual([18, 16, 14, 10, 10]);
    expect(storedSlots(row, at(0.5))).toEqual({ cold: 10 });
    expect(row.fuel).toEqual({ cold: 10 });
    expect(burnRate(row, at(0.5)) * SPAN).toBeCloseTo(8, 9);
    expect(burnRate(row, at(1))).toBe(0);
  });
  it('burns faster while a boost lasts, for the same total', () => {
    const row = ship({ flight_leg: { id: 'leg', draws: [{ grade: 'cold', units: 8 }], bends: [{ atMs: at(0.25), share: 0.5 }] } });
    expect(evaluatedSlots(row, at(0.25)).cold).toBeCloseTo(14, 9);
    expect(burnRate(row, at(0.1))).toBeCloseTo(3 * burnRate(row, at(0.6)), 12);
    expect(evaluatedSlots(row, at(1))).toEqual({ cold: 10 });
  });
  it('gives no tank of its own to a ship at rest, an escort or a leg without a receipt', () => {
    for (const over of [{ status: 'idle' }, { status: 'hovering', flight_leg: null }, { flight_leg: null },
      { flight_leg: { id: 'leg' } }, { departed_at: null }]) {
      expect(tankInFlight(ship(over), at(0.5))).toBeNull();
      expect(evaluatedSlots(ship(over), at(0.5))).toEqual({ cold: 10 });
    }
  });
  it('tells the owner the balance and the pickup to come, never the fields crossed', () => {
    const scoop = { grade: 'cold', credited: 4, limit: 60, arcs: [{ from: 0, to: 1, units: 4 }] };
    const row = ship({ flight_leg: { id: 'leg', draws: [{ grade: 'cold', units: 8 }], scoop } });
    expect(ownerPayment(row, at(0.25))).toEqual({
      id: 'leg', draws: [{ grade: 'cold', units: 8 }], balance: { cold: 10 }, scoop: { grade: 'cold', limit: 60, unearned: 3 },
    });
    expect(evaluatedSlots(row, at(0)).cold).toBe(14);
    expect(evaluatedSlots(row, at(0.25)).cold).toBe(13);
  });
});

describe('A system that runs in flight', () => {
  it('burns only the spare fuel and fills only the free place', () => {
    const mid = converterFuel(ship(), at(0.5), 60);
    expect(mid).toMatchObject({ fuel: 10, tank: 56 });
    expect(mid.opening * SPAN).toBeCloseTo(8, 9);
    expect(converterFuel(ship({ fuel: { cold: 0 } }), at(0.5), 60).fuel).toBe(0);
  });
  it('counts no pickup before it is made', () => {
    const scoop = { grade: 'cold', credited: 10, limit: 60, arcs: [{ from: 0.9, to: 1, units: 10 }] };
    expect(converterFuel(ship({ flight_leg: { id: 'leg', draws: [{ grade: 'cold', units: 8 }], scoop } }), at(0.5), 60).fuel).toBe(0);
  });
  it('uses the whole tank at rest', () => {
    expect(converterFuel(ship({ status: 'idle', flight_leg: null }), at(0.5), 60)).toEqual({ fuel: 10, tank: 60, opening: 0 });
  });
});
