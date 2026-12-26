/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DAT.md §14.100 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2 */
/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/MANUAL_PLAN.md §5 */
import { describe, expect, it } from 'vitest';
import { containersUsedTotal, drawsStores } from './ships.js';
import { VEHICLE_CARGO_CONTAINERS } from './units.js';
import { freightRefusal, type FreightCarrier, type FreightPort, type FreightVehicle } from './vehicleFreight.js';

const carrier: FreightCarrier = {
  id: 'carrier', name: 'Keel', category: 'cargo', size: 'm', used: 2, sealedContainers: 0, containers: 6, blocked: null,
};
const vehicle: FreightVehicle = {
  kind: 'ship', id: 'crate', name: 'Lark', category: 'civil', size: 'l', hp: 100, carrierId: null, blocked: null,
};
const port: FreightPort = {
  id: 'port', site: 'world', name: 'Haven', own: true, siege: false, pickupPaused: false,
  delivery: { ship: { s: null, m: 'full', l: 'parking' }, unit: { s: null, m: 'paused', l: null } },
};

describe('vehicle freight', () => {
  it.each([['s', 1], ['m', 2], ['l', 4]] as const)('loads exactly %s for %i spaces', (size, n) => {
    expect(VEHICLE_CARGO_CONTAINERS[size]).toBe(n);
    const used = containersUsedTotal({ ore: 0.1, steel_l: 0.5 }, ['armor_l2'], 1);
    expect(used).toBe(4);
    const exact = { ...carrier, used, containers: used + n };
    expect(freightRefusal(port, exact, { ...vehicle, size }, 'load')).toBeNull();
    expect(freightRefusal(port, { ...exact, used: used + 1 }, { ...vehicle, size }, 'load')).toBe('space');
  });
  it('unloads only from this hull and into this size, even if the hold is full', () => {
    const aboard = { ...vehicle, carrierId: carrier.id };
    expect(freightRefusal(port, carrier, aboard, 'unload')).toBe('parking');
    expect(freightRefusal(port, carrier, { ...aboard, size: 'm' }, 'unload')).toBe('full');
    const tank: FreightVehicle = {
      kind: 'unit', id: 'tank', key: 'tank_ground', level: 1, escrow: false, size: 'l', hp: 100,
      carrierId: carrier.id, blocked: null,
    };
    expect(freightRefusal(port, carrier, tank, 'unload')).toBeNull();
    expect(freightRefusal(port, carrier, { ...tank, size: 'm' }, 'unload')).toBe('paused');
    expect(freightRefusal(port, { ...carrier, used: 6 }, { ...aboard, size: 's' }, 'unload')).toBeNull();
    expect(freightRefusal(port, carrier, { ...aboard, carrierId: 'other' }, 'unload')).toBe('location');
    expect(freightRefusal(port, carrier, aboard, 'load')).toBe('location');
    expect(freightRefusal(port, carrier, { ...vehicle, id: carrier.id }, 'load')).toBe('location');
  });
  it('honours pickup, commitment and siege locks independently of deposit rights', () => {
    expect(freightRefusal(null, carrier, vehicle, 'load')).toBe('dock');
    expect(freightRefusal({ ...port, own: false }, carrier, vehicle, 'load')).toBeNull();
    expect(freightRefusal({ ...port, pickupPaused: true }, carrier, vehicle, 'load')).toBe('paused');
    for (const direction of ['load', 'unload'] as const) {
      expect(freightRefusal({ ...port, siege: true }, carrier, vehicle, direction)).toBe('siege');
      expect(freightRefusal(port, { ...carrier, blocked: 'busy' }, vehicle, direction)).toBe('busy');
      expect(freightRefusal(port, carrier, { ...vehicle, blocked: 'sealed' }, direction)).toBe('sealed');
    }
    expect(drawsStores('civil', 'cargo')).toBe(false);
  });
  it('takes a ground vehicle into a flying colony, and leaves every hull at the dock', () => {
    const ark: FreightPort = { ...port, site: 'carrier',
      delivery: { ship: { s: 'hulls', m: 'hulls', l: 'hulls' }, unit: { s: null, m: null, l: 'full' } } };
    const tank: FreightVehicle = {
      kind: 'unit', id: 'tank', key: 'tank_ground', level: 1, escrow: false, size: 'm', hp: 100,
      carrierId: carrier.id, blocked: null,
    };
    expect(freightRefusal(ark, carrier, tank, 'unload')).toBeNull();
    expect(freightRefusal(ark, carrier, { ...tank, size: 'l' }, 'unload')).toBe('full');
    for (const size of ['s', 'm', 'l'] as const)
      expect(freightRefusal(ark, carrier, { ...vehicle, size, carrierId: carrier.id }, 'unload')).toBe('hulls');
    expect(freightRefusal(ark, carrier, { ...tank, carrierId: null }, 'load')).toBeNull();
  });
});
