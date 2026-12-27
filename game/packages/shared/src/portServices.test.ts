/** @spec docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
/** @verifies docs/BACKLOG.md#O3-10 | docs/EXCHANGE.md §§11–12 | docs/DAT.md §14.152 */
import { describe, expect, it } from 'vitest';
import { STAR_FUELS } from './fuelPayment.js';
import {
  daysBegun, portPriceFor, portLineDue, portPreview, portOrderMatches, PORT_REDUCTION,
  type PortPrice, type PortLine, type PortTill,
} from './portServices.js';

const ore: PortPrice = { resource: 'ore', unitT: 2 };
const rates = { fuel_cold: 2, fuel_hot: 3, fuel_gas: 4 };
const berth: PortLine = { service: 'berth', quantity: 2, price: ore };
const till: PortTill = { cargo: { ore: 3 }, tank: 'fuel_cold', tankT: 10 };

describe('posted services', () => {
  it('distinguishes an owner, a friend and a stranger and never changes the posted tariff', () => {
    const repair = { ...ore, heavyT: 3 };
    expect(portPriceFor(repair, 'half', 'visitor')).toEqual(repair);
    expect(portPriceFor(repair, 'same', 'ally')).toEqual(repair);
    expect(portPriceFor(repair, 'half', 'ally')).toEqual({ ...ore, unitT: 2 * PORT_REDUCTION, heavyT: 1.5 });
    expect(portPriceFor(repair, 'free', 'ally').heavyT).toBe(0);
    expect(portPriceFor(repair, 'same', 'owner').unitT).toBe(0);
    expect(portLineDue({ ...berth, service: 'repair', price: repair })).toBe(6);
    expect(ore.unitT).toBe(2);
  });

  it.each([1, 3600])('earns a day on the first instant only, at ×%i', (speed) => {
    const d = 86_400_000 / speed;
    expect(daysBegun(-1, d, 4)).toBe(0);
    expect(daysBegun(0, d, 4)).toBe(1);
    expect(daysBegun(d - 1, d, 4)).toBe(1);
    expect(daysBegun(d, d, 4)).toBe(2);
    expect(daysBegun(d * 10, d, 4)).toBe(4);
  });

  it.each(STAR_FUELS)('spends each tonne only once, including a split through %s', fuel => {
    const seen = { ...till, cargo: { ore: 3, [fuel]: 1 }, tank: fuel };
    const receipt = portPreview(berth, rates, seen, fuel);
    expect(receipt.ready).toBe(true);
    expect(receipt.parts).toMatchObject({ goodT: 3, fromHoldT: 1, fromTankT: rates[fuel] - 1 });
    expect(receipt.left.cargo.ore ?? 0).toBe(0);
    expect(receipt.left.tankT).toBe(11 - rates[fuel]);
    expect(receipt.line.fuel).toEqual({ resource: fuel, maxT: rates[fuel] });
    expect(portPreview(berth, rates, receipt.left).ready).toBe(false);
    expect(seen.cargo.ore).toBe(3);
  });

  it('accepts a good alone, never chooses a fuel or lets the pump sell fuel to itself', () => {
    const fit = portPreview({ ...berth, quantity: 1 }, rates, till);
    expect(fit.ready).toBe(true);
    expect(fit.line.fuel).toBeUndefined();
    expect(fit.left.cargo.ore).toBe(1);
    expect(portPreview(berth, rates, till).ready).toBe(false);
    expect(portPreview({ ...berth, service: 'fuel_cold' }, rates, till, 'fuel_cold').ready).toBe(false);
    expect(portPreview(berth, rates, till, 'fuel_gas').ready).toBe(false);
  });

  it('requires real payment even when the smallest fare converts to a trace of fuel', () => {
    const fare: PortLine = { service: 'landing', quantity: 1, price: { ...ore, unitT: 1e-6 } };
    const empty: PortTill = { cargo: {}, tank: 'fuel_cold', tankT: 0 };
    const low = { ...rates, fuel_cold: 0.001 };
    const refused = portPreview(fare, low, empty, 'fuel_cold');
    expect(refused.ready).toBe(false);
    expect(refused.parts.shortT).toBe(1e-9);
    const valid = portPreview(fare, low, { ...empty, tankT: 1e-9 }, 'fuel_cold');
    expect(valid.ready).toBe(true);
    expect(valid.left.tankT).toBe(0);
    const tiny = { ...fare, service: 'water' as const, quantity: 0.0003 };
    expect(portPreview(tiny, low, empty).ready).toBe(false);
    expect(portPreview(tiny, low, { ...empty, cargo: { ore: portLineDue(tiny) } }).ready).toBe(true);
  });

  it('refuses a change of unit rate or fuel rate even under the maximum', () => {
    const line = portPreview(berth, rates, till, 'fuel_cold').line;
    expect(portOrderMatches(line, ore, rates)).toBe(true);
    expect(portOrderMatches(line, { ...ore, unitT: 1.9 }, rates)).toBe(false);
    expect(portOrderMatches(line, ore, { ...rates, fuel_cold: 1 })).toBe(false);
    expect(portOrderMatches(line, { ...ore, resource: 'water' }, rates)).toBe(false);
  });
});
