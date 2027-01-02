/** @spec docs/BACKLOG.md#O2-43 | docs/FLIGHT.md §14 */
/** @verifies docs/BACKLOG.md#O2-43 | docs/GAME_BOOK.md §14 | docs/FLIGHT.md §14 */
import { describe, expect, it } from 'vitest';
import { ESCORT_RANGE_PC, travelsWith, type CompanyHull } from './company.js';

const hull = (place: CompanyHull['place'], follows = true): CompanyHull => ({
  id: 'a', name: 'Mule', hullCategory: 'cargo', hullSize: 's', place, follows,
  settlers: 0, fuel: { units: 3, capacity: 10, grade: 'cold' },
});

describe('the company of a Crusader', () => {
  it('leaves with the carrier by default, at the range of the escort order', () => {
    expect(ESCORT_RANGE_PC).toBe(1);
    expect(travelsWith(hull('near'), new Set())).toBe(true);
    expect(travelsWith(hull('escort'), new Set())).toBe(true);
  });
  it('keeps behind what the captain names, except what is aboard', () => {
    expect(travelsWith(hull('near'), new Set(['a']))).toBe(false);
    expect(travelsWith(hull('escort'), new Set(['a']))).toBe(false);
    expect(travelsWith(hull('berth'), new Set(['a']))).toBe(true);
  });
  it('never takes a hull the server leaves behind', () => {
    expect(travelsWith(hull('near', false), new Set())).toBe(false);
  });
});
