/** @verifies docs/BACKLOG.md#O5-27 | docs/DESIGN_GUIDE.md §2.3/§4.2 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O2-38 | docs/DESIGN_GUIDE.md §4.2/§8.8 | docs/DESIGN_SYSTEM_APP.md §14.106 | docs/MANUAL_PLAN.md §10.90 */
/** @verifies docs/BACKLOG.md#O5-5 | docs/OPTIONAL_SERVICES.md §1–2/4–5 | docs/GAME_BOOK.md §3/10/19 | docs/DESIGN_GUIDE.md §2/16/19 | docs/DAT.md §14.13/14.19 | docs/SCHEMA.md §081 | docs/OBSERVATORY.md §2 | docs/DESIGN_SYSTEM_APP.md §14.32/14.38 | docs/MANUAL_PLAN.md §10.17 */
/** @verifies docs/BACKLOG.md#O2-22 | docs/FLIGHT.md §19.1 | docs/GAME_BOOK.md §8/22/27 | docs/DESIGN_GUIDE.md §8.8 | docs/DAT.md §14.18 | docs/ANIMATION.md §5.2 | docs/DESIGN_SYSTEM_APP.md §14.37 | docs/MANUAL_PLAN.md §10.16 */
import { describe, it, expect } from 'vitest';
import { returnGauge, MANOEUVRE_HOURS } from './returnGauge';
const vessel: Parameters<typeof returnGauge>[0] = {
  noxWork: null,
  x: 0,
  y: 0,
  hoverBodyId: 'aldoth',
  status: 'hovering',
  fuel: { hot: 81.9886 },
  fuelRatePerDay: -0.8,
  survival: { food_2: 2.9, water: 2.9, oxygen: 1.75 } as Parameters<typeof returnGauge>[0]['survival'],
  crewPeople: { human: 8, forged: 0, vess: 0 },
  engineType: 'hot',
  hullCategory: 'cargo',
  hullSize: 'l',
  cargo: {},
  itemCargo: [],
  vehicleContainers: 0,
  containers: 24,
  upgrades: {},
  accessories: ['metamorphic_hull', 'harvest_rig'],
  followShipId: null,
};
const home: Parameters<typeof returnGauge>[1][number] = {
  id: 'zemi',
  name: 'Zemi',
  x: 54.409,
  y: 0,
  bodyType: 'planet',
  owned: true,
  annihilated: false,
  climate: 'temperate',
};
const estimate = (quantity = 2, s: Partial<typeof vessel> = {}) =>
  returnGauge({ ...vessel, ...s }, [home], quantity, 500);
describe('a winch return uses actual mass', () => {
  it('the large Zemi hauler can come back with two tonnes but not a full hold', () => {
    const p = estimate()!;
    expect(p.predicted.burn).toBeCloseTo(70.845, 2);
    expect(p.predicted.idle).toBeCloseTo(0.4, 6);
    expect(p.predicted.ready).toBe(true);
    expect(estimate(24)!.predicted.ready).toBe(false);
    expect(p.maxKg).toBe(8000);
    const far = estimate(p.maxKg! / 1000)!.predicted;
    expect(far.fuel).toBeGreaterThanOrEqual((0.8 * MANOEUVRE_HOURS) / 24);
    expect(estimate((p.maxKg! + 1) / 1000)!.predicted.fuel).toBeLessThan((0.8 * MANOEUVRE_HOURS) / 24);
  });
  it('counts the partial last slot, items and vehicles, not mass twice', () => {
    const slack = {
      cargo: { crystal_nox: 0.74, water: 0.15 },
      itemCargo: ['crate'],
      vehicleContainers: 2,
      fuel: { hot: 400 },
    };
    const result = estimate(0.26, slack)!;
    expect(result.predicted.burn).toBe(result.direct.burn);
    expect(result.maxKg).toBe(19260);
    expect(estimate(0.261, slack)!.predicted.burn).toBeGreaterThan(result.predicted.burn);
  });
  it('honours the actual time remaining, even if a different amount is dialled', () => {
    const p = estimate(19, {
      cargo: { crystal_nox: 1 },
      noxWork: { id: 'x', world: 'aldoth', started: 400, due: 600, target: 2, delivered: 1 },
    })!;
    expect(p.predicted.wait).toBe(0.125);
    expect(p.predicted.burn).toBe(estimate()!.predicted.burn);
    expect(p.maxKg).toBeNull();
    expect(estimate(0.001)!.predicted.wait).toBe(0.25);
  });
  it('cannot regain lost supplies or borrow a tank from a berth', () => {
    expect(estimate(1, { fuel: { hot: 10 } })!.maxKg).toBe(0);
    const low = estimate(1, { survival: { ...vessel.survival, water: 0.002 } })!;
    expect(low.maxKg).toBe(0);
    expect(low.predicted.life).toBeLessThan(0);
    expect(low.predicted.resource).toBe('water');
  });
  it('uses the nearest owned stationary refuge at the time of the reading', () => {
    const bad = [
      { ...home, owned: false },
      { ...home, artificial: true },
      { ...home, awaitingFounders: true },
      { ...home, annihilated: true },
      { ...home, climate: 'poison' },
      { ...home, id: 'aldoth' },
      { ...home, x: NaN },
    ];
    expect(returnGauge(vessel, bad, 1, 1)).toBeNull();
    const closer = { ...home, x: 30, id: 'near' };
    expect(returnGauge(vessel, [...bad, home, closer], 1, 1)?.id).toBe('near');
    expect(estimate(1, { status: 'transit' })).toBeNull();
    expect(estimate(1, { followShipId: 'host' })).toBeNull();
  });
  it('matches an independent exhaustive check at each cargo edge', () => {
    for (const u of [65, 68, 71, 79, 80, 85.51, 98, 122]) {
      const s = { fuel: { hot: u } };
      const expected = Array.from({ length: 24 }, (_, index) => index + 1).filter(
        (k) => u >= 54.409 * 1.25 * (1 + (0.5 * k) / 24) + (0.8 * (k + 1)) / 4,
      );
      expect(estimate(1, s)?.maxKg).toBe((expected.at(-1) ?? 0) * 1000);
    }
  });
});
