/** @verifies docs/BACKLOG.md#O2-30 | docs/DESIGN_GUIDE.md §8.3 | docs/COMBAT.md §16 */
/** @verifies docs/BACKLOG.md#O4-9 | docs/FLEET_INSTRUCTIONS.md §10 | docs/COMBAT.md §20 | docs/DAT.md §14.47 | docs/DESIGN_SYSTEM_APP.md §14.68 | docs/MANUAL_PLAN.md §10.47 */
/** @verifies docs/BACKLOG.md#O2-34 | docs/COMBAT.md §19 | docs/FLIGHT.md §26 | docs/DAT.md §14.42 | docs/MANUAL_PLAN.md §10.42 */
/** @verifies docs/BACKLOG.md#O4-6 | docs/COMBAT.md §16 | docs/SCHEMA.md §093 | docs/DAT.md §14.39 | docs/DESIGN_SYSTEM_APP.md §14.63 | docs/MANUAL_PLAN.md §10.40 */
import { describe, expect, it } from 'vitest';
import {
  strikeDetail,
  withdrawalPlan,
  sameWingSelection,
  entryWindow,
  FLEET_REVIEW_MS,
  flightDelay,
  withinFlightReview,
  type DeparturePlan,
} from './expeditions.js';
describe('Forecast while reviewing a relief order', () => {
  const first = Date.UTC(2026, 11, 24, 17, 15);
  const plan = { firstShot: first, firstRound: 3, intervalMs: 60000, delayMs: 18000 };
  it('rolls forward on an exact tie and never forecasts an earlier slot', () => {
    for (const n of [0, 1, 2, 17, 300]) {
      const cut = first + n * 60000 - plan.delayMs;
      expect(entryWindow(plan, cut - 1)).toEqual({ round: 3 + n, at: first + 60000 * n });
      for (const dt of [0, 1, 59999])
        expect(entryWindow(plan, cut + dt)).toEqual({ round: 4 + n, at: first + 60000 * (n + 1) });
    }
    expect(entryWindow(plan, first - 300000)).toEqual({ round: 3, at: first });
  });
  it('supports a local order or a destination without battle', () => {
    expect(entryWindow({ ...plan, delayMs: 0 }, first)).toEqual({ round: 4, at: first + 60000 });
    expect(entryWindow({ delayMs: 0 }, first)).toBeNull();
  });
  it('lets the boost run out while the captain reads, and gives a real turn without any flight', () => {
    // A game day lasts one second. Nine parsecs at 36 pc a day, then fifteen at 24 pc a day.
    const paces = [{ speed: 36, days: 0.25 }, { speed: 24, days: null }];
    const signed = first - 5000;
    const boosted = { ...plan, paces, distance: 24, delayMs: 875, expiresAt: signed + FLEET_REVIEW_MS };
    expect(flightDelay(boosted, signed)).toBeCloseTo(875, 6);
    expect(flightDelay(boosted, signed + 125)).toBeCloseTo(125 + 19500 / 24, 6);
    expect(flightDelay(boosted, signed + 250)).toBeCloseTo(1000, 6);
    // The last moment to catch the first shot follows the longer flight.
    expect(entryWindow(boosted, first - 1001)).toEqual({ round: 3, at: first });
    expect(entryWindow(boosted, first - 999)).toEqual({ round: 4, at: first + 60000 });
    // A primed ship already in range engages on the spot.
    const local = { ...boosted, distance: 0, delayMs: 0 };
    expect(flightDelay(local, signed + 125)).toBe(0);
    expect(entryWindow(local, first)).toEqual({ round: 4, at: first + 60000 });
  });
});

describe('Release within the limits reviewed by the captain', () => {
  const first = {
    id: 'a',
    name: 'A',
    crew: 2,
    speed: 14,
    fuelType: 'fuel',
    consumed: 2,
    loaded: 6,
    remaining: 4,
    days: null,
  };
  const last = { ...first, id: 'b', name: 'B', loaded: 4 };
  const original: DeparturePlan = {
    label: 'home',
    expiresAt: 5000,
    from: { x: 1, y: 2 },
    to: { x: 1, y: 10 },
    distance: 8,
    speed: 14,
    delayMs: 1000,
    arrivals: 1200,
    charges: [first, last],
    signature: 'check',
    instant: false,
  };
  it('accepts a later arrival or smaller withdrawal and tolerates only rounding noise', () => {
    expect(
      withinFlightReview(
        { ...original, arrivals: 3500, charges: [{ ...first, loaded: 5, consumed: 2 + 1e-11 }, last] },
        original,
      ),
    ).toBe(true);
  });
  it('prevents a shifted draw even if the total and the consumption do not change', () => {
    expect(
      withinFlightReview(
        {
          ...original,
          charges: [
            { ...first, loaded: 5 },
            { ...last, loaded: 5 },
          ],
        },
        original,
      ),
    ).toBe(false);
  });
  /** @verifies docs/BACKLOG.md#O6-49 | docs/DAT.md §14.88 */
  it('binds the presence of founding supplies, not what a drifting stock turns them into', () => {
    const hull = (foundingSupplies: DeparturePlan['charges'][number]['foundingSupplies']) =>
      ({ ...original, charges: [{ ...first, foundingSupplies }, last] });
    const meals = hull([{ key: 'cultured', tons: 9.6 }]);
    expect(withinFlightReview(hull([{ key: 'food', tons: 12 }, { key: 'silicon', tons: 1.2 }]), meals)).toBe(true);
    expect(withinFlightReview(meals, original)).toBe(false);
  });
  it('keeps the route, camp, hull identities, resource, cost and crew counts bound', () => {
    for (const patch of [
      { instant: true },
      { speed: 20 },
      { camp: 'attack' as const },
      { from: original.to },
      { to: original.from },
      { charges: [first] },
      { charges: [last, first] },
    ])
      expect(withinFlightReview({ ...original, ...patch }, original)).toBe(false);
    for (const patch of [
      { consumed: 2.00001 },
      { loaded: NaN },
      { fuelType: 'cells' },
      { crew: 1 },
      { id: 'c' },
      { speed: 18 },
    ]) {
      expect(withinFlightReview({ ...original, charges: [first, { ...last, ...patch }] }, original)).toBe(
        false,
      );
    }
  });
});

describe('One operational roster per order', () => {
  const fleet = { id: 'w', name: 'Dawn', revision: 2, members: ['a', 'b', 'c', 'd', 'e'] };
  it('keeps the flagship and missing ships distinct from the fighting list, in priority order', () => {
    const roster = ['c', 'z', 'a', 'b'].map((id) => ({ id, category: id === 'a' ? 'cargo' : 'combat' }));
    expect(strikeDetail(roster, fleet)).toEqual({
      firing: ['b', 'c'],
      support: ['a'],
      missing: ['d', 'e'],
    });
    expect(sameWingSelection(['b', 'c'], ['c', 'b'])).toBe(true);
    for (const ships of [[], ['b'], ['b', 'b'], ['b', 'c', 'c'], ['b', 'd']])
      expect(sameWingSelection(['b', 'c'], ships)).toBe(false);
    expect(sameWingSelection([], [])).toBe(false);
  });
  it('keeps the named duel separate from unengaged, foreign and already retreating ships', () => {
    const ships = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({
      id,
      engaged: id === 'e' ? null : id === 'd' ? 'west' : 'east',
      mobile: id !== 'a' && id !== 'b',
      retreating: id === 'b',
    }));
    expect(withdrawalPlan(ships, fleet, 'east')).toEqual({
      eligible: ['c'],
      locked: ['a'],
      leaving: ['b'],
    });
  });
});
