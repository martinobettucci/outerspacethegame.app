/** @verifies docs/BACKLOG.md#O3-8 | docs/EXCHANGE.md §§11.1–11.7 | docs/DESIGN_GUIDE.md §3.5 | docs/DAT.md §14.106 */
import { describe, expect, it } from 'vitest';
import {
  acceptsPayment, addDeposit, takeFromDeposit, FUEL_RATE_MAX, FUEL_RATE_MIN, splitPayment, STAR_FUELS, unattendedFuel, validFuelRate,
} from './fuelPayment.js';
import { ALL_RESOURCE_IDS, type ResourceId } from './resources.js';

const ask = { resource: 'ore', dueT: 10, fuel: 'fuel_cold', rate: 0.5, cargo: {}, tankT: 0 } as const;

describe('one payment in the asked good, then in fuel', () => {
  it('takes no fuel when the hold covers the price', () => {
    expect(splitPayment({ ...ask, cargo: { ore: 10, fuel_cold: 9 }, tankT: 9 }))
      .toEqual({ goodT: 10, replacedT: 0, fuelT: 0, fromHoldT: 0, fromTankT: 0, shortT: 0 });
  });

  it('converts only the missing part, from the hold and then from the tank', () => {
    expect(splitPayment({ ...ask, cargo: { ore: 4, fuel_cold: 1 }, tankT: 8 }))
      .toEqual({ goodT: 4, replacedT: 6, fuelT: 3, fromHoldT: 1, fromTankT: 2, shortT: 0 });
  });

  it.each(STAR_FUELS)('pays the whole price in %s', (fuel) => {
    expect(splitPayment({ ...ask, fuel, cargo: { [fuel]: 5 } }))
      .toMatchObject({ goodT: 0, replacedT: 10, fuelT: 5, fromHoldT: 5, fromTankT: 0, shortT: 0 });
  });

  it('never goes below the reserve and says how much is missing', () => {
    expect(splitPayment({ ...ask, tankT: 7, reserveT: 2 })).toMatchObject({ fromTankT: 5, shortT: 0 });
    expect(splitPayment({ ...ask, tankT: 7, reserveT: 2.5 })).toMatchObject({ fromTankT: 4.5, shortT: 0.5 });
    expect(splitPayment({ ...ask, tankT: 1, reserveT: 4 })).toMatchObject({ fromTankT: 0, shortT: 5 });
  });

  it('lets the tank pay a price asked in its own fuel, one for one and once', () => {
    expect(splitPayment({ ...ask, resource: 'fuel_cold', rate: 40, cargo: { fuel_cold: 3 }, tankT: 20 }))
      .toEqual({ goodT: 3, replacedT: 7, fuelT: 7, fromHoldT: 0, fromTankT: 7, shortT: 0 });
  });

  it('ignores a rounding residue instead of asking for fuel', () => {
    expect(splitPayment({ ...ask, cargo: { ore: 10 - 1e-10 } })).toMatchObject({ replacedT: 0, fuelT: 0, shortT: 0 });
  });

  it('keeps every tonne: the parts add up to the price', () => {
    for (const ore of [0, 0.1, 3.3, 9.999999, 12]) {
      const p = splitPayment({ ...ask, rate: 0.37, cargo: { ore, fuel_cold: 0.7 }, tankT: 1.1, reserveT: 0.2 });
      expect(p.goodT + p.replacedT).toBeCloseTo(10, 9);
      expect(p.fromHoldT + p.fromTankT + p.shortT).toBeCloseTo(p.fuelT, 9);
    }
  });
});

