/** @verifies docs/BACKLOG.md#O1-56 | docs/FLIGHT.md §27.1 | docs/GAME_BOOK.md §21 | docs/DESIGN_SYSTEM_APP.md §14.5 | docs/MANUAL_PLAN.md §10.49 */
import { describe, expect, it } from 'vitest';
import { destinations, grounded, mayVisit } from './courseReach';

const world = (id: string, x: number, rest = {}) => ({ id, x, y: 0, owned: false, ...rest });
const home = world('home', 0, { owned: true });
const wild = world('wild', 40);
const friend = world('friend', 80, { ally: true });
const second = world('second', 120, { owned: true });
const craft = (rest = {}) => ({
  hullCategory: 'personal' as const, dockedBodyId: 'home', hoverBodyId: null, x: 0, y: 0, ...rest,
});

describe('course reach', () => {
  it('leaves the Sovereign without a course while there is a single colony', () => {
    expect(grounded(craft(), [home, wild])).toBe(true);
    expect(grounded(craft({ dockedBodyId: null, hoverBodyId: 'home' }), [home, wild])).toBe(true);
    expect(grounded(craft({ dockedBodyId: null }), [home, wild])).toBe(true);
    expect(grounded(craft(), [])).toBe(true);
  });
  it('opens the course with a second colony or an ally, and lists only those', () => {
    expect(destinations(craft(), [home, wild, friend, second]).map((w) => w.id)).toEqual(['friend', 'second']);
    expect(grounded(craft(), [home, friend])).toBe(false);
  });
  it('lets the Sovereign come home from open space', () => {
    expect(destinations(craft({ dockedBodyId: null, x: 7 }), [home, wild]).map((w) => w.id)).toEqual(['home']);
  });
  it('never restrains another hull', () => {
    const cargo = craft({ hullCategory: 'cargo' });
    expect(destinations(cargo, [home, wild])).toEqual([home, wild]);
    expect(grounded(cargo, [])).toBe(false);
    expect(mayVisit(cargo)).toBe(true);
    expect(mayVisit(craft())).toBe(false);
  });
});
