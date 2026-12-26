/** @verifies docs/BACKLOG.md#O1-48 | docs/DAT.md §14.64 | docs/DESIGN_SYSTEM_APP.md §14.83 | docs/SCHEMA.md §097 | docs/MANUAL_PLAN.md §10.64 */
import { describe, it, expect } from 'vitest';
import { localFleet, localHull, routeValue } from './issuedNames';
import { roundTripFuelSvg } from '../components/fuelIndicator';

describe('Private launch names', () => {
  const cargo = Object.freeze({ id: 's', name: 'First hauler', issuedName: 'hauler' as const });
  const personal = Object.freeze({ id: 'p', name: 'Sovereign anchor', issuedName: 'anchor' as const });
  it('switches the two initial labels without changing the saved feed or selection', () => {
    const initial = [cargo, personal];
    expect(localFleet(initial, 'fr')).toEqual([
      { ...cargo, name: 'Premier cargo' },
      { ...personal, name: 'Ancre souveraine' },
    ]);
    expect(localFleet(initial, 'en')).toBe(initial);
    expect(initial.map((s) => s.name)).toEqual(['First hauler', 'Sovereign anchor']);
  });
  it('leaves matching yard names, renamed vessels and ambiguous old saves alone', () => {
    for (const ship of [
      { id: 'b', name: 'First hauler' },
      { id: 'a', name: 'Sovereign anchor' },
      { ...cargo, name: 'Illir' },
      { ...personal, name: 'First hauler' },
    ])
      expect(localHull(ship, 'fr')).toBe(ship);
  });
  it('keeps form and display values separate', () => {
    expect(routeValue(2.444, 'fr', 2)).toBe('2,44');
    expect(routeValue(2, 'fr')).toBe('2');
    expect(routeValue(0, 'en', 2)).toBe('0.00');
  });
});
describe('Fuel labels at the travel limits', () => {
  for (const width of [244, 292, 340])
    for (const available of [0, 0.5, 50, 60]) {
      it('keeps both French labels inside the face at ' + width + ' and ' + available + ' u', () => {
        const values = { outbound: 20.25, inbound: 20.25, capacity: 60, available, width };
        const drawing = roundTripFuelSvg({ ...values, lang: 'fr' });
        expect(drawing).toContain('ALLER 20,25 · RETOUR 20,25 · LIMITE');
        expect(drawing).not.toMatch(/HOME|OUT |LIMIT |beyond reach/);
        expect(drawing).toContain('>ALLER</text>');
        expect(drawing).toContain('>RETOUR</text>');
        expect(drawing).toContain('>LIMITE</text>');
        const names = [
          ...drawing.matchAll(
            /<text x="([\d.]+)"[^>]*text-anchor="(start|end)" textLength="([\d.]+)"[^>]*>(ALLER|RETOUR|LIMITE)<\/text>/g,
          ),
        ];
        expect(names).toHaveLength(3);
        for (const [, x, anchor, len] of names) {
          if (anchor === 'start') expect(Number(x) + Number(len)).toBeLessThan(47.5);
          else expect(Number(x) - Number(len)).toBeGreaterThan(0);
        }
        expect(roundTripFuelSvg({ ...values, lang: 'en' })).toBe(roundTripFuelSvg(values));
        expect(roundTripFuelSvg(values)).toContain('HOME 20.25');
      });
    }
});
