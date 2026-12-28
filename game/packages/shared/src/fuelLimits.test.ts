/** @spec docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
/** @verifies docs/BACKLOG.md#O3-9 | docs/EXCHANGE.md §§11.4, 11.7, 12 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.162 | docs/MANUAL_PLAN.md §10.142 */
import { describe, expect, it } from 'vitest';
import { splitPayment } from './fuelPayment.js';
import {
  fuelLimits, crossedLimits, paymentReserve, returnReserve, validFuelLimits, coversCrossing,
} from './fuelLimits.js';
import { validateAutoTradeRules } from './autoTrade.js';

const bill = splitPayment({ resource: 'ore', dueT: 2, fuel: 'fuel_cold', rate: 29,
  cargo: { ore: 1, fuel_cold: 2 }, tankT: 60 });

describe('fuel as a last resort', () => {
  it('takes the good and carried fuel before taking anything from the tank', () => {
    expect(bill).toMatchObject({ goodT: 1, replacedT: 1, fromHoldT: 2, fromTankT: 27 });
    expect(fuelLimits(7)).toEqual({ maxFuelT: 30, reserveU: 7 });
    expect(fuelLimits(7, { maxFuelT: 29, reserveU: 4 }, { maxFuelT: 35, reserveU: 8 }))
      .toEqual({ maxFuelT: 29, reserveU: 8 });
    expect(fuelLimits(7, { maxFuelT: 80, reserveU: 10 }, { maxFuelT: 0, reserveU: 1 }))
      .toEqual({ maxFuelT: 0, reserveU: 10 });
  });

  it.each([-1e-10, 0, 1e-10])('checks the actual tank against its floor with a margin of %s', margin => {
    const limits = fuelLimits(33, { maxFuelT: 29 });
    const crossed = crossedLimits(limits, bill, 29, 60 + margin, false);
    expect(crossed).toEqual(margin < 0 ? { reserveU: 33 } : {});
    expect(coversCrossing(crossed)).toBe(margin >= 0);
  });

  it('distinguishes a missing tonne from a service and requires both exceptions on the same bill', () => {
    const two = splitPayment({ resource: 'ore', dueT: 3, fuel: 'fuel_cold', rate: 29,
      cargo: { ore: 1 }, tankT: 60 });
    const limits = fuelLimits(3);
    expect(crossedLimits(limits, two, 29, 60, false)).toEqual({ reserveU: 3 });
    const both = crossedLimits(limits, two, 29, 60, true);
    expect(both).toEqual({ maxFuelT: 30, reserveU: 3 });
    expect(coversCrossing(both, { maxFuelT: 30 })).toBe(false);
    expect(coversCrossing(both, { ...both, reserveU: 2 })).toBe(false);
    expect(coversCrossing(both, both)).toBe(true);
    expect(crossedLimits(limits, { ...two, fromTankT: 0, fromHoldT: 58 }, 29, 0, false)).toEqual({});
    expect(crossedLimits(limits, bill, 30 + 1e-10, 60, false)).toEqual({ maxFuelT: 30 });
  });

  it('does not trust an empty depot or shorten the route as a heavier load puts it out of range', () => {
    const route = { nearestPc: 10, supplyPc: 80, before: 0.25, burn: 0.375, tank: 60, day: 0.2 };
    expect(returnReserve(route)).toBe(30.2);
    expect(returnReserve({ ...route, supplyPc: 180 })).toBe(67.7);
    expect(returnReserve({ ...route, supplyPc: 250 })).toBe(3.95);
    expect(returnReserve({ ...route, supplyPc: null })).toBe(3.95);
    expect(returnReserve({ ...route, supplyPc: null, nearestPc: null })).toBe(0.2);
    expect(returnReserve({ ...route, supplyPc: 160 })).toBe(60.2);
  });

  it('counts occupied boxes after the split and the incoming parcel, including indivisible gear', () => {
    const guard = { limits: {}, byLoadU: [10, 12, 14, 16], reserveU: 16 };
    const cargo = { ore: 1, fuel_cold: 2, carbon: 0.5 };
    const debit = { cargo, resource: 'ore' as const, fuel: 'fuel_cold' as const, parts: bill };
    expect(paymentReserve(guard, debit, { resource: 'carbon', tons: 0.5 })).toBe(12);
    expect(paymentReserve(guard, debit, { resource: 'carbon', tons: 0.501 })).toBe(14);
    expect(paymentReserve(guard, debit, { gear: true })).toBe(14);
    // A gate-specific reading already includes the approach in each load.
    expect(paymentReserve(guard, debit, { gateId: 'gate' })).toBe(12);
    expect(cargo).toEqual({ ore: 1, fuel_cold: 2, carbon: 0.5 });
  });

  it('rejects forged fields, non-numbers and limits outside their bounds on a standing order', () => {
    for (const bad of [null, [], { rate: 7 }, { maxFuelT: -1 }, { reserveU: '5' },
      { maxFuelT: Infinity }, { reserveU: NaN }, { reserveU: 1001 }]) {
      expect(validFuelLimits(bad)).toBe(false);
      expect(validateAutoTradeRules([{ resource: 'ore', buyT: 1, belowT: 1, fuelLimits: bad as never }])).toBeTruthy();
    }
    expect(validFuelLimits({})).toBe(true);
    expect(validFuelLimits({ reserveU: 1000, maxFuelT: 0 })).toBe(true);
  });
});
