/** @spec docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DESIGN_SYSTEM_APP.md §14.118 */
/** @verifies docs/BACKLOG.md#O2-46 | docs/GAME_BOOK.md §14 | docs/DESIGN_GUIDE.md §8.1 | docs/DAT.md §14.100 | docs/DESIGN_SYSTEM.md §6/8/9 | docs/DESIGN_SYSTEM_APP.md §14.118 | docs/MANUAL_PLAN.md §10.99 */
import { afterEach, describe, expect, it } from 'vitest';
import { ALL_GEAR_KEYS, ALL_UNIT_KEYS, BUILD_FUEL_FRACTION, GEAR, PROBE, crusaderVehicleCapacity } from '@atg/shared';
import type { ShipView } from '../api';
import { mountScreen, type LiveScreen } from '../testkit/liveScreen';
import { CarrierOperations } from './CarrierOperations';

const places = crusaderVehicleCapacity();
const probeLoad = PROBE.tankU * BUILD_FUEL_FRACTION;
const plenty = { ore: 300, silicon: 300, steel_l: 300, steel_h: 300, gold: 300, fuel_cold: 40, oxygen: 5, water: 5, food_1: 5 };
type Colony = NonNullable<ShipView['crusader']>;
const ark = (patch: Partial<Colony> = {}, ship: Partial<ShipView> = {}) => ({
  id: 'ark', name: 'Ark Royal', hullCategory: 'combat', hullSize: 'l', status: 'idle', x: 0, y: 0, engineType: 'cold',
  followShipId: null, fuel: {}, ...ship,
  crusader: {
    docks: { s: 0, m: 0, l: 0 }, stock: plenty, orders: [], items: {}, pop: { children: 0, actives: 10, seniors: 0 },
    vehicles: [], vehiclePlaces: { s: 0, m: 0, l: 0 }, probes: { built: 0, capacity: 5, maxLevel: 3, nextAt: null }, ...patch,
  },
}) as unknown as ShipView;

let screen: LiveScreen;
afterEach(() => screen?.close());
const sent: string[] = [];
const open = (ship: ShipView, lang: 'en' | 'fr' = 'en', fleet: ShipView[] = []) => {
  sent.length = 0;
  return mountScreen(() => (
    <CarrierOperations ship={ship} fleet={[ship, ...fleet]} openHull={() => {}} choose={() => {}}
      sendProbe={(id) => sent.push(id)} feedback={() => {}} refresh={async () => {}} />
  ), () => ({ body: { ok: true, orderId: 'o', probeId: 'p1' } }), lang);
};
const values = () => screen.all('option').map((o) => o.getAttribute('value'));
const off = (name: string) => screen.find('button', name).getAttribute('disabled') !== null;

describe('What a Crusader can build', () => {
  it('offers every building plan and every ground vehicle, never a colonizer nor another Crusader', async () => {
    screen = await open(ark());
    const offered = values();
    const plans = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.design);
    expect(plans.length).toBeGreaterThan(5);
    for (const key of [...plans, ...ALL_UNIT_KEYS]) expect(offered, key).toContain(key);
    const refused = ALL_GEAR_KEYS.filter((k) => GEAR[k]?.freightOnly && !GEAR[k]?.design);
    expect(refused).toContain('colonizer');
    for (const key of refused) expect(offered, key).not.toContain(key);
    expect(screen.all('select').find((s) => s.getAttribute('aria-label') === 'Lay a hull aboard — size')!.textContent).toBe('SML');
    expect(screen.all('optgroup').map((g) => g.getAttribute('label'))).toEqual(['Articles', 'Building plans']);
  });

  it.each([['en', 'Build vehicle'], ['fr', 'Construire le véhicule']] as const)('orders one vehicle (%s)', async (lang, label) => {
    screen = await open(ark(), lang);
    await screen.press(screen.find('button', label));
    expect(screen.orders()).toEqual([
      expect.objectContaining({ method: 'POST', body: { unit: 'turret_light', level: 1 } }),
    ]);
    expect(screen.orders()[0]!.path).toMatch(/\/ships\/ark\/units$/);
  });

  it('counts the places by size and closes the key when a size is full', async () => {
    screen = await open(ark({ vehiclePlaces: { ...places } }));
    const text = screen.all('section')[0]!.textContent;
    for (const size of ['s', 'm', 'l'] as const) expect(text).toContain(`${size.toUpperCase()} · ${places[size]}/${places[size]}`);
    expect(off('Build vehicle')).toBe(true);
    expect(text).toContain('All places of this size are taken');
  });

  it('builds a probe from its own stores and hands it over for a flight', async () => {
    const probe = { id: 'p0', hullCategory: 'probe', hullSize: null, probeLevel: 1, status: 'idle', x: 1, y: 0, fuel: { fuel_cold: 9 } } as unknown as ShipView;
    screen = await open(ark(), 'en', [probe, { ...probe, id: 'far', x: 900 }]);
    expect(screen.all('.probe-rack')[0]!.textContent).toContain('1 beside the ship');
    await screen.press(screen.find('button', 'Send probe'));
    expect(sent).toEqual(['p0']);
    await screen.press(screen.find('button', 'Build probe'));
    expect(screen.orders()).toHaveLength(1);
    expect(screen.orders()[0]!.path).toMatch(/\/ships\/ark\/probes$/);
  });

  it.each([
    ['in flight', ark({}, { status: 'moving' }), 'Stop the ship to build a probe.'],
    ['without fuel', ark({ stock: { ore: 300, silicon: 300, fuel_cells: 60 } }), 'Not enough star-fuel in the stores for a new probe.'],
  ] as const)('explains why no probe can be built %s', async (_, ship, reason) => {
    screen = await open(ship);
    expect(screen.all('.probe-rack')[0]!.textContent).toContain(reason);
    expect(off('Build probe')).toBe(true);
  });

  it('stops the probe just under the birth load and says why', async () => {
    screen = await open(ark({ stock: { ...plenty, fuel_cold: probeLoad - 0.001 } }));
    expect(screen.all('.probe-rack')[0]!.textContent).toContain('Not enough star-fuel in the stores for a new probe.');
    expect(off('Build probe')).toBe(true);
  });

  it('opens the probe with exactly the birth load', async () => {
    screen = await open(ark({ stock: { ...plenty, fuel_cold: probeLoad } }));
    const rack = screen.all('.probe-rack')[0]!.textContent;
    expect(rack).toContain(`The probe leaves with exactly ${probeLoad} T of star-fuel from the stores.`);
    expect(rack).not.toContain('Not enough star-fuel');
    expect(off('Build probe')).toBe(false);
  });

  it('closes the probe key when the five places of the day are used', async () => {
    screen = await open(ark({ probes: { built: 5, capacity: 5, maxLevel: 3, nextAt: '2300-01-01T00:00:00.000Z' } as Colony['probes'] }));
    expect(screen.all('.probe-rack')[0]!.textContent).toContain('0 / 5');
    expect(off('Build probe')).toBe(true);
  });
});
