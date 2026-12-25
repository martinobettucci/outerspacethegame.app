/** @verifies docs/BACKLOG.md §P2 “Fret de véhicules” | docs/VEHICLE_FREIGHT.md | docs/GAME_BOOK.md §9/14/16 | docs/DESIGN_GUIDE.md §6–7 | docs/SCHEMA.md §060/103 | docs/DESIGN_SYSTEM_APP.md §5.1/14.43 | docs/MANUAL_PLAN.md §5 */
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { UNITS, VEHICLE_CARGO_CONTAINERS, type FreightVehicle } from '@atg/shared';
import { FreightCells, localDeck, reservedPlaces, vehicleKey } from './VehicleFreight';

const tank: FreightVehicle = {
  kind: 'unit', key: 'tank_ground', id: '00aabbcc', level: 2, hp: 246,
  carrierId: null, blocked: null, escrow: false, size: UNITS.tank_ground.size,
};
const craft: FreightVehicle = {
  kind: 'ship', category: 'civil', id: '123abcde', name: 'Veil', size: 'l', hp: 72,
  carrierId: 'barque', blocked: null,
};
const grid = (vehicles: FreightVehicle[], lang: 'en' | 'fr', selected?: FreightVehicle) =>
  renderToStaticMarkup(<FreightCells vehicles={vehicles} selected={selected && vehicleKey(selected)}
    lang={lang} select={() => undefined} />);

describe('vehicle freight cells shared by both decks', () => {
  it('keeps one portrait and one named control per physical object, including a large load', () => {
    const html = grid([tank, craft], 'en', craft);
    expect(html.match(/<button /g)).toHaveLength(2);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain('unit-tank_ground-2.webp');
    expect(html).toContain('hull-civil_l.webp');
    expect(html).toContain('Stored · Ground tank · L2 · M · #00aabb · ' + VEHICLE_CARGO_CONTAINERS.m + ' containers');
    expect(html).toContain('Aboard · Veil · L · #123abc · ' + VEHICLE_CARGO_CONTAINERS.l + ' containers');
  });
  it('never applies a selection to another carrier or to the same serial after unloading', () => {
    for (const carrierId of [null, 'other']) {
      const html = grid([{ ...craft, carrierId }], 'fr', craft);
      expect(html).toContain('aria-pressed="false"');
      expect(html).toContain(carrierId ? 'En soute' : 'En réserve');
    }
  });
  it('names the issued pair in the bridge language without renaming a christened hull', () => {
    const hauler = { ...craft, name: 'First hauler', issuedName: 'hauler' as const, category: 'cargo' as const };
    const carrier = {
      id: 'barque', name: 'First hauler', issuedName: 'hauler' as const, category: 'cargo' as const, size: 's' as const,
      used: 1, sealedContainers: 0, containers: 3, blocked: null,
    };
    const deck = { port: null, carriers: [carrier], vehicles: [tank, hauler, { ...craft, name: 'First hauler' }] };
    const french = localDeck(deck, 'fr');
    expect(french.carriers[0]?.name).toBe('Premier cargo');
    expect(french.vehicles.map(v => v.kind === 'ship' && v.name)).toEqual([false, 'Premier cargo', 'First hauler']);
    expect(localDeck(deck, 'en')).toEqual(deck);
  });
  it('never announces a reserved slot before the manifest has arrived', () => {
    const deck = { port: null, carriers: [], vehicles: [] };
    expect(reservedPlaces(null, 3, 0)).toBe(0);
    expect(reservedPlaces(deck, 3, 1)).toBe(2);
    expect(reservedPlaces(deck, 0, 1)).toBe(0);
  });
  it('distinguishes local collection from a stored slot and uses the singular in French', () => {
    const pickup: FreightVehicle = { ...tank, key: 'turret_light', level: 1, size: UNITS.turret_light.size, escrow: true };
    const html = grid([pickup], 'fr', { ...pickup, escrow: false });
    expect(html).toContain('À retirer · Tourelle légère · N1 · S · #00aabb · 1 conteneur"');
    expect(html).toContain('aria-pressed="false"');
  });
});
