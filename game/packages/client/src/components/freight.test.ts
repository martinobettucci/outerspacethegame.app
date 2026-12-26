/** @verifies docs/BACKLOG.md#O2 | docs/FLIGHT.md §1–8 | docs/GAME_BOOK.md §12/§19 | docs/DAT.md §12 */
import { describe, it, expect } from 'vitest';
import { freightLimits, cargoMass } from './freight';

describe('the dockside weighbridge', () => {
  const ship = {
    containers: 5,
    itemCargo: ['colonizer'],
    vehicleContainers: 2,
    cargo: { ore: 0.46, water: 0.7 },
  };
  it('can finish filling its own box but cannot combine partial loads', () => {
    expect(freightLimits(ship, 'ore', 12)).toEqual({ aboard: 0.46, room: 0.54, load: 0.54 });
    expect(freightLimits(ship, 'deuterium', 12).load).toBe(0);
    expect(freightLimits(ship, 'water', 0.18).load).toBe(0.18);
  });
  it('keeps vehicles and discrete equipment in the same manifest', () => {
    expect(freightLimits({ ...ship, itemCargo: [] }, 'water', 12).load).toBeCloseTo(1.3);
    expect(freightLimits({ ...ship, vehicleContainers: 0 }, 'oxygen', 12).load).toBe(2);
    expect(freightLimits({ ...ship, containers: 1 }, 'ore', 12).load).toBe(0);
    expect(freightLimits({ ...ship, containers: 30 }, 'water', -1).load).toBe(0);
  });
  it('does not show an empty hold for a trace deposit or an accidental extra box', () => {
    expect(cargoMass(0.00012)).toBe('<0.001');
    expect(cargoMass(0.0001000002 + 1)).toBe('1');
    expect(freightLimits({ ...ship, cargo: { water: 1 + 1e-12 } }, 'ore', 18).load).toBe(1);
  });
});