describe('a payment without a witness', () => {
  const rates = { fuel_cold: 0.5, fuel_hot: 0.2, fuel_gas: 2 };
  const order = { resource: 'ore', dueT: 10, rates, tank: { fuel: 'fuel_cold', units: 9 }, reserveT: 3 } as const;

  it('prefers carried fuel, the smallest quantity first', () => {
    expect(unattendedFuel({ ...order, cargo: { fuel_hot: 2, fuel_gas: 50, fuel_cold: 5 } })?.fuel).toBe('fuel_hot');
  });
  it('then uses the tank down to its reserve', () => {
    expect(unattendedFuel({ ...order, cargo: { fuel_hot: 1 } })).toMatchObject({
      fuel: 'fuel_cold', parts: { fromTankT: 5, shortT: 0 },
    });
    expect(unattendedFuel({ ...order, reserveT: 4.5, cargo: {} })).toBeNull();
  });
  it('never buys a fuel with itself', () => {
    expect(unattendedFuel({ ...order, buying: 'fuel_cold', cargo: { fuel_cold: 50 } })).toBeNull();
    expect(unattendedFuel({ ...order, buying: 'fuel_cold', cargo: { fuel_cold: 50, fuel_gas: 20 } })?.fuel)
      .toBe('fuel_gas');
  });
  it('bounds the sum of the good and the fuel at the known limit', () => {
    const prices = Object.fromEntries(ALL_RESOURCE_IDS.map((r) => [r, 10])) as Record<ResourceId, number>;
    expect(acceptsPayment(prices, { ore: 2, fuel_cold: 1 }, 'water', 1)).toBe(true);
    expect(acceptsPayment(prices, { ore: 2, fuel_cold: 1.01 }, 'water', 1)).toBe(false);
    expect(acceptsPayment({ ...prices, fuel_cold: 20 }, { ore: 2, fuel_cold: 2 }, 'water', 1)).toBe(true);
    expect(acceptsPayment(prices, {}, 'water', 1)).toBe(false);
  });
});

it('refuses an empty, null or unlimited rate', () => {
  for (const rate of [0, -1, NaN, Infinity, null, undefined, '1', FUEL_RATE_MIN / 2, FUEL_RATE_MAX * 2]) {
    expect(validFuelRate(rate)).toBe(false);
  }
  expect(validFuelRate(FUEL_RATE_MIN) && validFuelRate(FUEL_RATE_MAX)).toBe(true);
});

describe('the deposit of a sealed bid', () => {
  const rates = { fuel_cold: 0.5, fuel_hot: 4 };

  it('keeps each type in the order of its first deposit', () => {
    const first = addDeposit([], { ore: 1, fuel_hot: 8 });
    expect(addDeposit(first, { fuel_cold: 2, ore: 0, fuel_hot: 4 })).toEqual([
      { resource: 'ore', tons: 1 }, { resource: 'fuel_hot', tons: 12 }, { resource: 'fuel_cold', tons: 2 },
    ]);
    expect(first).toEqual([{ resource: 'ore', tons: 1 }, { resource: 'fuel_hot', tons: 8 }]);
  });

  it('takes the good first, then each fuel in the order of deposit, and leaves the rest', () => {
    const held = addDeposit(addDeposit([], { fuel_hot: 8 }), { fuel_cold: 2, ore: 1 });
    expect(takeFromDeposit(held, 4, 'ore', rates))
      .toEqual({ taken: { ore: 1, fuel_hot: 8, fuel_cold: 0.5 }, left: { fuel_cold: 1.5 } });
    expect(takeFromDeposit(held, 1, 'ore', rates)).toEqual({ taken: { ore: 1 }, left: { fuel_hot: 8, fuel_cold: 2 } });
  });

  it('leaves no dust and loses nothing', () => {
    const held = [{ resource: 'ore', tons: 0.1 }, { resource: 'fuel_cold', tons: 0.1 }] as const;
    const all = takeFromDeposit([...held], 0.1 + 0.2, 'ore', { fuel_cold: 0.5 });
    expect(all).toEqual({ taken: { ore: 0.1, fuel_cold: 0.1 }, left: {} });
  });

  it('refuses to spend a fuel whose rate the sale does not keep', () => {
    expect(() => takeFromDeposit([{ resource: 'fuel_gas', tons: 1 }], 1, 'ore', {})).toThrow(RangeError);
  });
});
